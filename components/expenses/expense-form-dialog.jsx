"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  Cookie,
  Croissant,
  Dumbbell,
  History,
  Loader2,
  NotebookPen,
  Receipt,
  Soup,
  Tag,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { saveExpense } from "@/app/actions/expenses";
import { useServerAction } from "@/hooks/use-server-action";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ReceiptUpload } from "@/components/ui/receipt-upload";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, avatarColor } from "@/components/layout/avatar";
import { CATEGORIES } from "@/lib/constants";
import {
  centsToDecimal,
  cn,
  evaluateMoneyExpression,
  formatPHP,
  haptic,
  hasMathExpression,
  parseAmount,
  splitEqual,
  sumCents,
  todayISO,
} from "@/lib/utils";

const parseMoneyField = (raw) => parseAmount(raw) ?? evaluateMoneyExpression(raw);

const CATEGORY_ICONS = {
  Breakfast: Croissant,
  Lunch: Soup,
  Dinner: UtensilsCrossed,
  Snack: Cookie,
  "Pre-workout": Dumbbell,
  Other: Tag,
};

function dateLabel(iso) {
  if (!iso) return "Pick a date";
  try {
    const d = parseISO(iso);
    if (isToday(d)) return "Today";
    if (isYesterday(d)) return "Yesterday";
    return format(d, d.getFullYear() === new Date().getFullYear() ? "EEE, MMM d" : "MMM d, yyyy");
  } catch {
    return iso;
  }
}

// Shared look for the inline "property" pills (payer, date) and secondary actions.
const pillClass =
  "relative inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-800 shadow-[0_1px_0_rgb(15_23_42/0.03)] transition-colors hover:border-slate-300 hover:bg-slate-50 focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-900/10 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-600 dark:focus-within:ring-white/10";

const ghostPillClass =
  "press inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-slate-300 px-3 text-[13px] font-medium text-slate-600 transition-colors hover:border-slate-400 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-500 dark:hover:bg-slate-800/60 dark:hover:text-white";

function YouAvatar() {
  return (
    <span
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-800 text-[10.5px] font-semibold tracking-wide text-white dark:bg-slate-200 dark:text-[#0b1120]"
      aria-hidden="true"
    >
      You
    </span>
  );
}

/** One selectable participant row. The toggle and the amount input are siblings so nothing interactive is nested. */
function PersonRow({ avatar, name, checked, onToggle, badge, hint, mode, cents, customValue, onCustomChange, invalid }) {
  return (
    <li className={cn("flex items-center gap-3 px-2.5 py-1.5 transition-colors sm:px-3", !checked && "bg-slate-50/70 dark:bg-slate-950/30")}>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onToggle(!checked)}
        className="tap flex min-w-0 flex-1 items-center gap-3 rounded-lg px-1 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <span
          className={cn(
            "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors",
            checked ? "border-ink bg-ink text-white" : "border-slate-300 bg-white dark:border-slate-600"
          )}
          aria-hidden="true"
        >
          {checked && <Check className="h-3 w-3" strokeWidth={3.2} />}
        </span>
        <span className={cn("transition-opacity", !checked && "opacity-45 grayscale")}>{avatar}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className={cn("truncate text-[14px] font-medium", checked ? "text-slate-900" : "text-slate-500")}>{name}</span>
            {badge && (
              <span className="shrink-0 rounded-[4px] bg-mint-soft px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.06em] text-mint-deep">
                {badge}
              </span>
            )}
          </span>
          {hint && checked && <span className="mt-0.5 block truncate text-[12px] text-slate-500">{hint}</span>}
        </span>
      </button>
      {checked &&
        (mode === "equal" ? (
          <span className="tabular shrink-0 pr-1 text-[14px] font-medium text-slate-900">{cents ? formatPHP(cents) : "—"}</span>
        ) : (
          <div className="w-32 shrink-0 sm:w-36">
            <MoneyInput aria-label={`Share for ${name}`} value={customValue ?? ""} onChange={onCustomChange} aria-invalid={invalid} className="h-9 md:h-8" />
          </div>
        ))}
    </li>
  );
}

