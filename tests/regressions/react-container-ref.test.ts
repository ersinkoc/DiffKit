/**
 * Regression (1.1.1): `useKeyboardNavigation().containerRef` was typed
 * `RefObject<HTMLDivElement | null>`, which @types/react 18 rejects as a `ref`
 * prop (`<div ref={containerRef}>` failed with TS2322). The assignment below is
 * the exact check JSX performs; `npm run typecheck` fails on the old typing.
 */
import { describe, it, expect } from 'vitest';
import { createElement, type ComponentProps } from 'react';
import { renderToString } from 'react-dom/server';
import {
  useKeyboardNavigation,
  type KeyboardNavigationResult,
} from '../../src/renderers/react/index.js';

describe('useKeyboardNavigation containerRef', () => {
  it('can be passed as the ref of a div', () => {
    let captured: KeyboardNavigationResult['containerRef'] | undefined;

    function List({ lines }: { lines: string[] }) {
      const { containerRef, containerProps, getItemProps } = useKeyboardNavigation(lines.length);
      captured = containerRef;
      const ref: ComponentProps<'div'>['ref'] = containerRef;
      return createElement(
        'div',
        { ref, ...containerProps },
        lines.map((line, i) => createElement('div', { key: i, ...getItemProps(i) }, line))
      );
    }

    const html = renderToString(createElement(List, { lines: ['a', 'b'] }));
    expect(html).toContain('role="listbox"');
    expect(html).toContain('>a</div>');
    // Not mounted on the server: the ref stays empty.
    expect(captured).toBeDefined();
    expect(captured!.current).toBeNull();
  });
});
