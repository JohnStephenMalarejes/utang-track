"use client";

import { useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight, Copy, HandCoins, Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { deleteMember } from "@/app/actions/members";
import { useServerAction } from "@/hooks/use-server-action";
import { useOpenNewTrigger } from "@/hooks/use-new-trigger";
import { useViewport } from "@/hooks/use-viewport";
import { maskMoney, useUI } from "@/components/layout/ui-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/dialog";
import { DensityToggle, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { StatusBadge } from "@/components/layout/status-badge";
import { Pagination } from "@/components/layout/pagination";
import { PdfExportButton } from "@/components/layout/pdf-export-button";
import { Avatar } from "@/components/layout/avatar";
import {
  ActionSheet,
  Amount,
  IconButton,
  ListGroup,
  MiniMeter,
  MobileEmpty,
  MoreButton,
  PrivateMoney,
  SearchField,
  SwipeableRow,
} from "@/components/layout/mobile";
import { MemberFormDialog } from "./member-form-dialog";
import { PAGE_SIZE } from "@/lib/constants";
import { buildGroupSingilMessage, buildLedgerPdf, buildSingilMessage, formatDate, formatPHP, todayISO } from "@/lib/utils";

export function MembersView({ ledger, initialOpen = false }) {
  const { members } = ledger;
  const router = useRouter();
  const { privacyMode } = useUI();
  const viewport = useViewport(768);
  const showMobile = viewport !== "desktop";
  const showDesktop = viewport !== "mobile";
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(initialOpen);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [menuMember, setMenuMember] = useState(null);
  const { pending, run } = useServerAction();

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return q ? members.filter((m) => `${m.name} ${m.contact} ${m.notes}`.toLowerCase().includes(q)) : members;
  }, [members, deferredQuery]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const rows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function openForm(member = null) {
    setEditing(member);
    setFormOpen(true);
  }

  useOpenNewTrigger("member", initialOpen, () => openForm());

  function askDelete(member) {
    if (member.expenseCount > 0 || member.paymentCount > 0) {
      toast.error(
        `${member.name} has ${member.expenseCount} expense ${member.expenseCount === 1 ? "share" : "shares"} and ${member.paymentCount} ${
          member.paymentCount === 1 ? "payment" : "payments"
        } on record. Remove those first.`
      );
      return;
    }
    setToDelete(member);
  }

  async function copySingil(member) {
    const openShares = ledger.shares.filter((s) => s.memberId === member.id && !s.isPayer && s.remainingCents > 0);
    const shareUrl = member.shareToken && typeof window !== "undefined" ? `${window.location.origin}/s/${member.shareToken}` : "";
    const text = buildSingilMessage({
      memberName: member.name,
      unpaidShares: openShares,
      paymentDetails: ledger.paymentDetails,
      shareUrl,
    });
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Singil copied for ${member.name}`);
    } catch {
      toast.error("Could not copy reminder message");
    }
  }

  const debtorsCount = useMemo(() => members.filter((m) => m.balanceCents > 0).length, [members]);

  async function copySingilAll() {
    const text = buildGroupSingilMessage({
      members,
      shares: ledger.shares,
      paymentDetails: ledger.paymentDetails,
    });
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Group singil copied (${debtorsCount} ${debtorsCount === 1 ? "person" : "people"})`);
    } catch {
      toast.error("Could not copy reminder message");
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="People"
        title="Members"
        description="The people you share expenses with."
        mobileSubtitle={
          members.length > 0
            ? `${members.length} ${members.length === 1 ? "person" : "people"} · ${maskMoney(formatPHP(ledger.totals.outstandingCents), privacyMode)} owed`
            : "People you split bills with"
        }
        mobileActions={
          <>
            {filtered.length > 0 && (
              <PdfExportButton
                compact
                label="Export balances"
                filename={`splitmate-members-${todayISO()}.pdf`}
                shareTitle="SplitMate Member Balances"
                getPdfBytes={() =>
                  buildLedgerPdf({
                    title: "Member Balances",
                    members: filtered,
                    expenses: ledger.expenses,
                    payments: ledger.payments,
                    paymentDetails: ledger.paymentDetails,
                  })
                }
              />
            )}
            <IconButton tone="solid" aria-label="Add member" onClick={() => openForm()}>
              <Plus />
            </IconButton>
          </>
        }
      >
        {ledger.totals.outstandingCents > 0 && (
          <Button variant="outline" onClick={copySingilAll}>
            <Copy /> Copy singil for all
          </Button>
        )}
        {filtered.length > 0 && (
          <PdfExportButton
            filename={`splitmate-members-${todayISO()}.pdf`}
            shareTitle="SplitMate Member Balances"
            getPdfBytes={() =>
              buildLedgerPdf({
                title: "Member Balances",
                members: filtered,
                expenses: ledger.expenses,
                payments: ledger.payments,
                paymentDetails: ledger.paymentDetails,
              })
            }
          />
        )}
        <Button onClick={() => openForm()}>
          <Plus /> Add member
        </Button>
      </PageHeader>

      {members.length === 0 ? (
        <Card>
          <EmptyState icon={Users} title="No members yet" description="Add the friends you split bills with. Everyone you add here can be chosen as a participant in an expense.">
            <Button onClick={() => openForm()}>
              <Plus /> Add First Member
            </Button>
          </EmptyState>
        </Card>
      ) : (
        <>
          {/* ==================== MOBILE SCREEN (< md) ==================== */}
          {showMobile && (
          <div className="space-y-4 md:hidden">
            <SearchField
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search people…"
              aria-label="Search members"
            />

            {ledger.totals.outstandingCents > 0 && (
              <button
                type="button"
                onClick={copySingilAll}
                className="press flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-[13.5px] font-medium text-ink shadow-hairline"
              >
                <Copy className="h-4 w-4 text-ink-muted" strokeWidth={1.9} />
                Copy singil for everyone ({debtorsCount})
              </button>
            )}

            {filtered.length === 0 ? (
              <ListGroup>
                <MobileEmpty icon={Search} title="No matching people" description="Try a different name or clear the search." />
              </ListGroup>
            ) : (
              <div className="space-y-4">
                <ListGroup>
                  {rows.map((m) => {
                    const pct = m.assignedCents > 0 ? (m.paidCents / m.assignedCents) * 100 : 100;
                    return (
                      <SwipeableRow
                        key={m.id}
                        id={`mem-${m.id}`}
                        leftAction={
                          m.balanceCents > 0
                            ? {
                                label: "Pay",
                                icon: HandCoins,
                                toneClass: "bg-emerald-600",
                                onSelect: () => router.push(`/payments?new=1&member=${m.id}`),
                              }
                            : null
                        }
                        rightActions={[
                          {
                            label: "Singil",
                            icon: Copy,
                            toneClass: "bg-teal-600",
                            onSelect: () => copySingil(m),
                          },
                        ]}
                      >
                        <div className="flex items-center gap-2 px-4 py-3">
                          <Link href={`/members/${m.id}`} className="tap -my-3 -ml-4 flex min-w-0 flex-1 items-center gap-3 py-3 pl-4">
                            <Avatar
                              name={m.name}
                              id={m.id}
                              progress={m.assignedCents > 0 ? pct : undefined}
                              settled={m.assignedCents > 0 && m.balanceCents <= 0}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14.5px] font-medium text-ink">{m.name}</p>
                              <p className="mt-0.5 truncate text-[12.5px] text-slate-500">
                                {m.contact || `${m.expenseCount} ${m.expenseCount === 1 ? "bill" : "bills"}`}
                                {m.assignedCents > 0 ? ` · ${maskMoney(formatPHP(m.paidCents), privacyMode)} paid` : ""}
                              </p>
                              {m.assignedCents > 0 && <MiniMeter value={pct} className="mt-2" />}
                            </div>
                            <Amount
                              value={formatPHP(Math.max(m.balanceCents, 0))}
                              caption={m.balanceCents > 0 ? "owes" : m.expenseCount > 0 ? "settled" : "no bills"}
                              tone={m.balanceCents > 0 ? "text-ink" : "text-slate-400"}
                            />
                            <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                          </Link>
                          <MoreButton label={`Actions for ${m.name}`} onClick={() => setMenuMember(m)} />
                        </div>
                      </SwipeableRow>
                    );
                  })}
                </ListGroup>
                <ListGroup>
                  <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
                </ListGroup>
              </div>
            )}
          </div>
          )}

          {/* ==================== DESKTOP TABLE VIEW (md+) ==================== */}
          {showDesktop && (
          <Card className="hidden md:block">
            <div className="flex items-center justify-between gap-3 border-b p-4">
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search members"
                  aria-label="Search members"
                  className="pl-9"
                />
              </div>
              <DensityToggle />
            </div>
            {filtered.length === 0 ? (
              <EmptyState icon={Search} title="No matching members" description="Try a different name or clear the search." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden lg:table-cell">Added</TableHead>
                    <TableHead className="hidden sm:table-cell text-right">Assigned</TableHead>
                    <TableHead className="hidden sm:table-cell text-right">Paid</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead className="hidden md:table-cell">Status</TableHead>
                    <TableHead className="w-24 text-right">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((m) => {
                    const pct = m.assignedCents > 0 ? (m.paidCents / m.assignedCents) * 100 : undefined;
                    return (
                    <TableRow key={m.id}>
                      <TableCell>
                        <Link href={`/members/${m.id}`} className="group flex items-center gap-3">
                          <Avatar
                            name={m.name}
                            id={m.id}
                            progress={pct}
                            settled={m.assignedCents > 0 && m.balanceCents <= 0}
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-medium group-hover:underline group-hover:underline-offset-4">{m.name}</span>
                            {m.contact && <span className="block truncate text-[12px] text-muted-foreground">{m.contact}</span>}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(m.createdAt?.slice(0, 10))}</TableCell>
                      <TableCell className="hidden text-right tabular sm:table-cell">
                        <PrivateMoney cents={m.assignedCents} />
                      </TableCell>
                      <TableCell className="hidden text-right tabular sm:table-cell">
                        <PrivateMoney cents={m.paidCents} />
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular">
                        <PrivateMoney cents={m.balanceCents} />
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <StatusBadge status={m.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" aria-label={`Edit ${m.name}`} onClick={() => openForm(m)}>
                            <Pencil />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete ${m.name}`}
                            className="hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                            onClick={() => askDelete(m)}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
            <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
          </Card>
          )}
        </>
      )}

      <MemberFormDialog open={formOpen} onOpenChange={setFormOpen} member={editing} />

      <ActionSheet
        open={Boolean(menuMember)}
        onOpenChange={(o) => !o && setMenuMember(null)}
        title={menuMember?.name}
        description={
          menuMember?.contact ||
          `${menuMember?.expenseCount ?? 0} bills · ${maskMoney(formatPHP(menuMember?.balanceCents ?? 0), privacyMode)} outstanding`
        }
        actions={[
          menuMember &&
            menuMember.balanceCents > 0 && {
              label: "Record payment",
              icon: HandCoins,
              primary: true,
              onSelect: () => router.push(`/payments?new=1&member=${menuMember.id}`),
            },
          menuMember && {
            label: "Copy singil message",
            icon: Copy,
            onSelect: () => copySingil(menuMember),
          },
          menuMember && {
            label: "Edit member",
            icon: Pencil,
            onSelect: () => openForm(menuMember),
          },
          menuMember && {
            label: "Delete member",
            icon: Trash2,
            destructive: true,
            onSelect: () => askDelete(menuMember),
          },
        ]}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={`Delete ${toDelete?.name}?`}
        description="This permanently removes the member. This can't be undone."
        confirmLabel="Delete member"
        destructive
        loading={pending}
        onConfirm={() => run(() => deleteMember(toDelete.id), { success: "Member deleted", onSuccess: () => setToDelete(null) })}
      />
    </>
  );
}
