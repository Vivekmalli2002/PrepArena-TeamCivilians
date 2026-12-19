"use client";

import { useEffect, useState } from "react";
import { parseCbrt, type CbrtItem } from "./cbrt";

let cache: CbrtItem[] | null = null;

/** The practice questions with their subject, unit and chapter (public/data/cbrt.json), loaded once. */
export function useCbrtItems() {
  const [items, setItems] = useState<CbrtItem[] | null>(cache);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (cache) return;
    let live = true;
    fetch("/data/cbrt.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        cache = parseCbrt(j);
        if (live) setItems(cache);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, []);
  return { items, failed };
}
