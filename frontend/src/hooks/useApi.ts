import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";

/** Loads a GET endpoint; keeps old data on screen while reloading. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const sequence = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++sequence.current;
    try {
      const data = await api.get<T>(path);
      if (mine === sequence.current) setState({ path, data });
    } catch (e) {
      if (mine === sequence.current) setState((s) => ({ path, data: s.path === path ? s.data : undefined, error: (e as Error).message }));
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  const fresh = state.path === path;
  const data = fresh ? state.data : undefined;
  const error = fresh ? state.error : undefined;
  return { data, error, loading: !data && !error, reload };
}
