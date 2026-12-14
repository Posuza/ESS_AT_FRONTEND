import { useState } from "react";
import TeamShiftEditor from "./TeamShiftEditor";
import TeamMonthlySchedule from "./TeamMonthlySchedule";
import styles from "./TeamMonthlySchedule.module.css";

export default function TeamShiftContent({empCode,displayName}:{empCode:string;displayName:string}) {
  const [selectedDate,setSelectedDate]=useState<string|null>(null);
  return <div className={styles.workspace}>
    <TeamMonthlySchedule employeeCode={empCode} employeeName={displayName} onSelectDate={setSelectedDate}/>
    {selectedDate&&<div className={styles.editorWrap}>
      <TeamShiftEditor key={selectedDate} initialDate={selectedDate} employeeCode={empCode} employeeName={displayName} onCancel={()=>setSelectedDate(null)}/>
    </div>}
  </div>;
}
