import { useState } from "react";
import TeamShiftEditor from "./TeamShiftEditor";
import styles from "./TeamShiftEditor.module.css";

export default function TeamShiftContent({empCode,displayName}:{empCode:string;displayName:string}) {
  const [open,setOpen]=useState(false);
  return <div className={styles.container}>
    {!open ? <button type="button" className={styles.primary} onClick={()=>setOpen(true)}>+ เพิ่มกะงาน (ทดลอง)</button> :
      <TeamShiftEditor employeeCode={empCode} employeeName={displayName} onCancel={()=>setOpen(false)} />}
  </div>;
}
