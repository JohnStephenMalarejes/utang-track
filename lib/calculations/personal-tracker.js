import { PERSONAL_NOTE_PREFIX, PERSONAL_WALLETS } from "../constants.js";
import { sumCents, toCents } from "../utils/money.js";

export function isPersonalFallbackExpense(row) {
  return typeof row?.notes === "string" && row.notes.startsWith(PERSONAL_NOTE_PREFIX);
}

export function encodePersonalFallbackNote(categoryOrObj, notes = "", extra = {}) {
  const opts =
    typeof categoryOrObj === "object" && categoryOrObj !== null
      ? categoryOrObj
      : { category: categoryOrObj, notes, ...extra };
  const entryType = opts.entryType === "income" ? "income" : "expense";
  const wallet = PERSONAL_WALLETS.includes(opts.wallet) ? opts.wallet : "Cash";
  const cleanNotes = String(opts.notes ?? "").trim().slice(0, 800);
  return `${PERSONAL_NOTE_PREFIX}${JSON.stringify({
    t: entryType,
    c: opts.category || "Other",
    w: wallet,
    n: cleanNotes,
  })}`;
}

export function decodePersonalFallbackNote(rawNotes, fallbackCategory = "Other") {
  if (typeof rawNotes !== "string" || !rawNotes.startsWith(PERSONAL_NOTE_PREFIX)) {
    return { entryType: "expense", wallet: "Cash", category: fallbackCategory, notes: rawNotes || "" };
  }
  try {
    const parsed = JSON.parse(rawNotes.slice(PERSONAL_NOTE_PREFIX.length));
    return {
      entryType: parsed?.t === "income" ? "income" : "expense",
      wallet: PERSONAL_WALLETS.includes(parsed?.w) ? parsed.w : "Cash",
      category: typeof parsed?.c === "string" && parsed.c ? parsed.c : fallbackCategory,
      notes: typeof parsed?.n === "string" ? parsed.n : "",
    };
  } catch {
    return { entryType: "expense", wallet: "Cash", category: fallbackCategory, notes: "" };
  }
}

export function normalizePersonalExpense(row, source = "personal_expenses") {
  if (source === "fallback") {
    const decoded = decodePersonalFallbackNote(row.notes, row.category || "Other");
    return {
      id: row.id,
      entryType: decoded.entryType,
      wallet: decoded.wallet,
      description: row.description,
      category: decoded.category,
      amountCents: toCents(row.total_amount),
      date: row.expense_date,
      notes: decoded.notes,
      receiptPath: row.receipt_path || null,
      createdAt: row.created_at,
      source: "fallback",
    };
  }

  // Also decode metadata if an older `personal_expenses` table without `entry_type`/`wallet` stored fallback JSON in notes
  if (!row.entry_type && isPersonalFallbackExpense(row)) {
    const decoded = decodePersonalFallbackNote(row.notes, row.category || "Other");
    return {
      id: row.id,
      entryType: decoded.entryType,
      wallet: decoded.wallet,
      description: row.description,
      category: decoded.category,
      amountCents: toCents(row.amount),
      date: row.expense_date,
      notes: decoded.notes,
      receiptPath: row.receipt_path || null,
      createdAt: row.created_at,
      source: "personal_expenses",
    };
  }

  return {
    id: row.id,
    entryType: row.entry_type === "income" ? "income" : "expense",
    wallet: PERSONAL_WALLETS.includes(row.wallet) ? row.wallet : "Cash",
    description: row.description,
    category: row.category || "Other",
    amountCents: toCents(row.amount),
    date: row.expense_date,
    notes: row.notes || "",
    receiptPath: row.receipt_path || null,
    createdAt: row.created_at,
    source: "personal_expenses",
  };
}

/**
 * Aggregates personal expenses & income by date, category, and wallet for a given `yyyy-MM` month,
 * plus cumulative all-time wallet balances across all recorded items.
 */
