/**
 * React SplitView shows the new text of unchanged lines in the new column.
 */
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createDiff } from '../../src/core/diff-engine.js';
import { SplitView } from '../../src/renderers/react/SplitView.js';

// SplitView has no ignoreWhitespace prop; feed it a result computed with it
vi.mock('../../src/renderers/react/hooks/useDiff.js', () => ({
  useDiff: () => ({
    result: createDiff('    a\nb\n', 'a\nc\n', { ignoreWhitespace: true }),
    loading: false,
    error: null,
  }),
}));

describe('SplitView', () => {
  it('renders newContent of unchanged lines in the right column', () => {
    const html = renderToStaticMarkup(createElement(SplitView, { old: '', new: '' }));
    const content = (side: string): string =>
      new RegExp(
        `diffkit-${side} diffkit-normal".*?<div class="diffkit-content">([^<]*)</div>`
      ).exec(html)![1]!;
    expect(content('left')).toBe('    a');
    expect(content('right')).toBe('a');
  });
});
