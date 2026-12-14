"use client";

import { useEffect } from "react";

/**
 * Lenis smooth scrolling, for mouse and trackpad only (it leaves touch scrolling native anyway).
 * It loads after the page is idle, so phones never download or run it.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let destroy: (() => void) | undefined;
    let cancelled = false;
    const start = () =>
      import("lenis").then(({ default: Lenis }) => {
        if (cancelled) return;
        const lenis = new Lenis({ autoRaf: true, anchors: { offset: -72 }, lerp: 0.12 });
        destroy = () => lenis.destroy();
      });
    const idle = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 1));
    const id = idle(start);
    return () => {
      cancelled = true;
      (window.cancelIdleCallback ?? window.clearTimeout)(id);
      destroy?.();
    };
  }, []);
  return null;
}
