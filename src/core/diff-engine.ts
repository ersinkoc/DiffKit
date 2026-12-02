/**
 * Main DiffEngine class for DiffKit
 */

import type {
  DiffEngineOptions,
  DiffEngineInterface,
  DiffResult,
  DiffOptions,
  DiffPlugin,
  Hunk,
  DiffStats,
  DiffJSON,
  DiffOperation,
  DiffAlgorithm,
  AlgorithmType,
  GranularityType,
  Theme,
  HTMLRendererOptions,
  WhitespaceMode,
} from './types.js';
import { getAlgorithm } from './algorithms/index.js';
import { mergeOperations, pushShifted } from './algorithms/operations.js';
import { splitLinesWithEol } from './parser.js';
import { generateHunks, hunksToUnifiedString } from './hunk.js';
import { enhanceChangesWithWordDiff } from './word-diff.js';
import { renderToHTML } from '../renderers/html/index.js';
import { getTheme as getThemeByName } from '../themes/index.js';

/**
 * Default engine options
 */
const defaultOptions = {
  algorithm: 'myers' as const,
  granularity: 'line' as const,
  context: 3,
};

/**
 * Create a diff result object
 */
function createDiffResult(
  hunks: Hunk[],
  stats: DiffStats,
  oldContent: string,
  newContent: string,
  options: DiffOptions
): DiffResult {
  return {
    hunks,
    stats,
    oldContent,
    newContent,
    options,

    toJSON(): DiffJSON {
      return {
        hunks: this.hunks,
        stats: this.stats,
        options: this.options,
      };
    },

    toUnifiedString(oldFileName?: string, newFileName?: string): string {
      return hunksToUnifiedString(this.hunks, oldFileName, newFileName);
    },

    toHTML(renderOptions: HTMLRendererOptions = {}): string {
      return renderToHTML(this, renderOptions.mode ?? 'unified', renderOptions);
    },
  };
}

/**
 * Normalize line for comparison based on options
 */
function normalizeLine(
  line: string,
  options: {
    ignoreWhitespace?: boolean | WhitespaceMode;
    ignoreCase?: boolean;
    trimLines?: boolean;
  }
): string {
  let normalized = line;

  // Handle whitespace normalization
  if (options.ignoreWhitespace === true || options.ignoreWhitespace === 'ignore') {
    // Remove all whitespace
    normalized = normalized.replace(/\s+/g, '');
  } else if (options.ignoreWhitespace === 'leading') {
    normalized = normalized.replace(/^\s+/, '');
  } else if (options.ignoreWhitespace === 'trailing') {
    normalized = normalized.replace(/\s+$/, '');
  } else if (options.ignoreWhitespace === 'collapse') {
    // Collapse multiple whitespace to single space
    normalized = normalized.replace(/\s+/g, ' ');
  } else if (options.ignoreWhitespace === 'all') {
    // Remove all whitespace
    normalized = normalized.replace(/\s+/g, '');
  }

  // Handle trim (only if not already handled by whitespace options)
  if (options.trimLines && !options.ignoreWhitespace) {
    normalized = normalized.trim();
  }

  // Handle case insensitivity
  if (options.ignoreCase) {
    normalized = normalized.toLowerCase();
  }

  return normalized;
}

/**
 * Align two key sequences while ignoring blank lines: non-blank lines are
 * aligned first, then each gap between aligned lines is diffed on its own so
 * blank lines can still match each other. Returns operations over the full
 * sequences (so line numbers stay correct).
 */
