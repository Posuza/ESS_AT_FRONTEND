/**
 * Compact display only. Keep stored codes unchanged for API paths, form values,
 * React keys, and record relationships.
 */
const prefixes: Record<string, string> = {
  sht: "st", scht: "sct", schti: "sti",
  st: "st", sct: "sct", sti: "sti",
  tr: "tr", tc: "tc", wr: "wr", esl: "esl",
  SL: "SL", UG: "UG", LA: "LA", LL: "LL",
};

export function displayAttendanceCode(value: string | number | null | undefined): string {
  if (value == null) return "";
  const raw = String(value);
  const match = /^(schti|scht|sht|sti|sct|st|esl|tr|tc|wr|SL|UG|LA|LL)([0-9]+)$/.exec(raw);
  if (!match) return raw;
  return prefixes[match[1]] + match[2].replace(/^0+(?=\d)/, "");
}
