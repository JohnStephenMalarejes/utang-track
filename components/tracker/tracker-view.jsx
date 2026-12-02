"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CreditCard,
  ImageIcon,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { deletePersonalExpense, savePersonalExpense } from "@/app/actions/personal-expenses";
import { summarizePersonalMonth } from "@/lib/calculations/personal-tracker";
import {
  PERSONAL_CATEGORIES,
  PERSONAL_INCOME_CATEGORIES,
  PERSONAL_WALLETS,
} from "@/lib/constants";
import { useServerAction } from "@/hooks/use-server-action";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input, MoneyInput } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { ReceiptUpload } from "@/components/ui/receipt-upload";
import { ReceiptViewerDialog } from "@/components/ui/receipt-viewer-dialog";
import { Textarea } from "@/components/ui/textarea";
import { Kpi, KpiStrip, Meter } from "@/components/layout/kpi";
import {
  BigMoney,
  CATEGORY_ICONS,
  CategoryGlyph,
  ListGroup,
  MobileEmpty,
  PrivateMoney,
  SectionLabel,
  SplitBar,
  SwipeableRow,
  dayLabel,
} from "@/components/layout/mobile";
import { PageHeader } from "@/components/layout/page-header";
import { maskMoney, useUI } from "@/components/layout/ui-provider";
import {
  centsToDecimal,
  cn,
  evaluateMoneyExpression,
  formatDateLong,
  formatPHP,
  haptic,
  parseAmount,
  todayISO,
} from "@/lib/utils";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const EXPENSE_QUICK_AMOUNTS = [50, 100, 200, 500];
const INCOME_QUICK_AMOUNTS = [500, 1000, 5000, 10000];

const WALLET_ICONS = {
  Cash: Banknote,
  GCash: Smartphone,
  Maya: Wallet,
  Bank: Landmark,
  Card: CreditCard,
};

const parseMoneyField = (raw) => parseAmount(raw) ?? evaluateMoneyExpression(raw);

function compactPeso(cents) {
  const pesos = Math.round(Math.abs(cents || 0) / 100);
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
  0: "bg-slate-50/85 text-slate-700 hover:bg-slate-100 dark:bg-slate-800/45 dark:text-slate-300 dark:hover:bg-slate-800/80",
  1: "bg-mint/15 text-slate-900 hover:bg-mint/25 dark:bg-mint/15 dark:text-slate-100 dark:hover:bg-mint/25",
  2: "bg-mint/35 text-slate-900 hover:bg-mint/45 dark:bg-mint/30 dark:text-white dark:hover:bg-mint/40",
  3: "bg-mint/60 text-slate-950 hover:bg-mint/70 dark:bg-mint/55 dark:text-slate-950 dark:hover:bg-mint/65",
  4: "bg-ink text-white dark:bg-mint dark:text-slate-950",
};

function defaultCategoryByHour() {
  const hr = new Date().getHours();
  if (hr >= 5 && hr < 11) return "Breakfast";
  if (hr >= 11 && hr < 15) return "Lunch";
  if (hr >= 15 && hr < 18) return "Snack";
  if (hr >= 18 && hr < 22) return "Dinner";
  return "Other";
}

