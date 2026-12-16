const dateFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export function dateLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? dateFormatter.format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : value || "—";
}
export const timeLabel = (value: string | null | undefined) => value?.match(/(?:T| )(\d{2}:\d{2})/)?.[1] ?? "—";
export const stampLabel = (value: string | null | undefined) => value ? `${dateLabel(value)} · ${timeLabel(value)}` : "—";
