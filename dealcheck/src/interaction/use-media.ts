"use client";
import { useSyncExternalStore } from "react";

/** Na serwerze i przy pierwszym renderze zwraca `fallback`. */
export function useMedia(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => matchMedia(query).matches,
    () => fallback,
  );
}
