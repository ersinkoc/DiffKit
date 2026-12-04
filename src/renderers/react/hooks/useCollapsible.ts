/**
 * Collapsible hunks hook
 *
 * Provides state management for collapsing/expanding hunks in diff views.
 */

import { useState, useCallback, useMemo, useRef } from 'react';
import type { Hunk } from '../../../core/types.js';

/**
 * Collapse state for hunks
 */
export type CollapseState = 'collapsed' | 'expanded' | 'auto';

/**
 * Options for collapsible hunks
 */
export interface CollapsibleOptions {
  /** Initial state for all hunks */
  defaultState?: CollapseState;
  /** Auto-collapse hunks larger than this many lines */
  autoCollapseThreshold?: number;
  /** Remember collapsed state between re-renders */
  persistent?: boolean;
  /** Callback when collapse state changes */
  onChange?: (hunkIndex: number, isCollapsed: boolean) => void;
}

/**
 * Result from useCollapsible hook
 */
export interface CollapsibleResult {
  /** Check if a hunk is collapsed */
  isCollapsed: (hunkIndex: number) => boolean;
  /** Toggle a hunk's collapsed state */
  toggle: (hunkIndex: number) => void;
  /** Expand a specific hunk */
  expand: (hunkIndex: number) => void;
  /** Collapse a specific hunk */
  collapse: (hunkIndex: number) => void;
  /** Expand all hunks */
  expandAll: () => void;
  /** Collapse all hunks */
  collapseAll: () => void;
  /** Get the number of collapsed hunks */
  collapsedCount: number;
  /** Get the number of expanded hunks */
  expandedCount: number;
}

/**
 * Hook for managing collapsible hunks
 */
export function useCollapsible(hunks: Hunk[], options: CollapsibleOptions = {}): CollapsibleResult {
  const { defaultState = 'expanded', autoCollapseThreshold = 50, onChange } = options;

  // Calculate initial state based on options
  const initialState = useMemo(() => {
    const state = new Map<number, boolean>();

    hunks.forEach((hunk, index) => {
      if (defaultState === 'collapsed') {
        state.set(index, true);
      } else if (defaultState === 'auto') {
        // Auto-collapse large hunks
        const lineCount = hunk.changes.length;
        state.set(index, lineCount > autoCollapseThreshold);
      } else {
        state.set(index, false);
      }
    });

    return state;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 1.x: recomputed when the number of hunks changes, not on every new hunks array
  }, [hunks.length, defaultState, autoCollapseThreshold]);

  const [collapsedState, setCollapsedState] = useState<Map<number, boolean>>(initialState);

  const isCollapsed = useCallback(
    (hunkIndex: number): boolean => {
      return collapsedState.get(hunkIndex) ?? false;
    },
    [collapsedState]
  );

  // The latest state, kept here so that every action computes the next state
  // and calls onChange outside a state updater: React runs updaters during
  // render, where a throwing onChange would crash the tree and drop the change.
  const latest = useRef(collapsedState);

  /** Commit `next`, then notify; an onChange error is rethrown to the caller. */
  const commit = useCallback(
    (next: Map<number, boolean>, changes: Array<[number, boolean]>) => {
      latest.current = next;
      setCollapsedState(next);
      notifyAll(changes, (index, collapsed) => onChange?.(index, collapsed));
    },
    [onChange]
  );

  const toggle = useCallback(
    (hunkIndex: number) => {
      const prev = latest.current;
      const newState = new Map(prev);
      const currentlyCollapsed = prev.get(hunkIndex) ?? false;
      newState.set(hunkIndex, !currentlyCollapsed);
      commit(newState, [[hunkIndex, !currentlyCollapsed]]);
    },
    [commit]
  );

  const expand = useCallback(
    (hunkIndex: number) => {
      const prev = latest.current;
      if (!prev.get(hunkIndex)) return;
      const newState = new Map(prev);
      newState.set(hunkIndex, false);
      commit(newState, [[hunkIndex, false]]);
    },
    [commit]
  );

  const collapse = useCallback(
    (hunkIndex: number) => {
      const prev = latest.current;
      if (prev.get(hunkIndex)) return;
      const newState = new Map(prev);
      newState.set(hunkIndex, true);
      commit(newState, [[hunkIndex, true]]);
    },
    [commit]
  );

  const setAll = useCallback(
    (collapsed: boolean) => {
      const newState = new Map(latest.current);
      const changes: Array<[number, boolean]> = [];
      for (const key of newState.keys()) {
        newState.set(key, collapsed);
        changes.push([key, collapsed]);
      }
      commit(newState, changes);
    },
    [commit]
  );

  const expandAll = useCallback(() => setAll(false), [setAll]);

  const collapseAll = useCallback(() => setAll(true), [setAll]);

  const collapsedCount = useMemo(() => {
    let count = 0;
    collapsedState.forEach((isCollapsed) => {
      if (isCollapsed) count++;
    });
    return count;
  }, [collapsedState]);

  const expandedCount = useMemo(() => {
    return hunks.length - collapsedCount;
  }, [hunks.length, collapsedCount]);

  return {
    isCollapsed,
    toggle,
    expand,
    collapse,
    expandAll,
    collapseAll,
    collapsedCount,
    expandedCount,
  };
}

/**
 * State type for external use
 */
export type CollapsibleState = CollapseState;

/**
 * Options for single hunk collapse
 */
export interface HunkCollapseOptions {
  /** Initial collapsed state */
  initialCollapsed?: boolean;
  /** Callback when state changes */
  onChange?: (isCollapsed: boolean) => void;
}

/**
 * Result from useHunkCollapse hook
 */
export interface HunkCollapseResult {
  /** Current collapsed state */
  isCollapsed: boolean;
  /** Toggle collapsed state */
  toggle: () => void;
  /** Expand the hunk */
  expand: () => void;
  /** Collapse the hunk */
  collapse: () => void;
}

/**
 * Simple hook for managing a single hunk's collapse state
 */
export function useHunkCollapse(options: HunkCollapseOptions = {}): HunkCollapseResult {
  const { initialCollapsed = false, onChange } = options;
  const [isCollapsed, setIsCollapsed] = useState(initialCollapsed);

  // Kept here so that toggle() calls onChange outside a state updater (see useCollapsible)
  const latest = useRef(isCollapsed);

  const toggle = useCallback(() => {
    const newValue = !latest.current;
    latest.current = newValue;
    setIsCollapsed(newValue);
    onChange?.(newValue);
  }, [onChange]);

  const expand = useCallback(() => {
    if (latest.current) {
      latest.current = false;
      setIsCollapsed(false);
      onChange?.(false);
    }
  }, [onChange]);

  const collapse = useCallback(() => {
    if (!latest.current) {
      latest.current = true;
      setIsCollapsed(true);
      onChange?.(true);
    }
  }, [onChange]);

  return {
    isCollapsed,
    toggle,
    expand,
    collapse,
  };
}

/**
 * Call `notify` for every change even when one throws, then rethrow the first
 * error (the state is already committed).
 */
function notifyAll(
  changes: Array<[number, boolean]>,
  notify: (index: number, collapsed: boolean) => void
): void {
  let failed = false;
  let firstError: unknown;
  for (const [index, collapsed] of changes) {
    try {
      notify(index, collapsed);
    } catch (error) {
      if (!failed) {
        failed = true;
        firstError = error;
      }
    }
  }
  if (failed) throw firstError;
}

export default useCollapsible;
