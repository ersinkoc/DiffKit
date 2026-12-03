/**
 * Hunk generation and formatting for DiffKit
 */

import type { DiffOperation, Hunk, Change, ChangeType } from './types.js';

/**
 * Default number of context lines
 */
const DEFAULT_CONTEXT = 3;

/**
 * Extra inputs for {@link generateHunks}
 */
export interface GenerateHunksOptions {
  /**
   * Line terminators of the old lines ('\n', '\r\n', or '' for a last line
   * without trailing newline). When given, every change gets an `eol` field and
   * {@link hunksToUnifiedString} reproduces CRLF lines and
   * "\ No newline at end of file" markers exactly.
   */
  oldEols?: string[];
  /** Line terminators of the new lines (see `oldEols`) */
  newEols?: string[];
  /**
   * Change operations for which this returns true do not start a hunk on their
   * own (used for `ignoreBlankLines`). They are still shown when they fall
   * inside a hunk created by another change so line numbers stay correct.
   */
  isIgnorable?: (operation: DiffOperation) => boolean;
}

interface LineEntry {
  type: ChangeType;
  content: string;
  /** New-side text of an equal line, when it differs from `content` */
  newContent?: string;
  oldIndex: number;
  newIndex: number;
  /** Number of old / new lines before this entry */
  oldBefore: number;
  newBefore: number;
  ignorable: boolean;
}

/**
 * Generate hunks from diff operations.
 *
 * Line content is taken from `oldLines` / `newLines` (the original text), so
 * algorithms may be run on normalized comparison keys (ignoreCase,
 * ignoreWhitespace) while hunks still show the real lines.
 */
export function generateHunks(
  operations: DiffOperation[],
  oldLines: string[],
  newLines: string[],
  context: number = DEFAULT_CONTEXT,
  options: GenerateHunksOptions = {}
): Hunk[] {
  if (operations.length === 0) {
    return [];
  }
  const ctx = Number.isFinite(context) && context > 0 ? Math.floor(context) : 0;

  // Flatten operations into one entry per line
  const entries: LineEntry[] = [];
  let oldPos = 0;
  let newPos = 0;
  for (const op of operations) {
    const ignorable = op.type !== 'equal' && options.isIgnorable ? options.isIgnorable(op) : false;
    for (let k = 0; k < op.lines.length; k++) {
      const fallback = op.lines[k]!;
      if (op.type === 'equal') {
        const content = oldLines[oldPos] ?? fallback;
        const newContent = newLines[newPos];
        entries.push({
          type: 'normal',
          content,
          ...(newContent !== undefined && newContent !== content ? { newContent } : {}),
          oldIndex: oldPos,
          newIndex: newPos,
          oldBefore: oldPos,
          newBefore: newPos,
          ignorable,
        });
        oldPos++;
        newPos++;
      } else if (op.type === 'delete') {
        entries.push({
          type: 'delete',
          content: oldLines[oldPos] ?? fallback,
          oldIndex: oldPos,
          newIndex: -1,
          oldBefore: oldPos,
          newBefore: newPos,
          ignorable,
        });
        oldPos++;
      } else {
        entries.push({
          type: 'add',
          content: newLines[newPos] ?? fallback,
          oldIndex: -1,
          newIndex: newPos,
          oldBefore: oldPos,
          newBefore: newPos,
          ignorable,
        });
        newPos++;
      }
    }
  }

  const changeIdx: number[] = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i]!;
    if (entry.type !== 'normal' && !entry.ignorable) {
      changeIdx.push(i);
    }
  }

  const hunks: Hunk[] = [];
  let c = 0;
  while (c < changeIdx.length) {
    const first = changeIdx[c]!;
    let last = first;
    c++;
    // Merge changes whose separating context would overlap
    while (c < changeIdx.length && changeIdx[c]! - last - 1 <= 2 * ctx) {
      last = changeIdx[c]!;
      c++;
    }
    const from = Math.max(0, first - ctx);
    const to = Math.min(entries.length - 1, last + ctx);
    hunks.push(buildHunk(entries, from, to, options));
  }

  return hunks;
}

/**
 * Build a single hunk from the line entries [from, to]
 */
function buildHunk(
  entries: LineEntry[],
  from: number,
  to: number,
  options: GenerateHunksOptions
): Hunk {
  const oldBefore = entries[from]!.oldBefore;
  const newBefore = entries[from]!.newBefore;

  const changes: Change[] = [];
  let oldCount = 0;
  let newCount = 0;

  for (let i = from; i <= to; i++) {
    const entry = entries[i]!;
    const change: Change = { type: entry.type, content: entry.content };
    if (entry.newContent !== undefined) {
      change.newContent = entry.newContent;
    }
    if (entry.oldIndex >= 0) {
      change.oldLineNumber = entry.oldIndex + 1;
      oldCount++;
    }
    if (entry.newIndex >= 0) {
      change.newLineNumber = entry.newIndex + 1;
      newCount++;
    }
    if (options.oldEols && entry.oldIndex >= 0) {
      change.eol = options.oldEols[entry.oldIndex] ?? '\n';
    } else if (options.newEols && entry.newIndex >= 0 && entry.oldIndex < 0) {
      change.eol = options.newEols[entry.newIndex] ?? '\n';
    }
    changes.push(change);
  }

  // Unified diff convention: an empty range starts at the line *before* it
  // ("-0,0" for an empty file, "-5,0" for an insertion after line 5).
  const oldStart = oldCount > 0 ? oldBefore + 1 : oldBefore;
  const newStart = newCount > 0 ? newBefore + 1 : newBefore;

  return {
    oldStart,
    oldLines: oldCount,
    newStart,
    newLines: newCount,
    changes,
    header: formatHunkHeader(oldStart, oldCount, newStart, newCount),
  };
}

