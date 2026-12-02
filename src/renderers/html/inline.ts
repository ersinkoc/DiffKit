/**
 * Inline view HTML renderer
 * Changes highlighted inline within text
 */

import type { DiffResult, Change, Theme } from '../../core/types.js';
import type { HTMLRendererOptions } from '../types.js';
import { escapeHtml, classNames, themeAttributes } from './utils.js';
import { diffLineRuns, type WordDiffOptions } from '../../core/word-diff.js';

/**
 * Render diff result as inline view HTML
 */
export function renderInline(
  result: DiffResult,
  options: HTMLRendererOptions = {},
  theme?: Theme
): string {
  const { lineNumbers = true, wrapLines = true } = options;

  const lines: string[] = [];
  lines.push(`<div class="diffkit-diff diffkit-inline"${themeAttributes(theme)}>`);

  for (const hunk of result.hunks) {
    lines.push('<div class="diffkit-hunk">');
    lines.push(`<div class="diffkit-hunk-header">${escapeHtml(hunk.header)}</div>`);

    const inlineContent = buildInlineContent(hunk.changes, {
      granularity: result.options.granularity === 'char' ? 'char' : 'word',
      ignoreCase: result.options.ignoreCase === true,
    });

    for (const item of inlineContent) {
      lines.push(renderInlineLine(item, lineNumbers, wrapLines));
    }

    lines.push('</div>');
  }

  lines.push('</div>');
  return lines.join('\n');
}

/**
 * Inline content item
 */
interface InlineItem {
  type: 'normal' | 'modified';
  oldLineNumber?: number;
  newLineNumber?: number;
  segments: { type: 'unchanged' | 'deleted' | 'added'; text: string }[];
}

/**
 * Build inline content from changes
 */
function buildInlineContent(changes: Change[], wordOptions: WordDiffOptions): InlineItem[] {
  const items: InlineItem[] = [];
  let i = 0;

  while (i < changes.length) {
    const change = changes[i]!;

    if (change.type === 'normal') {
      items.push({
        type: 'normal',
        oldLineNumber: change.oldLineNumber,
        newLineNumber: change.newLineNumber,
        segments: [{ type: 'unchanged', text: change.content }],
      });
      i++;
    } else if (change.type === 'delete') {
      // Look for paired addition
      const nextChange = changes[i + 1];

      if (nextChange && nextChange.type === 'add') {
        // Paired modification - inline diff
        const segments = computeInlineDiff(change.content, nextChange.content, wordOptions);
        items.push({
          type: 'modified',
          oldLineNumber: change.oldLineNumber,
          newLineNumber: nextChange.newLineNumber,
          segments,
        });
        i += 2;
      } else {
        // Pure deletion
        items.push({
          type: 'modified',
          oldLineNumber: change.oldLineNumber,
          segments: [{ type: 'deleted', text: change.content }],
        });
        i++;
      }
    } else if (change.type === 'add') {
      // Pure addition
      items.push({
        type: 'modified',
        newLineNumber: change.newLineNumber,
        segments: [{ type: 'added', text: change.content }],
      });
      i++;
    } else {
      i++;
    }
  }

  return items;
}

/**
 * Inline segments of a modified line, from the core intra-line diff (the same
 * runs `diffWords` and `Change.segments` are built from). Unchanged text is
 * shown as it reads in the new line.
 */
function computeInlineDiff(
  oldLine: string,
  newLine: string,
  wordOptions: WordDiffOptions
): { type: 'unchanged' | 'deleted' | 'added'; text: string }[] {
  return diffLineRuns(oldLine, newLine, wordOptions).map((run) =>
    run.type === 'equal'
      ? { type: 'unchanged' as const, text: run.newText }
      : run.type === 'delete'
        ? { type: 'deleted' as const, text: run.oldText }
        : { type: 'added' as const, text: run.newText }
  );
}

/**
 * Render inline line
 */
function renderInlineLine(item: InlineItem, lineNumbers: boolean, wrapLines: boolean): string {
  const lineClass = classNames(
    'diffkit-line',
    item.type === 'normal' && 'diffkit-normal',
    item.type === 'modified' && 'diffkit-modified'
  );

  let gutter = '';
  if (lineNumbers) {
    const oldNum = item.oldLineNumber ?? '';
    const newNum = item.newLineNumber ?? '';
    gutter = `<div class="diffkit-gutter"><span class="diffkit-line-old">${oldNum}</span><span class="diffkit-line-new">${newNum}</span></div>`;
  }

  const content = item.segments
    .map((seg) => {
      const text = escapeHtml(seg.text);
      switch (seg.type) {
        case 'deleted':
          return `<del class="diffkit-deleted">${text}</del>`;
        case 'added':
          return `<ins class="diffkit-added">${text}</ins>`;
        default:
          return text;
      }
    })
    .join('');

  const wrapClass = wrapLines ? ' diffkit-wrap' : '';

  return `<div class="${lineClass}">${gutter}<div class="diffkit-content${wrapClass}">${content}</div></div>`;
}

