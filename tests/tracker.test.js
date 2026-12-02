import test from "node:test";
import assert from "node:assert/strict";
import {
  decodePersonalFallbackNote,
  encodePersonalFallbackNote,
  isPersonalFallbackExpense,
  normalizePersonalExpense,
  summarizePersonalMonth,
} from "../lib/calculations/personal-tracker.js";
import { personalExpenseSchema } from "../lib/validations/schemas.js";

test("personal fallback note encoding preserves entryType, wallet, category, and notes", () => {
  const encoded = encodePersonalFallbackNote({
    entryType: "income",
    wallet: "GCash",
    category: "Allowance",
    notes: "Weekly allowance",
  });
  assert.equal(isPersonalFallbackExpense({ notes: encoded }), true);
  assert.equal(isPersonalFallbackExpense({ notes: "Normal group bill note" }), false);

  const decoded = decodePersonalFallbackNote(encoded, "Other");
  assert.deepEqual(decoded, {
    entryType: "income",
    wallet: "GCash",
    category: "Allowance",
    notes: "Weekly allowance",
  });

  // Legacy 2-argument call still defaults cleanly to expense + Cash
  const legacy = decodePersonalFallbackNote(encodePersonalFallbackNote("Groceries", "Eggs and milk"), "Other");
  assert.deepEqual(legacy, {
    entryType: "expense",
    wallet: "Cash",
    category: "Groceries",
    notes: "Eggs and milk",
  });
});

test("normalizePersonalExpense normalizes both native and fallback rows with wallet and entryType", () => {
  const native = normalizePersonalExpense(
    {
      id: "11111111-1111-4111-8111-111111111111",
      entry_type: "income",
      wallet: "Maya",
      description: "Payday",
      category: "Salary",
      amount: "15000.00",
      expense_date: "2026-12-01",
      notes: "First cutoff",
      receipt_path: null,
      created_at: "2026-12-01T09:00:00Z",
    },
    "personal_expenses"
  );
  assert.equal(native.entryType, "income");
  assert.equal(native.wallet, "Maya");
  assert.equal(native.amountCents, 1500000);
  assert.equal(native.category, "Salary");

  const fb = normalizePersonalExpense(
    {
      id: "22222222-2222-4222-8222-222222222222",
      description: "MRT + Jeep",
      category: "Other",
      total_amount: "48.00",
      expense_date: "2026-12-02",
      notes: encodePersonalFallbackNote({
        entryType: "expense",
        wallet: "GCash",
        category: "Transport",
        notes: "Morning commute",
      }),
      receipt_path: null,
      created_at: "2026-12-02T08:00:00Z",
    },
    "fallback"
  );
  assert.equal(fb.entryType, "expense");
  assert.equal(fb.wallet, "GCash");
  assert.equal(fb.amountCents, 4800);
  assert.equal(fb.category, "Transport");
  assert.equal(fb.notes, "Morning commute");
});

test("summarizePersonalMonth computes income, expenses, net saved, and wallet balances", () => {
  const items = [
    { id: "i1", entryType: "income", wallet: "GCash", description: "Allowance", category: "Allowance", amountCents: 200000, date: "2026-12-01" },
    { id: "e1", entryType: "expense", wallet: "GCash", description: "Latte", category: "Coffee", amountCents: 15000, date: "2026-12-02" },
    { id: "e2", entryType: "expense", wallet: "Cash", description: "Chicken rice", category: "Lunch", amountCents: 25000, date: "2026-12-02" },
    { id: "e3", entryType: "expense", wallet: "GCash", description: "Grab", category: "Transport", amountCents: 20000, date: "2026-12-01" },
    { id: "old", entryType: "expense", wallet: "Cash", description: "Nov dinner", category: "Dinner", amountCents: 99900, date: "2026-11-30" },
  ];

  const dec = summarizePersonalMonth(items, "2026-12");
  assert.equal(dec.incomeCents, 200000);
  assert.equal(dec.expenseCents, 60000);
  assert.equal(dec.netCents, 140000);
  assert.equal(Math.round(dec.savingsRatePct), 70);
  assert.equal(dec.activeDays, 2);
  assert.equal(dec.avgActiveDayCents, 30000);
  assert.equal(dec.byCategory[0].category, "Lunch");

  // All-time GCash balance = 2000.00 - (150.00 + 200.00) = 1650.00
  const gcashAll = dec.allTimeWallets.find((w) => w.wallet === "GCash");
  assert.equal(gcashAll.netCents, 165000);

  // Filtered by GCash only
  const decGcash = summarizePersonalMonth(items, "2026-12", "GCash");
  assert.equal(decGcash.incomeCents, 200000);
  assert.equal(decGcash.expenseCents, 35000);
  assert.equal(decGcash.netCents, 165000);
});

test("personalExpenseSchema validates both expenses and income across wallets", () => {
  const okIncome = personalExpenseSchema.safeParse({
    entry_type: "income",
    wallet: "Maya",
    description: "Monthly allowance",
    category: "Allowance",
    amount: "5000.00",
    expense_date: "2026-12-02",
    notes: "",
  });
  assert.equal(okIncome.success, true);

  const bad = personalExpenseSchema.safeParse({
    entry_type: "expense",
    wallet: "InvalidWallet",
    description: "Lunch",
    category: "Lunch",
    amount: "120",
    expense_date: "2026-12-02",
  });
  assert.equal(bad.success, false);
});