function diffIgnoringBlankLines(
  algorithm: DiffAlgorithm,
  oldKeys: string[],
  newKeys: string[],
  isBlank: (key: string) => boolean
): DiffOperation[] {
  const oldIdx: number[] = [];
  const newIdx: number[] = [];
  oldKeys.forEach((key, i) => {
    if (!isBlank(key)) oldIdx.push(i);
  });
  newKeys.forEach((key, i) => {
    if (!isBlank(key)) newIdx.push(i);
  });

  const filteredOps = algorithm.diff(
    oldIdx.map((i) => oldKeys[i]!),
    newIdx.map((i) => newKeys[i]!)
  );

  const operations: DiffOperation[] = [];
  let x = 0;
  let y = 0;
  const flushGap = (toX: number, toY: number): void => {
    if (toX > x || toY > y) {
      pushShifted(operations, algorithm.diff(oldKeys.slice(x, toX), newKeys.slice(y, toY)), x, y);
    }
  };

  for (const op of filteredOps) {
    if (op.type !== 'equal') continue;
    for (let k = 0; k < op.oldEnd - op.oldStart; k++) {
      const ox = oldIdx[op.oldStart + k]!;
      const ny = newIdx[op.newStart + k]!;
      flushGap(ox, ny);
      operations.push({
        type: 'equal',
        oldStart: ox,
        oldEnd: ox + 1,
        newStart: ny,
        newEnd: ny + 1,
        lines: [oldKeys[ox]!],
      });
      x = ox + 1;
      y = ny + 1;
    }
  }
  flushGap(oldKeys.length, newKeys.length);

  return mergeOperations(operations);
}

/**
 * Main DiffEngine class
 */
export class DiffEngine implements DiffEngineInterface {
  private algorithm: AlgorithmType;
  private granularity: GranularityType;
  private context: number;
  private theme?: Theme | string;
  private plugins: DiffPlugin[] = [];
  private ignoreWhitespace?: boolean | WhitespaceMode;
  private ignoreCase?: boolean;
  private trimLines?: boolean;
  private ignoreBlankLines?: boolean;
  private ignoreLineEndings?: boolean;

  constructor(options: DiffEngineOptions = {}) {
    this.algorithm = options.algorithm ?? defaultOptions.algorithm;
    this.granularity = options.granularity ?? defaultOptions.granularity;
    this.context = options.context ?? defaultOptions.context;
    this.theme = options.theme;
    this.ignoreWhitespace = options.ignoreWhitespace;
    this.ignoreCase = options.ignoreCase;
    this.trimLines = options.trimLines;
    this.ignoreBlankLines = options.ignoreBlankLines;
    this.ignoreLineEndings = options.ignoreLineEndings;

    if (options.plugins) {
      for (const plugin of options.plugins) {
        this.use(plugin);
      }
    }
  }

  /**
   * Register a plugin
   */
  use(plugin: DiffPlugin): this {
    this.plugins.push(plugin);

    if (plugin.onInit) {
      plugin.onInit(this);
    }

    return this;
  }

