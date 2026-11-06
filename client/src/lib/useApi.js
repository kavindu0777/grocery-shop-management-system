import { useCallback, useEffect, useState } from 'react';

// Loads data when the page opens (and again when deps change).
//   const { data, error, loading, reload } = useApi(() => api.items.list({ search }), [search]);
// Call reload() after saving something to refresh the list.
export function useApi(load, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      setState({ data: await run(), error: null, loading: false });
    } catch (err) {
      setState({ data: null, error: err.message, loading: false });
    }
  }, [run]);

  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}
