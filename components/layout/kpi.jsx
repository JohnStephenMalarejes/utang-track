"use client";

import { cn, formatPHP } from "@/lib/utils";
import { useAnimatedNumber } from "@/hooks/use-animated-number";
import { maskMoney, useUI } from "@/components/layout/ui-provider";

const PESO_RE = /^(-?)₱([\d,]+)\.(\d{2})$/;
const INT_RE = /^-?\d+$/;

function parseAnimatable(value) {
  if (typeof value !== "string") return { kind: "raw", target: 0 };
  const pesoMatch = value.match(PESO_RE);
  if (pesoMatch) {
    const sign = pesoMatch[1] === "-" ? -1 : 1;
    const whole = Number.parseInt(pesoMatch[2].replace(/,/g, ""), 10) || 0;
    const frac = Number.parseInt(pesoMatch[3], 10) || 0;
    return { kind: "peso", target: sign * (whole * 100 + frac) };
  }
  if (INT_RE.test(value)) {
    return { kind: "int", target: Number.parseInt(value, 10) || 0 };
  }
  return { kind: "raw", target: 0 };
}

/** One bordered strip, cells separated by hairlines. */
export function KpiStrip({ className, children, cols = 4 }) {
  return (
    <div
      className={cn(
        "grid gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 shadow-card dark:border-slate-800 dark:bg-slate-800 [&>*]:bg-white dark:[&>*]:bg-slate-900",
        cols === 3 ? "grid-cols-3" : "grid-cols-2 xl:grid-cols-4",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Kpi({ label, value, hint, tone, children }) {
  const { privacyMode } = useUI();
  const parsed = parseAnimatable(value);
  const animated = useAnimatedNumber(parsed.target);

  const formatted =
    parsed.kind === "peso"
      ? formatPHP(animated)
      : parsed.kind === "int"
        ? String(animated)
        : value;
  const displayValue = maskMoney(formatted, privacyMode);

  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-3.5 py-3 text-slate-900 dark:text-slate-100 sm:gap-2 sm:px-5 sm:py-4">
      <p className="eyebrow flex items-center gap-1.5 truncate text-[10px] text-slate-600 dark:text-slate-400 sm:text-[11px]">
        {tone && <span className={cn("h-2 w-2 shrink-0 rounded-full", tone)} aria-hidden="true" />}
        <span className="truncate">{label}</span>
      </p>
      <p className="tabular truncate text-[18px] font-semibold leading-none tracking-[-0.03em] text-slate-900 dark:text-slate-100 sm:text-[24px]">
        {displayValue}
      </p>
      {hint && <p className="truncate text-[11px] text-slate-600 dark:text-slate-400 sm:text-[12px]">{hint}</p>}
      {children}
    </div>
  );
}

/** Thin progress meter: how much of what was owed has come back. */
export function Meter({ value, className, tone = "bg-mint-deep dark:bg-mint" }) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800", className)}
      role="meter"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className={cn("h-full rounded-full transition-[width] duration-500", tone)} style={{ width: `${pct}%` }} />
    </div>
  );
}
