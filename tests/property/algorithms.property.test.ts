/**
 * Property tests for the diff algorithms against a reference LCS.
 */
import { describe, it, expect } from 'vitest';
import { myersAlgorithm } from '../../src/core/algorithms/myers.js';
import { patienceAlgorithm } from '../../src/core/algorithms/patience.js';
import { histogramAlgorithm } from '../../src/core/algorithms/histogram.js';
import type { DiffAlgorithm, DiffOperation } from '../../src/core/types.js';

/** Small deterministic PRNG (mulberry32) */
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

function randomLines(rand: () => number, maxLen: number, alphabet: string[]): string[] {
  const len = Math.floor(rand() * (maxLen + 1));
  return Array.from({ length: len }, () => alphabet[Math.floor(rand() * alphabet.length)]!);
}

/** Reference LCS length by dynamic programming */
function lcsLength(a: string[], b: string[]): number {
  const prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let diag = 0;
    for (let j = 1; j <= b.length; j++) {
      const up = prev[j]!;
      prev[j] = a[i - 1] === b[j - 1] ? diag + 1 : Math.max(prev[j]!, prev[j - 1]!);
      diag = up;
    }
  }
  return prev[b.length]!;
}

/** Checks that the operations form a valid edit script from a to b. */
function assertValidScript(ops: DiffOperation[], a: string[], b: string[]): number {
  let x = 0;
  let y = 0;
  let equal = 0;
  for (const op of ops) {
    expect(op.oldStart).toBe(x);
    expect(op.newStart).toBe(y);
    switch (op.type) {
      case 'equal':
        expect(op.oldEnd - op.oldStart).toBe(op.lines.length);
        expect(op.newEnd - op.newStart).toBe(op.lines.length);
        expect(a.slice(op.oldStart, op.oldEnd)).toEqual(op.lines);
        expect(b.slice(op.newStart, op.newEnd)).toEqual(op.lines);
        equal += op.lines.length;
        break;
      case 'delete':
        expect(op.newEnd).toBe(op.newStart);
        expect(a.slice(op.oldStart, op.oldEnd)).toEqual(op.lines);
        break;
      case 'insert':
        expect(op.oldEnd).toBe(op.oldStart);
        expect(b.slice(op.newStart, op.newEnd)).toEqual(op.lines);
        break;
    }
    expect(op.lines.length).toBeGreaterThan(0);
    x = op.oldEnd;
    y = op.newEnd;
  }
  expect(x).toBe(a.length);
  expect(y).toBe(b.length);
  return equal;
}

const algorithms: DiffAlgorithm[] = [myersAlgorithm, patienceAlgorithm, histogramAlgorithm];

describe('diff algorithms: property tests', () => {
  for (const algorithm of algorithms) {
    it(`${algorithm.name} produces a valid edit script for random inputs`, () => {
      const rand = prng(1234);
      for (let i = 0; i < 1500; i++) {
        const alphabet =
          i % 3 === 0
            ? ['a', 'b']
            : i % 3 === 1
              ? ['a', 'b', 'c', 'd']
              : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
        const a = randomLines(rand, 14, alphabet);
        const b = rand() < 0.2 ? a.slice() : randomLines(rand, 14, alphabet);
        const ops = algorithm.diff(a, b);
        const equal = assertValidScript(ops, a, b);
        if (algorithm.name === 'myers') {
          // Myers is minimal: the kept lines form a longest common subsequence
          expect(equal).toBe(lcsLength(a, b));
        }
      }
    });

    it(`${algorithm.name} handles empty and identical inputs`, () => {
      expect(algorithm.diff([], [])).toEqual([]);
      assertValidScript(algorithm.diff([], ['a']), [], ['a']);
      assertValidScript(algorithm.diff(['a'], []), ['a'], []);
      const same = ['x', 'y', 'x'];
      const ops = algorithm.diff(same, same.slice());
      expect(ops).toHaveLength(1);
      expect(ops[0]!.type).toBe('equal');
    });

    it(`${algorithm.name} compares unicode lines (surrogate pairs) exactly`, () => {
      const a = ['😀', 'é', 'ä', '𝒳'];
      const b = ['😁', 'é', 'ä', '𝒳'];
      const ops = algorithm.diff(a, b);
      const equal = assertValidScript(ops, a, b);
      expect(equal).toBe(2);
    });
  }

  it('myers stays linear in memory and fast on large, fully rewritten input', () => {
    // 20k vs 20k lines with nothing in common: the old trace-based implementation
    // needed O(D * (N + M)) memory (several GB) and crashed with "heap out of memory".
    const n = 20000;
    const a = Array.from({ length: n }, (_, i) => `old ${i}`);
    const b = Array.from({ length: n }, (_, i) => `new ${i}`);
    const start = performance.now();
    for (const algorithm of algorithms) {
      const ops = algorithm.diff(a, b);
      expect(ops.map((op) => op.type)).toEqual(['delete', 'insert']);
    }
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('myers handles large inputs with scattered edits quickly', () => {
    const rand = prng(99);
    const n = 20000;
    const a = Array.from({ length: n }, (_, i) => `line ${i % 500}`);
    const b = a.map((line) => (rand() < 0.05 ? `${line} changed` : line));
    const start = performance.now();
    for (const algorithm of algorithms) {
      const ops = algorithm.diff(a, b);
      assertValidScript(ops, a, b);
    }
    expect(performance.now() - start).toBeLessThan(5000);
  });

  it('myers worst case with a tiny alphabet stays within bounds', () => {
    // Highly dissimilar input sharing elements: O((N+M)·D) time, O(N+M) memory.
    const rand = prng(7);
    const n = 3000;
    const a = Array.from({ length: n }, () => (rand() < 0.5 ? 'a' : 'b'));
    const b = Array.from({ length: n }, () => (rand() < 0.5 ? 'a' : 'b'));
    const start = performance.now();
    const ops = myersAlgorithm.diff(a, b);
    const equal = assertValidScript(ops, a, b);
    expect(equal).toBeGreaterThan(n / 2);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});
