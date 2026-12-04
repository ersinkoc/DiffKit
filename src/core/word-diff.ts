/**
 * Word-level diff algorithm
 *
 * Provides fine-grained diff at the word or character level
 * to highlight exactly what changed within a line.
 */

import { myersDiffWithinBudget, type Budget } from './algorithms/myers.js';

/**
 * A segment of text with change information
 */
export interface DiffSegment {
  /** The text content */
  text: string;
  /** Type of change */
  type: 'equal' | 'insert' | 'delete';
}

/**
 * Result of word-level diff
 */
export interface WordDiffResult {
  /** Segments for the old line */
  oldSegments: DiffSegment[];
  /** Segments for the new line */
  newSegments: DiffSegment[];
  /** Whether the lines have any differences */
  hasDifferences: boolean;
}

/**
 * Options for word-level diff
 */
export interface WordDiffOptions {
  /** Granularity: 'word' or 'char' */
  granularity?: 'word' | 'char';
  /** Ignore whitespace differences */
  ignoreWhitespace?: boolean;
  /** Ignore case when comparing */
  ignoreCase?: boolean;
  /** Minimum match length for character-level diff */
  minMatchLength?: number;
}

/**
 * Default options
 */
const defaultOptions: Required<WordDiffOptions> = {
  granularity: 'word',
  ignoreWhitespace: false,
  ignoreCase: false,
  minMatchLength: 1,
};

/**
 * `options` without its `undefined` values: an option forwarded unset keeps its
 * default (e.g. `granularity: undefined` stays a word diff).
 */
function definedOptions(options: WordDiffOptions): WordDiffOptions {
  return Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));
}

/**
 * Tokenize a string into words (including whitespace as separate tokens)
 */
function tokenizeWords(text: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inWord = false;

  for (const char of text) {
    const isWhitespace = /\s/.test(char);

    if (isWhitespace) {
      if (inWord && current) {
        tokens.push(current);
        current = '';
      }
      current += char;
      inWord = false;
    } else {
      if (!inWord && current) {
        tokens.push(current);
        current = '';
      }
      current += char;
      inWord = true;
    }
  }

  if (current) {
    tokens.push(current);
  }

  return tokens;
}

/**
 * Tokenize a string into characters
 */
function tokenizeChars(text: string): string[] {
  return [...text];
}

/**
 * Comparison key of a token based on options
 */
function tokenKey(token: string, options: Required<WordDiffOptions>): string {
  let key = token;

  if (options.ignoreCase) {
    key = key.toLowerCase();
  }

  if (options.ignoreWhitespace) {
    key = key.replace(/\s+/g, ' ');
  }

  return key;
}

/**
 * One run of an ordered intra-line diff. `equal` runs carry the text of both
 * lines (they differ only when comparing case-insensitively), `delete` runs
 * only `oldText`, `insert` runs only `newText`. Within a change, deletions
 * come before insertions.
 * @internal
 */
export interface LineDiffRun {
  type: 'equal' | 'delete' | 'insert';
  oldText: string;
  newText: string;
}

/**
 * Search work allowed for one intra-line token diff (see
 * `myersDiffWithinBudget`). When it runs out, 'char' falls back to word
 * tokens and 'word' marks the differing middle as one deletion + insertion:
 * intra-line highlighting is cosmetic, and a long, heavily rewritten line must
 * not take seconds.
 */
const MAX_TOKEN_DIFF_WORK = 2_000_000;

/**
 * Ordered intra-line diff of two lines: the runs that the word/char segments
 * of {@link diffWords} and the HTML renderers' inline highlights are built from.
 * @internal
 */
