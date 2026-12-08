export type LocationAssignmentStatus = "NORMAL" | "ABNORMAL" | "TEMPORARY" | "SPECIAL";
const palette = {
  NORMAL: { color: "#15803d", background: "#e5f5e9", label: "ปกติ" },
  ABNORMAL: { color: "#b91c1c", background: "#fee9e9", label: "ไม่ปกติ" },
  TEMPORARY: { color: "#b45309", background: "#fff4df", label: "ชั่วคราว" },
  SPECIAL: { color: "#2563eb", background: "#eaf1ff", label: "กรณีพิเศษ" },
} as const;
export function locationStatusStyle(status?: string | null) {
  const key = status === "WRONG" ? "ABNORMAL" : status;
  return key && Object.prototype.hasOwnProperty.call(palette,key)
    ? palette[key as LocationAssignmentStatus]
    : { color: "#64748b", background: "#edf1f5", label: "ยังไม่ตรวจสอบ" };
}
