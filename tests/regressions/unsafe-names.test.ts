/**
 * Names taken from input are looked up as own properties only: an `__proto__`
 * HTML attribute is kept, a missing `constructor` attribute is not read from
 * Object.prototype, and `toString` is not a diff algorithm (1.4.3 got all three wrong).
 */
import { describe, it, expect } from 'vitest';
import { parseHTML, serializeHTML, diffDOM } from '../../src/plugins/html-dom/index.js';
import { DiffEngine, getAlgorithm } from '../../src/index.js';

const changes = (a: string, b: string): string[] =>
  diffDOM(parseHTML(a), parseHTML(b)).flatMap((d) =>
    (d.changes ?? []).map((c) => `${c.oldValue ?? '-'} -> ${c.newValue ?? '-'}`)
  );

describe('html-dom attribute names', () => {
  it('keeps an __proto__ attribute', () => {
    expect(serializeHTML(parseHTML('<div __proto__="x" id="a"></div>'))).toBe(
      '<div __proto__="x" id="a"></div>'
    );
    expect(changes('<div></div>', '<div __proto__="x"></div>')).toEqual(['- -> __proto__="x"']);
  });

  it('reports an added constructor attribute without an old value', () => {
    expect(changes('<div></div>', '<div constructor="x"></div>')).toEqual(['- -> constructor="x"']);
  });
});

describe('diff algorithm names', () => {
  it('rejects names of Object.prototype members', () => {
    for (const name of ['toString', 'constructor', '__proto__']) {
      expect(getAlgorithm(name as never)).toBeUndefined();
      expect(() => new DiffEngine({ algorithm: name as never }).diff('a', 'b')).toThrow(
        `Unknown diff algorithm: ${name}`
      );
    }
  });
});
