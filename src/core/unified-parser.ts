/**
 * Unified diff format parser
 * Parses unified diff/patch files into structured hunks
 */

import type { Hunk, Change, DiffStats } from './types.js';
import { parseHunkHeaderLine, parseHunkBody } from './hunk.js';
import { splitLinesWithEol } from './parser.js';

/**
 * Parsed unified diff result
 */
export interface ParsedUnifiedDiff {
  oldFileName?: string;
  newFileName?: string;
  hunks: Hunk[];
  stats: DiffStats;
}

/**
 * File diff in a multi-file patch
 */
export interface FileDiff {
  oldFileName: string;
  newFileName: string;
  hunks: Hunk[];
  stats: DiffStats;
  isBinary: boolean;
  isNew: boolean;
  isDeleted: boolean;
  isRenamed: boolean;
}

/**
 * Parsed patch file with multiple file diffs
 */
export interface ParsedPatch {
  files: FileDiff[];
  stats: DiffStats;
}

/**
 * Parse a unified diff string into structured data
 */
export function parseUnifiedDiff(diffString: string): ParsedUnifiedDiff {
  const lines = diffString.split('\n');
  const hunks: Hunk[] = [];
  let oldFileName: string | undefined;
  let newFileName: string | undefined;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';

    // File headers (only recognized outside of hunks)
    if (line.startsWith('--- ')) {
      oldFileName = parseFileName(line.slice(4));
      i++;
      continue;
    }

    if (line.startsWith('+++ ')) {
      newFileName = parseFileName(line.slice(4));
      i++;
      continue;
    }

    const header = parseHunkHeaderLine(line);
    if (header) {
      const body = parseHunkBody(lines, i + 1, header);
      hunks.push({ ...header, header: line, changes: body.changes });
      i = body.next;
      continue;
    }

    i++;
  }

  return {
    oldFileName,
    newFileName,
    hunks,
    stats: calculateStats(hunks),
  };
}

/**
 * Parse a patch file containing multiple file diffs
 */
export function parsePatch(patchString: string): ParsedPatch {
  const files: FileDiff[] = [];
  const lines = patchString.split('\n');
  let currentFile: Partial<FileDiff> | null = null;
  let isBinary = false;

  const finishFile = (): void => {
    if (currentFile && currentFile.oldFileName) {
      currentFile.hunks = currentFile.hunks || [];
      currentFile.stats = calculateStats(currentFile.hunks);
      files.push(currentFile as FileDiff);
    }
    currentFile = null;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';

    // Git diff header
    if (line.startsWith('diff --git ')) {
      finishFile();

      const names = parseGitDiffNames(line.slice('diff --git '.length));
      if (names) {
        currentFile = {
          oldFileName: names[0],
          newFileName: names[1],
          hunks: [],
          isBinary: false,
          isNew: false,
          isDeleted: false,
          isRenamed: names[0] !== names[1],
        };
      }
      isBinary = false;
      i++;
      continue;
    }

    // Binary file marker
    if (line.startsWith('Binary files ') || line.includes('GIT binary patch')) {
      if (currentFile) {
        currentFile.isBinary = true;
        isBinary = true;
      }
      i++;
      continue;
    }

    // New file mode
    if (line.startsWith('new file mode')) {
      if (currentFile) {
        currentFile.isNew = true;
      }
      i++;
      continue;
    }

    // Deleted file mode
    if (line.startsWith('deleted file mode')) {
      if (currentFile) {
        currentFile.isDeleted = true;
      }
      i++;
      continue;
    }

    // Skip binary content
    if (isBinary) {
      i++;
      continue;
    }

    // File headers for unified diff
    if (line.startsWith('--- ')) {
      const oldFileName = parseFileName(line.slice(4));
      const fileHasHunks = currentFile !== null && (currentFile.hunks?.length ?? 0) > 0;
      if (!currentFile || fileHasHunks) {
        // Plain (non-git) multi-file patch: a new "---" after hunks starts a new file
        finishFile();
        currentFile = {
          oldFileName,
          newFileName: '',
          hunks: [],
          isBinary: false,
          isNew: false,
          isDeleted: false,
          isRenamed: false,
        };
      }
      // A file created from /dev/null is new even without git's "new file mode" line
      if (oldFileName === '/dev/null') {
        currentFile.isNew = true;
      }
      i++;
      continue;
    }

    if (line.startsWith('+++ ')) {
      if (currentFile) {
        currentFile.newFileName = parseFileName(line.slice(4));
        if (currentFile.newFileName === '/dev/null') {
          currentFile.isDeleted = true;
        }
      }
      i++;
      continue;
    }

    // Hunk header
    const header = currentFile ? parseHunkHeaderLine(line) : null;
    if (header && currentFile) {
      const body = parseHunkBody(lines, i + 1, header);
      currentFile.hunks = currentFile.hunks || [];
      currentFile.hunks.push({ ...header, header: line, changes: body.changes });
      i = body.next;
      continue;
    }

    i++;
  }

  finishFile();

  // Calculate total stats
  const totalStats: DiffStats = {
    additions: 0,
    deletions: 0,
    changes: 0,
    oldLineCount: 0,
    newLineCount: 0,
  };

  for (const file of files) {
    totalStats.additions += file.stats.additions;
    totalStats.deletions += file.stats.deletions;
    totalStats.changes += file.stats.changes;
    totalStats.oldLineCount += file.stats.oldLineCount;
    totalStats.newLineCount += file.stats.newLineCount;
  }

  return { files, stats: totalStats };
}

