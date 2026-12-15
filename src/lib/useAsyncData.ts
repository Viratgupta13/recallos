import { useCallback, useEffect, useState } from 'react';

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string;
}

// Loads data on mount (and whenever `fetcher` changes). State is only set from
// the promise callbacks, never synchronously inside the effect. `fetcher` must
// be stable: a module-level function or one wrapped in useCallback.
export function useAsyncData<T>(fetcher: () => Promise<T>, errorMessage = 'Failed to load data.') {
  const [state, setState] = useState<AsyncState<T>>({ data: null, loading: true, error: '' });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetcher().then(
      data => { if (!cancelled) setState({ data, loading: false, error: '' }); },
      () => { if (!cancelled) setState(s => ({ ...s, loading: false, error: errorMessage })); }
    );
    return () => { cancelled = true; };
  }, [fetcher, nonce, errorMessage]);

  // For retry buttons and after mutations: shows the loading state, then refetches.
  const reload = useCallback(() => {
    setState(s => ({ ...s, loading: true, error: '' }));
    setNonce(n => n + 1);
  }, []);

  // Replace the loaded data locally (e.g. after a delete) without refetching.
  const setData = useCallback((update: (prev: T | null) => T | null) => {
    setState(s => ({ ...s, data: update(s.data) }));
  }, []);

  return { ...state, reload, setData };
}
