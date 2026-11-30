/**
 * Histogram Diff Algorithm
 * Optimized for large files with many repeated lines
 * Uses occurrence counting to find optimal split points
 */

import type { DiffAlgorithm, DiffOperation } from '../types.js';
import { myersAlgorithm } from './myers.js';
import { mergeOperations, pushShifted } from './operations.js';

/** Lines occurring more often than this in total are never used as split points */
const MAX_OCCURRENCES = 64;

/**
 * Histogram diff algorithm implementation
 */
export const histogramAlgorithm: DiffAlgorithm = {
  name: 'histogram',

  diff(oldLines: string[], newLines: string[]): DiffOperation[] {
    return histogramDiff(oldLines, newLines, 0, oldLines.length, 0, newLines.length);
  },
};

/**
 * Recursive histogram diff implementation
 */
function histogramDiff(
  oldLines: string[],
  newLines: string[],
  oldStart: number,
  oldEnd: number,
  newStart: number,
  newEnd: number,
  depth: number = 0
): DiffOperation[] {
  // Limit recursion depth to prevent stack overflow
  const maxDepth = 64;

  // Handle empty ranges
  if (oldStart >= oldEnd && newStart >= newEnd) {
    return [];
  }

  if (oldStart >= oldEnd) {
    return [
      {
        type: 'insert',
        oldStart,
        oldEnd: oldStart,
        newStart,
        newEnd,
        lines: newLines.slice(newStart, newEnd),
      },
    ];
  }

  if (newStart >= newEnd) {
    return [
      {
        type: 'delete',
        oldStart,
        oldEnd,
        newStart,
        newEnd: newStart,
        lines: oldLines.slice(oldStart, oldEnd),
      },
    ];
  }

  // Skip common prefix
  let commonPrefixLen = 0;
  while (
    oldStart + commonPrefixLen < oldEnd &&
    newStart + commonPrefixLen < newEnd &&
    oldLines[oldStart + commonPrefixLen] === newLines[newStart + commonPrefixLen]
  ) {
    commonPrefixLen++;
  }

  // Skip common suffix
  let commonSuffixLen = 0;
  while (
    oldStart + commonPrefixLen < oldEnd - commonSuffixLen &&
    newStart + commonPrefixLen < newEnd - commonSuffixLen &&
    oldLines[oldEnd - 1 - commonSuffixLen] === newLines[newEnd - 1 - commonSuffixLen]
  ) {
    commonSuffixLen++;
  }

  const operations: DiffOperation[] = [];

  // Add common prefix
  if (commonPrefixLen > 0) {
    operations.push({
      type: 'equal',
      oldStart,
      oldEnd: oldStart + commonPrefixLen,
      newStart,
      newEnd: newStart + commonPrefixLen,
      lines: oldLines.slice(oldStart, oldStart + commonPrefixLen),
    });
  }

  // Adjust ranges
  const midOldStart = oldStart + commonPrefixLen;
  const midOldEnd = oldEnd - commonSuffixLen;
  const midNewStart = newStart + commonPrefixLen;
  const midNewEnd = newEnd - commonSuffixLen;

  // Process middle part
  if (midOldStart < midOldEnd || midNewStart < midNewEnd) {
    if (depth >= maxDepth) {
      // Fall back to Myers at max depth
      const oldRange = oldLines.slice(midOldStart, midOldEnd);
      const newRange = newLines.slice(midNewStart, midNewEnd);
      const myersOps = myersAlgorithm.diff(oldRange, newRange);

      pushShifted(operations, myersOps, midOldStart, midNewStart);
    } else {
      const midOps = histogramDiffMiddle(
        oldLines,
        newLines,
        midOldStart,
        midOldEnd,
        midNewStart,
        midNewEnd,
        depth
      );
      pushShifted(operations, midOps, 0, 0);
    }
  }

  // Add common suffix
  if (commonSuffixLen > 0) {
    operations.push({
      type: 'equal',
      oldStart: oldEnd - commonSuffixLen,
      oldEnd,
      newStart: newEnd - commonSuffixLen,
      newEnd,
      lines: oldLines.slice(oldEnd - commonSuffixLen, oldEnd),
    });
  }

  return mergeOperations(operations);
}

/**
 * Process middle part using histogram approach
 */
function histogramDiffMiddle(
  oldLines: string[],
  newLines: string[],
  oldStart: number,
  oldEnd: number,
  newStart: number,
  newEnd: number,
  depth: number
): DiffOperation[] {
  const oldRange = oldLines.slice(oldStart, oldEnd);
  const newRange = newLines.slice(newStart, newEnd);

  // Find the split point: the line occurring on both sides with the lowest
  // total occurrence count (at most 64). Ties are broken by picking the
  // occurrence closest to the middle of the range, which keeps the recursion
  // shallow (and the total work near-linear) for long runs of unique lines.
  const oldStats = new Map<string, { count: number; first: number }>();
  for (let i = 0; i < oldRange.length; i++) {
    const line = oldRange[i]!;
    const entry = oldStats.get(line);
    if (entry) entry.count++;
    else oldStats.set(line, { count: 1, first: i });
  }
  const newStats = new Map<string, { count: number; first: number }>();
  for (let i = 0; i < newRange.length; i++) {
    const line = newRange[i]!;
    const entry = newStats.get(line);
    if (entry) entry.count++;
    else newStats.set(line, { count: 1, first: i });
  }

  const middle = oldRange.length / 2;
  let bestLine: string | null = null;
  let bestOldIdx = -1;
  let bestNewIdx = -1;
  let bestScore = Infinity;
  let bestDistance = Infinity;

  for (const [line, oldEntry] of oldStats) {
    const newEntry = newStats.get(line);
    if (!newEntry) continue;
    const score = oldEntry.count + newEntry.count;
    if (score > MAX_OCCURRENCES) continue;
    const distance = Math.abs(oldEntry.first - middle);
    if (score < bestScore || (score === bestScore && distance < bestDistance)) {
      bestLine = line;
      bestOldIdx = oldEntry.first;
      bestNewIdx = newEntry.first;
      bestScore = score;
      bestDistance = distance;
    }
  }

  if (bestLine === null || bestOldIdx === -1 || bestNewIdx === -1) {
    // No good split point, use Myers
    const myersOps = myersAlgorithm.diff(oldRange, newRange);
    const shifted: DiffOperation[] = [];
    pushShifted(shifted, myersOps, oldStart, newStart);
    return shifted;
  }

  // Split and recurse
  const operations: DiffOperation[] = [];

  // Before the split
  if (bestOldIdx > 0 || bestNewIdx > 0) {
    const beforeOps = histogramDiff(
      oldRange,
      newRange,
      0,
      bestOldIdx,
      0,
      bestNewIdx,
      depth + 1
    );

    pushShifted(operations, beforeOps, oldStart, newStart);
  }

  // The split line itself
  operations.push({
    type: 'equal',
    oldStart: oldStart + bestOldIdx,
    oldEnd: oldStart + bestOldIdx + 1,
    newStart: newStart + bestNewIdx,
    newEnd: newStart + bestNewIdx + 1,
    lines: [bestLine],
  });

  // After the split
  if (bestOldIdx + 1 < oldRange.length || bestNewIdx + 1 < newRange.length) {
    const afterOps = histogramDiff(
      oldRange,
      newRange,
      bestOldIdx + 1,
      oldRange.length,
      bestNewIdx + 1,
      newRange.length,
      depth + 1
    );

    pushShifted(operations, afterOps, oldStart, newStart);
  }

  return operations;
}

export default histogramAlgorithm;