/**
 * Parse file name from header line
 */
function parseFileName(raw: string): string {
  // Remove timestamp if present (e.g., "file.txt\t2024-01-01 12:00:00")
  let fileName = raw.split('\t')[0] ?? raw;

  // Git C-quotes names with non-ASCII, control, `"` or `\` characters
  const quoted = fileName.trim();
  if (QUOTED_PATH_RE.test(quoted)) {
    fileName = unquoteGitPath(quoted);
  }

  // Remove a/ or b/ prefix from git diffs
  if (fileName.startsWith('a/') || fileName.startsWith('b/')) {
    fileName = fileName.slice(2);
  }

  // Handle /dev/null for new or deleted files
  if (fileName === '/dev/null') {
    return '/dev/null';
  }

  return fileName.trim();
}

const QUOTED_PATH_RE = /^"(?:[^"\\]|\\.)*"$/;
const QUOTED_PATH_PREFIX_RE = /^"(?:[^"\\]|\\.)*"/;
const C_ESCAPES: Record<string, number> = { a: 7, b: 8, t: 9, n: 10, v: 11, f: 12, r: 13 };

/**
 * Undo git's C-style path quoting: `"a/\303\274.txt"` → `a/ü.txt` (octal
 * escapes are UTF-8 bytes).
 */
