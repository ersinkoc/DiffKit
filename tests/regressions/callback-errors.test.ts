/**
 * Regression (sweep 3, errors from user callbacks):
 * - useCopyToClipboard: a throwing `onSuccess` turned a successful copy into a failure
 *   (status 'error', `onError` called with the callback's error, `copy()` resolved false).
 * - useCollapsible / useHunkCollapse: `onChange` ran inside a state updater, so a throwing
 *   `onChange` crashed the render and dropped the change instead of reaching the caller.
 *
 * vitest runs in node without a DOM; the components under test render null, so react-dom
 * only needs a container-shaped object.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { act, createElement, type FunctionComponent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  useCollapsible,
  useCopyToClipboard,
  useHunkCollapse,
  type CollapsibleResult,
  type CopyToClipboardResult,
  type HunkCollapseResult,
} from '../../src/renderers/react/index.js';
import type { Hunk } from '../../src/core/types.js';

const g = globalThis as Record<string, unknown>;
g.IS_REACT_ACT_ENVIRONMENT = true;
g.window = { HTMLIFrameElement: class {} };
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText: () => Promise.resolve() } },
  configurable: true,
});
afterAll(() => {
  delete g.window;
  delete g.IS_REACT_ACT_ENVIRONMENT;
  if (originalNavigator) Object.defineProperty(globalThis, 'navigator', originalNavigator);
});

async function mount(component: FunctionComponent): Promise<() => void> {
  const container = {
    nodeType: 1,
    nodeName: 'DIV',
    tagName: 'DIV',
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    ownerDocument: { addEventListener: () => undefined, removeEventListener: () => undefined },
    textContent: '',
  };
  const root = createRoot(container as unknown as HTMLElement);
  await act(async () => root.render(createElement(component)));
  return () => act(() => root.unmount());
}

const hunk: Hunk = {
  header: '@@ -1 +1 @@',
  oldStart: 1,
  oldLines: 1,
  newStart: 1,
  newLines: 1,
  changes: [],
};

describe('useCopyToClipboard onSuccess errors', () => {
  it('reject copy() without turning the copy into a failure', async () => {
    let api!: CopyToClipboardResult;
    const onErrorCalls: Error[] = [];
    const unmount = await mount(() => {
      api = useCopyToClipboard({
        onSuccess: () => {
          throw new Error('toast failed');
        },
        onError: (error) => void onErrorCalls.push(error),
      });
      return null;
    });
    let outcome: unknown;
    await act(async () => {
      outcome = await api.copy('text').catch((error: unknown) => error);
    });
    expect(outcome).toEqual(new Error('toast failed'));
    expect(api.status).toBe('success');
    expect(onErrorCalls).toEqual([]);
    unmount();
  });
});

describe('collapse onChange errors', () => {
  it('useCollapsible: reach the caller after the change is committed', async () => {
    let api!: CollapsibleResult;
    const unmount = await mount(() => {
      api = useCollapsible([hunk, hunk], {
        onChange: () => {
          throw new Error('onChange failed');
        },
      });
      return null;
    });
    let thrown: unknown;
    await act(async () => {
      try {
        api.toggle(0);
      } catch (error) {
        thrown = error;
      }
    });
    expect(thrown).toEqual(new Error('onChange failed'));
    expect(api.isCollapsed(0)).toBe(true);
    expect(api.collapsedCount).toBe(1);
    unmount();
  });

  it('useHunkCollapse: reach the caller after the change is committed', async () => {
    let api!: HunkCollapseResult;
    const unmount = await mount(() => {
      api = useHunkCollapse({
        onChange: () => {
          throw new Error('onChange failed');
        },
      });
      return null;
    });
    let thrown: unknown;
    await act(async () => {
      try {
        api.toggle();
      } catch (error) {
        thrown = error;
      }
    });
    expect(thrown).toEqual(new Error('onChange failed'));
    expect(api.isCollapsed).toBe(true);
    unmount();
  });
});