export function diffLineRuns(
  oldLine: string,
  newLine: string,
  options: WordDiffOptions = {}
): LineDiffRun[] {
  const opts = { ...defaultOptions, ...definedOptions(options) };
  if (oldLine === newLine) {
    return oldLine === '' ? [] : [{ type: 'equal', oldText: oldLine, newText: newLine }];
  }

  let granularity = opts.granularity;
  for (;;) {
    const oldTokens = granularity === 'word' ? tokenizeWords(oldLine) : tokenizeChars(oldLine);
    const newTokens = granularity === 'word' ? tokenizeWords(newLine) : tokenizeChars(newLine);
    const oldKeys = oldTokens.map((t) => tokenKey(t, opts));
    const newKeys = newTokens.map((t) => tokenKey(t, opts));

    let prefix = 0;
    while (
      prefix < oldKeys.length &&
      prefix < newKeys.length &&
      oldKeys[prefix] === newKeys[prefix]
    ) {
      prefix++;
    }
    let suffix = 0;
    while (
      suffix < oldKeys.length - prefix &&
      suffix < newKeys.length - prefix &&
      oldKeys[oldKeys.length - 1 - suffix] === newKeys[newKeys.length - 1 - suffix]
    ) {
      suffix++;
    }
    const oldMid = oldKeys.length - prefix - suffix;
    const newMid = newKeys.length - prefix - suffix;

    const runs: LineDiffRun[] = [];
    const push = (
      type: LineDiffRun['type'],
      oldFrom: number,
      oldTo: number,
      newFrom: number,
      newTo: number
    ): void => {
      const oldText = oldTokens.slice(oldFrom, oldTo).join('');
      const newText = newTokens.slice(newFrom, newTo).join('');
      const last = runs[runs.length - 1];
      if (last && last.type === type) {
        last.oldText += oldText;
        last.newText += newText;
      } else {
        runs.push({ type, oldText, newText });
      }
    };

    const ops = myersDiffWithinBudget(
      oldKeys.slice(prefix, prefix + oldMid),
      newKeys.slice(prefix, prefix + newMid),
      MAX_TOKEN_DIFF_WORK
    );
    if (!ops && granularity === 'char') {
      granularity = 'word';
      continue;
    }

    if (prefix > 0) push('equal', 0, prefix, 0, prefix);
    if (!ops) {
      if (oldMid > 0) push('delete', prefix, prefix + oldMid, 0, 0);
      if (newMid > 0) push('insert', 0, 0, prefix, prefix + newMid);
    } else {
      for (const op of ops) {
        if (op.type === 'equal') {
          push(
            'equal',
            prefix + op.oldStart,
            prefix + op.oldEnd,
            prefix + op.newStart,
            prefix + op.newEnd
          );
        } else if (op.type === 'delete') {
          push('delete', prefix + op.oldStart, prefix + op.oldEnd, 0, 0);
        } else {
          push('insert', 0, 0, prefix + op.newStart, prefix + op.newEnd);
        }
      }
    }
    if (suffix > 0) {
      push(
        'equal',
        oldKeys.length - suffix,
        oldKeys.length,
        newKeys.length - suffix,
        newKeys.length
      );
    }
    return runs;
  }
}

/**
 * Compute word-level diff between two lines
 */
export function diffWords(
  oldLine: string,
  newLine: string,
  options: WordDiffOptions = {}
): WordDiffResult {
  // Quick equality check
  if (oldLine === newLine) {
    return {
      oldSegments: [{ text: oldLine, type: 'equal' }],
      newSegments: [{ text: newLine, type: 'equal' }],
      hasDifferences: false,
    };
  }

  const oldSegments: DiffSegment[] = [];
  const newSegments: DiffSegment[] = [];
  const append = (segments: DiffSegment[], type: DiffSegment['type'], text: string): void => {
    const last = segments[segments.length - 1];
    if (last && last.type === type) {
      last.text += text;
    } else {
      segments.push({ text, type });
    }
  };

  for (const run of diffLineRuns(oldLine, newLine, options)) {
    if (run.type !== 'insert') append(oldSegments, run.type, run.oldText);
    if (run.type !== 'delete') append(newSegments, run.type, run.newText);
  }

  return {
    oldSegments,
    newSegments,
    hasDifferences: true,
  };
}

/**
 * Compute word diff for a pair of matching delete/add lines
 */
export function diffLinePair(
  deletedLine: string,
  addedLine: string,
  options: WordDiffOptions = {}
): WordDiffResult {
  return diffWords(deletedLine, addedLine, options);
}

/**
 * Find pairs of delete/add lines that likely correspond to each other
 * (for highlighting changes within modified lines)
 */
export interface LinePair {
  /** Index in the deleted lines array */
  deleteIdx: number;
  /** Index in the added lines array */
  addIdx: number;
  /** Similarity score (0-1) */
  similarity: number;
}

/**
 * Search work allowed for scoring all line pairs of one {@link findLinePairs}
 * call. Lines made of a few words repeated many times make each exact score
 * O(N * D); once the budget is spent the cheaper estimate below is used.
 */
const MAX_SIMILARITY_WORK = 2_000_000;

/**
 * Similarity between two tokenized lines (0-1): the characters of a longest
 * common word subsequence over the longer line's length. When `budget` is
 * spent, the words both lines share regardless of order are counted instead
 * (an upper bound of the exact score).
 */
