"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/layout/empty-state";
import { maskMoney, useUI } from "@/components/layout/ui-provider";
import { formatPHP } from "@/lib/utils";

// Accent leads; the rest step through ink and cool grays so categories stay distinct without a rainbow.
export const CHART_COLORS = ["#00ADB5", "#222831", "#5FC4C9", "#6B7380", "#A9B0BA", "#CDEFF0"];
const DARK_CHART_COLORS = ["#5CD3A3", "#38BDF8", "#818CF8", "#F59E0B", "#94A3B8", "#2DD4BF"];

const ACCENT_CHART_PRIMARY = {
  mint: { light: "#00ADB5", dark: "#5CD3A3" },
  ocean: { light: "#0284C7", dark: "#38BDF8" },
  violet: { light: "#7C3AED", dark: "#A78BFA" },
  amber: { light: "#D97706", dark: "#FBBF24" },
  mono: { light: "#1E293B", dark: "#E2E8F0" },
};

function primaryChartColor(accent, dark) {
  const pair = ACCENT_CHART_PRIMARY[accent] ?? ACCENT_CHART_PRIMARY.mint;
  return dark ? pair.dark : pair.light;
}

const pesos = (cents) => Math.round(cents) / 100;
const compact = (v) => (v >= 1000 ? `₱${+(v / 1000).toFixed(1)}k` : `₱${v}`);

function ChartTooltip({ active, payload, label, valueLabel, privacyMode }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const formatted = maskMoney(formatPHP(Math.round(Number(item.value) * 100)), privacyMode);
  return (
    <div className="rounded-md border bg-card px-3 py-2 text-[12px] text-card-foreground shadow-pop">
      <p className="mb-1 text-muted-foreground">{label ?? item.name}</p>
      <p className="tabular font-medium">
        {formatted}
        {valueLabel && <span className="ml-1.5 font-sans font-normal text-muted-foreground">{valueLabel}</span>}
      </p>
    </div>
  );
}

