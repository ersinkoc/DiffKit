/**
 * Property tests: the unified diff produced by DiffEngine must turn A into B
 * exactly, both with our own applyDiff and with GNU patch / git apply.
 */
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDiff } from '../../src/core/diff-engine.js';
import {
  applyDiff,
  parseUnifiedDiffFull,
  parsePatch,
  reverseDiff,
} from '../../src/core/unified-parser.js';
import { parseUnifiedDiff } from '../../src/core/hunk.js';
import type { AlgorithmType } from '../../src/core/types.js';

function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECES = [
  'a',
  'b',
  'c',
  '',
  ' ',
  'x y',
  '-- dash',
  '++ plus',
  '\\ back',
  '😀',
  'é',
  '\t',
  '@@ -1 +1 @@',
  'a\r',
];
const EOLS = ['\n', '\n', '\n', '\r\n'];

function randomText(rand: () => number): string {
  const count = Math.floor(rand() * 9);
  let text = '';
  for (let i = 0; i < count; i++) {
    text += PIECES[Math.floor(rand() * PIECES.length)]!;
    text += EOLS[Math.floor(rand() * EOLS.length)]!;
  }
  // Sometimes drop the final newline, sometimes end with a lone CR
  const roll = rand();
  if (roll < 0.25 && text.endsWith('\n')) text = text.replace(/\r?\n$/, '');
  else if (roll < 0.3) text += '\r';
  return text;
}

function mutate(rand: () => number, text: string): string {
  if (rand() < 0.5) return randomText(rand);
  const lines = text.split('\n');
  const i = Math.floor(rand() * (lines.length + 1));
  const op = rand();
  if (op < 0.3) lines.splice(i, 0, PIECES[Math.floor(rand() * PIECES.length)]!);
  else if (op < 0.6) lines.splice(i, 1);
  else if (op < 0.8) lines[i] = (lines[i] ?? '') + '\r';
  else lines[i] = 'changed';
  return lines.join('\n');
}

/** Lines as diff/git see them: split on LF, CR of a CRLF removed */
function referenceLines(text: string): string[] {
  const parts = text.split('\n');
  const last = parts.pop()!;
  const lines = parts.map((l) => l.replace(/\r$/, ''));
  if (last !== '') lines.push(last);
  return lines;
}

const algorithms: AlgorithmType[] = ['myers', 'patience', 'histogram'];

describe('unified diff round trip (property)', () => {
  it('applyDiff(A, diff(A, B)) === B for random texts, all algorithms and contexts', () => {
    const rand = prng(42);
    for (let i = 0; i < 3000; i++) {
      const a = randomText(rand);
      const b = rand() < 0.1 ? a : mutate(rand, a);
      const algorithm = algorithms[i % 3]!;
      const context = Math.floor(rand() * 4);
      const result = createDiff(a, b, { algorithm, context });
      const unified = result.toUnifiedString();

      if (a === b) {
        expect(unified).toBe('');
        expect(result.stats.changes).toBe(0);
        continue;
      }
      expect(unified).not.toBe('');
      expect(applyDiff(a, parseUnifiedDiffFull(unified))).toBe(b);

      // The reverse patch restores A
      expect(applyDiff(b, reverseDiff(parseUnifiedDiffFull(unified)))).toBe(a);

      // Header counts match the hunk bodies
      for (const hunk of parseUnifiedDiff(unified)) {
        expect(hunk.changes.filter((c) => c.type !== 'add')).toHaveLength(hunk.oldLines);
        expect(hunk.changes.filter((c) => c.type !== 'delete')).toHaveLength(hunk.newLines);
      }
    }
  });

  it('hunks reference the original lines for every comparison option', () => {
    const rand = prng(5);
    const optionSets = [
      { ignoreCase: true },
      { ignoreWhitespace: true },
      { ignoreWhitespace: 'leading' as const },
      { trimLines: true },
      { ignoreBlankLines: true },
      { ignoreLineEndings: true },
      { ignoreBlankLines: true, ignoreCase: true, ignoreWhitespace: 'collapse' as const },
    ];
    for (let i = 0; i < 1500; i++) {
      const a = randomText(rand);
      const b = mutate(rand, a);
      const options = {
        ...optionSets[i % optionSets.length]!,
        algorithm: algorithms[i % 3]!,
        context: i % 4,
      };
      const result = createDiff(a, b, options);
      const oldLines = referenceLines(a);
      const newLines = referenceLines(b);
      for (const hunk of result.hunks) {
        expect(hunk.changes.filter((c) => c.type !== 'add')).toHaveLength(hunk.oldLines);
        expect(hunk.changes.filter((c) => c.type !== 'delete')).toHaveLength(hunk.newLines);
        for (const change of hunk.changes) {
          if (change.oldLineNumber !== undefined) {
            expect(oldLines[change.oldLineNumber - 1]).toBe(change.content);
          }
          if (change.type === 'add') {
            expect(newLines[change.newLineNumber! - 1]).toBe(change.content);
          }
        }
      }
    }
  });

  it('handles empty, identical and trailing-newline-only differences', () => {
    const cases: Array<[string, string]> = [
      ['', ''],
      ['', 'x'],
      ['x', ''],
      ['', '\n'],
      ['a\n', 'a'],
      ['a', 'a\n'],
      ['a\r\n', 'a\n'],
      ['a\nb\n', 'a\r\nb\r\n'],
      ['same\n', 'same\n'],
      ['😀\n', '😁\n'],
      ['\ud83d', '\ude00'],
    ];
    for (const [a, b] of cases) {
      const result = createDiff(a, b);
      const unified = result.toUnifiedString();
      if (a === b) {
        expect(unified).toBe('');
      } else {
        expect(applyDiff(a, parseUnifiedDiffFull(unified))).toBe(b);
      }
    }
  });

  it('marks a missing final newline and uses -0,0 for an empty old file', () => {
    expect(createDiff('a\n', 'a').toUnifiedString()).toBe(
      '--- a\n+++ b\n@@ -1 +1 @@\n-a\n+a\n\\ No newline at end of file\n'
    );
    expect(createDiff('', 'x\ny\n').toUnifiedString()).toBe(
      '--- a\n+++ b\n@@ -0,0 +1,2 @@\n+x\n+y\n'
    );
    expect(createDiff('x\n', '').toUnifiedString()).toBe('--- a\n+++ b\n@@ -1 +0,0 @@\n-x\n');
    // Pure insertion without context: range starts at the line before
    expect(createDiff('a\nb\n', 'a\nnew\nb\n', { context: 0 }).hunks[0]!.header).toBe(
      '@@ -1,0 +2 @@'
    );
  });

  it('does not mistake "-- " / "++ " content lines for file headers', () => {
    const a = '-- comment\nkeep\n++ x\n';
    const b = 'keep\n';
    const unified = createDiff(a, b).toUnifiedString();
    expect(unified).toContain('\n--- comment\n');
    expect(applyDiff(a, parseUnifiedDiffFull(unified))).toBe(b);
    expect(parsePatch(unified).files[0]!.hunks[0]!.changes).toHaveLength(3);
  });

  it('applyDiff rejects a patch that does not match the content', () => {
    const parsed = parseUnifiedDiffFull(createDiff('a\nb\nc\n', 'a\nB\nc\n').toUnifiedString());
    expect(() => applyDiff('x\ny\nz\n', parsed)).toThrow(/does not match/);
    expect(() => applyDiff('a\n', parsed)).toThrow();
  });

  it('ignores trailing text after the last hunk', () => {
    const unified = createDiff('a\n', 'b\n').toUnifiedString() + '\n';
    const parsed = parseUnifiedDiffFull(unified);
    expect(parsed.hunks[0]!.changes).toHaveLength(2);
    expect(applyDiff('a\n', parsed)).toBe('b\n');
  });
});