/**
 * Render inline view with character-level diff
 */
export function renderInlineCharDiff(
  result: DiffResult,
  options: HTMLRendererOptions = {},
  theme?: Theme
): string {
  const { lineNumbers = true, wrapLines = true } = options;

  const lines: string[] = [];
  lines.push(
    `<div class="diffkit-diff diffkit-inline diffkit-char-diff"${themeAttributes(theme)}>`
  );

  for (const hunk of result.hunks) {
    lines.push('<div class="diffkit-hunk">');
    lines.push(`<div class="diffkit-hunk-header">${escapeHtml(hunk.header)}</div>`);

    let i = 0;
    while (i < hunk.changes.length) {
      const change = hunk.changes[i]!;

      if (change.type === 'normal') {
        lines.push(renderNormalLine(change, lineNumbers, wrapLines));
        i++;
      } else if (change.type === 'delete') {
        const nextChange = hunk.changes[i + 1];
        if (nextChange && nextChange.type === 'add') {
          lines.push(
            renderCharDiffLine(
              change,
              nextChange,
              lineNumbers,
              wrapLines,
              result.options.ignoreCase === true
            )
          );
          i += 2;
        } else {
          lines.push(renderDeleteLine(change, lineNumbers, wrapLines));
          i++;
        }
      } else if (change.type === 'add') {
        lines.push(renderAddLine(change, lineNumbers, wrapLines));
        i++;
      } else {
        i++;
      }
    }

    lines.push('</div>');
  }

  lines.push('</div>');
  return lines.join('\n');
}

function renderNormalLine(change: Change, lineNumbers: boolean, wrapLines: boolean): string {
  let gutter = '';
  if (lineNumbers) {
    gutter = `<div class="diffkit-gutter"><span class="diffkit-line-old">${change.oldLineNumber ?? ''}</span><span class="diffkit-line-new">${change.newLineNumber ?? ''}</span></div>`;
  }
  const wrapClass = wrapLines ? ' diffkit-wrap' : '';
  return `<div class="diffkit-line diffkit-normal">${gutter}<div class="diffkit-content${wrapClass}">${escapeHtml(change.content)}</div></div>`;
}

function renderDeleteLine(change: Change, lineNumbers: boolean, wrapLines: boolean): string {
  let gutter = '';
  if (lineNumbers) {
    gutter = `<div class="diffkit-gutter"><span class="diffkit-line-old">${change.oldLineNumber ?? ''}</span><span class="diffkit-line-new"></span></div>`;
  }
  const wrapClass = wrapLines ? ' diffkit-wrap' : '';
  return `<div class="diffkit-line diffkit-delete">${gutter}<div class="diffkit-content${wrapClass}"><del class="diffkit-deleted">${escapeHtml(change.content)}</del></div></div>`;
}

function renderAddLine(change: Change, lineNumbers: boolean, wrapLines: boolean): string {
  let gutter = '';
  if (lineNumbers) {
    gutter = `<div class="diffkit-gutter"><span class="diffkit-line-old"></span><span class="diffkit-line-new">${change.newLineNumber ?? ''}</span></div>`;
  }
  const wrapClass = wrapLines ? ' diffkit-wrap' : '';
  return `<div class="diffkit-line diffkit-add">${gutter}<div class="diffkit-content${wrapClass}"><ins class="diffkit-added">${escapeHtml(change.content)}</ins></div></div>`;
}

function renderCharDiffLine(
  delChange: Change,
  addChange: Change,
  lineNumbers: boolean,
  wrapLines: boolean,
  ignoreCase: boolean
): string {
  let gutter = '';
  if (lineNumbers) {
    gutter = `<div class="diffkit-gutter"><span class="diffkit-line-old">${delChange.oldLineNumber ?? ''}</span><span class="diffkit-line-new">${addChange.newLineNumber ?? ''}</span></div>`;
  }

  const segments = computeInlineDiff(delChange.content, addChange.content, {
    granularity: 'char',
    ignoreCase,
  });
  const content = segments
    .map((seg) => {
      const text = escapeHtml(seg.text);
      switch (seg.type) {
        case 'deleted':
          return `<del class="diffkit-deleted">${text}</del>`;
        case 'added':
          return `<ins class="diffkit-added">${text}</ins>`;
        default:
          return text;
      }
    })
    .join('');

  const wrapClass = wrapLines ? ' diffkit-wrap' : '';
  return `<div class="diffkit-line diffkit-modified">${gutter}<div class="diffkit-content${wrapClass}">${content}</div></div>`;
}

export default renderInline;
