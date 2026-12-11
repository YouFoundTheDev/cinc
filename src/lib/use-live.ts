"use client";
import { useEffect, useRef, useState } from "react";
import type { LiveEvent } from "./events/bus";

/**
 * Abonare SSE + refetch coalescat. La fiecare eveniment relevant reîncarcă datele de la `url`.
 * `onEvent` primește evenimentul brut (pentru animații/flash).
 */
export function useLiveData<T>(url: string, initial: T, opts?: { filter?: (e: LiveEvent) => boolean; onEvent?: (e: LiveEvent) => void }) {
  const [data, setData] = useState<T>(initial);
  const [connected, setConnected] = useState(false);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optsRef = useRef(opts);
  useEffect(() => { optsRef.current = opts; });

  useEffect(() => {
    let closed = false;
    const refetch = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const mine = ++seq.current;
        try {
          const res = await fetch(url, { cache: "no-store" });
          if (!res.ok) return;
          const json = (await res.json()) as T;
          if (!closed && mine === seq.current) setData(json);
        } catch { /* reîncercăm la următorul eveniment */ }
      }, 80);
    };
    const es = new EventSource("/api/stream");
    es.addEventListener("hello", () => { setConnected(true); refetch(); });
    es.addEventListener("change", (ev) => {
      const e = JSON.parse((ev as MessageEvent).data) as LiveEvent;
      optsRef.current?.onEvent?.(e);
      if (!optsRef.current?.filter || optsRef.current.filter(e)) refetch();
    });
    es.onerror = () => setConnected(false);
    return () => { closed = true; es.close(); if (timer.current) clearTimeout(timer.current); };
  }, [url]);

  return { data, connected };
}
