"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Sparkles, Users } from "lucide-react";
import { saveExpense } from "@/app/actions/expenses";
import { useServerAction } from "@/hooks/use-server-action";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input, MoneyInput } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/ui/label";
import { ReceiptUpload } from "@/components/ui/receipt-upload";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { avatarColor } from "@/components/layout/avatar";
import { CATEGORIES } from "@/lib/constants";
import { centsToDecimal, cn, evaluateMoneyExpression, formatPHP, parseAmount, splitEqual, sumCents, todayISO } from "@/lib/utils";

const parseMoneyField = (raw) => parseAmount(raw) ?? evaluateMoneyExpression(raw);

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
      if (expense) {
        setForm(fromExpense(expense, members));
      } else if (duplicateFrom) {
        setForm(fromExpense(duplicateFrom, members, { asDuplicate: true }));
      } else {
        setForm(blank(defaultDate));
      }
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
    if (problem) return setError(problem);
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
          onOpenChange(false);
          onSaved?.(!editing);
        },
        silentError: true,
        onError: (r) => setError(r.error),
      }
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg" locked>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit expense" : duplicateFrom ? "Duplicate expense" : "Add expense"}</DialogTitle>
            <DialogDescription>
              {duplicateFrom
                ? "Pre-filled from a previous bill with today’s date. Adjust anything you need."
                : "Record a bill and decide who owes what."}
            </DialogDescription>
          </DialogHeader>

          <DialogBody className="space-y-5">
            {members.length === 0 ? (
              <p className="rounded-md bg-muted px-3 py-2.5 text-sm text-muted-foreground">
                You need at least one member before you can record an expense.{" "}
                <Link href="/members?new=1" className="font-medium text-accent-strong underline">
                  Add a member
                </Link>
              </p>
            ) : null}

            {!editing && !duplicateFrom && recentTemplates.length > 0 && (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500">
                  <Sparkles className="h-3.5 w-3.5" />
                  Quick fill from recent
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {recentTemplates.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600 dark:hover:bg-slate-700 dark:hover:text-white"
                    >
                      <span className="max-w-[10rem] truncate">{tpl.description}</span>
                      <span className="tabular text-[11px] text-slate-400">{formatPHP(tpl.totalCents)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field
                label="Description"
                htmlFor="exp-desc"
                className="sm:col-span-2"
                error={submitted && !form.description.trim() ? "Enter a description" : undefined}
              >
                <Input
                  id="exp-desc"
                  value={form.description}
                  onChange={(e) => update({ description: e.target.value })}
                  maxLength={200}
                  placeholder="e.g. Chicken inasal at Mang Inasal"
                  aria-invalid={submitted && !form.description.trim()}
                />
              </Field>
              <Field label="Date" htmlFor="exp-date" error={submitted && !form.date ? "Select a date" : undefined}>
                <Input id="exp-date" type="date" value={form.date} onChange={(e) => update({ date: e.target.value })} aria-invalid={submitted && !form.date} />
              </Field>
              <Field label="Category" htmlFor="exp-cat">
                <Select id="exp-cat" value={form.category} onChange={(e) => update({ category: e.target.value })}>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Total amount"
                htmlFor="exp-total"
                error={submitted && (totalCents === null || totalCents <= 0) ? "Enter an amount above ₱0.00" : undefined}
              >
                <MoneyInput id="exp-total" value={form.total} onChange={(e) => update({ total: e.target.value })} aria-invalid={submitted && !totalCents} />
              </Field>
              <Field label="Who paid the original bill?" htmlFor="exp-paid" hint="Pick “You” if you paid the bill yourself">
                <Select id="exp-paid" value={form.paidBy} onChange={(e) => update({ paidBy: e.target.value })}>
                  <option value="">You (Administrator)</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            {members.length > 0 && (
              <fieldset className="min-w-0 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="text-[13px] font-medium">Participants and shares</legend>
                  <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800" role="group" aria-label="Splitting method">
                    {[
                      ["equal", "Equal split"],
                      ["custom", "Custom split"],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={form.mode === value}
                        onClick={() => switchMode(value)}
                        className={cn(
                          "rounded px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
                          form.mode === value
                            ? "bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-xs">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2"
                    onClick={() => update({ includeUser: true, selected: Object.fromEntries(members.map((m) => [m.id, true])) })}
                  >
                    Select all
                  </Button>
                  {lastExpense && (
                    <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={applySamePeopleAsLast}>
                      <Users className="h-3.5 w-3.5" /> Same as last bill
                    </Button>
                  )}
                  <Button type="button" variant="ghost" size="sm" className="h-7 px-2" onClick={() => update({ selected: {} })}>
                    Clear
                  </Button>
                </div>

                {/* Live visual split preview bar */}
                {totalCents > 0 && splitSegments.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40">
                    <div className="flex items-center justify-between text-[11.5px]">
                      <span className="font-medium text-slate-600 dark:text-slate-300">Split preview</span>
                      <span className="tabular font-medium text-slate-500 dark:text-slate-400">
                        {formatPHP(sharesTotal)} / {formatPHP(totalCents)}
                      </span>
                    </div>
                    <div
                      className="flex h-2.5 w-full gap-[2px] overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                      role="img"
                      aria-label="Visual split distribution"
                    >
                      {splitSegments.map((seg) => {
                        const denom = Math.max(totalCents, sharesTotal, 1);
                        const pct = (seg.cents / denom) * 100;
                        return (
                          <div
                            key={seg.id}
                            title={`${seg.label}: ${formatPHP(seg.cents)} (${Math.round((seg.cents / totalCents) * 100)}%)`}
                            className="h-full first:rounded-l-full last:rounded-r-full transition-[width] duration-300"
                            style={{ width: `${Math.max(pct, 1)}%`, backgroundColor: seg.color }}
                          />
                        );
                      })}
                      {form.mode === "custom" && diff > 0 && (
                        <div
                          title={`Unassigned: ${formatPHP(diff)}`}
                          className="h-full flex-1 rounded-r-full bg-amber-300/60 dark:bg-amber-500/35"
                        />
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                      {splitSegments.map((seg) => (
                        <span key={seg.id} className="inline-flex items-center gap-1.5">
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: seg.color }} aria-hidden="true" />
                          <span className="max-w-[7rem] truncate font-medium">{seg.label}</span>
                          <span className="tabular text-slate-400 dark:text-slate-400">{Math.round((seg.cents / totalCents) * 100)}%</span>
                        </span>
                      ))}
                      {form.mode === "custom" && diff > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                          <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                          <span>Unassigned</span>
                          <span className="tabular">{formatPHP(diff)}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <ul className="divide-y overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800 md:rounded-lg">
                  <li
                    className={cn(
                      "flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors",
                      form.includeUser ? "bg-mint/10 dark:bg-mint/[0.08]" : "bg-muted/30"
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <Checkbox
                        id="part-user"
                        checked={Boolean(form.includeUser)}
                        onCheckedChange={(v) =>
                          update({
                            includeUser: v === true,
                            userCustom: v === true && !form.userCustom ? "" : form.userCustom,
                          })
                        }
                      />
                      <label htmlFor="part-user" className="min-w-0 flex-1 cursor-pointer text-sm">
                        <span className="block truncate font-medium">You</span>
                        {form.includeUser && <span className="block text-xs text-muted-foreground">Included in split (your share isn't owed)</span>}
                      </label>
                    </div>
                    {form.includeUser &&
                      (form.mode === "equal" ? (
                        <span className="shrink-0 text-sm font-medium tabular">{userShareCents ? formatPHP(userShareCents) : "—"}</span>
                      ) : (
                        <div className="w-32 shrink-0 sm:w-36">
                          <MoneyInput
                            aria-label="Share for You"
                            value={form.userCustom ?? ""}
                            onChange={(e) => update({ userCustom: e.target.value })}
                            aria-invalid={submitted && (userShareCents === null || userShareCents <= 0)}
                            className="h-8"
                          />
                        </div>
                      ))}
                  </li>
                  {members.map((m) => {
                    const checked = Boolean(form.selected[m.id]);
                    const cents = shareCents[m.id];
                    return (
                      <li
                        key={m.id}
                        className={cn(
                          "flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors",
                          checked && "bg-mint/10 dark:bg-mint/[0.08]"
                        )}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <Checkbox id={`part-${m.id}`} checked={checked} onCheckedChange={(v) => toggle(m.id, v === true)} />
                          <label htmlFor={`part-${m.id}`} className="min-w-0 flex-1 cursor-pointer text-sm">
                            <span className="block truncate font-medium">{m.name}</span>
                            {form.paidBy === m.id && checked && <span className="block text-xs text-muted-foreground">Paid the bill, so this share isn't owed</span>}
                          </label>
                        </div>
                        {checked &&
                          (form.mode === "equal" ? (
                            <span className="shrink-0 text-sm font-medium tabular">{cents ? formatPHP(cents) : "—"}</span>
                          ) : (
                            <div className="w-32 shrink-0 sm:w-36">
                              <MoneyInput
                                aria-label={`Share for ${m.name}`}
                                value={form.custom[m.id] ?? ""}
                                onChange={(e) => update({ custom: { ...form.custom, [m.id]: e.target.value } })}
                                aria-invalid={submitted && (cents === null || cents <= 0)}
                                className="h-8"
                              />
                            </div>
                          ))}
                      </li>
                    );
                  })}
                </ul>

                {mismatch && (
                  <div className="flex items-start gap-2 rounded-md border border-warning/30 bg-warning-soft px-3 py-2.5 text-sm text-warning" role="alert">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-medium">
                        Shares add up to {formatPHP(sharesTotal)}, but the total is {formatPHP(totalCents)}.
                      </p>
                      <p className="mt-0.5">
                        {diff > 0 ? `${formatPHP(diff)} is not assigned to anyone.` : `The shares are ${formatPHP(-diff)} over.`} Your amounts are left as you typed them.
                      </p>
                      <button type="button" className="mt-1 font-medium underline" onClick={() => update({ mode: "equal" })}>
                        Switch back to equal split
                      </button>
                    </div>
                  </div>
                )}
                {form.mode === "custom" && !mismatch && participants.length > 0 && totalCents > 0 && allValid && (
                  <p className="text-xs text-muted-foreground">Shares add up to the total.</p>
                )}
              </fieldset>
            )}

            <Field label="Receipt photo (optional)">
              <ReceiptUpload folder="expenses" value={form.receiptPath} onChange={(path) => update({ receiptPath: path })} label="Attach receipt photo" />
            </Field>

            <Field label="Notes (optional)" htmlFor="exp-notes">
              <Textarea id="exp-notes" value={form.notes} onChange={(e) => update({ notes: e.target.value })} maxLength={1000} />
            </Field>

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
          </DialogBody>

          <DialogFooter className="max-sm:grid max-sm:grid-cols-2 max-sm:gap-2.5">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || members.length === 0}>
              {pending && <Loader2 className="animate-spin" />}
              {editing ? "Save changes" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
