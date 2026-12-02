"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isToday,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Paperclip, Plus, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/layout/status-badge";
import { CategoryGlyph, ListGroup, ListRow, MobileEmpty, PrivateMoney, StatusText } from "@/components/layout/mobile";
import { useUI } from "@/components/layout/ui-provider";
import { cn, formatDateLong, haptic, sumCents, todayISO } from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function compactPeso(cents) {
  const pesos = Math.round((cents || 0) / 100);
  if (pesos >= 10000) return `₱${(pesos / 1000).toFixed(0)}k`;
  if (pesos >= 1000) return `₱${(pesos / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return `₱${pesos}`;
}

function heatLevel(cents, maxCents) {
  if (!cents || cents <= 0 || maxCents <= 0) return 0;
  const ratio = cents / maxCents;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.55) return 2;
  if (ratio <= 0.82) return 3;
  return 4;
}

const HEAT_CLASSES = {
  0: "bg-slate-50/80 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/45 dark:text-slate-300 dark:hover:bg-slate-800/80",
  1: "bg-mint/15 text-slate-900 hover:bg-mint/25 dark:bg-mint/15 dark:text-slate-100 dark:hover:bg-mint/25",
  2: "bg-mint/35 text-slate-900 hover:bg-mint/45 dark:bg-mint/30 dark:text-white dark:hover:bg-mint/40",
  3: "bg-mint/60 text-slate-950 hover:bg-mint/70 dark:bg-mint/55 dark:text-slate-950 dark:hover:bg-mint/65",
  4: "bg-ink text-white dark:bg-mint dark:text-slate-950",
};

export function SpendingCalendar({ expenses = [], onSelectExpense, onAddExpense }) {
  const { privacyMode } = useUI();

  const initialDate = useMemo(() => {
    if (expenses.length > 0 && expenses[0]?.date) {
      return parseISO(expenses[0].date);
    }
    return new Date();
  }, [expenses]);

  const [monthCursor, setMonthCursor] = useState(() => startOfMonth(initialDate));
  const [selectedISO, setSelectedISO] = useState(() => expenses[0]?.date || todayISO());

  const byDate = useMemo(() => {
    const map = new Map();
    for (const exp of expenses) {
      if (!exp.date) continue;
      const entry = map.get(exp.date) ?? { totalCents: 0, items: [] };
      entry.totalCents += exp.totalCents || 0;
      entry.items.push(exp);
      map.set(exp.date, entry);
    }
    return map;
  }, [expenses]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [monthCursor]);

  const monthStats = useMemo(() => {
    const monthPrefix = format(monthCursor, "yyyy-MM");
    let totalCents = 0;
    let billCount = 0;
    let activeDays = 0;
    let maxDayCents = 0;
    let latestActiveISO = "";

    for (const [iso, data] of byDate.entries()) {
      if (iso.startsWith(monthPrefix)) {
        totalCents += data.totalCents;
        billCount += data.items.length;
        activeDays += 1;
        if (data.totalCents > maxDayCents) maxDayCents = data.totalCents;
        if (iso > latestActiveISO) latestActiveISO = iso;
      }
    }
    return { totalCents, billCount, activeDays, maxDayCents, latestActiveISO };
  }, [byDate, monthCursor]);

  // Keep selected day inside the visible month when navigating months
  useEffect(() => {
    const monthPrefix = format(monthCursor, "yyyy-MM");
    if (!selectedISO.startsWith(monthPrefix)) {
      const today = todayISO();
      if (today.startsWith(monthPrefix)) {
        setSelectedISO(today);
      } else if (monthStats.latestActiveISO) {
        setSelectedISO(monthStats.latestActiveISO);
      } else {
        setSelectedISO(`${monthPrefix}-01`);
      }
    }
  }, [monthCursor, monthStats.latestActiveISO, selectedISO]);

  const selectedItems = byDate.get(selectedISO)?.items ?? [];
  const selectedTotal = useMemo(() => sumCents(selectedItems.map((i) => i.totalCents)), [selectedItems]);

  function shiftMonth(delta) {
    haptic("light");
    setMonthCursor((cur) => (delta < 0 ? subMonths(cur, 1) : addMonths(cur, 1)));
  }

  function jumpToToday() {
    haptic("light");
    const now = new Date();
    setMonthCursor(startOfMonth(now));
    setSelectedISO(todayISO());
  }

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden p-4 sm:p-5">
        {/* Month header & navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <div>
            <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-slate-900 dark:text-slate-100 sm:text-[19px]">
              {format(monthCursor, "MMMM yyyy")}
            </h2>
            <p className="mt-0.5 text-[12.5px] text-slate-500 dark:text-slate-400">
              {monthStats.billCount > 0 ? (
                <>
                  {monthStats.billCount} {monthStats.billCount === 1 ? "bill" : "bills"} across {monthStats.activeDays}{" "}
                  {monthStats.activeDays === 1 ? "day" : "days"} ·{" "}
                  <PrivateMoney cents={monthStats.totalCents} className="font-semibold text-slate-800 dark:text-slate-200" />
                </>
              ) : (
                "No bills logged in this month"
              )}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={jumpToToday}
              className="press inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="press inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1.5 pb-1.5 text-center">
          {WEEKDAYS.map((day) => (
            <div key={day} className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400 dark:text-slate-500">
              {day}
            </div>
          ))}
        </div>

        {/* 7-col heatmap grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {calendarDays.map((day) => {
            const iso = format(day, "yyyy-MM-dd");
            const inMonth = isSameMonth(day, monthCursor);
            const isSelected = iso === selectedISO;
            const today = isToday(day);
            const data = byDate.get(iso);
            const count = data?.items.length ?? 0;
            const totalCents = data?.totalCents ?? 0;
            const level = inMonth ? heatLevel(totalCents, monthStats.maxDayCents) : 0;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => {
                  haptic("light");
                  if (!inMonth) setMonthCursor(startOfMonth(day));
                  setSelectedISO(iso);
                }}
                aria-pressed={isSelected}
                aria-label={`${format(day, "MMMM d, yyyy")}${count > 0 ? `, ${count} bills` : ""}`}
                className={cn(
                  "press relative flex min-h-[54px] flex-col justify-between rounded-xl p-1.5 text-left transition-all sm:min-h-[68px] sm:p-2",
                  HEAT_CLASSES[level],
                  !inMonth && "opacity-35",
                  isSelected && "ring-2 ring-ink ring-offset-2 ring-offset-white dark:ring-mint dark:ring-offset-slate-900"
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={cn(
                      "tabular text-[12px] font-semibold leading-none sm:text-[12.5px]",
                      level === 4 ? "text-white dark:text-slate-950" : ""
                    )}
                  >
                    {format(day, "d")}
                  </span>
                  {today && (
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        level === 4 ? "bg-mint dark:bg-slate-950" : "bg-mint-deep dark:bg-mint"
                      )}
                      title="Today"
                    />
                  )}
                </div>

                {count > 0 && (
                  <div className="mt-1 w-full">
                    <span
                      className={cn(
                        "tabular block truncate text-[10px] font-semibold leading-tight sm:hidden",
                        level === 4 ? "text-white/90 dark:text-slate-900" : "text-slate-600 dark:text-slate-300"
                      )}
                    >
                      {count} {count === 1 ? "bill" : "bills"}
                    </span>
                    <span
                      className={cn(
                        "tabular hidden truncate text-[11px] font-semibold leading-tight sm:block",
                        level === 4 ? "text-white/95 dark:text-slate-950" : "text-slate-700 dark:text-slate-200"
                      )}
                    >
                      {privacyMode ? "₱•••" : compactPeso(totalCents)}
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Heatmap legend */}
        <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>Tap any day to inspect bills</span>
          <div className="flex items-center gap-1.5">
            <span>Less</span>
            <span className="h-2.5 w-2.5 rounded-[3px] bg-slate-100 dark:bg-slate-800" />
            <span className="h-2.5 w-2.5 rounded-[3px] bg-mint/20" />
            <span className="h-2.5 w-2.5 rounded-[3px] bg-mint/45" />
            <span className="h-2.5 w-2.5 rounded-[3px] bg-mint/75" />
            <span className="h-2.5 w-2.5 rounded-[3px] bg-ink dark:bg-mint" />
            <span>More</span>
          </div>
        </div>
      </Card>

      {/* Selected Day Drilldown */}
      <section aria-label={`Bills on ${formatDateLong(selectedISO)}`}>
        <div className="mb-2.5 flex items-center justify-between px-1">
          <div>
            <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100">{formatDateLong(selectedISO)}</h3>
            <p className="text-[12px] text-slate-500 dark:text-slate-400">
              {selectedItems.length > 0 ? (
                <>
                  {selectedItems.length} {selectedItems.length === 1 ? "bill" : "bills"} ·{" "}
                  <PrivateMoney cents={selectedTotal} className="font-semibold text-slate-700 dark:text-slate-200" />
                </>
              ) : (
                "No expenses recorded on this day"
              )}
            </p>
          </div>
          {onAddExpense && (
            <Button size="sm" variant="outline" onClick={() => onAddExpense(selectedISO)}>
              <Plus /> Add bill
            </Button>
          )}
        </div>

        <ListGroup>
          {selectedItems.length === 0 ? (
            <MobileEmpty
              icon={CalendarDays}
              title="Quiet day"
              description="Nothing was split on this date. Pick another highlighted tile or log a new expense."
            />
          ) : (
            selectedItems.map((e) => {
              const people = [...(e.userShareCents > 0 ? ["You"] : []), ...e.shares.map((s) => s.memberName)];
              return (
                <ListRow
                  key={e.id}
                  as="button"
                  type="button"
                  onClick={() => onSelectExpense?.(e)}
                  className="tap"
                  leading={<CategoryGlyph category={e.category} />}
                  title={
                    <span className="inline-flex items-center gap-1.5">
                      <span className="truncate">{e.description}</span>
                      {e.receiptPath && <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-label="Has receipt" />}
                    </span>
                  }
                  subtitle={`${e.category} · Paid by ${e.paidByName ?? "You"} · ${people.join(", ")}`}
                  trailing={
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="hidden sm:inline-flex">
                        <StatusBadge status={e.status} />
                      </span>
                      <div className="text-right">
                        <PrivateMoney cents={e.totalCents} className="block text-[14.5px] font-semibold text-ink" />
                        <StatusText status={e.status} className="mt-0.5 justify-end sm:hidden" />
                      </div>
                    </div>
                  }
                />
              );
            })
          )}
        </ListGroup>
      </section>
    </div>
  );
}
