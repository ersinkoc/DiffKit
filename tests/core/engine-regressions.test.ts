/**
 * Regression tests for DiffEngine option handling
 */
import { describe, it, expect } from 'vitest';
import { createDiff, DiffEngine } from '../../src/core/diff-engine.js';
import { patienceLCS } from '../../src/core/algorithms/lcs.js';
import { githubLight } from '../../src/themes/index.js';
import { reverseDiff, applyDiff } from '../../src/core/unified-parser.js';

describe('DiffEngine display uses the original lines', () => {
  it('ignoreCase compares case-insensitively but shows the real text', () => {
    const result = createDiff('Hello\nWorld\n', 'HELLO\nthere\n', { ignoreCase: true });
    const changes = result.hunks[0]!.changes;
    expect(changes[0]).toMatchObject({ type: 'normal', content: 'Hello' });
    expect(changes[1]).toMatchObject({ type: 'delete', content: 'World' });
    expect(changes[2]).toMatchObject({ type: 'add', content: 'there' });
  });

  it('ignoreWhitespace shows the unnormalized line', () => {
    const result = createDiff('  a  b\n', 'a b\nz\n', { ignoreWhitespace: true });
    expect(result.hunks[0]!.changes[0]).toMatchObject({ type: 'normal', content: '  a  b' });
  });

  it('ignoreBlankLines keeps correct line numbers and headers', () => {
    const result = createDiff('a\n\nb\nc\n', 'a\nb\nX\n', { ignoreBlankLines: true });
    expect(result.stats).toMatchObject({ additions: 1, deletions: 1 });
    const hunk = result.hunks[0]!;
    const deleted = hunk.changes.find((c) => c.type === 'delete' && c.content === 'c');
    expect(deleted?.oldLineNumber).toBe(4);
    expect(hunk.changes.filter((c) => c.type !== 'add')).toHaveLength(hunk.oldLines);
    expect(hunk.changes.filter((c) => c.type !== 'delete')).toHaveLength(hunk.newLines);
  });

  it('ignoreBlankLines produces no hunk for blank-only changes', () => {
    const result = createDiff('a\n\n\nb\n', 'a\nb\n\n', { ignoreBlankLines: true });
    expect(result.hunks).toHaveLength(0);
    expect(result.stats.changes).toBe(0);
  });
});

describe('granularity option', () => {
  it('attaches word segments to paired changed lines', () => {
    const result = createDiff('hello world\n', 'hello there\n', { granularity: 'word' });
    const [del, add] = result.hunks[0]!.changes;
    expect(del!.segments).toEqual([
      { text: 'hello ', type: 'equal' },
      { text: 'world', type: 'delete' },
    ]);
    expect(add!.segments).toEqual([
      { text: 'hello ', type: 'equal' },
      { text: 'there', type: 'insert' },
    ]);
  });

  it('attaches char segments with granularity "char"', () => {
    const result = createDiff('the cat sat\n', 'the bat sat\n', { granularity: 'char' });
    const segments = result.hunks[0]!.changes[1]!.segments!;
    expect(segments.map((s) => s.text).join('')).toBe('the bat sat');
    expect(segments.some((s) => s.type === 'insert' && s.text === 'b')).toBe(true);
  });

  it('line granularity does not add segments', () => {
    const result = createDiff('cat\n', 'bat\n');
    expect(result.hunks[0]!.changes[0]!.segments).toBeUndefined();
  });
});

describe('DiffResult helpers', () => {
  it('toHTML honours the mode option', () => {
    const result = createDiff('a\nb\n', 'a\nc\n');
    expect(result.toHTML({ mode: 'split' })).toContain('diffkit-split');
    expect(result.toHTML()).toContain('diffkit-unified');
  });

  it('toUnifiedString accepts file names', () => {
    const text = createDiff('a\n', 'b\n').toUnifiedString('old.txt', 'new.txt');
    expect(text.startsWith('--- old.txt\n+++ new.txt\n')).toBe(true);
  });

  it('getTheme resolves theme names', () => {
    const engine = new DiffEngine({ theme: 'github-light' });
    expect(engine.getTheme()).toBe(githubLight);
    expect(new DiffEngine({ theme: 'nope' }).getTheme()).toBeUndefined();
  });

  it('rejects non-string input with a TypeError', () => {
    const engine = new DiffEngine();
    expect(() => engine.diff(undefined as unknown as string, 'a')).toThrow(TypeError);
  });

  it('throws for an unknown algorithm', () => {
    const engine = new DiffEngine({ algorithm: 'nope' as never });
    expect(() => engine.diff('a', 'b')).toThrow(/Unknown diff algorithm/);
  });
});

describe('patienceLCS', () => {
  it('returns a subsequence increasing in both indices (pile back-pointer regression)', () => {
    const lcs = patienceLCS([
      { oldIndex: 0, newIndex: 1 },
      { oldIndex: 1, newIndex: 2 },
      { oldIndex: 2, newIndex: 0 },
    ]);
    expect(lcs).toEqual([
      { oldIndex: 0, newIndex: 1 },
      { oldIndex: 1, newIndex: 2 },
    ]);
  });
});

describe('unchanged lines that differ only in ignored whitespace or case', () => {
  const rightColumn = (html: string): string[] =>
    [
      ...html.matchAll(
        /diffkit-right diffkit-normal"><div class="diffkit-gutter">\d*<\/div><div class="diffkit-content">([^<]*)</g
      ),
    ].map((m) => m[1]!);

  it('carry the new text in newContent and the split view shows it in the new column', () => {
    const ws = createDiff('    a\nb\n', 'a\nc\n', { ignoreWhitespace: true });
    expect(ws.hunks[0]!.changes[0]).toMatchObject({
      type: 'normal',
      content: '    a',
      newContent: 'a',
    });
    expect(rightColumn(ws.toHTML({ mode: 'split' }))).toEqual(['a']);
    expect(ws.toHTML({ mode: 'split' })).toContain(
      'diffkit-left diffkit-normal"><div class="diffkit-gutter">1</div><div class="diffkit-content">    a<'
    );

    const ic = createDiff('Hello\nb\n', 'hello\nc\n', { ignoreCase: true });
    expect(rightColumn(ic.toHTML({ mode: 'split' }))).toEqual(['hello']);
    expect(
      createDiff(' x \ny\n', 'x\nz\n', { trimLines: true }).hunks[0]!.changes[0]!.newContent
    ).toBe('x');
  });

  it('do not get newContent when both texts are the same', () => {
    expect('newContent' in createDiff('a\nb\n', 'a\nc\n').hunks[0]!.changes[0]!).toBe(false);
    expect(
      createDiff('x\r\ny\n', 'x\nz\n', { ignoreLineEndings: true }).hunks[0]!.changes[0]!.newContent
    ).toBeUndefined();
  });

  it('reverseDiff swaps the old and new text', () => {
    const ws = createDiff('    a\nb\n', 'a\nc\n', { ignoreWhitespace: true });
    const reversed = reverseDiff({ hunks: ws.hunks, stats: ws.stats });
    expect(reversed.hunks[0]!.changes[0]).toMatchObject({ content: 'a', newContent: '    a' });
    expect(applyDiff('a\nc\n', reversed)).toBe('a\nb\n');
  });
});
