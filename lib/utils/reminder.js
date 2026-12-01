import { format, parseISO } from "date-fns";
import { formatPHP, sumCents } from "./money.js";

function formatShortDate(iso) {
  if (!iso) return "";
  try {
    return format(parseISO(iso), "MMM d");
  } catch {
    return iso;
  }
}

/**
 * Builds a clean, ready-to-paste Messenger / Viber / SMS reminder ("singil") message
 * for a member's unpaid utang, optionally including payment details and a live share link.
 */
export function buildSingilMessage({ memberName, unpaidShares = [], paymentDetails = "", shareUrl = "" }) {
  const ordered = [...unpaidShares]
    .filter((s) => !s.isPayer && s.remainingCents > 0)
    .sort((a, b) => String(a.expenseDate ?? "").localeCompare(String(b.expenseDate ?? "")));

  const totalCents = sumCents(ordered.map((s) => s.remainingCents));
  const lines = [];

  if (ordered.length === 0) {
    lines.push(`Hi ${memberName}! You're all settled up with ₱0.00 remaining. Thank you!`);
  } else {
    lines.push(`Hi ${memberName}! Here's your unpaid utang (${formatPHP(totalCents)} total):`);
    for (const s of ordered) {
      const dateStr = formatShortDate(s.expenseDate);
      const cat = s.expenseCategory ? `${s.expenseCategory} - ` : "";
      const partialTag = s.paidCents > 0 ? ` (remaining of ${formatPHP(s.owedCents)})` : "";
      lines.push(`• ${dateStr ? `${dateStr} · ` : ""}${cat}${s.expenseDescription}: ${formatPHP(s.remainingCents)}${partialTag}`);
    }
  }

  const trimmedDetails = String(paymentDetails ?? "").trim();
  if (trimmedDetails && ordered.length > 0) {
    lines.push("", "Payment details:", trimmedDetails);
  }

  const trimmedUrl = String(shareUrl ?? "").trim();
  if (trimmedUrl) {
    lines.push("", `Live statement: ${trimmedUrl}`);
  }

  return lines.join("\n");
}

/**
 * Builds a single group-chat reminder ("singil for everyone") listing every member
 * who currently has unpaid shares, ranked by highest unpaid total first, with each
 * person's itemized breakdown sorted oldest-first and optional payment instructions.
 */
export function buildGroupSingilMessage({ members = [], shares = [], paymentDetails = "" }) {
  const nameById = new Map(members.map((m) => [m.id, m.name]));
  const byMember = new Map();

  for (const s of shares) {
    if (!s || s.isPayer || !(s.remainingCents > 0)) continue;
    const memberId = s.memberId;
    const memberName = s.memberName || nameById.get(memberId) || "Member";
    if (!byMember.has(memberId)) {
      byMember.set(memberId, { memberId, memberName, items: [] });
    }
    byMember.get(memberId).items.push(s);
  }

  const groups = [...byMember.values()]
    .map((g) => {
      const ordered = [...g.items].sort((a, b) => String(a.expenseDate ?? "").localeCompare(String(b.expenseDate ?? "")));
      const totalCents = sumCents(ordered.map((s) => s.remainingCents));
      return { ...g, items: ordered, totalCents };
    })
    .sort((a, b) => b.totalCents - a.totalCents || a.memberName.localeCompare(b.memberName));

  if (groups.length === 0) {
    return "Hi everyone! Everyone is all settled up with ₱0.00 remaining. Thank you!";
  }

  const grandTotalCents = sumCents(groups.map((g) => g.totalCents));
  const lines = [`Hi everyone! Here's our unpaid utang summary (${formatPHP(grandTotalCents)} total):`];

  groups.forEach((g, idx) => {
    lines.push("", `${idx + 1}. ${g.memberName} — ${formatPHP(g.totalCents)}`);
    for (const s of g.items) {
      const dateStr = formatShortDate(s.expenseDate);
      const cat = s.expenseCategory ? `${s.expenseCategory} - ` : "";
      const partialTag = s.paidCents > 0 ? ` (remaining of ${formatPHP(s.owedCents)})` : "";
      lines.push(`   • ${dateStr ? `${dateStr} · ` : ""}${cat}${s.expenseDescription}: ${formatPHP(s.remainingCents)}${partialTag}`);
    }
  });

  const trimmedDetails = String(paymentDetails ?? "").trim();
  if (trimmedDetails) {
    lines.push("", "Payment details:", trimmedDetails);
  }

  return lines.join("\n");
}
