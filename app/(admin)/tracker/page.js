import { getPersonalExpenses } from "@/lib/data-tracker";
import { TrackerView } from "@/components/tracker/tracker-view";

export const metadata = { title: "Tracker" };

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/;

export default async function TrackerPage({ searchParams }) {
  const [items, params] = await Promise.all([getPersonalExpenses(), searchParams]);
  const initialDate = typeof params?.date === "string" && ISO_RE.test(params.date) ? params.date : "";
  return <TrackerView items={items} initialDate={initialDate} />;
}
