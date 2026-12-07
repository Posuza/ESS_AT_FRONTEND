import { Plus, Search } from "lucide-react";
import DatePicker from "@/components/DatePicker/DatePicker";
import styles from "./PlanningWorkspace.module.css";
import s from "./EmployeeShiftWorkspace.module.css";

export type ShiftFilters = { from: string; to: string; status: string; search: string; field_id?:string; department_id?:string; division_id?:string; route_id?:string };
type Props = { value: ShiftFilters; onChange: (value: ShiftFilters) => void; onCreate?: () => void; loading: boolean; showDates?: boolean; options?:Record<string,{id:number;name:string}[]> };

export default function EmpShiftFilters({ value, onChange, onCreate, loading, showDates = true, options }: Props) {
  const change = (key: keyof ShiftFilters, next: string) => onChange({ ...value, [key]: next });
  const org = [{key:"field_id",label:"สายงาน"},{key:"department_id",label:"ภาค"},{key:"division_id",label:"เขต"},{key:"route_id",label:"เส้นทาง"}] as const;
  return <><div className={s.organizationFilters}>{org.map(({key,label},i)=><label key={key}>{label}<select value={value[key]??""} onChange={e=>{const next={...value,[key]:e.target.value};org.slice(i+1).forEach(f=>{next[f.key]="";});onChange(next);}}><option value="">ทั้งหมด</option>{(options?.[key]??[]).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>)}</div><div className={`${styles.listControls} ${s.compactFilters}`} data-period-filters="true" data-dates={showDates}>
    {showDates && <><div className={styles.dateFilter}><DatePicker label="ตั้งแต่วันที่" value={value.from} onChange={v => change("from", v)} maxDate={value.to || undefined} allowClear placeholder="ไม่จำกัด" /></div>
    <div className={styles.dateFilter}><DatePicker label="ถึงวันที่" value={value.to} onChange={v => change("to", v)} minDate={value.from || undefined} align="end" allowClear placeholder="ไม่จำกัด" /></div></>}
    <div className={styles.listStatus}><label>สถานะ<select value={value.status} onChange={e => change("status", e.target.value)}>
      <option value="all">ทั้งหมด</option><option value="unused">ยังไม่ใช้</option><option value="in">ยังไม่ออกงาน</option><option value="out">ใช้แล้ว</option><option value="nonwork">วันหยุด / นักขัตฤกษ์</option><option value="invalid">ข้อมูลผิดปกติ</option><option value="linked">ล็อกจากข้อมูลที่เกี่ยวข้อง</option><option value="CANCELLED">ยกเลิก</option>
    </select></label></div>
    <div className={styles.listToolbar}><label htmlFor="emp-shift-search">ค้นหา</label><div className={styles.searchRow}>
      <form className={styles.searchGroup} role="search" onSubmit={e => { e.preventDefault(); change("search", value.search); }}><input id="emp-shift-search" type="search" value={value.search} onChange={e => change("search", e.target.value)} placeholder="รหัสหรือชื่อพนักงาน" /><button type="submit" className={styles.searchButton} aria-label="ค้นหา"><Search size={19} /></button></form>
      {onCreate && <button type="button" className={styles.addButton} onClick={onCreate} disabled={loading} aria-label="เพิ่มกะงานหรือตารางกะงาน" title="เพิ่มกะงานหรือตารางกะงาน"><Plus size={20} /></button>}
    </div></div>
  </div></>;
}
