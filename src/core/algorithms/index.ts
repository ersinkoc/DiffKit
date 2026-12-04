/**
 * Algorithm exports for DiffKit
 */

export { myersAlgorithm } from './myers.js';
export { patienceAlgorithm } from './patience.js';
export { histogramAlgorithm } from './histogram.js';
export {
  computeLCS,
  findUniqueLines,
  patienceLCS,
  countOccurrences,
  findLowOccurrenceLines,
} from './lcs.js';
export {
  detectMoves,
  detectMovesFromContent,
  annotateMoves,
  type MoveBlock,
  type MoveDetectionOptions,
  type EnhancedDiffOperation,
} from './move-detection.js';

import { myersAlgorithm } from './myers.js';
import { patienceAlgorithm } from './patience.js';
import { histogramAlgorithm } from './histogram.js';
import type { DiffAlgorithm, AlgorithmType } from '../types.js';

/**
 * Algorithm registry
 */
const algorithms: Record<AlgorithmType, DiffAlgorithm> = {
  myers: myersAlgorithm,
  patience: patienceAlgorithm,
  histogram: histogramAlgorithm,
};

/**
 * Get algorithm by name
 */
export function getAlgorithm(name: AlgorithmType): DiffAlgorithm {
  // Own names only: 'toString' or 'constructor' are not algorithms.
  return Object.prototype.hasOwnProperty.call(algorithms, name)
    ? algorithms[name]
    : (undefined as unknown as DiffAlgorithm);
}

/**
 * List all available algorithms
 */
export function listAlgorithms(): AlgorithmType[] {
  return Object.keys(algorithms) as AlgorithmType[];
}