function unquoteGitPath(quoted: string): string {
  const bytes: number[] = [];
  const encoder = new TextEncoder();
  const parts = quoted.slice(1, -1).matchAll(/\\([0-7]{1,3}|[\s\S])|[^\\]+/g);
  for (const [part, escape] of parts) {
    if (escape === undefined) {
      bytes.push(...encoder.encode(part));
    } else if (/^[0-7]/.test(escape)) {
      bytes.push(parseInt(escape, 8) & 0xff);
    } else {
      bytes.push(C_ESCAPES[escape] ?? escape.charCodeAt(0));
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

/**
 * Old and new names of a `diff --git a/x b/y` line (the part after
 * `diff --git `), either of which may be C-quoted.
 */
function parseGitDiffNames(rest: string): [string, string] | null {
  const strip = (name: string): string =>
    name.startsWith('a/') || name.startsWith('b/') ? name.slice(2) : name;
  const first = QUOTED_PATH_PREFIX_RE.exec(rest)?.[0];
  if (first !== undefined) {
    const second = rest.slice(first.length + 1);
    if (rest[first.length] !== ' ' || !second) return null;
    return [
      strip(unquoteGitPath(first)),
      strip(QUOTED_PATH_RE.test(second) ? unquoteGitPath(second) : second),
    ];
  }
  const quotedSecond = / ("(?:[^"\\]|\\.)*")$/.exec(rest);
  if (quotedSecond?.[1] !== undefined) {
    return [strip(rest.slice(0, quotedSecond.index)), strip(unquoteGitPath(quotedSecond[1]))];
  }
  const match = /^a\/(.+) b\/(.+)$/.exec(rest);
  return match ? [match[1]!, match[2]!] : null;
}

/**
 * Calculate statistics from hunks
 */
function calculateStats(hunks: Hunk[]): DiffStats {
  let additions = 0;
  let deletions = 0;
  let oldLineCount = 0;
  let newLineCount = 0;

  for (const hunk of hunks) {
    for (const change of hunk.changes) {
      if (change.type === 'add') {
        additions++;
        newLineCount++;
      } else if (change.type === 'delete') {
        deletions++;
        oldLineCount++;
      } else {
        oldLineCount++;
        newLineCount++;
      }
    }
  }

  return {
    additions,
    deletions,
    changes: additions + deletions,
    oldLineCount,
    newLineCount,
  };
}

/**
 * Validate unified diff format
 */
export function isValidUnifiedDiff(diffString: string): boolean {
  // Must have at least one hunk header
  if (!diffString.includes('@@')) {
    return false;
  }

  // Check for valid hunk header format
  const hunkHeaderRegex = /@@ -\d+(?:,\d+)? \+\d+(?:,\d+)? @@/;
  return hunkHeaderRegex.test(diffString);
}

/**
 * Extract just the changes from a unified diff (without file headers)
 */
export function extractChanges(diffString: string): Change[] {
  const parsed = parseUnifiedDiff(diffString);
  const changes: Change[] = [];

  for (const hunk of parsed.hunks) {
    changes.push(...hunk.changes);
  }

  return changes;
}

/**
 * Reverse a unified diff (swap add/delete)
 */
export function reverseDiff(parsed: ParsedUnifiedDiff): ParsedUnifiedDiff {
  const reversedHunks: Hunk[] = parsed.hunks.map((hunk) => ({
    oldStart: hunk.newStart,
    oldLines: hunk.newLines,
    newStart: hunk.oldStart,
    newLines: hunk.oldLines,
    header: `@@ -${hunk.newStart},${hunk.newLines} +${hunk.oldStart},${hunk.oldLines} @@`,
    changes: hunk.changes.map((change) => {
      if (change.type === 'add') {
        return {
          type: 'delete' as const,
          content: change.content,
          oldLineNumber: change.newLineNumber,
          ...(change.eol !== undefined ? { eol: change.eol } : {}),
        };
      } else if (change.type === 'delete') {
        return {
          type: 'add' as const,
          content: change.content,
          newLineNumber: change.oldLineNumber,
          ...(change.eol !== undefined ? { eol: change.eol } : {}),
        };
      }
      const { newContent, ...rest } = change;
      return {
        ...rest,
        // The new side's text becomes the old side's
        ...(newContent !== undefined ? { content: newContent, newContent: change.content } : {}),
        oldLineNumber: change.newLineNumber,
        newLineNumber: change.oldLineNumber,
      };
    }),
  }));

  return {
    oldFileName: parsed.newFileName,
    newFileName: parsed.oldFileName,
    hunks: reversedHunks,
    stats: {
      additions: parsed.stats.deletions,
      deletions: parsed.stats.additions,
      changes: parsed.stats.changes,
      oldLineCount: parsed.stats.newLineCount,
      newLineCount: parsed.stats.oldLineCount,
    },
  };
}

/**
 * Apply a parsed diff to content.
 *
 * Context and deleted lines are verified against `content`; if they do not
 * match (wrong file, or already patched) an Error is thrown instead of
 * silently producing corrupted output. A hunk whose body does not have the
 * number of lines its header announces (truncated patch) is rejected too.
 * Line terminators recorded in the diff
 * (CRLF lines, "\ No newline at end of file") are reproduced exactly; lines
 * without such information get '\n'.
 */
export function applyDiff(content: string, parsed: ParsedUnifiedDiff): string {
  const { lines, eols } = splitLinesWithEol(content);
  let out = '';
  let lineIndex = 0;
  // True while the output ends with a line that has no terminator
  let dangling = false;

  const emit = (line: string, eol: string): void => {
    if (dangling) {
      out += '\n';
    }
    out += line + eol;
    dangling = eol === '';
  };

  const hunks = [...parsed.hunks].sort((a, b) => a.oldStart - b.oldStart);

  for (const hunk of hunks) {
    // A hunk with an empty old range ("-5,0") inserts *after* line oldStart
    const hunkStart = hunk.oldLines === 0 ? hunk.oldStart : hunk.oldStart - 1;

    if (hunkStart < lineIndex || hunkStart > lines.length) {
      throw new Error(
        `applyDiff: hunk ${hunk.header || `@@ -${hunk.oldStart},${hunk.oldLines}`} does not fit the content (${lines.length} lines)`
      );
    }

    // A body shorter than its header (truncated or malformed patch) would
    // silently drop lines; reject it like patch / git apply do
    let bodyOld = 0;
    let bodyNew = 0;
    for (const change of hunk.changes) {
      if (change.type !== 'add') bodyOld++;
      if (change.type !== 'delete') bodyNew++;
    }
    if (bodyOld !== hunk.oldLines || bodyNew !== hunk.newLines) {
      throw new Error(
        `applyDiff: hunk ${hunk.header || `@@ -${hunk.oldStart},${hunk.oldLines} +${hunk.newStart},${hunk.newLines} @@`} ` +
          `is truncated or malformed (body has ${bodyOld} old and ${bodyNew} new lines)`
      );
    }

    // Copy unchanged lines before this hunk
    while (lineIndex < hunkStart) {
      emit(lines[lineIndex]!, eols[lineIndex]!);
      lineIndex++;
    }

    for (const change of hunk.changes) {
      if (change.type === 'add') {
        emit(change.content, change.eol ?? '\n');
        continue;
      }

      const actual = lines[lineIndex];
      if (actual === undefined || stripCR(actual) !== stripCR(change.content)) {
        throw new Error(
          `applyDiff: ${change.type === 'delete' ? 'deleted' : 'context'} line ${lineIndex + 1} does not match ` +
            `(expected ${JSON.stringify(change.content)}, found ${actual === undefined ? 'end of content' : JSON.stringify(actual)})`
        );
      }

      if (change.type === 'normal') {
        emit(actual, change.eol ?? eols[lineIndex]!);
      }
      lineIndex++;
    }
  }

  // Copy remaining lines
  while (lineIndex < lines.length) {
    emit(lines[lineIndex]!, eols[lineIndex]!);
    lineIndex++;
  }

  return out;
}

function stripCR(line: string): string {
  return line.endsWith('\r') ? line.slice(0, -1) : line;
}

export default parseUnifiedDiff;

// Alias export for use alongside hunk.ts parseUnifiedDiff
export { parseUnifiedDiff as parseUnifiedDiffFull };
