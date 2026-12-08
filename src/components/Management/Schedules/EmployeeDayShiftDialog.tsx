import EmpShiftTimeline from "./EmployeeShiftTimelinePanel";
import { useEffect, useId, useRef, useState } from 'react';
import { Copy, Eye, Pencil, Lock, Plus, Trash2, X } from 'lucide-react';
import StatusBadge from '@/components/Management/StatusBadge';
import type { Shift } from './EmployeeShiftWorkspace';
import { canEditShift, isPastShiftDate, dateLabel, plannedLabel, shiftTypeLabel, usageLabel, usageState } from './empShiftFormat';
import s from './EmployeeDayShiftDialog.module.css';

type Props = { onCopy?: (shift:Shift)=>void; employee: {code:string;name:string}; day:string; shifts:Shift[]; readOnly:boolean; canAdd:boolean; onClose:()=>void; onOpen:(shift:Shift,editing?:boolean)=>void; onCreate:()=>void; onCancel:(shift:Shift,reason:string)=>Promise<void>; loadDeletions?: (employee:string,day:string)=>Promise<unknown> };
export default function EmployeeDayShiftDialog({employee,day,shifts,readOnly,canAdd,onClose,onOpen,onCreate,onCancel,onCopy}:Props){
  const ref=useRef<HTMLDialogElement>(null), id=useId();
  const [target,setTarget]=useState<Shift|null>(null), [reason,setReason]=useState(''), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const [cancelled,setCancelled]=useState<Set<string>>(()=>new Set());
  useEffect(()=>{const el=ref.current; const previous=document.activeElement as HTMLElement|null; el?.showModal(); return ()=>{el?.close();previous?.focus();};},[]);
  const close=()=>{if(!busy)onClose();};
  const deletable=(r:Shift)=>canEditShift(r)||(r.status==='CANCELLED'&&!r.locked&&!isPastShiftDate(r.work_date));
  const visible=shifts.filter(r=>!cancelled.has(r.emp_shift_code)).sort((a,b)=>(a.planned_start_at??'').localeCompare(b.planned_start_at??'')||a.emp_shift_code.localeCompare(b.emp_shift_code));
  const cancel=async()=>{if(!target||busy||readOnly||!deletable(target)||!reason.trim())return;setBusy(true);setError('');try{await onCancel(target,reason.trim());setCancelled(prev=>new Set([...prev,target.emp_shift_code]));setTarget(null);setReason('');}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
  return <dialog ref={ref} className={s.dialog} aria-labelledby={id} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}}>
    <div className={s.shell}>
      <button type="button" className={s.close} aria-label="ปิด" disabled={busy} onClick={close}><X size={20}/></button>
      <header className={s.header}><div><h2 id={id}>{dateLabel(day)}</h2><small>กะงานพนักงาน</small></div></header>
      <div className={s.body}><div className={s.identity}><div><strong>{employee.code}</strong><small>{employee.name}</small></div><span>{visible.length} กะงาน</span></div>
      {!visible.length&&<p className={s.empty}>ไม่มีกะงานในวันนี้</p>}
      {visible.map(r=>{const editable=!readOnly&&canEditShift(r);const removable=!readOnly&&deletable(r);return <article key={r.emp_shift_code} className={s.shift} data-kind={r.shift_type}><div className={s.info}><strong>{r.shift_name||shiftTypeLabel(r.shift_type)}</strong>{r.shift_type==='WORK'&&<span>{plannedLabel(r)}</span>}{usageState(r)!=='nonwork'&&<StatusBadge value={r.status} {...usageLabel(r)}/>}</div><div className={s.actions}>{onCopy&&r.status==='ACTIVE'&&<button type="button" className={s.icon} title="คัดลอกกะงาน" aria-label="คัดลอกกะงาน" disabled={busy} onClick={()=>onCopy(r)}><Copy size={17}/></button>}<button type="button" className={s.icon} title="ดูรายละเอียด" aria-label={`ดูรายละเอียด ${r.emp_shift_code}`} disabled={busy} onClick={()=>{onClose();onOpen(r);}}><Eye size={17}/></button>{editable?<><button type="button" className={s.icon} title="แก้ไข" aria-label={`แก้ไข ${r.emp_shift_code}`} disabled={busy} onClick={()=>{onClose();onOpen(r,true);}}><Pencil size={17}/></button><button type="button" className={`${s.icon} ${s.danger}`} title="ลบกะงาน" aria-label={`ลบ ${r.emp_shift_code}`} disabled={busy} onClick={()=>{setTarget(r);setReason('');setError('');}}><Trash2 size={17}/></button></>:removable?<button type="button" className={`${s.icon} ${s.danger}`} title="ลบกะงาน" disabled={busy} onClick={()=>{setTarget(r);setReason('');setError('');}}><Trash2 size={17}/></button>:<span className={s.lock} title="ดูได้อย่างเดียว"><Lock size={16}/></span>}</div>{["WORK","OFF","HOLIDAY"].includes(r.shift_type)&&<div className={s.shiftTimeline}><EmpShiftTimeline shift={r}/></div>}</article>;})}
      {target&&<section className={s.confirm}><strong>ยืนยันการลบ {target.shift_name||target.emp_shift_code}</strong><p>กะงานจะถูกลบและเก็บไว้ในประวัติ</p><label>เหตุผลในการลบ<textarea value={reason} maxLength={500} disabled={busy} onChange={e=>setReason(e.target.value)}/></label>{error&&<p role="alert" className={s.danger}>{error}</p>}<div className={s.actions}><button type="button" disabled={busy} onClick={()=>setTarget(null)}>กลับ</button><button type="button" className={s.confirmButton} disabled={busy||readOnly||!reason.trim()} onClick={()=>void cancel()}>ยืนยันลบ</button></div></section>}
      {canAdd&&!target&&<button type="button" className={s.add} disabled={busy} onClick={()=>{onClose();onCreate();}}><Plus size={18}/> เพิ่มกะงาน</button>}
      </div>
    </div>
  </dialog>;
}
