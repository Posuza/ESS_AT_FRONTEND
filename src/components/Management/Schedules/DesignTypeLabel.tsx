import { CalendarClock, CalendarRange, CalendarDays, Calendar, CalendarCog, FileText } from "lucide-react";
import type { Design } from "@/utils/schedules/planBuilder.utils";
import { designKind, designTypeLabel } from "@/utils/schedules/designType.utils";
import styles from "./DesignTypeLabel.module.css";

export const designOptions = [
  { name: "Daily", Icon: CalendarClock, help: "รูปแบบเดียวกันทุกวัน" },
  { name: "Weekly", Icon: CalendarRange, help: "กำหนดกะตามวันในสัปดาห์" },
  { name: "Monthly", Icon: CalendarDays, help: "ตามสัปดาห์และวันในเดือน" },
  { name: "Yearly", Icon: Calendar, help: "แม่แบบสำหรับปีปฏิทินที่เลือก" },
  { name: "Custom", Icon: CalendarCog, help: "แม่แบบสำหรับช่วงวันที่ที่เลือก" },
] as const;
const icons: Record<Design, typeof Calendar> = {
  Daily: CalendarClock, Weekly: CalendarRange, Monthly: CalendarDays,
  Yearly: Calendar, Custom: CalendarCog,
};

type Value = {period_type: string; design_type: string; period_count: number};
export function DesignTypeIcon({ design, size = 18 }: {design: Value; size?: number}) {
  const kind = designKind(design);
  const Icon = kind ? icons[kind] : FileText;
  return <Icon size={size} aria-hidden="true"/>;
}
export default function DesignTypeLabel({ design }: {design: Value}) {
  return <span className={styles.type}><DesignTypeIcon design={design}/><span>{designTypeLabel(design)}</span></span>;
}
