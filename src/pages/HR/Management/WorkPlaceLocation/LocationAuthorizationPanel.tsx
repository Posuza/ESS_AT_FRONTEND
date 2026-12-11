import { useState } from "react";
import { Search, X, Plus, Pencil, History, Trash2, MapPin } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import workspace from "@/components/Management/Workspace.module.css";
import shared from "./WorkPlaceLocation.module.css";
import styles from "./LocationAuthorizationPanel.module.css";

export type RegularAssignment = {
  assignment_code: string; employee_code: string; location_code: string;
  is_active: boolean | number;
};
export type OutsidePermission = {
  unassigned_location_code: string; employee_code: string; expires_at: string;
  created_at?: string; reason: string; is_active: boolean | number;
  effective_status: "ACTIVE" | "EXPIRED" | "CANCELLED";
};
type Employee = { employee_code: string; first_name: string; last_name: string };
type Location = { location_code: string; location_name: string };
type Props = {
  employees: Employee[]; locations: Location[];
  assignments: RegularAssignment[]; permissions: OutsidePermission[];
  onEditLocations: (employeeCode: string) => void;
  onAddPermission: () => void;
  onEditPermission: (code: string) => void;
  onCancelPermission: (code: string) => void;
  onHistory: (employeeCode: string, kind: 'REGULAR'|'UNASSIGNED', code?: string) => void;
};
export default function LocationAuthorizationPanel(p: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(20),[outsidePage,setOutsidePage]=useState(1),[outsideSize,setOutsideSize]=useState(20);
  const currentYear = new Date().getFullYear();
  const [year,setYear]=useState(String(currentYear));
  const years=[...new Set([currentYear,...p.permissions.map(x=>Number(x.expires_at.slice(0,4))).filter(Number.isFinite)])].sort((a,b)=>b-a);
  const formatDate=(s?:string)=>s?new Date(s.replace(" ","T")).toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"}):"—";
  const employeeName = (code: string) => {
    const e = p.employees.find(x => x.employee_code === code);
    return e ? e.first_name + " " + e.last_name : code;
  };
  const matches = (code: string) => (code + " " + employeeName(code)).toLowerCase().includes(search.trim().toLowerCase());
  const labels = { ACTIVE: "ใช้งาน", EXPIRED: "หมดอายุ", CANCELLED: "ยกเลิก" };
  const regular=p.employees.filter(e=>matches(e.employee_code));
  const outside=p.permissions.filter(x=>matches(x.employee_code)&&(status==="ALL"||x.effective_status===status)&&(year==="ALL"||x.expires_at.startsWith(year)));
  const current=Math.min(page,Math.max(1,Math.ceil(regular.length/pageSize)));
  const currentOutside=Math.min(outsidePage,Math.max(1,Math.ceil(outside.length/outsideSize)));
  const reset=()=>{setPage(1);setOutsidePage(1);};
  return <section className={styles.panel}>
    <section className={styles.section}>
      <div className={styles.sectionTitle}><MapPin size={19}/><div><h3>อนุญาตให้ลงเวลาเข้า-ออก เป็นหลัก</h3><p>พื้นที่ประจำ ไม่มีวันหมดอายุ</p></div></div>
    <form className={styles.searchForm} onSubmit={e=>{e.preventDefault();reset();}}>
      <div className={shared.locationSearchField}><label htmlFor="direct-location-search">ค้นหาพนักงาน</label>
      <div className={shared.locationSearchControl}><input id="direct-location-search" type="search" value={search} onChange={e=>{setSearch(e.target.value);reset();}} placeholder="ค้นหารหัส หรือชื่อพนักงาน"/>
      {search&&<button type="button" className={shared.locationClear} aria-label="ล้างการค้นหา" onClick={()=>{setSearch("");reset();}}><X size={15}/></button>}
      <button type="submit" className={shared.locationSearchButton} aria-label="ค้นหา"><Search size={20}/></button></div></div>
    </form>
      <div className={`${workspace.tableScroll} ${shared.locationTable} ${styles.table}`}><table><thead><tr><th scope="col">พนักงาน</th><th scope="col">พื้นที่ได้รับอนุญาต</th><th>จัดการ</th><th>ประวัติการแก้ไข</th></tr></thead><tbody>
      {regular.slice((current-1)*pageSize,current*pageSize).map(e=>{
        const assigned=p.assignments.filter(a=>a.employee_code===e.employee_code&&Boolean(a.is_active));
        return <tr key={e.employee_code}><td><div className={styles.person}><BsPersonCircle size={16} aria-hidden="true"/><div><strong>{employeeName(e.employee_code)}</strong><small>{e.employee_code}</small></div></div></td><td className={styles.siteCell}>{assigned.length?<ul className={styles.sites}>{assigned.map(a=><li key={a.assignment_code}><MapPin size={13}/>{p.locations.find(l=>l.location_code===a.location_code)?.location_name??a.location_code}</li>)}</ul>:<span className={styles.muted}>ยังไม่ได้กำหนดพื้นที่</span>}</td><td><RowActionsMenu compact label="จัดการรายการ"><button type="button" onClick={()=>p.onEditLocations(e.employee_code)}><Pencil size={15}/>แก้ไขสิทธิ์</button></RowActionsMenu></td><td><button type="button" className={styles.textAction} title="ดูประวัติ" aria-label={`ดูประวัติ ${e.employee_code}`} onClick={()=>p.onHistory(e.employee_code,'REGULAR')}>ดูประวัติ</button></td></tr>;
      })}
      {!regular.length&&<tr><td colSpan={4} className={styles.empty}>ไม่พบข้อมูล</td></tr>}</tbody></table></div>
      <TablePagination total={regular.length} page={current} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n=>{setPageSize(n);setPage(1);}} showSinglePageControls/>
    </section>
    <section className={styles.section}>
      <div className={styles.sectionTitle}><History size={19}/><div><h3>อนุญาตให้ลงเวลาเข้า-ออก นอกพื้นที่ชั่วคราว</h3><p>มีผลทันทีเมื่อบันทึก · ห้ามบันทึกย้อนหลัง</p></div></div>
      <div className={`${shared.locationFilters} ${styles.filters}`}><label><span>สถานะ</span><select value={status} onChange={e=>{setStatus(e.target.value);setOutsidePage(1);}}><option value="ALL">ทุกสถานะ</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label><span>ปี</span><select value={year} onChange={e=>{setYear(e.target.value);setOutsidePage(1);}}><option value="ALL">ทุกปี</option>{years.map(y=><option key={y} value={y}>{y+543}</option>)}</select></label>
      <button type="button" className={shared.locationAdd} onClick={p.onAddPermission} title="เพิ่มการอนุญาต" aria-label="เพิ่มการอนุญาต"><Plus size={20}/></button></div>
      <div className={`${workspace.tableScroll} ${shared.locationTable} ${styles.table}`}><table><thead><tr><th scope="col">พนักงาน</th><th scope="col">ระยะเวลา</th><th scope="col">เหตุผลการอนุญาต</th><th>สถานะ</th><th>จัดการ</th><th>ประวัติการแก้ไข</th></tr></thead><tbody>
      {outside.slice((currentOutside-1)*outsideSize,currentOutside*outsideSize).map(x=><tr key={x.unassigned_location_code}><td><div className={styles.person}><BsPersonCircle size={16} aria-hidden="true"/><div><strong>{employeeName(x.employee_code)}</strong><small>{x.employee_code}</small></div></div></td><td className={styles.periodCell}><span>เริ่ม: {formatDate(x.created_at)}</span><span>สิ้นสุด: {formatDate(x.expires_at)}</span></td><td className={styles.reasonCell}>{x.reason}</td><td><span className={`${shared.locationStatus} ${x.effective_status==="ACTIVE"?shared.locationStatusActive:x.effective_status==="CANCELLED"?shared.locationStatusInactive:styles.neutral}`}>{labels[x.effective_status]}</span></td><td>{x.effective_status==="ACTIVE"?<RowActionsMenu compact label="จัดการรายการ"><button type="button" onClick={()=>p.onEditPermission(x.unassigned_location_code)}><Pencil size={15}/>แก้ไข</button><button type="button" onClick={()=>p.onCancelPermission(x.unassigned_location_code)}><Trash2 size={15}/>ยกเลิกสิทธิ์</button></RowActionsMenu>:<span className={styles.muted}>—</span>}</td><td><button type="button" className={styles.textAction} title="ดูประวัติ" aria-label="ดูประวัติ" onClick={()=>p.onHistory(x.employee_code,'UNASSIGNED',x.unassigned_location_code)}>ดูประวัติ</button></td></tr>)}
      {!outside.length&&<tr><td colSpan={6} className={styles.empty}>ไม่พบรายการอนุญาตชั่วคราว</td></tr>}
      </tbody></table></div>
      <TablePagination total={outside.length} page={currentOutside} pageSize={outsideSize} onPageChange={setOutsidePage} onPageSizeChange={n=>{setOutsideSize(n);setOutsidePage(1);}} showSinglePageControls/>
    </section>
  </section>;
}
