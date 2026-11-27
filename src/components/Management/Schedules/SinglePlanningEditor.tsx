import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import s from "./SinglePlanningEditor.module.css";
import scheduleStyles from "./PlanningLayout.module.css";

export default function SinglePlanningEditor({kind,mode,busy,onBack,children}:{kind:"designs"|"schedules";mode:"new"|"edit";busy:boolean;onBack:()=>void;children:ReactNode}) {
 return <section data-schedule-detail="true" data-ess-single-editor="true" className={s.page}>
  <header className={s.header}><button type="button" className={s.back} onClick={onBack} disabled={busy} aria-label="ย้อนกลับ"><ChevronLeft size={24} aria-hidden="true"/></button><div className={s.heading}><h2>{mode==="edit"?"แก้ไข":"เพิ่ม"} {kind==="designs"?"แม่แบบตารางงาน":"ตารางงาน"}</h2></div></header>
  {kind==="designs"?<div className={scheduleStyles.formCard}>{children}</div>:children}
 </section>;
}