export function TrackerView({ items = [], initialDate = "" }) {
  const { privacyMode } = useUI();
  const descInputRef = useRef(null);

  const [selectedISO, setSelectedISO] = useState(() => initialDate || todayISO());
  const [monthCursor, setMonthCursor] = useState(() =>
    startOfMonth(parseISO(initialDate || todayISO()))
  );
  const [walletFilter, setWalletFilter] = useState("");

  // Quick-add / edit form state
  const [editingItem, setEditingItem] = useState(null);
  const [entryType, setEntryType] = useState("expense");
  const [wallet, setWallet] = useState("Cash");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Lunch");
  const [notes, setNotes] = useState("");
  const [receiptPath, setReceiptPath] = useState(null);
  const [showExtras, setShowExtras] = useState(false);
  const [error, setError] = useState("");

  const [toDelete, setToDelete] = useState(null);
  const [previewItem, setPreviewItem] = useState(null);
  const { pending, run } = useServerAction();

  // Pick smart time-of-day category after client mount so SSR/CSR match cleanly
  useEffect(() => {
    setCategory(defaultCategoryByHour());
  }, []);

  const monthPrefix = useMemo(() => format(monthCursor, "yyyy-MM"), [monthCursor]);
  const summary = useMemo(
    () => summarizePersonalMonth(items, monthPrefix, walletFilter),
    [items, monthPrefix, walletFilter]
  );
  // Unfiltered month wallet stats so the wallet switcher pills always show every wallet's numbers
  const unfilteredMonth = useMemo(
    () => summarizePersonalMonth(items, monthPrefix, ""),
    [items, monthPrefix]
  );

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(monthCursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(monthCursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [monthCursor]);

  const selectedDayData = summary.byDate.get(selectedISO);
  const selectedDayItems = selectedDayData?.items ?? [];
  const selectedDayExpense = selectedDayData?.expenseCents ?? 0;
  const selectedDayIncome = selectedDayData?.incomeCents ?? 0;

  const activeCategoryOptions =
    entryType === "income" ? PERSONAL_INCOME_CATEGORIES : PERSONAL_CATEGORIES;
  const quickAmounts =
    entryType === "income" ? INCOME_QUICK_AMOUNTS : EXPENSE_QUICK_AMOUNTS;

  // Up to 5 unique recent items matching current entryType for 1-tap quick fill
  const recentHabits = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const item of items) {
      if ((item.entryType || "expense") !== entryType) continue;
      const key = `${item.category}::${item.description.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
      if (out.length >= 5) break;
    }
    return out;
  }, [items, entryType]);

  function switchEntryType(nextType) {
    if (nextType === entryType) return;
    haptic("light");
    setEntryType(nextType);
    if (nextType === "income") {
      if (!PERSONAL_INCOME_CATEGORIES.includes(category)) {
        setCategory("Allowance");
      }
    } else if (!PERSONAL_CATEGORIES.includes(category)) {
      setCategory(defaultCategoryByHour());
    }
    setError("");
  }

  function handleWalletFilterClick(nextWallet) {
    haptic("light");
    const target = walletFilter === nextWallet ? "" : nextWallet;
    setWalletFilter(target);
    if (target && !editingItem) {
      setWallet(target);
    }
  }

  function selectDate(day) {
    const iso = format(day, "yyyy-MM-dd");
    haptic("light");
    if (!isSameMonth(day, monthCursor)) {
      setMonthCursor(startOfMonth(day));
    }
    setSelectedISO(iso);
    if (editingItem && editingItem.date !== iso) {
      resetForm(false);
    }
  }

  function shiftMonth(delta) {
    haptic("light");
    const nextMonth = delta < 0 ? subMonths(monthCursor, 1) : addMonths(monthCursor, 1);
    setMonthCursor(nextMonth);
    const nextPrefix = format(nextMonth, "yyyy-MM");
    const today = todayISO();
    if (today.startsWith(nextPrefix)) {
      setSelectedISO(today);
    } else {
      setSelectedISO(`${nextPrefix}-01`);
    }
    if (editingItem) resetForm(false);
  }

  function jumpToToday() {
    haptic("light");
    const today = todayISO();
    setMonthCursor(startOfMonth(parseISO(today)));
    setSelectedISO(today);
    if (editingItem && editingItem.date !== today) {
      resetForm(false);
    }
  }

  function resetForm(keepContext = true) {
    setEditingItem(null);
    setAmount("");
    setDescription("");
    if (!keepContext) {
      setEntryType("expense");
      setCategory(defaultCategoryByHour());
    }
    setNotes("");
    setReceiptPath(null);
    setShowExtras(false);
    setError("");
  }

  function startEdit(item) {
    haptic("light");
    const nextType = item.entryType === "income" ? "income" : "expense";
    setEditingItem(item);
    setEntryType(nextType);
    setWallet(item.wallet || "Cash");
    setSelectedISO(item.date);
    setMonthCursor(startOfMonth(parseISO(item.date)));
    setAmount(centsToDecimal(item.amountCents));
    setDescription(item.description);
    setCategory(item.category);
    setNotes(item.notes || "");
    setReceiptPath(item.receiptPath || null);
    setShowExtras(Boolean(item.notes || item.receiptPath));
    setError("");
  }

  function addQuickPeso(pesos) {
    haptic("light");
    const currentCents = parseMoneyField(amount) ?? 0;
    const nextCents = currentCents + pesos * 100;
    setAmount(centsToDecimal(nextCents));
  }

  function applyHabit(habit) {
    haptic("light");
    setDescription(habit.description);
    setAmount(centsToDecimal(habit.amountCents));
    setCategory(habit.category);
    if (habit.wallet) setWallet(habit.wallet);
    setError("");
  }

  function handleSubmit(e) {
    e.preventDefault();
    const amountCents = parseMoneyField(amount);
    if (amountCents === null || amountCents <= 0) {
      setError("Enter an amount above ₱0.00");
      return;
    }
    if (!description.trim()) {
      setError(entryType === "income" ? "Enter the income source" : "Enter what you spent on");
      descInputRef.current?.focus();
      return;
    }
    setError("");

    const isEditing = Boolean(editingItem);
    run(
      () =>
        savePersonalExpense({
          id: editingItem?.id,
          entry_type: entryType,
          wallet,
          description: description.trim(),
          category,
          amount: centsToDecimal(amountCents),
          expense_date: selectedISO,
          notes,
          receipt_path: receiptPath,
        }),
      {
        success: isEditing
          ? "Entry updated"
          : entryType === "income"
            ? `Income added to ${wallet}`
            : `Expense logged from ${wallet}`,
        onSuccess: () => {
          haptic("success");
          resetForm(true);
        },
        silentError: true,
        onError: (r) => setError(r.error),
      }
    );
  }

  const selectedLabel = dayLabel(selectedISO);
  const hasIncomeInMonth = summary.incomeCents > 0;

  return (
    <>
      {/* ==================== DESKTOP HEADER & KPI STRIP (lg+) ==================== */}
      <div className="hidden lg:block">
        <PageHeader
          eyebrow="Personal"
          title="Cashflow & Expense Tracker"
          description="Select any date on the calendar to log income, allowance, or expenses across your wallets."
        />

        <KpiStrip className="mb-4">
          <Kpi
            label={`${format(monthCursor, "MMM")} income`}
            tone="bg-emerald-500"
            value={formatPHP(summary.incomeCents)}
            hint={
              summary.incomeCount > 0
                ? `${summary.incomeCount} ${summary.incomeCount === 1 ? "deposit" : "deposits"}${walletFilter ? ` in ${walletFilter}` : ""}`
                : "Log salary or allowance"
            }
          />
          <Kpi
            label={`${format(monthCursor, "MMM")} spent`}
            tone="bg-destructive"
            value={formatPHP(summary.expenseCents)}
            hint={
              summary.expenseCount > 0
                ? `${summary.expenseCount} ${summary.expenseCount === 1 ? "expense" : "expenses"} · Avg ${maskMoney(formatPHP(summary.avgActiveDayCents), privacyMode)}/day`
                : "No expenses in this month"
            }
          />
          <Kpi
            label="Net saved"
            tone={summary.netCents >= 0 ? "bg-mint-deep dark:bg-mint" : "bg-warning"}
            value={formatPHP(summary.netCents)}
            hint={
              hasIncomeInMonth
                ? summary.netCents >= 0
                  ? `Saved ${Math.round(summary.savingsRatePct)}% of income`
                  : "Spent more than monthly income"
                : "Income minus expenses"
            }
          />
          <Kpi
            label={`Selected (${selectedLabel})`}
            value={formatPHP(selectedDayExpense)}
            hint={
              selectedDayIncome > 0
                ? `+${maskMoney(formatPHP(selectedDayIncome), privacyMode)} income on ${format(parseISO(selectedISO), "MMM d")}`
                : `${selectedDayItems.length} ${selectedDayItems.length === 1 ? "entry" : "entries"} on ${format(parseISO(selectedISO), "MMM d")}`
            }
          />
        </KpiStrip>
      </div>

      {/* ==================== MOBILE EDITORIAL CASHFLOW HEADER (< lg) ==================== */}
      <section aria-label="Monthly cashflow summary" className="mb-4 lg:hidden">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.09em] text-slate-500 dark:text-slate-400">
              {hasIncomeInMonth
                ? `${format(monthCursor, "MMMM")} net saved${walletFilter ? ` · ${walletFilter}` : ""}`
                : `${format(monthCursor, "MMMM yyyy")} spend${walletFilter ? ` · ${walletFilter}` : ""}`}
            </p>
            <BigMoney
              cents={hasIncomeInMonth ? summary.netCents : summary.expenseCents}
              size="text-[38px]"
              className="mt-1"
            />
          </div>
          <button
            type="button"
            onClick={jumpToToday}
            className="press inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-ink shadow-hairline dark:bg-slate-900"
          >
            <CalendarDays className="h-3.5 w-3.5 text-mint-deep" />
            Today
          </button>
        </div>

        {/* Income vs Spent Card */}
        <div className="mt-3.5 rounded-2xl bg-white p-4 shadow-hairline dark:bg-slate-900">
          {hasIncomeInMonth && <SplitBar value={summary.savingsRatePct} className="mb-3" />}
          <div className="grid grid-cols-3 gap-2 text-[12px]">
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                Income
              </span>
              <PrivateMoney
                cents={summary.incomeCents}
                prefix="+"
                className="mt-0.5 block text-[13.5px] font-semibold text-emerald-600 dark:text-mint"
              />
            </div>
            <div>
              <span className="block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                Spent
              </span>
              <PrivateMoney
                cents={summary.expenseCents}
                className="mt-0.5 block text-[13.5px] font-semibold text-ink"
              />
            </div>
            <div className="text-right">
              <span className="block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                {hasIncomeInMonth ? "Saved" : "Daily avg"}
              </span>
              {hasIncomeInMonth ? (
                <span
                  className={cn(
                    "tabular mt-0.5 block text-[13.5px] font-semibold",
                    summary.netCents >= 0 ? "text-mint-deep" : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {Math.round(summary.savingsRatePct)}%
                </span>
              ) : (
                <PrivateMoney
                  cents={summary.avgActiveDayCents}
                  className="mt-0.5 block text-[13.5px] font-semibold text-ink"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== WALLET BALANCES & FILTER STRIP ==================== */}
      <section aria-label="Wallets" className="mb-5">
        <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 lg:mx-0 lg:px-0">
          <button
            type="button"
            onClick={() => handleWalletFilterClick("")}
            aria-pressed={walletFilter === ""}
            className={cn(
              "press inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[12.5px] font-semibold transition-colors",
              walletFilter === ""
                ? "bg-ink text-white"
                : "bg-white text-slate-700 shadow-hairline hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            )}
          >
            <Wallet className="h-3.5 w-3.5" />
            <span>All wallets</span>
          </button>

          {unfilteredMonth.allTimeWallets.map((w) => {
            const Icon = WALLET_ICONS[w.wallet] ?? Wallet;
            const active = walletFilter === w.wallet;
            const monthW = unfilteredMonth.byWallet.find((mw) => mw.wallet === w.wallet);
            const hasAny = w.txCount > 0;
            return (
              <button
                key={w.wallet}
                type="button"
                onClick={() => handleWalletFilterClick(w.wallet)}
                aria-pressed={active}
                className={cn(
                  "press inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-3.5 text-[12.5px] transition-colors",
                  active
                    ? "bg-ink font-semibold text-white"
                    : "bg-white font-medium text-slate-700 shadow-hairline hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                )}
              >
                <Icon className={cn("h-3.5 w-3.5", active ? "text-mint" : "text-slate-400")} />
                <span>{w.wallet}</span>
                {hasAny && (
                  <span
                    className={cn(
                      "tabular text-[11.5px]",
                      active
                        ? "text-white/85"
                        : w.incomeCents > 0
                          ? w.netCents >= 0
                            ? "text-emerald-600 dark:text-mint"
                            : "text-amber-600 dark:text-amber-400"
                          : "text-slate-400 dark:text-slate-400"
                    )}
                  >
                    {w.incomeCents > 0
                      ? maskMoney(formatPHP(w.netCents), privacyMode)
                      : monthW
                        ? `−${maskMoney(compactPeso(monthW.expenseCents), privacyMode)}`
                        : "₱0"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* ==================== MAIN SPLIT WORKSPACE ==================== */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* LEFT: INTERACTIVE CALENDAR + CATEGORY & WALLET BREAKDOWN */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="overflow-hidden p-3.5 sm:p-5">
            {/* Month switcher */}
            <div className="flex items-center justify-between gap-2 pb-3.5">
              <div>
                <h2 className="text-[16.5px] font-semibold tracking-[-0.02em] text-slate-900 dark:text-slate-100 sm:text-[18px]">
                  {format(monthCursor, "MMMM yyyy")}
                </h2>
                <p className="text-[12px] text-slate-500 dark:text-slate-400">
                  Tap a date to log income or expenses{walletFilter ? ` (${walletFilter})` : ""}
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
                  className="press hidden h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[12px] font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:inline-flex"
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

            {/* Weekday labels */}
            <div className="grid grid-cols-7 gap-1 pb-1.5 text-center sm:gap-1.5">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400 dark:text-slate-500 sm:text-[11px]"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* 7-col Calendar Grid */}
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {calendarDays.map((day) => {
                const iso = format(day, "yyyy-MM-dd");
                const inMonth = isSameMonth(day, monthCursor);
                const isSelected = iso === selectedISO;
                const today = isToday(day);
                const data = summary.byDate.get(iso);
                const dayExp = data?.expenseCents ?? 0;
                const dayInc = data?.incomeCents ?? 0;
                const level = inMonth ? heatLevel(dayExp, summary.maxDayCents) : 0;

                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => selectDate(day)}
                    aria-pressed={isSelected}
                    aria-label={`${format(day, "MMMM d, yyyy")}${dayExp > 0 ? `, spent ${compactPeso(dayExp)}` : ""}${dayInc > 0 ? `, income ${compactPeso(dayInc)}` : ""}`}
                    className={cn(
                      "press relative flex min-h-[54px] flex-col justify-between rounded-xl p-1.5 text-left transition-all sm:min-h-[68px] sm:p-2",
                      HEAT_CLASSES[level],
                      !inMonth && "opacity-35",
                      isSelected &&
                        "ring-2 ring-ink ring-offset-2 ring-offset-white dark:ring-mint dark:ring-offset-slate-900"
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
                      <div className="flex items-center gap-1">
                        {dayInc > 0 && (
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              level === 4 ? "bg-emerald-300 dark:bg-emerald-800" : "bg-emerald-500"
                            )}
                            title="Income logged"
                          />
                        )}
                        {today && (
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              level === 4 ? "bg-mint dark:bg-slate-950" : "bg-ink dark:bg-white"
                            )}
                            title="Today"
                          />
                        )}
                      </div>
                    </div>

                    <div className="mt-0.5 w-full space-y-0.5">
                      {dayInc > 0 && (
                        <span
                          className={cn(
                            "tabular block w-full truncate text-[9px] font-semibold leading-tight sm:text-[10px]",
                            level === 4
                              ? "text-emerald-200 dark:text-emerald-900"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {privacyMode ? "+₱••" : `+${compactPeso(dayInc)}`}
                        </span>
                      )}
                      {dayExp > 0 && (
                        <span
                          className={cn(
                            "tabular block w-full truncate text-[9.5px] font-semibold leading-tight sm:text-[11px]",
                            level === 4 ? "text-white/95 dark:text-slate-950" : "text-slate-700 dark:text-slate-200"
                          )}
                        >
                          {privacyMode ? "₱••" : compactPeso(dayExp)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Heatmap legend */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <div className="flex items-center gap-3">
                <span>Selected: {format(parseISO(selectedISO), "EEE, MMM d")}</span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Income day
                </span>
              </div>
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

          {/* Monthly Category Breakdown (Desktop) */}
          {summary.byCategory.length > 0 && (
            <Card className="hidden lg:block">
              <CardHeader className="pb-3">
                <CardTitle>Where your money went in {format(monthCursor, "MMMM")}</CardTitle>
                <CardDescription>
                  Expense breakdown across categories{walletFilter ? ` (${walletFilter})` : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {summary.byCategory.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-slate-800 dark:text-slate-200">{cat.category}</span>
                      <span className="tabular text-slate-600 dark:text-slate-300">
                        <PrivateMoney cents={cat.totalCents} className="font-semibold text-slate-900 dark:text-slate-100" />{" "}
                        <span className="text-[11.5px] text-slate-400">({Math.round(cat.pct)}%)</span>
                      </span>
                    </div>
                    <Meter value={cat.pct} className="h-1.5" />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>

        {/* ==================== RIGHT: SELECTED DAY QUICK-ADD + DAY'S LIST ==================== */}
        <div className="space-y-4 lg:col-span-5">
          {/* Inline Quick-Add / Edit Card for Selected Date */}
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-900/60 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                    entryType === "income"
                      ? "bg-emerald-600 text-white dark:bg-mint dark:text-slate-950"
                      : "bg-ink text-mint"
                  )}
                >
                  <CalendarDays className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-slate-900 dark:text-slate-100">
                    {editingItem ? `Edit ${entryType} · ${selectedLabel}` : formatDateLong(selectedISO)}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    {selectedDayItems.length > 0
                      ? `${selectedDayItems.length} ${selectedDayItems.length === 1 ? "entry" : "entries"} on this date`
                      : "Select Expense or Income below"}
                  </p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <span className="block text-[10.5px] font-semibold uppercase tracking-[0.06em] text-slate-400">
                  Day spent
                </span>
                <PrivateMoney cents={selectedDayExpense} className="text-[15px] font-semibold text-ink" />
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5 p-4 sm:p-5">
              {/* Expense vs Income / Allowance Segmented Switch */}
              <div
                role="radiogroup"
                aria-label="Entry type"
                className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-800/70"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={entryType === "expense"}
                  onClick={() => switchEntryType("expense")}
                  className={cn(
                    "press inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold transition-colors",
                    entryType === "expense"
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-rose-500" />
                  Expense
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={entryType === "income"}
                  onClick={() => switchEntryType("income")}
                  className={cn(
                    "press inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-[12.5px] font-semibold transition-colors",
                    entryType === "income"
                      ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-mint"
                      : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  )}
                >
                  <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500" />
                  Income / Allowance
                </button>
              </div>

              {/* Wallet Selector */}
              <div className="space-y-1.5">
                <span className="block text-[12.5px] font-medium leading-none text-slate-700 dark:text-slate-300">
                  {entryType === "income" ? "Received into wallet" : "Paid from wallet"}
                </span>
                <div
                  role="radiogroup"
                  aria-label="Select wallet"
                  className="grid grid-cols-5 gap-1.5"
                >
                  {PERSONAL_WALLETS.map((w) => {
                    const Icon = WALLET_ICONS[w] ?? Wallet;
                    const active = wallet === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          if (!active) haptic("light");
                          setWallet(w);
                        }}
                        className={cn(
                          "press flex flex-col items-center justify-center gap-1 rounded-xl border py-2 text-[11px] font-medium transition-colors",
                          active
                            ? "border-ink bg-ink text-white dark:border-mint dark:bg-mint dark:text-slate-950"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                        <span>{w}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Recent 1-tap habits */}
              {!editingItem && recentHabits.length > 0 && (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <Sparkles className="h-3 w-3" /> Quick tap recent
                  </p>
                  <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
                    {recentHabits.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => applyHabit(h)}
                        className="press inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11.5px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        <span className="max-w-[7.5rem] truncate">{h.description}</span>
                        <span className="tabular text-[11px] text-slate-400">
                          {maskMoney(formatPHP(h.amountCents), privacyMode)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Amount + Quick Peso Chips */}
              <div className="space-y-2">
                <Field label="Amount" htmlFor="trk-amount">
                  <MoneyInput
                    id="trk-amount"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    disabled={pending}
                  />
                </Field>
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickAmounts.map((peso) => (
                    <button
                      key={peso}
                      type="button"
                      onClick={() => addQuickPeso(peso)}
                      disabled={pending}
                      className="press inline-flex h-7 items-center rounded-full border border-slate-200 bg-white px-2.5 text-[11.5px] font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      +₱{peso.toLocaleString("en-PH")}
                    </button>
                  ))}
                  {amount && (
                    <button
                      type="button"
                      onClick={() => setAmount("")}
                      className="ml-auto text-[11.5px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Description */}
              <Field
                label={entryType === "income" ? "Income / allowance source" : "What did you spend on?"}
                htmlFor="trk-desc"
              >
                <Input
                  id="trk-desc"
                  ref={descInputRef}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    entryType === "income"
                      ? "e.g. Weekly allowance, Salary, Freelance"
                      : "e.g. Iced coffee, Lunch, Grab, Groceries"
                  }
                  maxLength={200}
                  disabled={pending}
                />
              </Field>

              {/* Category Chips */}
              <div className="space-y-1.5">
                <span className="block text-[13px] font-medium leading-none text-slate-800 dark:text-slate-200">
                  Category
                </span>
                <div
                  role="radiogroup"
                  aria-label="Category"
                  className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 py-0.5"
                >
                  {activeCategoryOptions.map((cat) => {
                    const Icon = CATEGORY_ICONS[cat] ?? Receipt;
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          if (!active) haptic("light");
                          setCategory(cat);
                        }}
                        className={cn(
                          "press inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-colors",
                          active
                            ? entryType === "income"
                              ? "bg-emerald-600 text-white dark:bg-mint dark:text-slate-950"
                              : "bg-ink text-white"
                            : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Note & Receipt Toggle */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowExtras((v) => !v)}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  {showExtras ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showExtras ? "Hide note & receipt" : "Add note or receipt photo (optional)"}
                </button>

                {showExtras && (
                  <div className="mt-3 space-y-3 rounded-xl border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-900/40">
                    <Field label="Note (optional)" htmlFor="trk-notes">
                      <Textarea
                        id="trk-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        maxLength={500}
                        placeholder="Optional details…"
                      />
                    </Field>
                    <Field label="Photo / screenshot (optional)">
                      <ReceiptUpload
                        folder="expenses"
                        value={receiptPath}
                        onChange={setReceiptPath}
                        label="Attach photo"
                      />
                    </Field>
                  </div>
                )}
              </div>

              {error && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {error}
                </p>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                {editingItem && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => resetForm(true)}
                    disabled={pending}
                  >
                    <X /> Cancel
                  </Button>
                )}
                <Button
                  type="submit"
                  className={cn(
                    "h-11 flex-1 md:h-9",
                    entryType === "income" &&
                      "bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-mint dark:text-slate-950 dark:hover:bg-mint/90"
                  )}
                  disabled={pending}
                >
                  {pending ? <Loader2 className="animate-spin" /> : editingItem ? <Pencil /> : <Plus />}
                  {editingItem
                    ? "Save changes"
                    : entryType === "income"
                      ? `Add income to ${selectedLabel}`
                      : `Add expense to ${selectedLabel}`}
                </Button>
              </div>
            </form>
          </Card>

          {/* Selected Day's Entries List */}
          <section aria-label={`Entries on ${formatDateLong(selectedISO)}`}>
            <SectionLabel
              action={
                selectedDayItems.length > 0 && (
                  <div className="flex items-center gap-2 text-[12px]">
                    {selectedDayIncome > 0 && (
                      <PrivateMoney
                        cents={selectedDayIncome}
                        prefix="+"
                        className="font-semibold text-emerald-600 dark:text-mint"
                      />
                    )}
                    {selectedDayExpense > 0 && (
                      <PrivateMoney
                        cents={selectedDayExpense}
                        prefix="−"
                        className="font-semibold text-slate-600 dark:text-slate-300"
                      />
                    )}
                  </div>
                )
              }
            >
              {selectedLabel} · {selectedDayItems.length} {selectedDayItems.length === 1 ? "entry" : "entries"}
            </SectionLabel>

            <ListGroup>
              {selectedDayItems.length === 0 ? (
                <MobileEmpty
                  icon={Receipt}
                  title={`Nothing logged on ${selectedLabel}`}
                  description="Log an expense or allowance above to track your daily cashflow."
                />
              ) : (
                selectedDayItems.map((item) => {
                  const isInc = item.entryType === "income";
                  return (
                    <SwipeableRow
                      key={item.id}
                      id={`trk-${item.id}`}
                      rightActions={[
                        {
                          label: "Edit",
                          icon: Pencil,
                          toneClass: "bg-slate-700",
                          onSelect: () => startEdit(item),
                        },
                        {
                          label: "Delete",
                          icon: Trash2,
                          toneClass: "bg-red-600",
                          onSelect: () => setToDelete(item),
                        },
                      ]}
                    >
                      <div className="flex items-center gap-3 px-4 py-3">
                        <CategoryGlyph
                          category={item.category}
                          className={
                            isInc
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-mint"
                              : undefined
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14.5px] font-medium text-ink">{item.description}</p>
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-slate-500 dark:text-slate-400">
                            <span>{item.category}</span>
                            <span>·</span>
                            <span className="inline-flex items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {item.wallet || "Cash"}
                            </span>
                            {item.notes && <span className="truncate">· “{item.notes}”</span>}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {item.receiptPath && (
                            <button
                              type="button"
                              onClick={() => setPreviewItem(item)}
                              aria-label={`View photo for ${item.description}`}
                              className="press inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800"
                            >
                              <ImageIcon className="h-4 w-4" />
                            </button>
                          )}
                          <PrivateMoney
                            cents={item.amountCents}
                            prefix={isInc ? "+" : ""}
                            className={cn(
                              "mr-1 text-[14.5px] font-semibold",
                              isInc ? "text-emerald-600 dark:text-mint" : "text-ink"
                            )}
                          />
                          <div className="hidden items-center gap-0.5 sm:flex">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Edit ${item.description}`}
                              onClick={() => startEdit(item)}
                            >
                              <Pencil />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete ${item.description}`}
                              className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                              onClick={() => setToDelete(item)}
                            >
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </SwipeableRow>
                  );
                })
              )}
            </ListGroup>
          </section>

          {/* Monthly Category Breakdown on Mobile */}
          {summary.byCategory.length > 0 && (
            <section aria-label="Monthly categories" className="pt-2 lg:hidden">
              <SectionLabel>{format(monthCursor, "MMMM")} expenses by category</SectionLabel>
              <div className="space-y-3 rounded-2xl bg-white p-4 shadow-hairline dark:bg-slate-900">
                {summary.byCategory.map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-ink">{cat.category}</span>
                      <span className="tabular text-slate-500">
                        <PrivateMoney cents={cat.totalCents} className="font-semibold text-ink" />{" "}
                        <span className="text-[11.5px] text-slate-400">({Math.round(cat.pct)}%)</span>
                      </span>
                    </div>
                    <Meter value={cat.pct} className="h-1.5" />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>

      <ReceiptViewerDialog
        open={Boolean(previewItem)}
        onOpenChange={(open) => !open && setPreviewItem(null)}
        path={previewItem?.receiptPath}
        title={previewItem ? `${previewItem.entryType === "income" ? "Income" : "Receipt"} · ${previewItem.description}` : "Photo"}
        description={
          previewItem
            ? `${formatDateLong(previewItem.date)} · ${previewItem.category} (${previewItem.wallet || "Cash"}) · ${maskMoney(formatPHP(previewItem.amountCents), privacyMode)}`
            : ""
        }
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title={`Delete “${toDelete?.description}”?`}
        description="This removes this entry from your calendar tracker and wallet totals."
        confirmLabel="Delete entry"
        destructive
        loading={pending}
        onConfirm={() =>
          run(() => deletePersonalExpense(toDelete.id), {
            success: "Entry deleted",
            onSuccess: () => {
              if (editingItem?.id === toDelete?.id) resetForm(true);
              setToDelete(null);
            },
          })
        }
      />
    </>
  );
}
