"use client";

import { useEffect, useEffectEvent } from "react";

// A remounted route fetches on mount. Only refresh retained pages, once per history traversal.
export function useGachaRestore(refresh: () => void) {
  const restored = useEffectEvent(refresh);
  useEffect(() => {
    const path = window.location.pathname;
    let restoring = false;
    let timer: number | undefined;
    function resume() {
      if (restoring || window.location.pathname !== path) return;
      restoring = true;
      restored();
      timer = window.setTimeout(() => { restoring = false; }, 0);
    }
    function show(event: PageTransitionEvent) {
      if (event.persisted) resume();
    }
    window.addEventListener("pageshow", show);
    window.addEventListener("popstate", resume);
    return () => {
      window.removeEventListener("pageshow", show);
      window.removeEventListener("popstate", resume);
      window.clearTimeout(timer);
    };
  }, []);
}
