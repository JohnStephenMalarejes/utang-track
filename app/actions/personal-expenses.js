"use server";

import { revalidatePath } from "next/cache";
import { CATEGORIES, PERSONAL_NOTE_PREFIX } from "@/lib/constants";
import { encodePersonalFallbackNote } from "@/lib/calculations/personal-tracker";
import { firstError, personalExpenseSchema } from "@/lib/validations/schemas";
import { centsToDecimal, parseAmount } from "@/lib/utils/money";
import { fail, succeed, withAuth } from "@/lib/action-helpers";

function isMissingTableError(error) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function isMissingColumnError(error) {
  return error?.code === "42703" || error?.code === "PGRST204";
}

export async function savePersonalExpense(input) {
  const parsed = personalExpenseSchema.safeParse(input);
  if (!parsed.success) return fail(firstError(parsed));
  const v = parsed.data;
  const amountDecimal = centsToDecimal(parseAmount(v.amount));

  return withAuth(async (supabase) => {
    const encodedNote = encodePersonalFallbackNote({
      entryType: v.entry_type,
      wallet: v.wallet,
      category: v.category,
      notes: v.notes,
    });

    const nativeRow = {
      entry_type: v.entry_type,
      wallet: v.wallet,
      description: v.description.trim(),
      category: v.category,
      amount: amountDecimal,
      expense_date: v.expense_date,
      notes: v.notes?.trim() ? v.notes.trim() : null,
      receipt_path: v.receipt_path || null,
    };

    // Legacy `personal_expenses` table before adding `entry_type`/`wallet` columns
    const nativeLegacyRow = {
      description: v.description.trim(),
      category: v.entry_type === "income" ? "Other" : v.category,
      amount: amountDecimal,
      expense_date: v.expense_date,
      notes: encodedNote,
      receipt_path: v.receipt_path || null,
    };

    const fallbackBase = {
      description: v.description.trim(),
      category: CATEGORIES.includes(v.category) ? v.category : "Other",
      total_amount: amountDecimal,
      expense_date: v.expense_date,
      paid_by: null,
      notes: encodedNote,
    };
    const fallbackWithReceipt = { ...fallbackBase, receipt_path: v.receipt_path || null };

    if (!v.id) {
      let { error: insErr } = await supabase.from("personal_expenses").insert(nativeRow);
      if (insErr && isMissingColumnError(insErr)) {
        ({ error: insErr } = await supabase.from("personal_expenses").insert(nativeLegacyRow));
      }
      if (insErr) {
        if (isMissingTableError(insErr) || insErr.code === "23514") {
          let { error: fbErr } = await supabase.from("expenses").insert(fallbackWithReceipt);
          if (fbErr && isMissingColumnError(fbErr) && !v.receipt_path) {
            ({ error: fbErr } = await supabase.from("expenses").insert(fallbackBase));
          } else if (fbErr && isMissingColumnError(fbErr)) {
            return fail("Run supabase/migrations/0004_features.sql in Supabase first to attach receipt photos.");
          }
          if (fbErr) return fail(fbErr);
        } else {
          return fail(insErr);
        }
      }
    } else {
      let { data: updatedNative, error: updErr } = await supabase
        .from("personal_expenses")
        .update(nativeRow)
        .eq("id", v.id)
        .select("id");

      if (updErr && isMissingColumnError(updErr)) {
        ({ data: updatedNative, error: updErr } = await supabase
          .from("personal_expenses")
          .update(nativeLegacyRow)
          .eq("id", v.id)
          .select("id"));
      }

      if (updErr && !isMissingTableError(updErr) && updErr.code !== "23514") {
        return fail(updErr);
      }

      if (isMissingTableError(updErr) || updErr?.code === "23514" || !updatedNative || updatedNative.length === 0) {
        let { error: fbUpdErr } = await supabase
          .from("expenses")
          .update(fallbackWithReceipt)
          .eq("id", v.id)
          .like("notes", `${PERSONAL_NOTE_PREFIX}%`);
        if (fbUpdErr && isMissingColumnError(fbUpdErr) && !v.receipt_path) {
          ({ error: fbUpdErr } = await supabase
            .from("expenses")
            .update(fallbackBase)
            .eq("id", v.id)
            .like("notes", `${PERSONAL_NOTE_PREFIX}%`));
        } else if (fbUpdErr && isMissingColumnError(fbUpdErr)) {
          return fail("Run supabase/migrations/0004_features.sql in Supabase first to attach receipt photos.");
        }
        if (fbUpdErr) return fail(fbUpdErr);
      }
    }

    revalidatePath("/tracker");
    revalidatePath("/", "layout");
    return succeed();
  });
}

export async function deletePersonalExpense(id) {
  if (!id) return fail("Select an entry to delete");
  return withAuth(async (supabase) => {
    const { error: delNativeErr } = await supabase.from("personal_expenses").delete().eq("id", id);
    if (delNativeErr && !isMissingTableError(delNativeErr)) {
      return fail(delNativeErr);
    }
    const { error: delFallbackErr } = await supabase
      .from("expenses")
      .delete()
      .eq("id", id)
      .like("notes", `${PERSONAL_NOTE_PREFIX}%`);
    if (delFallbackErr) return fail(delFallbackErr);

    revalidatePath("/tracker");
    revalidatePath("/", "layout");
    return succeed();
  });
}
