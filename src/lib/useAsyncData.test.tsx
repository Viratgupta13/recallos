import { describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useAsyncData } from './useAsyncData';

describe('useAsyncData', () => {
  it('starts loading, then exposes the data', async () => {
    const fetcher = () => Promise.resolve([1, 2, 3]);
    const { result } = renderHook(() => useAsyncData(fetcher));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual([1, 2, 3]);
    expect(result.current.error).toBe('');
  });

  it('shows the given error message when the fetch fails', async () => {
    const fetcher = () => Promise.reject(new Error('boom'));
    const { result } = renderHook(() => useAsyncData(fetcher, 'Could not load.'));
    await waitFor(() => expect(result.current.error).toBe('Could not load.'));
    expect(result.current.loading).toBe(false);
  });

  it('reload fetches again, and setData edits locally', async () => {
    let calls = 0;
    const fetcher = () => Promise.resolve(++calls);
    const { result } = renderHook(() => useAsyncData(fetcher));
    await waitFor(() => expect(result.current.data).toBe(1));
    act(() => result.current.reload());
    await waitFor(() => expect(result.current.data).toBe(2));
    act(() => result.current.setData(n => (n ?? 0) + 10));
    expect(result.current.data).toBe(12);
  });
});
