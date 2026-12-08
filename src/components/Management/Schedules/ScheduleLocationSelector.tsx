import { locationStatusStyle, type LocationAssignmentStatus } from "@/lib/locationStatus";
import styles from './ScheduleLocationSelector.module.css';

export type LocationMode = 'SPECIFIED' | 'UNSPECIFIED' | 'GROUP_ASSIGNMENT';
export type LocationChoice = { mode: LocationMode; locationId: string | null; groupCode: string | null };
export type SiteOption = { id: string | number; name: string; is_active: boolean };
export type GroupOption = { code: string; name: string; employeeCodes: string[]; locations: { id: string | number; name: string; status: LocationAssignmentStatus }[] };

type Props = { label: string; value: LocationChoice; onChange: (value: LocationChoice) => void; sites: SiteOption[]; groups: GroupOption[]; employeeCodes: string[]; disabled?: boolean; loading?: boolean; allowGroupSelection?: boolean };

// A shared bulk selection is eligible only if every selected employee belongs to it.
// The caller must supply server-authorized, date-effective groups, not the global catalog.
export function eligibleGroups(groups: GroupOption[], employees: string[]) {
  return groups.filter(g => employees.length > 0 && employees.every(code => g.employeeCodes.includes(code)));
}
export function validLocationChoice(value: LocationChoice, sites: SiteOption[], groups: GroupOption[], employees: string[], allowGroupSelection = false) {
  if (value.mode === 'SPECIFIED') return value.groupCode === null && sites.some(s => s.is_active && String(s.id) === value.locationId);
  if (value.mode === 'UNSPECIFIED') return value.locationId === null && value.groupCode === null;
  if (value.mode !== 'GROUP_ASSIGNMENT' || value.locationId !== null) return false;
  const eligible = eligibleGroups(groups, employees);
  if (value.groupCode !== null) return allowGroupSelection && eligible.some(g => g.code === value.groupCode && g.locations.some(l => l.status === 'NORMAL'));
  return employees.length > 0 && employees.every(code => groups.some(g => g.employeeCodes.includes(code) && g.locations.some(l => l.status === 'NORMAL')));
}
export default function ScheduleLocationSelector({label,value,onChange,sites,groups,employeeCodes,disabled=false,loading=false,allowGroupSelection=false}: Props) {
  const eligible = eligibleGroups(groups, employeeCodes);
  const visible = value.groupCode ? eligible.filter(g => g.code === value.groupCode) : groups.filter(g => employeeCodes.some(code => g.employeeCodes.includes(code)));
  const valid = validLocationChoice(value, sites, groups, employeeCodes, allowGroupSelection);
  return <div className={styles.field}>
    <label>{label}<select disabled={disabled} value={value.mode} onChange={e => onChange({mode:e.target.value as LocationMode, locationId:null, groupCode:null})}>
      <option value="SPECIFIED">ระบุสถานที่</option><option value="UNSPECIFIED">ไม่ระบุสถานที่</option><option value="GROUP_ASSIGNMENT">ตามกลุ่มผู้ใช้</option>
    </select></label>
    {value.mode === 'SPECIFIED' && <label>เลือกสถานที่<select disabled={disabled || loading} value={value.locationId ?? ''} onChange={e => onChange({...value,locationId:e.target.value || null,groupCode:null})}><option value="">เลือกสถานที่</option>{sites.filter(s=>s.is_active).map(s=><option key={s.id} value={String(s.id)}>{s.name}</option>)}</select></label>}
    {value.mode === 'GROUP_ASSIGNMENT' && <>
      <label>กลุ่มผู้ใช้<select disabled={disabled || loading || !allowGroupSelection} value={value.groupCode ?? ''} onChange={e=>onChange({...value,locationId:null,groupCode:e.target.value || null})}><option value="">ทุกกลุ่มที่ได้รับมอบหมาย</option>{value.groupCode && !eligible.some(g=>g.code===value.groupCode) && <option value={value.groupCode} disabled>กลุ่มเดิม (ไม่สามารถเลือกได้)</option>}{eligible.map(g=><option key={g.code} value={g.code}>{g.name}</option>)}</select></label>
      {!allowGroupSelection && <small>ระบบปัจจุบันรองรับทุกกลุ่มเท่านั้น</small>}
      <div className={styles.preview} aria-label="สถานที่ตามกลุ่ม (อ่านอย่างเดียว)">
        {loading ? <small>กำลังโหลดกลุ่มผู้ใช้…</small> : visible.length === 0 ? <small>ไม่พบกลุ่มที่ได้รับมอบหมาย</small> : visible.map(g=><section key={g.code}><strong>{g.name}</strong><small>{g.employeeCodes.filter(c=>employeeCodes.includes(c)).length} พนักงานที่เลือก</small><ul>{g.locations.map(l=><li key={l.id} style={{color:locationStatusStyle(l.status).color}}>{l.name} · {locationStatusStyle(l.status).label}</li>)}</ul></section>)}
      </div><small>ใช้สิทธิ์ของพนักงานแต่ละคน ณ วันลงเวลา</small>
    </>}
    {!loading && !valid && <small role="alert" className={styles.abnormal}>กรุณาตรวจสอบสถานที่และกลุ่มผู้ใช้ก่อนบันทึก</small>}
  </div>;
}
