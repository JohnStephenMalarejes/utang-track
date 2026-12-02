"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, HandCoins, Images, Maximize2, Receipt, Search } from "lucide-react";
import { groupPaymentsByBatch } from "@/lib/calculations/ledger";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/layout/empty-state";
import { PrivateMoney, shortDate } from "@/components/layout/mobile";
import { receiptUrl } from "@/components/ui/receipt-upload";
import { ReceiptViewerDialog } from "@/components/ui/receipt-viewer-dialog";
import { maskMoney, useUI } from "@/components/layout/ui-provider";
import { cn, formatDate, formatPHP, haptic } from "@/lib/utils";

export function buildAttachmentList(expenses = [], payments = []) {
  const expensePhotos = expenses
    .filter((e) => Boolean(e.receiptPath))
    .map((e) => ({
      id: `exp-${e.id}`,
      kind: "expense",
      date: e.date,
      title: e.description,
      subtitle: `${e.category} · Paid by ${e.paidByName ?? "You"}`,
      cents: e.totalCents,
      path: e.receiptPath,
      expense: e,
    }));

  const paymentPhotos = groupPaymentsByBatch(payments)
    .filter((p) => Boolean(p.receiptPath))
    .map((p) => ({
      id: `pay-${p.id}`,
      kind: "payment",
      date: p.date,
      title: p.isBatch ? `${p.memberName} · Bulk (${p.items.length} bills)` : `${p.memberName} · ${p.expenseDescription}`,
      subtitle: `${p.paymentMethod}${p.notes ? ` · “${p.notes}”` : ""}`,
      cents: p.amountCents,
      path: p.receiptPath,
      expense: null,
    }));

  return [...expensePhotos, ...paymentPhotos].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function ReceiptGallery({ expenses = [], payments = [], onSelectExpense }) {
  const { privacyMode } = useUI();
  const [kindFilter, setKindFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState(null);

  const allItems = useMemo(() => buildAttachmentList(expenses, payments), [expenses, payments]);
  const billCount = useMemo(() => allItems.filter((i) => i.kind === "expense").length, [allItems]);
  const proofCount = useMemo(() => allItems.filter((i) => i.kind === "payment").length, [allItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allItems.filter((item) => {
      if (kindFilter !== "all" && item.kind !== kindFilter) return false;
      if (q && !`${item.title} ${item.subtitle}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allItems, kindFilter, query]);

  if (allItems.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={Images}
          title="No receipt or proof photos yet"
          description="Attach a bill photo when logging an expense or upload a GCash/bank screenshot when recording a payment — every photo will appear here."
        />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter pills + search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-xl bg-white p-1 shadow-hairline dark:bg-slate-900">
          {[
            { id: "all", label: "All", count: allItems.length },
            { id: "expense", label: "Bills", count: billCount },
            { id: "payment", label: "Proofs", count: proofCount },
          ].map((tab) => {
            const active = kindFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (!active) haptic("light");
                  setKindFilter(tab.id);
                }}
                className={cn(
                  "press inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12.5px] font-medium transition-colors",
                  active
                    ? "bg-ink text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                )}
              >
                <span>{tab.label}</span>
                <span className={cn("tabular text-[11px]", active ? "opacity-80" : "text-slate-400 dark:text-slate-500")}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search receipts or people…"
            aria-label="Search receipts"
            className="bg-white pl-9 dark:bg-slate-900"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card>
          <EmptyState icon={Search} title="No matching photos" description="Try another filter or search term." />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {filtered.map((item) => {
            const src = receiptUrl(item.path);
            const isBill = item.kind === "expense";
            return (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-hairline transition-shadow hover:shadow-card dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => {
                    haptic("light");
                    setPreview(item);
                  }}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:bg-slate-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                  />
                  <span
                    className={cn(
                      "absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold backdrop-blur-md",
                      isBill
                        ? "bg-slate-950/70 text-white"
                        : "bg-emerald-950/75 text-emerald-200"
                    )}
                  >
                    {isBill ? <Receipt className="h-3 w-3" /> : <HandCoins className="h-3 w-3" />}
                    {isBill ? "Bill" : "Proof"}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/60 text-white opacity-0 backdrop-blur-md transition-opacity group-hover:opacity-100"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>

                <div className="flex flex-1 flex-col justify-between p-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-ink">{item.title}</p>
                    <p className="mt-0.5 truncate text-[11.5px] text-slate-500 dark:text-slate-400">{item.subtitle}</p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">{shortDate(item.date)}</span>
                    <div className="flex items-center gap-1.5">
                      <PrivateMoney
                        cents={item.cents}
                        prefix={isBill ? "" : "+"}
                        className={cn("text-[12.5px] font-semibold", isBill ? "text-ink" : "text-mint-deep")}
                      />
                      {isBill && item.expense && onSelectExpense && (
                        <button
                          type="button"
                          onClick={() => onSelectExpense(item.expense)}
                          aria-label={`Open bill details for ${item.title}`}
                          title="Open bill breakdown"
                          className="press -mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-ink dark:hover:bg-slate-800"
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReceiptViewerDialog
        open={Boolean(preview)}
        onOpenChange={(open) => !open && setPreview(null)}
        path={preview?.path}
        title={preview ? `${preview.kind === "expense" ? "Receipt" : "Payment proof"} · ${preview.title}` : "Photo"}
        description={
          preview
            ? `${formatDate(preview.date)} · ${preview.subtitle} · ${maskMoney(formatPHP(preview.cents), privacyMode)}`
            : ""
        }
      />
    </div>
  );
}
