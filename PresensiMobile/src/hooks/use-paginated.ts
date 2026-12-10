import { useCallback, useEffect, useRef, useState } from "react";
import { api, errorMessage, type Page } from "@/lib/api";

export function usePaginated<T>(path: string | null) {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<Page<T>["meta"] | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState("");
  const generation = useRef(0);
  const load = useCallback(async (page = 1, append = false) => {
    if (!path) return;
    const current = ++generation.current;
    setLoading(true); setError("");
    try {
      const result = await api<Page<T>>(`${path}${path.includes("?") ? "&" : "?"}page=${page}`);
      if (current === generation.current) {
        setItems(previous => append ? [...previous, ...result.data] : result.data);
        setMeta(result.meta);
      }
    } catch (failure) {
      if (current === generation.current) setError(errorMessage(failure));
    } finally { if (current === generation.current) setLoading(false); }
  }, [path]);
  const invalidate = useCallback(() => { ++generation.current; }, []);
  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setItems([]); setMeta(null);
      void load();
    });
    return () => { active = false; invalidate(); };
  }, [load, invalidate]);
  return { items, meta, loading, error, reload: () => load(), loadMore: () => load((meta?.current_page ?? 0) + 1, true), hasMore: !!meta && meta.current_page < meta.last_page };
}