function calculateLineSimilarity(
  a: string,
  aTokens: string[],
  b: string,
  bTokens: string[],
  budget: Budget
): number {
  if (a === b) return 1;
  if (a.length === 0 || b.length === 0) return 0;

  let common = 0;
  const ops = budget.left > 0 ? myersDiffWithinBudget(aTokens, bTokens, budget) : null;
  if (ops) {
    for (const op of ops) {
      if (op.type === 'equal') {
        for (const token of op.lines) common += token.length;
      }
    }
  } else {
    const counts = new Map<string, number>();
    for (const token of aTokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    for (const token of bTokens) {
      const count = counts.get(token);
      if (count) {
        counts.set(token, count - 1);
        common += token.length;
      }
    }
  }

  return common / Math.max(a.length, b.length);
}

/**
 * Find matching line pairs between deleted and added lines
 */
export function findLinePairs(
  deletedLines: string[],
  addedLines: string[],
  similarityThreshold = 0.4
): LinePair[] {
  const pairs: LinePair[] = [];
  const usedDeleted = new Set<number>();
  const usedAdded = new Set<number>();

  // Calculate all similarities (each line is tokenized once)
  const similarities: Array<{ delIdx: number; addIdx: number; similarity: number }> = [];
  const deletedTokens = deletedLines.map(tokenizeWords);
  const addedTokens = addedLines.map(tokenizeWords);
  const budget: Budget = { left: MAX_SIMILARITY_WORK };

  for (let delIdx = 0; delIdx < deletedLines.length; delIdx++) {
    for (let addIdx = 0; addIdx < addedLines.length; addIdx++) {
      const similarity = calculateLineSimilarity(
        deletedLines[delIdx]!,
        deletedTokens[delIdx]!,
        addedLines[addIdx]!,
        addedTokens[addIdx]!,
        budget
      );
      if (similarity >= similarityThreshold) {
        similarities.push({ delIdx, addIdx, similarity });
      }
    }
  }

  // Sort by similarity (highest first)
  similarities.sort((a, b) => b.similarity - a.similarity);

  // Greedily match pairs
  for (const { delIdx, addIdx, similarity } of similarities) {
    if (usedDeleted.has(delIdx) || usedAdded.has(addIdx)) continue;

    pairs.push({ deleteIdx: delIdx, addIdx, similarity });
    usedDeleted.add(delIdx);
    usedAdded.add(addIdx);
  }

  return pairs;
}

/** Above this many delete x add combinations, lines are paired by position */
const MAX_SIMILARITY_PAIRS = 2500;

/**
 * Enhanced change with word-level diff information
 */
export interface EnhancedChange {
  /** Original change type */
  type: 'add' | 'delete' | 'normal';
  /** Original content */
  content: string;
  /** Word-level segments (if available) */
  segments?: DiffSegment[];
  /** Old line number */
  oldLineNumber?: number;
  /** New line number */
  newLineNumber?: number;
  /** Whether this change has a paired change */
  hasPairedChange?: boolean;
  /** Index of the paired change (if any) */
  pairedChangeIndex?: number;
}

/**
 * Enhance a list of changes with word-level diff information
 */
export function enhanceChangesWithWordDiff(
  changes: Array<{
    type: 'add' | 'delete' | 'normal';
    content: string;
    oldLineNumber?: number;
    newLineNumber?: number;
  }>,
  options: WordDiffOptions = {}
): EnhancedChange[] {
  const opts = { ...defaultOptions, ...definedOptions(options) };

  // Collect consecutive deletes and adds
  const enhanced: EnhancedChange[] = changes.map((c) => ({ ...c }));

  let i = 0;
  while (i < enhanced.length) {
    // Find a run of deletes followed by adds
    const deleteStart = i;
    while (i < enhanced.length && enhanced[i]!.type === 'delete') {
      i++;
    }
    const deleteEnd = i;

    const addStart = i;
    while (i < enhanced.length && enhanced[i]!.type === 'add') {
      i++;
    }
    const addEnd = i;

    // If we have both deletes and adds, try to pair them
    if (deleteEnd > deleteStart && addEnd > addStart) {
      const deletedLines = enhanced.slice(deleteStart, deleteEnd).map((c) => c.content);
      const addedLines = enhanced.slice(addStart, addEnd).map((c) => c.content);

      // Similarity pairing compares every deleted line with every added line;
      // for very large blocks fall back to pairing by position.
      const pairs =
        deletedLines.length * addedLines.length > MAX_SIMILARITY_PAIRS
          ? Array.from({ length: Math.min(deletedLines.length, addedLines.length) }, (_, k) => ({
              deleteIdx: k,
              addIdx: k,
              similarity: 0,
            }))
          : findLinePairs(deletedLines, addedLines);

      for (const pair of pairs) {
        const delChange = enhanced[deleteStart + pair.deleteIdx]!;
        const addChange = enhanced[addStart + pair.addIdx]!;

        const wordDiff = diffWords(delChange.content, addChange.content, opts);

        delChange.segments = wordDiff.oldSegments;
        delChange.hasPairedChange = true;
        delChange.pairedChangeIndex = addStart + pair.addIdx;

        addChange.segments = wordDiff.newSegments;
        addChange.hasPairedChange = true;
        addChange.pairedChangeIndex = deleteStart + pair.deleteIdx;
      }
    }

    // Move to next change if we didn't advance
    if (i === deleteStart) {
      i++;
    }
  }

  return enhanced;
}

/**
 * Render segments to HTML with highlighting
 */
export function segmentsToHtml(
  segments: DiffSegment[],
  options: { deleteClass?: string; insertClass?: string; equalClass?: string } = {}
): string {
  const {
    deleteClass = 'diffkit-word-delete',
    insertClass = 'diffkit-word-insert',
    equalClass = 'diffkit-word-equal',
  } = options;

  return segments
    .map((segment) => {
      const escaped = segment.text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      switch (segment.type) {
        case 'delete':
          return `<span class="${deleteClass}">${escaped}</span>`;
        case 'insert':
          return `<span class="${insertClass}">${escaped}</span>`;
        case 'equal':
          return `<span class="${equalClass}">${escaped}</span>`;
      }
    })
    .join('');
}

export default diffWords;