const blank = (defaultDate = "") => ({
  description: "",
  category: "Lunch",
  total: "",
  date: defaultDate || todayISO(),
  paidBy: "",
  notes: "",
  receiptPath: null,
  mode: "equal",
  includeUser: true,
  userCustom: "",
  selected: {},
  custom: {},
});

/** Rebuild the form state from an existing expense (for editing or duplicating). */
function fromExpense(expense, members, { asDuplicate = false } = {}) {
  const selected = {};
  const custom = {};
  for (const s of expense.shares) {
    selected[s.memberId] = true;
    custom[s.memberId] = centsToDecimal(s.amountCents);
  }
  const ordered = members.filter((m) => selected[m.id]);
  const includeUser = (expense.userShareCents ?? 0) > 0;
  const splitCount = ordered.length + (includeUser ? 1 : 0);
  // Is it an equal split? Compare against what "equal" would produce for the same people.
  const equal = splitEqual(expense.totalCents, splitCount);
  const isEqual =
    ordered.length > 0 &&
    ordered.every((m, i) => expense.shares.find((s) => s.memberId === m.id)?.amountCents === equal[i + (includeUser ? 1 : 0)]);
  return {
    description: expense.description,
    category: expense.category,
    total: centsToDecimal(expense.totalCents),
    date: asDuplicate ? todayISO() : expense.date,
    paidBy: expense.paidBy ?? "",
    notes: expense.notes,
    receiptPath: asDuplicate ? null : expense.receiptPath ?? null,
    mode: isEqual ? "equal" : "custom",
    includeUser,
    userCustom: includeUser ? centsToDecimal(expense.userShareCents) : "",
    selected,
    custom,
  };
}
export function ExpenseFormDialog({ open, onOpenChange, ledger, expense, duplicateFrom = null, defaultDate = "", onSaved }) {
  const editing = Boolean(expense);
  const { members, expenses = [] } = ledger;
  const [form, setForm] = useState(blank);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const { pending, run } = useServerAction();

  // Up to 4 unique recent bills as 1-tap quick templates when adding a new expense
  const recentTemplates = useMemo(() => {
    if (!open || editing || duplicateFrom) return [];
    const seen = new Set();
    const out = [];
    for (const e of expenses) {
      const key = `${e.category}::${e.description.trim().toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(e);
      if (out.length >= 4) break;
    }
    return out;
  }, [open, editing, duplicateFrom, expenses]);

  const lastExpense = expenses[0] ?? null;

  useEffect(() => {
    if (open) {
      const next = expense
        ? fromExpense(expense, members)
        : duplicateFrom
          ? fromExpense(duplicateFrom, members, { asDuplicate: true })
          : blank(defaultDate);
      setForm(next);
      setShowNote(Boolean(next.notes));
      setShowReceipt(Boolean(next.receiptPath));
      setError("");
      setSubmitted(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, expense?.id, duplicateFrom?.id, defaultDate]);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const participants = useMemo(() => members.filter((m) => form.selected[m.id]), [members, form.selected]);
  const splitCount = participants.length + (form.includeUser ? 1 : 0);
  const totalCents = parseMoneyField(form.total);

  // Per-person amounts in cents (null = not a valid amount yet)
  const { shareCents, userShareCents } = useMemo(() => {
    const out = {};
    let userCents = 0;
    if (form.mode === "equal") {
      const parts = totalCents && splitCount > 0 ? splitEqual(totalCents, splitCount) : [];
      userCents = form.includeUser ? (parts[0] ?? null) : 0;
      participants.forEach((m, i) => (out[m.id] = parts[i + (form.includeUser ? 1 : 0)] ?? null));
    } else {
      userCents = form.includeUser ? parseMoneyField(form.userCustom) : 0;
      participants.forEach((m) => (out[m.id] = parseMoneyField(form.custom[m.id])));
    }
    return { shareCents: out, userShareCents: userCents };
  }, [form.mode, form.custom, form.includeUser, form.userCustom, participants, splitCount, totalCents]);

  // Segments for the live visual split bar
  const splitSegments = useMemo(() => {
    if (!totalCents || totalCents <= 0) return [];
    const segs = [];
    if (form.includeUser && userShareCents > 0) {
      segs.push({ id: "__you__", label: "You", cents: userShareCents, color: "#334155" });
    }
    for (const m of participants) {
      const c = shareCents[m.id];
      if (c && c > 0) {
        segs.push({ id: m.id, label: m.name, cents: c, color: avatarColor(m.id || m.name) });
      }
    }
    return segs;
  }, [totalCents, form.includeUser, userShareCents, participants, shareCents]);

  const allMembersValid = participants.length > 0 && participants.every((m) => shareCents[m.id] !== null && shareCents[m.id] > 0);
  const userValid = !form.includeUser || (userShareCents !== null && userShareCents > 0);
  const allValid = allMembersValid && userValid;
  const sharesTotal = (form.includeUser ? (userShareCents ?? 0) : 0) + sumCents(participants.map((m) => shareCents[m.id] ?? 0));
  const diff = totalCents ? totalCents - sharesTotal : 0;
  const mismatch = form.mode === "custom" && totalCents !== null && participants.length > 0 && diff !== 0;


  function toggle(id, checked) {
    update({
      selected: { ...form.selected, [id]: checked },
      // keep any amount already typed; only seed a blank one so nothing the user typed is overwritten
      custom: checked && form.custom[id] === undefined ? { ...form.custom, [id]: "" } : form.custom,
    });
  }

  function applySamePeopleAsLast() {
    if (!lastExpense) return;
    const validIds = new Set(members.map((m) => m.id));
    const selected = {};
    for (const s of lastExpense.shares) {
      if (validIds.has(s.memberId)) selected[s.memberId] = true;
    }
    update({
      includeUser: (lastExpense.userShareCents ?? 0) > 0,
      selected,
    });
  }

  function applyTemplate(tpl) {
    setForm(fromExpense(tpl, members, { asDuplicate: true }));
    setError("");
  }

  function switchMode(mode) {
    if (mode === "custom" && form.mode === "equal") {
      // Start custom from the current equal split so the user edits from sensible numbers (explicit, user-triggered).
      const custom = { ...form.custom };
      participants.forEach((m) => {
        if (shareCents[m.id] !== null && shareCents[m.id] !== undefined) custom[m.id] = centsToDecimal(shareCents[m.id]);
      });
      const userCustom =
        form.includeUser && userShareCents !== null && userShareCents !== undefined ? centsToDecimal(userShareCents) : form.userCustom;
      update({ mode, custom, userCustom });
    } else {
      update({ mode });
    }
  }

  function validate() {
    if (!form.description.trim()) return "Enter a description";
    if (!form.date) return "Select the expense date";
    if (totalCents === null || totalCents <= 0) return "Enter a total amount above ₱0.00 with at most 2 decimals";
    if (participants.length === 0) return "Select at least one participant";
    if (!allValid) return form.mode === "equal" ? "The total is too small to give everyone at least ₱0.01" : "Every participant needs an amount above ₱0.00";
    if (form.mode === "custom" && diff !== 0) return `The shares are ${formatPHP(Math.abs(diff))} ${diff > 0 ? "short of" : "over"} the total`;
    return "";
  }

  function submit(e) {
    e.preventDefault();
    setSubmitted(true);
    const problem = validate();
    if (problem) {
      haptic("medium");
      return setError(problem);
    }
    setError("");
    run(
      () =>
        saveExpense({
          id: expense?.id,
          description: form.description,
          category: form.category,
          total_amount: centsToDecimal(totalCents),
          expense_date: form.date,
          paid_by: form.paidBy,
          notes: form.notes,
          receipt_path: form.receiptPath,
          shares: participants.map((m) => ({ member_id: m.id, share_amount: centsToDecimal(shareCents[m.id]) })),
        }),
      {
        success: editing ? "Expense updated" : duplicateFrom ? "Expense duplicated" : "Expense added",
        onSuccess: () => {
          haptic("success");
          onOpenChange(false);
          onSaved?.(!editing);
        },
        silentError: true,
        onError: (r) => setError(r.error),
      }
    );
  }

  // ---------- View-only derived values ----------
  const categoryOptions = CATEGORIES.includes(form.category) ? CATEGORIES : [...CATEGORIES, form.category];
  const payer = members.find((m) => m.id === form.paidBy);
  const payerName = payer ? payer.name : "You";
  const totalIsExpr = hasMathExpression(form.total);
  const totalPreview = totalIsExpr ? evaluateMoneyExpression(form.total) : null;
  const totalInvalid = submitted && (totalCents === null || totalCents <= 0);
  const descInvalid = submitted && !form.description.trim();
  const totalLen = String(form.total ?? "").length;
  const amountSize = totalLen > 12 ? "text-[30px]" : totalLen > 9 ? "text-[36px]" : "text-[44px] sm:text-[42px]";
  const perHead = form.mode === "equal" && totalCents > 0 && splitCount > 0 ? splitEqual(totalCents, splitCount)[0] : null;
  const allSelected = form.includeUser && members.length > 0 && members.every((m) => form.selected[m.id]);

  function resolveTotal() {
    if (totalIsExpr && totalPreview !== null) update({ total: centsToDecimal(totalPreview) });
  }

  function openDatePicker(e) {
    try {
      e.currentTarget.showPicker?.();
    } catch {
      /* older browsers fall back to the native focus behaviour */
    }
  }

  let footerDetail = "";
  if (totalCents > 0) {
    if (splitCount === 0) footerDetail = "No one selected";
    else if (form.mode === "equal") footerDetail = `${perHead ? formatPHP(perHead) : "—"} each · ${splitCount} ${splitCount === 1 ? "person" : "people"}`;
    else if (diff === 0) footerDetail = "Fully assigned";
    else footerDetail = diff > 0 ? `${formatPHP(diff)} unassigned` : `${formatPHP(-diff)} over`;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" locked>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit expense" : duplicateFrom ? "Duplicate expense" : "New expense"}</DialogTitle>
            <DialogDescription>
              {duplicateFrom
                ? "Pre-filled from a previous bill with today’s date. Adjust anything you need."
                : editing
                  ? "Changes update everyone’s balance right away."
                  : "Record a bill and decide who owes what."}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="p-0 sm:p-0">
            {members.length === 0 ? (
              <div className="mx-5 mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 sm:mx-6">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  You need at least one member before you can record an expense.{" "}
                  <Link href="/members?new=1" className="font-semibold underline underline-offset-2">
                    Add a member
                  </Link>
                </p>
              </div>
            ) : null}

            {/* ---------- Amount + description (hero) ---------- */}
            <section className="border-b border-slate-100 px-5 pb-5 pt-4 dark:border-slate-800 sm:px-6 sm:pt-5">
              {!editing && !duplicateFrom && recentTemplates.length > 0 && (
                <div className="no-scrollbar -mx-5 mb-4 flex items-center gap-1.5 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
                  <span className="mr-1 inline-flex shrink-0 items-center gap-1 text-[11.5px] font-medium text-slate-500">
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    Recent
                  </span>
                  {recentTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="press inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 text-[12px] font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 dark:border-slate-700"
                    >
                      <span className="max-w-[9rem] truncate">{tpl.description}</span>
                      <span className="tabular text-[11px] text-slate-500">{formatPHP(tpl.totalCents)}</span>
                    </button>
                  ))}
                </div>
              )}

              <label htmlFor="exp-total" className="eyebrow">
                Total amount
              </label>
              <div className="mt-1.5 flex items-baseline gap-1.5">
                <span
                  className={cn(
                    "select-none font-medium leading-none transition-colors",
                    amountSize,
                    totalCents > 0 ? "text-slate-400 dark:text-slate-500" : "text-slate-300 dark:text-slate-600"
                  )}
                  aria-hidden="true"
                >
                  ₱
                </span>
                <input
                  id="exp-total"
                  value={form.total}
                  onChange={(e) => update({ total: e.target.value })}
                  onBlur={resolveTotal}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && totalIsExpr && totalPreview !== null) {
                      e.preventDefault();
                      resolveTotal();
                    }
                  }}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0.00"
                  aria-invalid={totalInvalid}
                  aria-describedby="exp-total-help"
                  className={cn(
                    "w-full min-w-0 border-0 bg-transparent p-0 font-semibold leading-none tracking-[-0.035em] text-slate-900 caret-teal-600 outline-none placeholder:text-slate-300 focus:ring-0 dark:placeholder:text-slate-600 [font-variant-numeric:tabular-nums]",
                    amountSize,
                    totalInvalid && "text-red-600 dark:text-red-400"
                  )}
                />
              </div>
              <div id="exp-total-help" className="mt-1.5 min-h-[18px] text-[12px]">
                {totalIsExpr ? (
                  totalPreview !== null ? (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={resolveTotal}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-1.5 py-0.5 font-medium text-teal-800 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-300"
                    >
                      = <span className="tabular font-semibold">{formatPHP(totalPreview)}</span>
                      <span className="text-[11px] opacity-70">· Enter to apply</span>
                    </button>
                  ) : (
                    <span className="text-slate-400">Finish the expression…</span>
                  )
                ) : totalInvalid ? (
                  <span className="font-medium text-red-600 dark:text-red-400" role="alert">
                    Enter an amount above ₱0.00
                  </span>
                ) : (
                  <span className="text-slate-400 dark:text-slate-500">Tip: you can type math like 145+35</span>
                )}
              </div>

              <label htmlFor="exp-desc" className="sr-only">
                Description
              </label>
              <input
                id="exp-desc"
                value={form.description}
                onChange={(e) => update({ description: e.target.value })}
                maxLength={200}
                autoComplete="off"
                placeholder="What was it for? e.g. Inasal lunch"
                aria-invalid={descInvalid}
                className={cn(
                  "mt-3 w-full border-0 border-b bg-transparent px-0 pb-2 pt-1 text-[17px] font-medium text-slate-900 outline-none transition-colors placeholder:font-normal placeholder:text-slate-400 focus:ring-0 dark:placeholder:text-slate-500 sm:text-[16px]",
                  descInvalid ? "border-red-500" : "border-slate-200 focus:border-slate-900 dark:border-slate-700 dark:focus:border-slate-300"
                )}
              />
              {descInvalid && (
                <p className="mt-1.5 text-[12px] font-medium text-red-600 dark:text-red-400" role="alert">
                  Enter a description
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <label className={pillClass}>
                  <span className="sr-only">Who paid the original bill?</span>
                  <span className="font-normal text-slate-500">Paid by</span>
                  <span className="max-w-[9rem] truncate">{payerName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <select
                    id="exp-paid"
                    value={form.paidBy}
                    onChange={(e) => update({ paidBy: e.target.value })}
                    className="absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-full text-[16px] opacity-0"
                  >
                    <option value="">You (Administrator)</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={cn(pillClass, submitted && !form.date && "border-red-500")}>
                  <CalendarDays className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>{dateLabel(form.date)}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <input
                    id="exp-date"
                    type="date"
                    value={form.date}
                    onChange={(e) => update({ date: e.target.value })}
                    onClick={openDatePicker}
                    aria-label="Expense date"
                    aria-invalid={submitted && !form.date}
                    className="absolute inset-0 h-full w-full cursor-pointer rounded-full opacity-0"
                  />
                </label>
              </div>
            </section>

            {/* ---------- Category ---------- */}
            <section className="space-y-2.5 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
              <p className="eyebrow" id="exp-cat-label">
                Category
              </p>
              <div
                role="radiogroup"
                aria-labelledby="exp-cat-label"
                className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 pb-0.5 sm:mx-0 sm:flex-wrap sm:px-0"
              >
                {categoryOptions.map((c) => {
                  const Icon = CATEGORY_ICONS[c] ?? Tag;
                  const active = form.category === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        if (!active) haptic("light");
                        update({ category: c });
                      }}
                      className={cn(
                        "press inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-1",
                        active
                          ? "border-transparent bg-ink text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700"
                      )}
                    >
                      <Icon className={cn("h-[15px] w-[15px]", active ? "opacity-100" : "text-slate-500")} strokeWidth={1.9} aria-hidden="true" />
                      {c}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* ---------- Split ---------- */}
            {members.length > 0 && (
              <fieldset className="min-w-0 space-y-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
                <legend className="sr-only">Participants and shares</legend>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="eyebrow" aria-hidden="true">
                    Split
                  </p>
                  <div className="inline-flex rounded-lg bg-slate-100 p-[3px] dark:bg-slate-800" role="radiogroup" aria-label="Splitting method">
                    {[
                      ["equal", "Equally"],
                      ["custom", "Exact amounts"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={form.mode === value}
                        onClick={() => {
                          if (form.mode !== value) haptic("light");
                          switchMode(value);
                        }}
                        className={cn(
                          "rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
                          form.mode === value
                            ? "bg-white text-slate-900 shadow-[0_1px_2px_rgb(15_23_42/0.08),0_0_0_0.5px_rgb(15_23_42/0.06)] dark:bg-slate-950"
                            : "text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Allocation bar + quick selectors */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3 text-[12px]">
                    <span className="text-slate-500">
                      {splitCount === 0 ? (
                        "Pick who shares this bill"
                      ) : form.mode === "equal" ? (
                        <>
                          <span className="font-medium text-slate-800">{splitCount}</span> {splitCount === 1 ? "person" : "people"}
                          {perHead ? (
                            <>
                              {" · "}
                              <span className="tabular font-medium text-slate-800">{formatPHP(perHead)}</span> each
                            </>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className="tabular font-medium text-slate-800">{formatPHP(sharesTotal)}</span> of{" "}
                          <span className="tabular">{formatPHP(totalCents ?? 0)}</span> assigned
                        </>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-3 font-medium">
                      {!allSelected && (
                        <button
                          type="button"
                          className="text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
                          onClick={() => update({ includeUser: true, selected: Object.fromEntries(members.map((m) => [m.id, true])) })}
                        >
                          Everyone
                        </button>
                      )}
                      {lastExpense && (
                        <button type="button" className="text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline" onClick={applySamePeopleAsLast}>
                          Same as last
                        </button>
                      )}
                      {participants.length > 0 && (
                        <button type="button" className="text-slate-500 underline-offset-4 hover:text-slate-900 hover:underline" onClick={() => update({ selected: {} })}>
                          Clear
                        </button>
                      )}
                    </span>
                  </div>

                  <div
                    className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                    role="img"
                    aria-label="Visual split distribution"
                  >
                    {totalCents > 0 &&
                      splitSegments.map((seg) => {
                        const denom = Math.max(totalCents, sharesTotal, 1);
                        const pct = (seg.cents / denom) * 100;
                        return (
                          <div
                            key={seg.id}
                            title={`${seg.label}: ${formatPHP(seg.cents)} (${Math.round((seg.cents / totalCents) * 100)}%)`}
                            className="h-full transition-[width] duration-300 ease-out"
                            style={{ width: `${Math.max(pct, 1)}%`, backgroundColor: seg.color }}
                          />
                        );
                      })}
                    {form.mode === "custom" && totalCents > 0 && diff > 0 && (
                      <div
                        title={`Unassigned: ${formatPHP(diff)}`}
                        className="h-full flex-1 bg-[repeating-linear-gradient(135deg,#fbbf24_0_4px,transparent_4px_7px)] opacity-70"
                      />
                    )}
                  </div>
                </div>

                <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800">
                  <PersonRow
                    avatar={<YouAvatar />}
                    name="You"
                    checked={Boolean(form.includeUser)}
                    onToggle={(v) => update({ includeUser: v, userCustom: v && !form.userCustom ? "" : form.userCustom })}
                    badge={form.paidBy === "" ? "Paid" : null}
                    hint="Your own share isn’t owed to anyone"
                    mode={form.mode}
                    cents={userShareCents}
                    customValue={form.userCustom}
                    onCustomChange={(e) => update({ userCustom: e.target.value })}
                    invalid={submitted && (userShareCents === null || userShareCents <= 0)}
                  />
                  {members.map((m) => {
                    const checked = Boolean(form.selected[m.id]);
                    const cents = shareCents[m.id];
                    return (
                      <PersonRow
                        key={m.id}
                        avatar={<Avatar id={m.id} name={m.name} />}
                        name={m.name}
                        checked={checked}
                        onToggle={(v) => toggle(m.id, v)}
                        badge={form.paidBy === m.id ? "Paid" : null}
                        hint={form.paidBy === m.id ? "Paid the bill, so this share isn’t owed" : null}
                        mode={form.mode}
                        cents={cents}
                        customValue={form.custom[m.id]}
                        onCustomChange={(e) => update({ custom: { ...form.custom, [m.id]: e.target.value } })}
                        invalid={submitted && (cents === null || cents <= 0)}
                      />
                    );
                  })}
                </ul>

                {mismatch && (
                  <div
                    className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[13px] text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                    role="alert"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-medium">
                        {diff > 0 ? `${formatPHP(diff)} is not assigned to anyone yet.` : `Shares are ${formatPHP(-diff)} over the total.`}
                      </p>
                      <p className="mt-0.5 text-amber-800/90 dark:text-amber-200/80">
                        Shares add up to {formatPHP(sharesTotal)} of {formatPHP(totalCents)}.{" "}
                        <button type="button" className="font-semibold underline underline-offset-2" onClick={() => update({ mode: "equal" })}>
                          Split equally instead
                        </button>
                      </p>
                    </div>
                  </div>
                )}
                {form.mode === "custom" && !mismatch && participants.length > 0 && totalCents > 0 && allValid && (
                  <p className="flex items-center gap-1.5 text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
                    <Check className="h-3.5 w-3.5" strokeWidth={3} /> Shares add up to the total
                  </p>
                )}
              </fieldset>
            )}

            {/* ---------- Extras: receipt + note (progressive disclosure) ---------- */}
            <section className="space-y-4 px-5 py-4 sm:px-6">
              {(!showReceipt || !showNote) && (
                <div className="flex flex-wrap gap-2">
                  {!showReceipt && (
                    <button type="button" className={ghostPillClass} onClick={() => setShowReceipt(true)}>
                      <Receipt className="h-[15px] w-[15px]" aria-hidden="true" /> Attach receipt
                    </button>
                  )}
                  {!showNote && (
                    <button type="button" className={ghostPillClass} onClick={() => setShowNote(true)}>
                      <NotebookPen className="h-[15px] w-[15px]" aria-hidden="true" /> Add note
                    </button>
                  )}
                </div>
              )}

              {showReceipt && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>Receipt</Label>
                    {!form.receiptPath && (
                      <button
                        type="button"
                        onClick={() => setShowReceipt(false)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        aria-label="Remove receipt field"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <ReceiptUpload folder="expenses" value={form.receiptPath} onChange={(path) => update({ receiptPath: path })} label="Attach receipt photo" />
                </div>
              )}

              {showNote && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="exp-notes">Note</Label>
                    {!form.notes && (
                      <button
                        type="button"
                        onClick={() => setShowNote(false)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                        aria-label="Remove note field"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Textarea
                    id="exp-notes"
                    value={form.notes}
                    onChange={(e) => update({ notes: e.target.value })}
                    maxLength={1000}
                    placeholder="Anything worth remembering about this bill"
                  />
                </div>
              )}

              {error && (
                <div
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-[13px] font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                  role="alert"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  {error}
                </div>
              )}
            </section>
          </DialogBody>

          <DialogFooter className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-2.5 sm:items-center">
            <p className="min-w-0 text-[12.5px] text-slate-500 max-sm:col-span-2 max-sm:flex max-sm:items-baseline max-sm:justify-between sm:mr-auto">
              {totalCents > 0 ? (
                <>
                  <span className="tabular text-[14px] font-semibold text-slate-900">{formatPHP(totalCents)}</span>
                  <span className={cn("sm:ml-2", form.mode === "custom" && diff !== 0 && "text-amber-700 dark:text-amber-400")}>{footerDetail}</span>
                </>
              ) : (
                <span>No amount yet</span>
              )}
            </p>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || members.length === 0} className="sm:min-w-[120px]">
              {pending && <Loader2 className="animate-spin" />}
              {editing ? "Save changes" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