function hasTool(cmd: string): boolean {
  const res = spawnSync(cmd, ['--version'], { encoding: 'utf8' });
  return res.status === 0;
}

const gnuPatch = hasTool('patch');
const git = hasTool('git');

describe('unified diff output is accepted by external tools', () => {
  const rand = prng(7);
  const samples: Array<[string, string]> = [
    ['a\nb\nc\n', 'a\nB\nc\n'],
    ['a\nb', 'a\nb\nc'],
    ['a\nb\nc\n', 'a\nb\nc'],
    ['', 'new file\n'],
    ['one\r\ntwo\r\n', 'one\ntwo\r\n'],
    ['-- x\n++ y\nz\n', 'z\n-- x\n'],
  ];
  for (let i = 0; i < 25; i++) {
    const a = randomText(rand).replace(/\r(?!\n)/g, '');
    samples.push([a, mutate(rand, a).replace(/\r(?!\n)/g, '')]);
  }

  it.runIf(gnuPatch)('GNU patch reproduces the new text', () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffkit-patch-'));
    try {
      for (const [a, b] of samples) {
        if (a === b) continue;
        const file = join(dir, 'file.txt');
        writeFileSync(file, a);
        writeFileSync(
          join(dir, 'change.diff'),
          createDiff(a, b).toUnifiedString('file.txt', 'file.txt')
        );
        const res = spawnSync(
          'patch',
          ['--batch', '--silent', '--no-backup-if-mismatch', '-p0', '-i', 'change.diff'],
          {
            cwd: dir,
            encoding: 'utf8',
          }
        );
        expect(res.stderr + res.stdout).toBe('');
        expect(res.status).toBe(0);
        expect(readFileSync(file, 'utf8')).toBe(b);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it.runIf(git)('git apply reproduces the new text', () => {
    const dir = mkdtempSync(join(tmpdir(), 'diffkit-git-'));
    try {
      for (const [a, b] of samples) {
        if (a === b) continue;
        const file = join(dir, 'file.txt');
        writeFileSync(file, a);
        writeFileSync(
          join(dir, 'change.diff'),
          createDiff(a, b).toUnifiedString('a/file.txt', 'b/file.txt')
        );
        const res = spawnSync(
          'git',
          ['apply', '--unidiff-zero', '--whitespace=nowarn', 'change.diff'],
          {
            cwd: dir,
            encoding: 'utf8',
            env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
          }
        );
        expect(res.stderr).toBe('');
        expect(res.status).toBe(0);
        expect(readFileSync(file, 'utf8')).toBe(b);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
