/**
 * Myers Diff Algorithm
 * Classic O(ND) diff algorithm that produces a minimal edit script.
 * Reference: "An O(ND) Difference Algorithm and Its Variations" by Eugene W. Myers
 *
 * This implementation uses the linear-space refinement from the same paper
 * (divide and conquer on the "middle snake"), so memory use is O(N + M)
 * instead of O(D * (N + M)). Time is O((N + M) * D) where D is the size of the
 * minimal edit script, measured after lines that do not occur on the other side
 * at all have been set aside. Inputs that share no line are answered in O(N + M).
 * The worst case is many changes among lines that do repeat across both sides
 * (e.g. 10k random lines drawn from a handful of distinct values), which costs
 * on the order of a second; memory stays linear either way.
 */

import type { DiffAlgorithm, DiffOperation } from '../types.js';

/**
 * Myers diff algorithm implementation
 */
export const myersAlgorithm: DiffAlgorithm = {
  name: 'myers',

  diff(oldLines: string[], newLines: string[]): DiffOperation[] {
    return myersDiff(oldLines, newLines);
  },
};

/**
 * Remaining search work of a budgeted diff (see {@link myersDiffWithinBudget})
 * @internal
 */
export interface Budget {
  left: number;
}

class BudgetExceeded extends Error {}

/**
 * Myers diff that gives up once the search has examined about `maxWork`
 * diagonals in total, returning null instead of a result. Used where a
 * minimal diff is a nicety (intra-line highlighting) and must stay cheap on
 * long, heavily rewritten input. A {@link Budget} object can be shared by
 * several calls; it is decremented by the work each one does.
 * @internal
 */
export function myersDiffWithinBudget(
  oldLines: string[],
  newLines: string[],
  maxWork: number | Budget
): DiffOperation[] | null {
  try {
    return myersDiff(oldLines, newLines, typeof maxWork === 'number' ? { left: maxWork } : maxWork);
  } catch (error) {
    if (error instanceof BudgetExceeded) return null;
    throw error;
  }
}

function myersDiff(oldLines: string[], newLines: string[], budget?: Budget): DiffOperation[] {
  const oldLen = oldLines.length;
  const newLen = newLines.length;

  if (oldLen === 0 && newLen === 0) {
    return [];
  }

  // Lines that never occur on the other side can never be part of a common
  // subsequence. Dropping them first keeps the result exactly minimal while
  // shrinking D dramatically for typical "many lines rewritten" inputs.
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const oldIdx: number[] = [];
  const newIdx: number[] = [];
  for (let i = 0; i < oldLen; i++) {
    if (newSet.has(oldLines[i]!)) oldIdx.push(i);
  }
  for (let j = 0; j < newLen; j++) {
    if (oldSet.has(newLines[j]!)) newIdx.push(j);
  }
  const a = oldIdx.length === oldLen ? oldLines : oldIdx.map((i) => oldLines[i]!);
  const b = newIdx.length === newLen ? newLines : newIdx.map((j) => newLines[j]!);

  // Matched index pairs (old index, new index) of a longest common subsequence,
  // stored flat: [x0, y0, x1, y1, ...] in increasing order.
  const matches: number[] = [];
  collectMatches(a, b, 0, a.length, 0, b.length, matches, budget);
  for (let k = 0; k < matches.length; k += 2) {
    matches[k] = oldIdx[matches[k]!]!;
    matches[k + 1] = newIdx[matches[k + 1]!]!;
  }

  return matchesToOperations(oldLines, newLines, matches);
}

/**
 * Recursively collect LCS matches for a[aLo..aHi) and b[bLo..bHi).
 */
function collectMatches(
  a: string[],
  b: string[],
  aLo: number,
  aHi: number,
  bLo: number,
  bHi: number,
  out: number[],
  budget?: Budget
): void {
  // Common prefix
  while (aLo < aHi && bLo < bHi && a[aLo] === b[bLo]) {
    out.push(aLo, bLo);
    aLo++;
    bLo++;
  }

  // Common suffix (emitted after the middle part)
  let suffix = 0;
  while (aLo < aHi - suffix && bLo < bHi - suffix && a[aHi - 1 - suffix] === b[bHi - 1 - suffix]) {
    suffix++;
  }
  const midAHi = aHi - suffix;
  const midBHi = bHi - suffix;

  if (aLo < midAHi && bLo < midBHi && haveCommonElement(a, b, aLo, midAHi, bLo, midBHi)) {
    const snake = middleSnake(a, b, aLo, midAHi, bLo, midBHi, budget);
    const x = aLo + snake.x;
    const y = bLo + snake.y;
    const u = aLo + snake.u;
    const v = bLo + snake.v;

    if ((x === aLo && y === bLo && u === midAHi && v === midBHi) || snake.d <= 0) {
      // Defensive: cannot happen once prefix and suffix are stripped, but never
      // recurse on an unchanged problem.
    } else {
      collectMatches(a, b, aLo, x, bLo, y, out, budget);
      for (let i = 0; i < u - x; i++) {
        out.push(x + i, y + i);
      }
      collectMatches(a, b, u, midAHi, v, midBHi, out, budget);
    }
  }

  for (let i = 0; i < suffix; i++) {
    out.push(midAHi + i, midBHi + i);
  }
}

/**
 * Fast check whether the two ranges share at least one element. When they do
 * not, the minimal edit script is "delete everything, insert everything" and
 * the O(ND) search (D = N + M) can be skipped entirely.
 */
