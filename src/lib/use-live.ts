"use client";
import { useEffect, useRef, useState } from "react";
import type { LiveEvent } from "./events/bus";

/** Un singur EventSource pe pagină, partajat între toți abonații (limita de conexiuni HTTP/1.1 din browser). */
type Sub = { onEvent: (e: LiveEvent) => void; onStatus: (connected: boolean) => void };
const subs = new Set<Sub>();
let source: EventSource | null = null;
let isConnected = false;

function ensureSource() {
  if (source) return;
  source = new EventSource("/api/stream");
  source.addEventListener("hello", () => { isConnected = true; subs.forEach((s) => s.onStatus(true)); });
  source.addEventListener("change", (ev) => {
    const e = JSON.parse((ev as MessageEvent).data) as LiveEvent;
    subs.forEach((s) => s.onEvent(e));
  });
  source.onerror = () => { isConnected = false; subs.forEach((s) => s.onStatus(false)); };
}

function subscribeLive(sub: Sub) {
  subs.add(sub);
  ensureSource();
  if (isConnected) sub.onStatus(true);
  return () => {
    subs.delete(sub);
    if (subs.size === 0 && source) { source.close(); source = null; isConnected = false; }
  };
}

/** Evenimente live brute (fără refetch). */
export function useLiveEvents(onEvent: (e: LiveEvent) => void) {
  const ref = useRef(onEvent);
  useEffect(() => { ref.current = onEvent; });
  useEffect(() => subscribeLive({ onEvent: (e) => ref.current(e), onStatus: () => {} }), []);
}

/**
 * Abonare SSE + refetch coalescat. La fiecare eveniment relevant reîncarcă datele de la `url`.
 * `onEvent` primește evenimentul brut (pentru animații/flash).
 */
export function useLiveData<T>(url: string | null, initial: T, opts?: { filter?: (e: LiveEvent) => boolean; onEvent?: (e: LiveEvent) => void }) {
  const [data, setData] = useState<T>(initial);
  const [connected, setConnected] = useState(false);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const optsRef = useRef(opts);
  useEffect(() => { optsRef.current = opts; });

  useEffect(() => {
    if (!url) return;
    let closed = false;
    const refetch = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const mine = ++seq.current;
        try {
          const res = await fetch(url, { cache: "no-store", headers: { "x-cinc-refresh": "1" } });
          if (!res.ok) return;
          const json = (await res.json()) as T;
          if (!closed && mine === seq.current) setData(json);
        } catch { /* reîncercăm la următorul eveniment */ }
      }, 80);
    };
    refetch();
    const unsub = subscribeLive({
      onStatus: (c) => { setConnected(c); if (c) refetch(); },
      onEvent: (e) => {
        optsRef.current?.onEvent?.(e);
        if (!optsRef.current?.filter || optsRef.current.filter(e)) refetch();
      },
    });
    return () => { closed = true; unsub(); if (timer.current) clearTimeout(timer.current); };
  }, [url]);

  return { data, connected };
}
