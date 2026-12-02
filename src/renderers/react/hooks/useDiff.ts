/**
 * useDiff hook for computing diffs
 */

import { useState, useEffect, useMemo } from 'react';
import type { DiffResult } from '../../../core/types.js';
import type { UseDiffOptions, UseDiffResult } from '../types.js';
import { createDiff } from '../../../core/diff-engine.js';

/**
 * Hook to compute diff between two strings
 */
export function useDiff(
  oldContent: string,
  newContent: string,
  options?: UseDiffOptions
): UseDiffResult {
  // Memoize options to prevent unnecessary recalculations
  const memoizedOptions = useMemo(
    () => ({
      algorithm: options?.algorithm ?? 'myers',
      granularity: options?.granularity ?? 'line',
      context: options?.context ?? 3,
      ignoreWhitespace: options?.ignoreWhitespace,
      ignoreCase: options?.ignoreCase,
      trimLines: options?.trimLines,
    }),
    [
      options?.algorithm,
      options?.granularity,
      options?.context,
      options?.ignoreWhitespace,
      options?.ignoreCase,
      options?.trimLines,
    ]
  );

  // Compute diff synchronously (no state updates during render)
  const computed = useMemo((): { result: DiffResult | null; error: Error | null } => {
    try {
      return { result: createDiff(oldContent, newContent, memoizedOptions), error: null };
    } catch (err) {
      return { result: null, error: err instanceof Error ? err : new Error(String(err)) };
    }
  }, [oldContent, newContent, memoizedOptions]);

  return { result: computed.result, loading: false, error: computed.error };
}

/**
 * Async version of useDiff for large files
 */
export function useDiffAsync(
  oldContent: string,
  newContent: string,
  options?: UseDiffOptions
): UseDiffResult {
  const [result, setResult] = useState<DiffResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    const computeDiff = async () => {
      setLoading(true);
      setError(null);

      try {
        // Use setTimeout to allow UI to update
        await new Promise((resolve) => window.setTimeout(resolve, 0));

        if (cancelled) return;

        const diff = createDiff(oldContent, newContent, options);

        if (!cancelled) {
          setResult(diff);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err : new Error(String(err)));
          setLoading(false);
        }
      }
    };

    void computeDiff();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the diff options are compared field by field, not by object identity
  }, [
    oldContent,
    newContent,
    options?.algorithm,
    options?.granularity,
    options?.context,
    options?.ignoreWhitespace,
    options?.ignoreCase,
    options?.trimLines,
  ]);

  return { result, loading, error };
}

export default useDiff;