function haveCommonElement(
  a: string[],
  b: string[],
  aLo: number,
  aHi: number,
  bLo: number,
  bHi: number
): boolean {
  // For tiny ranges a nested scan is cheaper than building a Set.
  if ((aHi - aLo) * (bHi - bLo) <= 64) {
    for (let i = aLo; i < aHi; i++) {
      for (let j = bLo; j < bHi; j++) {
        if (a[i] === b[j]) return true;
      }
    }
    return false;
  }
  const seen = new Set<string>();
  for (let i = aLo; i < aHi; i++) {
    seen.add(a[i]!);
  }
  for (let j = bLo; j < bHi; j++) {
    if (seen.has(b[j]!)) return true;
  }
  return false;
}

interface Snake {
  /** Start of the middle snake, relative to the range start */
  x: number;
  y: number;
  /** End of the middle snake, relative to the range start */
  u: number;
  v: number;
  /** Edit distance of the whole range */
  d: number;
}

/**
 * Find the middle snake of an optimal path (Myers 1986, section 4b).
 * Coordinates in the result are relative to aLo / bLo.
 */
function middleSnake(
  a: string[],
  b: string[],
  aLo: number,
  aHi: number,
  bLo: number,
  bHi: number,
  budget?: Budget
): Snake {
  const n = aHi - aLo;
  const m = bHi - bLo;
  const delta = n - m;
  const odd = (delta & 1) !== 0;
  const max = Math.ceil((n + m) / 2);
  const offset = max + 1;
  const size = 2 * max + 3;

  // vf[k]: furthest x on forward diagonal k (k = x - y)
  // vb[k]: furthest x' on reverse diagonal k (reverse coords x' = n - x, y' = m - y)
  const vf = new Int32Array(size);
  const vb = new Int32Array(size);

  for (let d = 0; d <= max; d++) {
    if (budget && (budget.left -= 2 * d + 1) < 0) {
      throw new BudgetExceeded();
    }

    // Forward search
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && vf[offset + k - 1]! < vf[offset + k + 1]!)) {
        x = vf[offset + k + 1]!;
      } else {
        x = vf[offset + k - 1]! + 1;
      }
      let y = x - k;
      const x0 = x;
      const y0 = y;
      while (x < n && y < m && a[aLo + x] === b[bLo + y]) {
        x++;
        y++;
      }
      vf[offset + k] = x;

      if (odd) {
        const kr = delta - k;
        if (kr >= -(d - 1) && kr <= d - 1 && x + vb[offset + kr]! >= n) {
          return { x: x0, y: y0, u: x, v: y, d: 2 * d - 1 };
        }
      }
    }

    // Reverse search
    for (let k = -d; k <= d; k += 2) {
      let x: number;
      if (k === -d || (k !== d && vb[offset + k - 1]! < vb[offset + k + 1]!)) {
        x = vb[offset + k + 1]!;
      } else {
        x = vb[offset + k - 1]! + 1;
      }
      let y = x - k;
      const x0 = x;
      const y0 = y;
      while (x < n && y < m && a[aHi - 1 - x] === b[bHi - 1 - y]) {
        x++;
        y++;
      }
      vb[offset + k] = x;

      if (!odd) {
        const kf = delta - k;
        if (kf >= -d && kf <= d && x + vf[offset + kf]! >= n) {
          // Convert the reverse snake to forward coordinates
          return { x: n - x, y: m - y, u: n - x0, v: m - y0, d: 2 * d };
        }
      }
    }
  }

  // Unreachable: forward and reverse searches always meet within ceil((n+m)/2) steps
  return { x: 0, y: 0, u: 0, v: 0, d: -1 };
}

/**
 * Turn the matched pairs into grouped operations. Within each change region
 * deletions are emitted before insertions.
 */
function matchesToOperations(
  oldLines: string[],
  newLines: string[],
  matches: number[]
): DiffOperation[] {
  const operations: DiffOperation[] = [];
  let x = 0;
  let y = 0;
  let i = 0;
  const total = matches.length;

  const emitChanges = (toX: number, toY: number): void => {
    if (toX > x) {
      operations.push({
        type: 'delete',
        oldStart: x,
        oldEnd: toX,
        newStart: y,
        newEnd: y,
        lines: oldLines.slice(x, toX),
      });
    }
    if (toY > y) {
      operations.push({
        type: 'insert',
        oldStart: toX,
        oldEnd: toX,
        newStart: y,
        newEnd: toY,
        lines: newLines.slice(y, toY),
      });
    }
    x = toX;
    y = toY;
  };

  while (i < total) {
    const mx = matches[i]!;
    const my = matches[i + 1]!;
    emitChanges(mx, my);

    // Extend the run of consecutive matches
    let run = 1;
    while (
      i + 2 * run < total &&
      matches[i + 2 * run] === mx + run &&
      matches[i + 2 * run + 1] === my + run
    ) {
      run++;
    }

    operations.push({
      type: 'equal',
      oldStart: mx,
      oldEnd: mx + run,
      newStart: my,
      newEnd: my + run,
      lines: oldLines.slice(mx, mx + run),
    });
    x = mx + run;
    y = my + run;
    i += 2 * run;
  }

  emitChanges(oldLines.length, newLines.length);
  return operations;
}

export default myersAlgorithm;
