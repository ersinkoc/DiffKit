/**
 * Shared helpers for building diff operation lists.
 */

import type { DiffOperation } from '../types.js';

/**
 * Merge consecutive operations of the same type in linear time.
 * Input operations are not mutated.
 */
export function mergeOperations(operations: DiffOperation[]): DiffOperation[] {
  const merged: DiffOperation[] = [];
  // Operations in `merged` whose `lines` array we own (copied) and may append to
  let owned: DiffOperation | null = null;

  for (const op of operations) {
    const last = merged[merged.length - 1];
    if (
      last &&
      op.type === last.type &&
      op.oldStart === last.oldEnd &&
      op.newStart === last.newEnd
    ) {
      if (owned !== last) {
        owned = { ...last, lines: last.lines.slice() };
        merged[merged.length - 1] = owned;
      }
      for (const line of op.lines) {
        owned.lines.push(line);
      }
      owned.oldEnd = op.oldEnd;
      owned.newEnd = op.newEnd;
    } else {
      merged.push(op);
    }
  }

  return merged;
}

/**
 * Append operations shifted by the given offsets (no spread: safe for huge lists).
 */
export function pushShifted(
  target: DiffOperation[],
  operations: DiffOperation[],
  oldOffset: number,
  newOffset: number
): void {
  for (const op of operations) {
    target.push(
      oldOffset === 0 && newOffset === 0
        ? op
        : {
            ...op,
            oldStart: op.oldStart + oldOffset,
            oldEnd: op.oldEnd + oldOffset,
            newStart: op.newStart + newOffset,
            newEnd: op.newEnd + newOffset,
          }
    );
  }
}
