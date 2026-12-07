import { useCallback, useEffect, useRef, useState } from 'react';

// Loads data when the page opens (and again when deps change).
//   const { data, error, loading, reload } = useApi(() => api.items.list({ search }), [search]);
// Call reload() after saving something to refresh the list.
//
// Only the LATEST request may update the page. If the user changes the dates
// (or the search) quickly, an older, slower answer can arrive after the newer
// one - it is ignored, so the cards never show numbers for old dates.
export function useApi(load, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const latest = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);

  const reload = useCallback(async () => {
    const requestNo = ++latest.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await run();
      if (requestNo === latest.current) setState({ data, error: null, loading: false });
    } catch (err) {
      if (requestNo === latest.current) setState({ data: null, error: err.message, loading: false });
    }
  }, [run]);

  useEffect(() => { reload(); }, [reload]);

  // ignore answers that arrive after the page was closed
  useEffect(() => () => { latest.current += 1; }, []);

  return { ...state, reload };
}