/**
 * Format hunk header in unified diff format
 */
export function formatHunkHeader(
  oldStart: number,
  oldLines: number,
  newStart: number,
  newLines: number
): string {
  const oldRange = oldLines === 1 ? `${oldStart}` : `${oldStart},${oldLines}`;
  const newRange = newLines === 1 ? `${newStart}` : `${newStart},${newLines}`;
  return `@@ -${oldRange} +${newRange} @@`;
}

/**
 * Convert hunks to unified diff string.
 *
 * Changes carrying an `eol` (as produced by DiffEngine) are written exactly:
 * CRLF lines keep their carriage return and a last line without trailing
 * newline is followed by "\ No newline at end of file". The output ends with a
 * newline so it can be fed to `patch` / `git apply`.
 */
export function hunksToUnifiedString(
  hunks: Hunk[],
  oldFileName: string = 'a',
  newFileName: string = 'b'
): string {
  if (hunks.length === 0) {
    return '';
  }

  // Like git, end a name containing a space with a tab: `patch` otherwise cuts
  // the name at the space (a tab already present starts a timestamp)
  const name = (fileName: string): string =>
    fileName.includes(' ') && !fileName.includes('\t') ? `${fileName}\t` : fileName;
  const lines: string[] = [`--- ${name(oldFileName)}`, `+++ ${name(newFileName)}`];

  for (const hunk of hunks) {
    lines.push(
      hunk.header || formatHunkHeader(hunk.oldStart, hunk.oldLines, hunk.newStart, hunk.newLines)
    );

    for (const change of hunk.changes) {
      const prefix = change.type === 'add' ? '+' : change.type === 'delete' ? '-' : ' ';
      lines.push(prefix + change.content + (change.eol === '\r\n' ? '\r' : ''));
      if (change.eol === '') {
        lines.push(NO_NEWLINE_MARKER);
      }
    }
  }

  return lines.join('\n') + '\n';
}

/** Marker line used by unified diffs for a last line without trailing newline */
export const NO_NEWLINE_MARKER = '\\ No newline at end of file';

const HUNK_HEADER_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/**
 * Parse a hunk header line. Returns null if the line is not a hunk header.
 * @internal
 */
export function parseHunkHeaderLine(line: string): {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
} | null {
  const match = HUNK_HEADER_RE.exec(line);
  if (!match) {
    return null;
  }
  return {
    oldStart: parseInt(match[1]!, 10),
    oldLines: match[2] !== undefined ? parseInt(match[2], 10) : 1,
    newStart: parseInt(match[3]!, 10),
    newLines: match[4] !== undefined ? parseInt(match[4], 10) : 1,
  };
}

/**
 * Parse the body of a hunk starting at `lines[start]`, using the line counts
 * from the header to know where the hunk ends (so deleted lines that start
 * with "-- " or added lines starting with "++ " are not mistaken for file
 * headers, and trailing text after the hunk is not swallowed).
 * Returns the parsed changes and the index of the first line after the hunk.
 * @internal
 */
export function parseHunkBody(
  lines: string[],
  start: number,
  header: { oldStart: number; oldLines: number; newStart: number; newLines: number }
): { changes: Change[]; next: number } {
  const changes: Change[] = [];
  let oldRemaining = header.oldLines;
  let newRemaining = header.newLines;
  let oldLine = header.oldStart;
  let newLine = header.newStart;
  let i = start;

  while (i < lines.length) {
    const line = lines[i]!;

    if (line.startsWith('\\')) {
      // "\ No newline at end of file" applies to the previous line
      const previous = changes[changes.length - 1];
      if (previous) {
        if (previous.eol === '\r\n') {
          // The CR belongs to the line itself when no newline follows it
          previous.content += '\r';
        }
        previous.eol = '';
      }
      i++;
      continue;
    }

    if (oldRemaining <= 0 && newRemaining <= 0) {
      break;
    }

    const marker = line.length === 0 ? ' ' : line[0];
    let content = line.slice(1);
    let eol: string | undefined;
    if (content.endsWith('\r')) {
      content = content.slice(0, -1);
      eol = '\r\n';
    }

    let change: Change;
    if (marker === ' ' && oldRemaining > 0 && newRemaining > 0) {
      change = { type: 'normal', content, oldLineNumber: oldLine++, newLineNumber: newLine++ };
      oldRemaining--;
      newRemaining--;
    } else if (marker === '-' && oldRemaining > 0) {
      change = { type: 'delete', content, oldLineNumber: oldLine++ };
      oldRemaining--;
    } else if (marker === '+' && newRemaining > 0) {
      change = { type: 'add', content, newLineNumber: newLine++ };
      newRemaining--;
    } else {
      // Not part of this hunk (truncated or malformed hunk)
      break;
    }
    if (eol !== undefined) {
      change.eol = eol;
    }
    changes.push(change);
    i++;
  }

  return { changes, next: i };
}

/**
 * Parse unified diff string back to hunks
 */
export function parseUnifiedDiff(diffString: string): Hunk[] {
  const lines = diffString.split('\n');
  const hunks: Hunk[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const header = parseHunkHeaderLine(line);
    if (!header) {
      i++;
      continue;
    }
    const body = parseHunkBody(lines, i + 1, header);
    hunks.push({ ...header, changes: body.changes, header: line });
    i = body.next;
  }

  return hunks;
}
