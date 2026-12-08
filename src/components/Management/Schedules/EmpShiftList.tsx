import { CalendarDays, Lock, LogIn, LogOut } from "lucide-react";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import StatusBadge from "@/components/Management/StatusBadge";
import TablePagination from "@/components/TablePagination";
import type { Shift } from "./EmployeeShiftWorkspace";
import { canEditShift, dateLabel, plannedLabel, shiftTypeLabel, timeLabel, usageLabel } from "./empShiftFormat";
import c from "./PlanningWorkspace.module.css";
import s from "./EmployeeShiftWorkspace.module.css";

type Props = { rows: Shift[]; name: (code: string) => string; readOnly: boolean; onOpen: (r: Shift, edit?: boolean) => void; page: number; size: number; setPage: (n: number) => void; setSize: (n: number) => void };

export default function EmpShiftList({ rows, name, readOnly, onOpen, page, size, setPage, setSize }: Props) {
  // Compare actual occupied intervals, not attendance permission windows.
  const conflictIds=new Set<string>();
  const occupied=rows.filter(r=>r.status==="ACTIVE").flatMap(r=>{
    const parse=(v:string|null|undefined)=>v?Date.parse(v.replace(" ","T")+"Z"):NaN;
    const ranges=r.shift_type==="WORK"?[[r.planned_start_at,r.planned_end_at],...(r.overtime_mode==="FIXED"?[[r.overtime_start_at,r.overtime_end_at]]:[])]:r.shift_type==="OFF"||r.shift_type==="HOLIDAY"?[[r.break_start_at??r.planned_start_at,r.break_end_at??r.planned_end_at]]:[];
    return ranges.map(([a,b])=>({r,a:parse(a),b:parse(b)})).filter(x=>Number.isFinite(x.a)&&Number.isFinite(x.b)&&x.a<x.b);
  }).sort((a,b)=>a.a-b.a);
  for(let i=0;i<occupied.length;i++)for(let j=i+1;j<occupied.length&&occupied[j].a<occupied[i].b;j++){
    const a=occupied[i],b=occupied[j];
    if(a.r.employee_code===b.r.employee_code&&a.r.emp_shift_code!==b.r.emp_shift_code){conflictIds.add(a.r.emp_shift_code);conflictIds.add(b.r.emp_shift_code);}
  }
  const conflictStyle=(r:Shift)=>conflictIds.has(r.emp_shift_code)?{background:"#fee2e2",color:"#991b1b",outline:"1px solid #dc2626",outlineOffset:"-1px"}:undefined;
  const groups = new Map<string, Shift[]>();
  for (const row of rows) { const group = groups.get(row.work_date); if (group) group.push(row); else groups.set(row.work_date, [row]); }
  const days = [...groups.keys()].sort().reverse();
  const safe = Math.min(page, Math.max(1, Math.ceil(days.length / size)));
  const visible = days.slice((safe - 1) * size, safe * size);
  let index = days.slice(0, (safe - 1) * size).reduce((count, day) => count + (groups.get(day)?.length ?? 0), 0);
  const badge = (r: Shift) => <StatusBadge value={r.status} {...usageLabel(r)} />;
  const menu = (r: Shift) => <RowActionsMenu label={`จัดการ ${r.emp_shift_code}`} compact><button type="button" onClick={() => onOpen(r)}>ดูรายละเอียด</button>{!readOnly && canEditShift(r) && <button type="button" onClick={() => onOpen(r, true)}>แก้ไข</button>}</RowActionsMenu>;
  const dayTitle = (day: string) => <span className={s.dayHeading}><CalendarDays size={16} aria-hidden="true"/><strong>{dateLabel(day)}</strong><small>{groups.get(day)?.length} กะงาน</small></span>;
  const punch = (value: string | null, day: string) => <span className={c.cellStack}><span>{timeLabel(value)}</span>{value && value.slice(0,10) !== day && <small>{dateLabel(value)}</small>}</span>;
  return <div className={c.list}>
    <div className={s.listMeta}><span>{days.length.toLocaleString()} วัน · {rows.length.toLocaleString()} กะงาน</span><span>แบ่งหน้าตามวัน</span></div>
    <div className={c.listTableWrap}><table className={c.listTable}>
      <thead><tr><th>ลำดับ</th><th>พนักงาน</th><th>กะงาน / รหัส</th><th>เวลางาน</th><th>เข้างาน</th><th>ออกงาน</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
      {visible.map(day => <tbody key={day}><tr className={s.dayRow}><th colSpan={8} scope="rowgroup">{dayTitle(day)}</th></tr>{groups.get(day)?.map(r => <tr key={r.emp_shift_code}>
        <td>{++index}</td><td><div className={c.cellStack}><strong>{name(r.employee_code)}</strong><small>{r.employee_code}</small></div></td>
        <td><div className={c.cellStack}><span>{r.shift_name || shiftTypeLabel(r.shift_type)}</span><small className={s.code}>#{r.emp_shift_code}</small></div></td><td style={conflictStyle(r)}>{plannedLabel(r)}{conflictIds.has(r.emp_shift_code)&&<small style={{display:"block"}}>เวลาทับซ้อน</small>}</td><td>{punch(r.checkin_used_at, day)}</td><td>{punch(r.checkout_used_at, day)}</td><td><div className={s.status}>{badge(r)}{!canEditShift(r) && <Lock size={13} aria-label="แก้ไขไม่ได้" />}</div></td><td>{menu(r)}</td>
      </tr>)}</tbody>)}
    </table>{!visible.length && <p className={c.empty}>ไม่พบรายการ</p>}</div>
    <div className={c.mobileList}>{visible.map(day => <section className={s.mobileDay} key={day}><div className={s.mobileDayHeading}>{dayTitle(day)}</div>{groups.get(day)?.map(r => <article className={c.mobileCard} key={r.emp_shift_code}>
      <div className={c.mobileHead}><div className={c.cellStack}><strong>{name(r.employee_code)}</strong><small>{r.employee_code} · {r.shift_name || shiftTypeLabel(r.shift_type)}</small></div>{badge(r)}{menu(r)}</div>
      <div className={s.mobilePlan} style={conflictStyle(r)}><span>{plannedLabel(r)}{conflictIds.has(r.emp_shift_code)&&<small style={{display:"block"}}>เวลาทับซ้อน</small>}</span><small className={s.code}>#{r.emp_shift_code}</small></div>
      <div className={c.mobileFields}><div><small className={s.inline}><LogIn size={14}/> เข้างาน</small>{punch(r.checkin_used_at, day)}</div><div><small className={s.inline}><LogOut size={14}/> ออกงาน</small>{punch(r.checkout_used_at, day)}</div></div>
    </article>)}</section>)}{!visible.length && <p className={c.empty}>ไม่พบรายการ</p>}</div>
    <TablePagination total={days.length} page={safe} pageSize={size} pageSizeOptions={[7,14,30]} onPageChange={setPage} onPageSizeChange={setSize}/>
  </div>;
}
