import { memo } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const TINTS = [
  "bg-teal-100 text-teal-900 ring-1 ring-teal-200 dark:bg-teal-950/70 dark:text-teal-200 dark:ring-teal-800/70",
  "bg-slate-200 text-slate-800 ring-1 ring-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700",
  "bg-amber-100 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/70 dark:text-amber-200 dark:ring-amber-800/70",
  "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/70 dark:text-emerald-200 dark:ring-emerald-800/70",
  "bg-sky-100 text-sky-900 ring-1 ring-sky-200 dark:bg-sky-950/70 dark:text-sky-200 dark:ring-sky-800/70",
  "bg-indigo-100 text-indigo-900 ring-1 ring-indigo-200 dark:bg-indigo-950/70 dark:text-indigo-200 dark:ring-indigo-800/70",
];

const BAR_SWATCHES = ["#0D9488", "#64748B", "#D97706", "#059669", "#0284C7", "#4F46E5"];

const RING_RADIUS = 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function avatarColor(idOrName = "") {
  return BAR_SWATCHES[hash(idOrName) % BAR_SWATCHES.length];
}

export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const Avatar = memo(function Avatar({ name, id, size = "md", progress, settled = false, className }) {
  const tint = TINTS[hash(id || name || "") % TINTS.length];
  const sizeClasses =
    size === "sm" ? "h-6 w-6 text-[10px]" : size === "lg" ? "h-11 w-11 text-[14px]" : "h-8 w-8 text-[11.5px]";

  const showRing = progress !== undefined || settled;
  if (!showRing) {
    return (
      <span
        className={cn("inline-flex shrink-0 items-center justify-center rounded-full font-semibold", sizeClasses, tint, className)}
        aria-hidden="true"
      >
        {initials(name)}
      </span>
    );
  }

  const pct = Math.max(0, Math.min(100, Number.isFinite(progress) ? progress : settled ? 100 : 0));
  const isComplete = settled || pct >= 100;
  const dashOffset = RING_CIRCUMFERENCE * (1 - pct / 100);

  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", sizeClasses, className)} aria-hidden="true">
      <svg viewBox="0 0 40 40" className="pointer-events-none absolute -inset-[3px] h-[calc(100%+6px)] w-[calc(100%+6px)] -rotate-90">
        <circle
          cx="20"
          cy="20"
          r={RING_RADIUS}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          className="text-slate-200/90 dark:text-slate-700/80"
        />
        {pct > 0 && (
          <circle
            cx="20"
            cy="20"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={cn(
              "transition-[stroke-dashoffset] duration-500 ease-out",
              isComplete ? "text-emerald-500 dark:text-mint" : "text-mint-deep dark:text-mint"
            )}
          />
        )}
      </svg>
      <span className={cn("inline-flex h-full w-full items-center justify-center rounded-full font-semibold ring-0", tint)}>
        {initials(name)}
      </span>
      {isComplete && (
        <span
          className={cn(
            "pointer-events-none absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white animate-in zoom-in-50 duration-200 dark:bg-mint dark:text-slate-950 dark:ring-slate-900",
            size === "lg" ? "h-4 w-4" : "h-3.5 w-3.5"
          )}
        >
          <Check className={size === "lg" ? "h-2.5 w-2.5" : "h-2 w-2"} strokeWidth={3.2} />
        </span>
      )}
    </span>
  );
});
