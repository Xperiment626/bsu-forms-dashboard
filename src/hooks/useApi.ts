'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  isLoading: boolean;
  refetch: () => void;
}

interface Result<T> {
  /** The request key this result belongs to. */
  key: string | null;
  data: T | null;
  error: string | null;
}

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string; detail?: string };
    if (body?.error) return body.error;
  } catch {
    /* fall through to the generic message */
  }
  return `Request failed (${response.status} ${response.statusText || 'error'}).`;
}

/**
 * Fetches from the app's own API. Every screen goes through here so loading and
 * error handling is uniform — and so that when the mock repository is replaced by a
 * real database, nothing on the client changes.
 *
 * Pass `null` to skip the request (for dependent queries).
 *
 * Loading is *derived*, not stored: a result carries the key it was fetched for, and
 * the hook is loading whenever the latest result predates the current key. That keeps
 * the effect free of synchronous setState (which triggers a second render pass before
 * paint) and makes it impossible for a stale response to land as fresh data.
 */
export function useApi<T>(url: string | null): ApiState<T> {
  const [nonce, setNonce] = useState(0);
  const [result, setResult] = useState<Result<T>>({ key: null, data: null, error: null });
  const requestId = useRef(0);

  // Distinct per URL *and* per refetch, so refetching the same URL still shows loading.
  const key = url === null ? null : `${nonce} ${url}`;

  useEffect(() => {
    if (url === null || key === null) return;

    const id = ++requestId.current;
    const controller = new AbortController();

    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(await readError(response));
        return (await response.json()) as T;
      })
      .then((data) => {
        if (id !== requestId.current) return;
        setResult({ key, data, error: null });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || id !== requestId.current) return;
        setResult({
          key,
          data: null,
          error:
            err instanceof Error ? err.message : 'Could not load this data. Please try again.',
        });
      });

    return () => controller.abort();
  }, [url, key]);

  const refetch = useCallback(() => setNonce((n) => n + 1), []);

  const isCurrent = result.key === key;

  return {
    data: isCurrent ? result.data : null,
    error: isCurrent ? result.error : null,
    isLoading: key !== null && !isCurrent,
    refetch,
  };
}
