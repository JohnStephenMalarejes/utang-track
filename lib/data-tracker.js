import { cache } from "react";
import { PERSONAL_NOTE_PREFIX } from "./constants.js";
import { normalizePersonalExpense } from "./calculations/personal-tracker.js";
import { createClient } from "./supabase/server.js";

const PAGE = 1000;

function isMissingTableError(error) {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

async function fetchPersonalTable(supabase) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("personal_expenses")
      .select("*")
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) {
      if (isMissingTableError(error)) return [];
      throw new Error(error.message);
    }
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return rows.map((r) => normalizePersonalExpense(r, "personal_expenses"));
}

async function fetchFallbackPersonalRows(supabase) {
  const rows = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("expenses")
      .select("*")
      .like("notes", `${PERSONAL_NOTE_PREFIX}%`)
      .order("expense_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return rows.map((r) => normalizePersonalExpense(r, "fallback"));
}

/** Loads all personal daily tracker expenses once per request. */
export const getPersonalExpenses = cache(async function getPersonalExpenses() {
  const supabase = await createClient();
  const [nativeRows, fallbackRows] = await Promise.all([
    fetchPersonalTable(supabase),
    fetchFallbackPersonalRows(supabase),
  ]);

  return [...nativeRows, ...fallbackRows].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    const ca = a.createdAt || "";
    const cb = b.createdAt || "";
    if (ca !== cb) return ca < cb ? 1 : -1;
    return String(a.id).localeCompare(String(b.id));
  });
});