export function summarizePersonalMonth(items = [], monthPrefix = "", walletFilter = "") {
  // All-time wallet balances (always computed across all items regardless of month/wallet filter)
  const allTimeWalletMap = new Map(
    PERSONAL_WALLETS.map((w) => [w, { wallet: w, incomeCents: 0, expenseCents: 0, netCents: 0, txCount: 0 }])
  );
  for (const item of items) {
    const w = PERSONAL_WALLETS.includes(item?.wallet) ? item.wallet : "Cash";
    const rec = allTimeWalletMap.get(w);
    const cents = item.amountCents || 0;
    if (item.entryType === "income") rec.incomeCents += cents;
    else rec.expenseCents += cents;
    rec.netCents = rec.incomeCents - rec.expenseCents;
    rec.txCount += 1;
  }

  const scopedItems = walletFilter
    ? items.filter((i) => (i.wallet || "Cash") === walletFilter)
    : items;

  const byDate = new Map();
  for (const item of scopedItems) {
    if (!item?.date) continue;
    const entry = byDate.get(item.date) ?? {
      totalCents: 0,
      expenseCents: 0,
      incomeCents: 0,
      netCents: 0,
      items: [],
    };
    const cents = item.amountCents || 0;
    if (item.entryType === "income") {
      entry.incomeCents += cents;
    } else {
      entry.expenseCents += cents;
      entry.totalCents += cents;
    }
    entry.netCents = entry.incomeCents - entry.expenseCents;
    entry.items.push(item);
    byDate.set(item.date, entry);
  }

  let expenseCents = 0;
  let incomeCents = 0;
  let expenseCount = 0;
  let incomeCount = 0;
  let count = 0;
  let activeDays = 0;
  let maxDayCents = 0;
  const catMap = new Map();
  const monthWalletMap = new Map(
    PERSONAL_WALLETS.map((w) => [w, { wallet: w, incomeCents: 0, expenseCents: 0, netCents: 0, count: 0 }])
  );

  for (const [iso, entry] of byDate.entries()) {
    if (!monthPrefix || iso.startsWith(monthPrefix)) {
      expenseCents += entry.expenseCents;
      incomeCents += entry.incomeCents;
      count += entry.items.length;
      if (entry.expenseCents > 0) activeDays += 1;
      if (entry.expenseCents > maxDayCents) maxDayCents = entry.expenseCents;

      for (const item of entry.items) {
        const cents = item.amountCents || 0;
        const w = PERSONAL_WALLETS.includes(item.wallet) ? item.wallet : "Cash";
        const wRec = monthWalletMap.get(w);
        wRec.count += 1;
        if (item.entryType === "income") {
          incomeCount += 1;
          wRec.incomeCents += cents;
        } else {
          expenseCount += 1;
          wRec.expenseCents += cents;
          catMap.set(item.category, (catMap.get(item.category) || 0) + cents);
        }
        wRec.netCents = wRec.incomeCents - wRec.expenseCents;
      }
    }
  }

  const byCategory = [...catMap.entries()]
    .map(([category, cents]) => ({
      category,
      totalCents: cents,
      pct: expenseCents > 0 ? (cents / expenseCents) * 100 : 0,
    }))
    .sort((a, b) => b.totalCents - a.totalCents);

  const byWallet = [...monthWalletMap.values()].filter((w) => w.count > 0);
  const allTimeWallets = [...allTimeWalletMap.values()];

  const netCents = incomeCents - expenseCents;
  const savingsRatePct =
    incomeCents > 0 ? Math.max(0, Math.min(100, ((incomeCents - expenseCents) / incomeCents) * 100)) : 0;
  const spentOfIncomePct =
    incomeCents > 0 ? Math.max(0, Math.min(100, (expenseCents / incomeCents) * 100)) : 0;
  const avgActiveDayCents = activeDays > 0 ? Math.round(expenseCents / activeDays) : 0;

  return {
    byDate,
    totalCents: expenseCents,
    expenseCents,
    incomeCents,
    netCents,
    savingsRatePct,
    spentOfIncomePct,
    count,
    expenseCount,
    incomeCount,
    activeDays,
    avgActiveDayCents,
    maxDayCents,
    byCategory,
    byWallet,
    allTimeWallets,
    allTimeTotalCents: sumCents(
      scopedItems.filter((i) => i.entryType !== "income").map((i) => i.amountCents || 0)
    ),
  };
}
