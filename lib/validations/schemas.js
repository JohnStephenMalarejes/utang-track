import { z } from "zod";
import {
  ALL_PERSONAL_CATEGORIES,
  CATEGORIES,
  PAYMENT_METHODS,
  PERSONAL_WALLETS,
  RECEIPT_PATH_PATTERN,
} from "../constants.js";
import { parseAmount } from "../utils/money.js";

const uuid = z.string().uuid("Make a valid selection");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date");
const text = (max, label = "Text") => z.string().trim().max(max, `${label} must be ${max} characters or fewer`).default("");
const receiptPath = z
  .union([z.literal(""), z.null(), z.string().regex(RECEIPT_PATH_PATTERN, "Invalid receipt file path")])
  .optional()
  .transform((v) => (v ? v : null));

const paymentMethod = z.enum(PAYMENT_METHODS, { errorMap: () => ({ message: "Select a payment method" }) }).default("Cash");

const positiveAmount = z.string().refine((v) => {
  const cents = parseAmount(v);
  return cents !== null && cents > 0;
}, "Enter an amount above ₱0.00 with at most 2 decimals");

export const memberSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(1, "Enter the member's name").max(120, "Name must be 120 characters or fewer"),
  contact: text(200, "Contact"),
  notes: text(1000, "Notes"),
});

export const expenseSchema = z
  .object({
    id: uuid.optional(),
    description: z.string().trim().min(1, "Enter a description").max(200, "Description must be 200 characters or fewer"),
    category: z.enum(CATEGORIES, { errorMap: () => ({ message: "Select a category" }) }),
    total_amount: positiveAmount,
    expense_date: isoDate,
    paid_by: z.union([uuid, z.literal("")]).default(""),
    notes: text(1000, "Notes"),
    receipt_path: receiptPath,
    shares: z
      .array(z.object({ member_id: uuid, share_amount: positiveAmount }))
      .min(1, "Select at least one participant"),
  })
  .superRefine((value, ctx) => {
    const ids = value.shares.map((s) => s.member_id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", path: ["shares"], message: "A participant was added more than once" });
      return;
    }
    const total = parseAmount(value.total_amount);
    const sum = value.shares.reduce((acc, s) => acc + (parseAmount(s.share_amount) ?? 0), 0);
    if (total !== null && sum > total) {
      ctx.addIssue({
        code: "custom",
        path: ["shares"],
        message: "The individual shares cannot exceed the expense total",
      });
    }
  });

export const paymentSchema = z.object({
  id: uuid.optional(),
  member_id: uuid,
  expense_share_id: uuid,
  amount: positiveAmount,
  payment_date: isoDate,
  payment_method: paymentMethod,
  notes: text(1000, "Notes"),
  receipt_path: receiptPath,
  confirmOverpay: z.boolean().default(false),
});

export const memberPaymentSchema = z.object({
  member_id: uuid,
  amount: positiveAmount,
  payment_date: isoDate,
  payment_method: paymentMethod,
  notes: text(1000, "Notes"),
  receipt_path: receiptPath,
});

export const paymentDetailsSchema = z.object({
  payment_details: text(1000, "Payment details"),
});

export const personalExpenseSchema = z.object({
  id: uuid.optional(),
  entry_type: z.enum(["expense", "income"]).default("expense"),
  wallet: z.enum(PERSONAL_WALLETS, { errorMap: () => ({ message: "Select a wallet" }) }).default("Cash"),
  description: z.string().trim().min(1, "Enter a description").max(200, "Description must be 200 characters or fewer"),
  category: z.enum(ALL_PERSONAL_CATEGORIES, { errorMap: () => ({ message: "Select a category" }) }),
  amount: positiveAmount,
  expense_date: isoDate,
  notes: text(500, "Notes"),
  receipt_path: receiptPath,
});

export function firstError(result) {
  return result.error.issues[0]?.message ?? "Please check the form and try again";
}
