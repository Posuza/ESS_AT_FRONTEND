import { useEffect, useRef, useState } from "react";
import TeamShiftEditor from "./TeamShiftEditor";
import TeamMonthlySchedule from "./TeamMonthlySchedule";
import styles from "./TeamMonthlySchedule.module.css";

export default function TeamShiftContent({empCode,displayName,title}:{empCode:string;displayName:string;title:string}) {
  const [selectedDate,setSelectedDate]=useState<string|null>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const isOpen=selectedDate!==null;
  useEffect(()=>{
    if(!isOpen)return;
    const dialog=dialogRef.current;
    if(!dialog)return;
    const previousFocus=document.activeElement;
    const previousOverflow=document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow="hidden";
    return ()=>{
      if(dialog.open)dialog.close();
      document.body.style.overflow=previousOverflow;
      if(previousFocus instanceof HTMLElement&&previousFocus.isConnected)previousFocus.focus({preventScroll:true});
    };
  },[isOpen]);
  return <div className={styles.workspace}>
    <TeamMonthlySchedule title={title} employeeCode={empCode} employeeName={displayName} onSelectDate={setSelectedDate}/>
    {selectedDate&&<dialog ref={dialogRef} className={styles.editorDialog} aria-label="กำหนดกะงานพนักงาน" onCancel={event=>{event.preventDefault();setSelectedDate(null);}}>
      <TeamShiftEditor key={selectedDate} initialDate={selectedDate} employeeCode={empCode} employeeName={displayName} onCancel={()=>setSelectedDate(null)}/>
    </dialog>}
  </div>;
}
