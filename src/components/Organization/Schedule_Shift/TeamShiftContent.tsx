import { useEffect, useRef, useState } from "react";
import TeamShiftEditor from "./TeamShiftEditor";
import TeamMonthlySchedule, {type SelectedShift} from "./TeamMonthlySchedule";
import styles from "./TeamMonthlySchedule.module.css";

export default function TeamShiftContent({empCode,displayName,title}:{empCode:string;displayName:string;title:string}) {
  const [selection,setSelection]=useState<{date:string;code:string;name:string;shift?:SelectedShift}|null>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const isOpen=selection!==null;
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
    <TeamMonthlySchedule title={title} employeeCode={empCode} employeeName={displayName} onSelectDate={(date,code,name,shift)=>setSelection({date,code,name,shift})}/>
    {selection&&<dialog ref={dialogRef} className={styles.editorDialog} aria-label="กำหนดกะงานพนักงาน" onCancel={event=>{event.preventDefault();setSelection(null);}}>
      <TeamShiftEditor key={selection.date+"-"+selection.code+"-"+(selection.shift?.id??"new")} initialDate={selection.date} existingShift={selection.shift} employeeCode={selection.code} employeeName={selection.name} onCancel={()=>setSelection(null)}/>
    </dialog>}
  </div>;
}
