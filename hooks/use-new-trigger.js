"use client";

import { useEffect, useRef } from "react";

const OPEN_NEW_EVENT = "utang:open-new";

/**
 * Navigates to `targetPath?new=1`, or dispatches an immediate client event when
 * already on `targetPath` so the create dialog opens without a server round-trip
 * or getting blocked by an identical URL.
 */
export function triggerNewRoute(router, currentPathname, targetPath, targetKey) {
  if (currentPathname === targetPath && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_NEW_EVENT, { detail: targetKey }));
    return;
  }
  router.push(`${targetPath}?new=1`);
}

/**
 * Keeps a view's create dialog synchronized with `?new=1` navigations (including
 * when already mounted) and `utang:open-new` events, and strips `?new=1` from the
 * URL so subsequent "New ..." triggers work again immediately.
 */
export function useOpenNewTrigger(targetKey, initialOpen, onOpen) {
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (!initialOpen) return;
    onOpenRef.current?.();
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (url.searchParams.has("new") || url.searchParams.has("member")) {
        url.searchParams.delete("new");
        url.searchParams.delete("member");
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
      }
    }
  }, [initialOpen]);

  useEffect(() => {
    function handleOpen(e) {
      if (e.detail === targetKey) {
        onOpenRef.current?.();
      }
    }
    window.addEventListener(OPEN_NEW_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_NEW_EVENT, handleOpen);
  }, [targetKey]);
}