  /**
   * Perform diff between two strings
   */
  diff(oldContent: string, newContent: string): DiffResult {
    if (typeof oldContent !== 'string' || typeof newContent !== 'string') {
      throw new TypeError('DiffEngine.diff expects two strings');
    }

    // Apply onBeforeDiff hooks
    let processedOld = oldContent;
    let processedNew = newContent;

    for (const plugin of this.plugins) {
      if (plugin.onBeforeDiff) {
        processedOld = plugin.onBeforeDiff(processedOld);
        processedNew = plugin.onBeforeDiff(processedNew);
      }
    }

    // Original lines (for display) and their terminators
    const oldSplit = splitLinesWithEol(processedOld);
    const newSplit = splitLinesWithEol(processedNew);
    const oldLines = oldSplit.lines;
    const newLines = newSplit.lines;

    // Comparison keys. The line terminator is part of the key (so CRLF vs LF
    // and a missing final newline are real differences, as in diff/git)
    // unless line endings, whitespace or surrounding blanks are being ignored.
    const normOptions = {
      ignoreWhitespace: this.ignoreWhitespace,
      ignoreCase: this.ignoreCase,
      trimLines: this.trimLines,
    };
    const eolMatters = !this.ignoreWhitespace && !this.trimLines && !this.ignoreLineEndings;
    const toKey = (line: string, eol: string): string =>
      eolMatters
        ? `${normalizeLine(line, normOptions)}\u0000${eol}`
        : normalizeLine(line, normOptions);
    const oldKeys = oldLines.map((line, i) => toKey(line, oldSplit.eols[i]!));
    const newKeys = newLines.map((line, i) => toKey(line, newSplit.eols[i]!));

    // Run diff algorithm on the comparison keys
    const algorithm = getAlgorithm(this.algorithm);
    if (!algorithm) {
      throw new Error(`Unknown diff algorithm: ${String(this.algorithm)}`);
    }
    const isBlank = (key: string): boolean => key.split('\u0000')[0]!.trim() === '';
    const operations = this.ignoreBlankLines
      ? diffIgnoringBlankLines(algorithm, oldKeys, newKeys, isBlank)
      : algorithm.diff(oldKeys, newKeys);

    // With ignoreBlankLines, change blocks made only of blank lines are ignored
    const isIgnorable = this.ignoreBlankLines
      ? (op: DiffOperation): boolean => op.type !== 'equal' && op.lines.every(isBlank)
      : undefined;

    // Hunks show the original lines, not the normalized keys
    const hunks = generateHunks(operations, oldLines, newLines, this.context, {
      oldEols: oldSplit.eols,
      newEols: newSplit.eols,
      isIgnorable,
    });

    if (this.granularity === 'word' || this.granularity === 'char') {
      const granularity = this.granularity;
      for (const hunk of hunks) {
        const enhanced = enhanceChangesWithWordDiff(hunk.changes, {
          granularity,
          ignoreCase: this.ignoreCase === true,
        });
        hunk.changes.forEach((change, index) => {
          const segments = enhanced[index]?.segments;
          if (segments) {
            change.segments = segments;
          }
        });
      }
    }

    // Calculate stats (ignored blank-line blocks are not counted)
    let additions = 0;
    let deletions = 0;
    for (const op of operations) {
      if (op.type === 'equal' || (isIgnorable && isIgnorable(op))) continue;
      if (op.type === 'insert') additions += op.lines.length;
      else deletions += op.lines.length;
    }
    const stats: DiffStats = {
      additions,
      deletions,
      changes: additions + deletions,
      oldLineCount: oldLines.length,
      newLineCount: newLines.length,
    };

    // Create result with options
    let result = createDiffResult(hunks, stats, oldContent, newContent, {
      algorithm: this.algorithm,
      granularity: this.granularity,
      context: this.context,
      ignoreWhitespace: Boolean(this.ignoreWhitespace),
      ignoreCase: this.ignoreCase,
    });

    // Apply onAfterDiff hooks
    for (const plugin of this.plugins) {
      if (plugin.onAfterDiff) {
        result = plugin.onAfterDiff(result);
      }
    }

    return result;
  }

  /**
   * Set the diff algorithm
   */
  setAlgorithm(algorithm: AlgorithmType): this {
    this.algorithm = algorithm;
    return this;
  }

  /**
   * Set the granularity
   */
  setGranularity(granularity: GranularityType): this {
    this.granularity = granularity;
    return this;
  }

  /**
   * Set the theme
   */
  setTheme(theme: Theme | string): this {
    this.theme = theme;
    return this;
  }

  /**
   * Get registered plugins
   */
  getPlugins(): DiffPlugin[] {
    return [...this.plugins];
  }

  /**
   * Get current theme
   */
  getTheme(): Theme | undefined {
    if (typeof this.theme === 'string') {
      return getThemeByName(this.theme);
    }
    return this.theme;
  }
}

/**
 * Extended options for createDiff that includes comparison options
 */
interface CreateDiffOptions {
  algorithm?: AlgorithmType;
  granularity?: GranularityType;
  context?: number;
  ignoreWhitespace?: boolean | WhitespaceMode;
  ignoreCase?: boolean;
  trimLines?: boolean;
  ignoreBlankLines?: boolean;
  ignoreLineEndings?: boolean;
}

/**
 * Factory function for creating diffs
 */
export function createDiff(
  oldContent: string,
  newContent: string,
  options?: CreateDiffOptions
): DiffResult {
  const engine = new DiffEngine({
    algorithm: options?.algorithm,
    granularity: options?.granularity,
    context: options?.context,
    ignoreWhitespace: options?.ignoreWhitespace,
    ignoreCase: options?.ignoreCase,
    trimLines: options?.trimLines,
    ignoreBlankLines: options?.ignoreBlankLines,
    ignoreLineEndings: options?.ignoreLineEndings,
  });

  return engine.diff(oldContent, newContent);
}

export default DiffEngine;