/** Charts only render after mount (recharts measures the DOM), which also gives us a loading skeleton. */
export function ChartCard({ title, description, empty, emptyText = "No data yet", className, aside, children }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <Card className={className}>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {aside}
      </CardHeader>
      <CardContent>
        <div className="h-60">
          {!mounted ? (
            <Skeleton className="h-full w-full" />
          ) : empty ? (
            <EmptyState icon={BarChart3} title={emptyText} className="h-full py-4" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              {children}
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/** Bar chart of { label, totalCents } rows (daily, weekly or monthly spending). */
export const SpendingBarChart = memo(function SpendingBarChart({ title, description, data, emptyText, tickInterval = "preserveStartEnd" }) {
  const { resolvedTheme, accent, privacyMode } = useUI();
  const dark = resolvedTheme === "dark";
  const axis = useMemo(() => ({ fontSize: 11, fill: dark ? "#94A3B8" : "#7A828E", fontFamily: "var(--font-geist-mono)" }), [dark]);
  const grid = dark ? "#1E293B" : "#EDF0F3";
  const cursorFill = dark ? "rgba(148, 163, 184, 0.08)" : "#F3F5F7";
  const barFill = primaryChartColor(accent, dark);

  const rows = useMemo(() => data.map((d) => ({ label: d.label, amount: pesos(d.totalCents) })), [data]);
  const total = useMemo(() => data.reduce((s, d) => s + d.totalCents, 0), [data]);
  const empty = total === 0;
  return (
    <ChartCard
      title={title}
      description={description}
      empty={empty}
      emptyText={emptyText}
      aside={<span className="tabular text-[13px] font-medium">{maskMoney(formatPHP(total), privacyMode)}</span>}
    >
      <BarChart data={rows} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={grid} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval={tickInterval} minTickGap={16} dy={6} />
        <YAxis tick={axis} tickLine={false} axisLine={false} tickFormatter={privacyMode ? () => "₱••" : compact} width={52} />
        <Tooltip content={<ChartTooltip valueLabel="spent" privacyMode={privacyMode} />} cursor={{ fill: cursorFill }} />
        <Bar dataKey="amount" fill={barFill} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ChartCard>
  );
});

/** Bare bar chart (used inside the Reports period summary card without a second card frame). */
export const SpendingBarChartInline = memo(function SpendingBarChartInline({ data }) {
  const { resolvedTheme, accent, privacyMode } = useUI();
  const dark = resolvedTheme === "dark";
  const axis = useMemo(() => ({ fontSize: 11, fill: dark ? "#94A3B8" : "#7A828E", fontFamily: "var(--font-geist-mono)" }), [dark]);
  const grid = dark ? "#1E293B" : "#EDF0F3";
  const cursorFill = dark ? "rgba(148, 163, 184, 0.08)" : "#F3F5F7";
  const barFill = primaryChartColor(accent, dark);

  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const rows = useMemo(() => data.map((d) => ({ label: d.label, amount: d.totalCents / 100 })), [data]);

  if (!mounted) return <Skeleton className="h-full w-full" />;
  if (data.length === 0) return <EmptyState icon={BarChart3} title="No expenses in this range" className="h-full py-4" />;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={rows} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={grid} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} dy={6} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={52} tickFormatter={privacyMode ? () => "₱••" : compact} />
        <Tooltip content={<ChartTooltip valueLabel="spent" privacyMode={privacyMode} />} cursor={{ fill: cursorFill }} />
        <Bar dataKey="amount" fill={barFill} radius={[3, 3, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
});

/** Donut chart of categories [{ category, totalCents }] with a ranked legend beside it. */
export const CategoryChart = memo(function CategoryChart({ title = "Spending by category", description, data }) {
  const { resolvedTheme, accent, privacyMode } = useUI();
  const dark = resolvedTheme === "dark";
  const palette = useMemo(() => {
    const base = dark ? [...DARK_CHART_COLORS] : [...CHART_COLORS];
    base[0] = primaryChartColor(accent, dark);
    return base;
  }, [accent, dark]);
  const rows = useMemo(() => data.map((d) => ({ name: d.category, value: pesos(d.totalCents) })), [data]);
  const total = useMemo(() => data.reduce((s, d) => s + d.totalCents, 0), [data]);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {!mounted ? (
          <Skeleton className="h-60 w-full" />
        ) : data.length === 0 ? (
          <EmptyState icon={BarChart3} title="No expenses yet" className="h-60 py-4" />
        ) : (
          <div className="flex h-60 items-center gap-6">
            <div className="relative h-full w-1/2 min-w-[140px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={rows}
                    dataKey="value"
                    nameKey="name"
                    innerRadius="62%"
                    outerRadius="88%"
                    paddingAngle={1.5}
                    stroke={dark ? "#0F172A" : "#fff"}
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {rows.map((_, i) => (
                      <Cell key={i} fill={palette[i % palette.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip privacyMode={privacyMode} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="eyebrow">Total</span>
                <span className="tabular mt-0.5 text-[13px] font-medium">{maskMoney(formatPHP(total), privacyMode)}</span>
              </div>
            </div>
            <ul className="flex-1 space-y-2.5 text-[12.5px]">
              {data.map((d, i) => (
                <li key={d.category} className="flex items-center gap-2">
                  <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: palette[i % palette.length] }} aria-hidden="true" />
                  <span className="flex-1 truncate">{d.category}</span>
                  <span className="tabular text-muted-foreground">{total ? Math.round((d.totalCents / total) * 100) : 0}%</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
});

/** Settled vs outstanding comparison. */
export const SettlementChart = memo(function SettlementChart({ title = "Settled vs unsettled", description, settledCents, outstandingCents }) {
  const { resolvedTheme, accent, privacyMode } = useUI();
  const dark = resolvedTheme === "dark";
  const axis = useMemo(() => ({ fontSize: 11, fill: dark ? "#94A3B8" : "#7A828E", fontFamily: "var(--font-geist-mono)" }), [dark]);
  const grid = dark ? "#1E293B" : "#EDF0F3";
  const cursorFill = dark ? "rgba(148, 163, 184, 0.08)" : "#F3F5F7";

  const rows = useMemo(
    () => [
      { name: "Received", value: pesos(settledCents), fill: primaryChartColor(accent, dark) },
      { name: "Outstanding", value: pesos(outstandingCents), fill: dark ? "#475569" : "#222831" },
    ],
    [settledCents, outstandingCents, accent, dark]
  );
  return (
    <ChartCard title={title} description={description} empty={settledCents === 0 && outstandingCents === 0} emptyText="Nothing to compare yet">
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid horizontal={false} stroke={grid} />
        <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={privacyMode ? () => "₱••" : compact} />
        <YAxis type="category" dataKey="name" tick={{ ...axis, fontFamily: "var(--font-geist-sans)", fontSize: 12 }} tickLine={false} axisLine={false} width={84} />
        <Tooltip content={<ChartTooltip privacyMode={privacyMode} />} cursor={{ fill: cursorFill }} />
        <Bar dataKey="value" radius={[0, 3, 3, 0]} maxBarSize={32} isAnimationActive={false}>
          {rows.map((r) => (
            <Cell key={r.name} fill={r.fill} />
          ))}
        </Bar>
      </BarChart>
    </ChartCard>
  );
});
