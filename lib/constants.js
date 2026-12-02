export const CATEGORIES = ["Breakfast", "Lunch", "Dinner", "Snack", "Pre-workout", "Other"];

export const PERSONAL_CATEGORIES = [
  "Breakfast",
  "Lunch",
  "Dinner",
  "Coffee",
  "Snack",
  "Groceries",
  "Transport",
  "Bills",
  "Shopping",
  "Pre-workout",
  "Other",
];

export const PERSONAL_INCOME_CATEGORIES = [
  "Allowance",
  "Salary",
  "Side Hustle",
  "Gift",
  "Refund",
  "Other",
];

export const ALL_PERSONAL_CATEGORIES = [
  ...new Set([...PERSONAL_CATEGORIES, ...PERSONAL_INCOME_CATEGORIES]),
];

export const PERSONAL_WALLETS = ["Cash", "GCash", "Maya", "Bank", "Card"];

export const PERSONAL_NOTE_PREFIX = "__personal__:";

export const PAYMENT_METHODS = ["Cash", "GCash", "Maya", "Bank Transfer", "Other"];

export const STATUS = {
  UNSETTLED: "unsettled",
  PARTIAL: "partial",
  SETTLED: "settled",
};

export const STATUS_LABELS = {
  unsettled: "Unsettled",
  partial: "Partially Paid",
  settled: "Settled",
  none: "No expenses",
};

export const PAGE_SIZE = 10;

export const RECEIPT_PATH_PATTERN = /^(expenses|payments)\/[a-zA-Z0-9._-]+$/;
