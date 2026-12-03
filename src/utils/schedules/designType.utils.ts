import type { Design } from "./planBuilder.utils";

export const designLabels: Record<Design, string> = {
  Daily: "รายวัน", Weekly: "รายสัปดาห์", Monthly: "รายเดือน",
  Yearly: "รายปี", Custom: "กำหนดเอง",
};

export function designKind(value: {period_type: string; design_type: string}): Design | null {
  // Yearly designs use CUSTOM storage, but remain yearly in the UI.
  if (value.period_type === "YEAR") return "Yearly";
  if (value.period_type === "MONTH") return "Monthly";
  if (value.design_type === "CUSTOM") return "Custom";
  if (value.period_type === "DAY") return "Daily";
  if (value.period_type === "WEEK") return "Weekly";
  return null;
}

export function designTypeLabel(value: {period_type: string; design_type: string; period_count: number}): string {
  const kind = designKind(value);
  const units: Record<string, string> = { DAY: "วัน", WEEK: "สัปดาห์", MONTH: "เดือน", YEAR: "ปี" };
  const label = kind ? designLabels[kind] : value.period_type || "ไม่ระบุ";
  return kind !== "Custom" && value.period_count > 1
    ? `${label} (${value.period_count} ${units[value.period_type] ?? "รอบ"})`
    : label;
}
