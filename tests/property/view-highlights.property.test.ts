/**
 * Property test: the inline and split HTML views highlight exactly what the
 * core word/char diff (`diffWords`, which also fills `Change.segments`) reports.
 */
import { describe, it, expect } from 'vitest';
import { createDiff } from '../../src/core/diff-engine.js';
import { diffWords, type DiffSegment } from '../../src/core/word-diff.js';
import { createHTMLRenderer } from '../../src/renderers/html/index.js';
import type { GranularityType } from '../../src/core/types.js';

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

const WORDS = ['a', 'b', 'foo', 'Bar', '<x>', '&', '"q"', "it's", '😀', '😁', 'é', '  ', '\t'];

const unescape = (s: string): string =>
  s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&');

type Run = { text: string; type: string };

function merge(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = out[out.length - 1];
    if (last && last.type === run.type) last.text += run.text;
    else out.push({ ...run });
  }
  return out;
}

/** Highlighted HTML content -> runs; `classes` maps a highlight class to its run type */
function parseRuns(html: string, classes: Record<string, string>): Run[] {
  const runs: Run[] = [];
  for (const m of html.matchAll(/<(del|ins|span) class="([^"]+)">(.*?)<\/\1>|([^<]+)/g)) {
    runs.push(
      m[4] !== undefined
        ? { type: 'equal', text: unescape(m[4]) }
        : { type: classes[m[2]!]!, text: unescape(m[3]!) }
    );
  }
  return merge(runs);
}

const contentOf = (html: string, re: RegExp): string => re.exec(html)![1]!;

describe('HTML view highlights match the core word diff (property)', () => {
  it('split and inline views agree with diffWords and Change.segments', () => {
    const rand = prng(11);
    const line = (): string => {
      const n = 1 + Math.floor(rand() * 6);
      let s = '';
      for (let i = 0; i < n; i++)
        s += WORDS[Math.floor(rand() * WORDS.length)]! + (rand() < 0.7 ? ' ' : '');
      return s.trim() || 'z';
    };

    let checked = 0;
    for (let i = 0; i < 600; i++) {
      const a = line();
      const b = rand() < 0.5 ? line() : a.replace(/\S+/, 'CHG');
      if (a === b) continue;
      const granularity: GranularityType = i % 2 ? 'char' : 'word';
      const result = createDiff(a + '\n', b + '\n', { granularity });
      const expected = diffWords(a, b, { granularity });
      const del = result.hunks[0]!.changes[0]!;
      if (del.segments) {
        expect(del.segments).toEqual(expected.oldSegments);
      }

      const split = createHTMLRenderer({ mode: 'split' }).renderWithWordDiff(result);
      const left = contentOf(
        split,
        /diffkit-left diffkit-delete"><div class="diffkit-gutter">\d*<\/div><div class="diffkit-content">(.*?)<\/div><\/div>/
      );
      const right = contentOf(
        split,
        /diffkit-right diffkit-add"><div class="diffkit-gutter">\d*<\/div><div class="diffkit-content">(.*?)<\/div><\/div>/
      );
      expect(parseRuns(left, { 'diffkit-highlight-delete': 'delete' })).toEqual(
        merge(expected.oldSegments)
      );
      expect(parseRuns(right, { 'diffkit-highlight-add': 'insert' })).toEqual(
        merge(expected.newSegments)
      );

      // Inline views show one line: its old reading (unchanged + deleted) and
      // new reading (unchanged + inserted) must match the two segment lists
      const renderer = createHTMLRenderer({ mode: 'inline' });
      const inline =
        granularity === 'char' ? renderer.renderWithWordDiff(result) : renderer.render(result);
      const runs = parseRuns(
        contentOf(
          inline,
          /diffkit-modified">.*?<div class="diffkit-content[^"]*">(.*?)<\/div><\/div>/
        ),
        { 'diffkit-deleted': 'delete', 'diffkit-added': 'insert' }
      );
      const asRuns = (segments: DiffSegment[]): Run[] => merge(segments);
      expect(merge(runs.filter((r) => r.type !== 'insert'))).toEqual(asRuns(expected.oldSegments));
      expect(merge(runs.filter((r) => r.type !== 'delete'))).toEqual(asRuns(expected.newSegments));
      checked++;
    }
    expect(checked).toBeGreaterThan(400);
  });
});
