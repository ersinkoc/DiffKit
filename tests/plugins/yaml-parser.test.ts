/**
 * Simplified YAML parser and YAML change formatting.
 */

import { parseYaml, diffYaml, formatYamlChanges } from '../../src/plugins/semantic/index.js';
import type { JsonDiffResult } from '../../src/plugins/semantic/index.js';

describe('parseYaml scalars', () => {
  it('parses null, boolean, number, quoted, inline and plain values', () => {
    const yaml = [
      'a: ~',
      'b: Null',
      'c: NULL',
      'd: null',
      'e:',
      'f: yes',
      'g: No',
      'h: TRUE',
      'i: -12',
      'j: 1.5',
      'k: 1e3',
      'l: "q: x"',
      "m: 's'",
      'n: [1, two, true]',
      'o: []',
      'p: {x: 1, y: b, bad}',
      'q: {}',
      'r: plain text',
    ].join('\n');

    expect(parseYaml(yaml)).toEqual({
      a: null,
      b: null,
      c: null,
      d: null,
      e: null,
      f: true,
      g: false,
      h: true,
      i: -12,
      j: 1.5,
      k: 1000,
      l: 'q: x',
      m: 's',
      n: [1, 'two', true],
      o: [],
      p: { x: 1, y: 'b' },
      q: {},
      r: 'plain text',
    });
  });

  it('parses a bare scalar document', () => {
    expect(parseYaml('justascalar')).toBe('justascalar');
  });

  it('returns null for empty or comment-only documents', () => {
    expect(parseYaml('')).toBeNull();
    expect(parseYaml('# only comment\n\n')).toBeNull();
  });
});

describe('parseYaml collections', () => {
  it('parses a top-level sequence of scalars, skipping blank lines and comments', () => {
    expect(parseYaml('- 1\n- two\n\n# c\n- [a]')).toEqual([1, 'two', ['a']]);
  });

  it('parses sequence items that are mappings with continuation lines', () => {
    expect(parseYaml('- name: a\n  value: 1\n- name: b\n\n  # comment\n  value: 2\n- plain')).toEqual([
      { name: 'a', value: 1 },
      { name: 'b', value: 2 },
      'plain',
    ]);
  });

  it('parses nested sequences and mappings under keys', () => {
    expect(parseYaml('list:\n  - a\n  - b\nobj:\n  inner:\n    deep: 1\nlast:')).toEqual({
      list: ['a', 'b'],
      obj: { inner: { deep: 1 } },
      last: null,
    });
  });

  it('skips over-indented stray lines inside a mapping', () => {
    expect(parseYaml('a: 1\n    stray: 2\nb: 2')).toEqual({ a: 1, b: 2 });
  });

  it('stops a mapping at a line that is not a key-value pair', () => {
    expect(parseYaml('a: 1\nnot a pair\nb: 2')).toEqual({ a: 1 });
  });

  it('stops a sequence at a line that is not a sequence item', () => {
    expect(parseYaml('- a\nkey: v')).toEqual(['a']);
  });
});

describe('formatYamlChanges', () => {
  it('formats every change type', () => {
    const result = diffYaml(
      'a: 1\nb: x\nc: [1, 2]\nd: 1\ne: "a: b"\nl: [x, y]',
      'a: 2\nc: {k: 1}\nd: null\nf: "multi"\ng: true\ne: "c#d"\nl: [y, x]',
      { detectMoves: true }
    );

    expect(formatYamlChanges(result).split('\n')).toEqual([
      '- b: x',
      '+ f: multi',
      '+ g: true',
      '~ a: 1 → 2',
      '! c: type changed from array to object',
      '! d: type changed from number to null',
      '~ e: "a: b" → "c#d"',
      '↔ l[0]: moved from index 0 to 1',
      '↔ l[1]: moved from index 1 to 0',
    ]);
  });

  it('formats undefined, null, multi-line strings and objects', () => {
    const result: JsonDiffResult = {
      isEqual: false,
      changes: [
        { path: 'u', type: 'modify', oldValue: undefined, newValue: null },
        { path: 's', type: 'add', newValue: 'line 1\nsay "hi"' },
        { path: 'o', type: 'delete', oldValue: { k: [1] } },
      ],
      stats: { additions: 1, deletions: 1, modifications: 1, typeChanges: 0, moves: 0 },
    };

    expect(formatYamlChanges(result)).toBe(
      ['~ u: ~ → null', '+ s: "line 1\nsay \\"hi\\""', '- o: {"k":[1]}'].join('\n')
    );
  });

  it('reports equal documents', () => {
    expect(formatYamlChanges(diffYaml('a: 1', 'a: 1'))).toBe('No changes detected');
  });
});
