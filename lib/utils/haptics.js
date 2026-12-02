/**
 * Triggers subtle tactile vibration on mobile browsers that support the Vibration API,
 * while silently no-oping on desktop, iOS Safari (where unsupported), or reduced-motion.
 */
export function haptic(style = "light") {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (typeof navigator.vibrate !== "function") return;
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (style === "success") {
      navigator.vibrate([10, 28, 12]);
    } else if (style === "medium") {
      navigator.vibrate(14);
    } else {
      navigator.vibrate(8);
    }
  } catch {
    // Ignore vibration permission errors
  }
}
