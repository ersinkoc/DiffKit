/**
 * React views accept the comparison options ignoreWhitespace / ignoreCase /
 * trimLines (they were dropped, so newContent never reached the split view).
 */
import { describe, it, expect } from 'vitest';
import { createElement, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { DiffView } from '../../src/renderers/react/DiffView.js';
import { SplitView } from '../../src/renderers/react/SplitView.js';
import { UnifiedView } from '../../src/renderers/react/UnifiedView.js';
import { InlineView } from '../../src/renderers/react/InlineView.js';
import { VirtualizedUnifiedView } from '../../src/renderers/react/VirtualizedUnifiedView.js';
import type { DiffViewProps } from '../../src/renderers/react/types.js';

const render = <P extends object>(component: ComponentType<P>, props: P): string =>
  renderToStaticMarkup(createElement(component, props));

const rightNormal = (html: string): string[] =>
  [
    ...html.matchAll(
      /diffkit-right diffkit-normal".*?<div class="diffkit-content">([^<]*)<\/div>/g
    ),
  ].map((m) => m[1]!);

describe('React comparison props', () => {
  it('SplitView (directly and through DiffView) shows the new text of ignored-difference lines', () => {
    expect(
      rightNormal(render(SplitView, { old: '    a\nb\n', new: 'a\nc\n', ignoreWhitespace: true }))
    ).toEqual(['a']);
    const props: DiffViewProps = {
      old: 'Hello\nb\n',
      new: 'hello\nc\n',
      mode: 'split',
      ignoreCase: true,
    };
    expect(rightNormal(render(DiffView, props))).toEqual(['hello']);
    // Without the option the line is a change
    expect(rightNormal(render(SplitView, { old: '    a\nb\n', new: 'a\nc\n' }))).toEqual([]);
  });

  it('unified, inline and virtualized views honour the options', () => {
    const same = 'No differences found';
    expect(render(UnifiedView, { old: 'Hello\n', new: 'hello\n', ignoreCase: true })).toContain(
      same
    );
    expect(render(InlineView, { old: ' x \n', new: 'x\n', trimLines: true })).toContain(same);
    expect(
      render(UnifiedView, { old: '  x\n', new: 'x\n', ignoreWhitespace: 'leading' })
    ).toContain(same);
    expect(
      render(UnifiedView, { old: 'x  \n', new: 'x\n', ignoreWhitespace: 'leading' })
    ).not.toContain(same);
    expect(render(VirtualizedUnifiedView, { old: ' x \n', new: 'x\n' })).toContain(
      'diffkit-line diffkit-delete'
    );
    expect(
      render(VirtualizedUnifiedView, { old: ' x \n', new: 'x\n', trimLines: true })
    ).not.toContain('diffkit-line diffkit-delete');
  });
});
