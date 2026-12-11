import { useState } from "react";
import { Search, X, Plus } from "lucide-react";
import { IoMdPin } from "react-icons/io";
import TablePagination from "@/components/TablePagination";
import workspace from "@/components/Management/Workspace.module.css";
import shared from "./WorkPlaceLocation.module.css";
import styles from "./LocationAuthorizationPanel.module.css";

export type RegularAssignment = {
  assignment_code: string; employee_code: string; location_code: string;
  is_active: boolean | number;
};
export type OutsidePermission = {
  unassigned_location_code: string; employee_code: string; effective_from: string; effective_to: string;
  created_at?: string; reason: string; is_active: boolean | number;
  effective_status: "ACTIVE" | "UPCOMING" | "EXPIRED" | "CANCELLED";
};
type Employee = { employee_code: string; first_name: string; last_name: string };
type Location = { location_code: string; location_name: string };
type Props = {
  employees: Employee[]; locations: Location[];
  assignments: RegularAssignment[]; permissions: OutsidePermission[];
  onEditLocations: (employeeCode: string) => void;
  onAddPermission: () => void;
  onEditPermission: (code: string) => void;
  onHistory: (employeeCode: string, kind: 'REGULAR'|'UNASSIGNED', code?: string) => void;
};
export default function LocationAuthorizationPanel(p: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(20),[outsidePage,setOutsidePage]=useState(1),[outsideSize,setOutsideSize]=useState(20);
  const currentYear = new Date().getFullYear();
  const [year,setYear]=useState(String(currentYear));
  const years=[...new Set([currentYear,...p.permissions.map(x=>Number(x.effective_to.slice(0,4))).filter(Number.isFinite)])].sort((a,b)=>b-a);
  const formatDate=(s?:string)=>s?new Date(s.slice(0,10)+"T00:00:00+07:00").toLocaleDateString("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Bangkok"}):"—";
  const employeeName = (code: string) => {
    const e = p.employees.find(x => x.employee_code === code);
    return e ? e.first_name + " " + e.last_name : code;
  };
  const matches = (code: string) => (code + " " + employeeName(code)).toLowerCase().includes(search.trim().toLowerCase());
  const labels = { ACTIVE: "ใช้งาน", UPCOMING: "ใช้งาน", EXPIRED: "หมดอายุ", CANCELLED: "ยกเลิก" };
  const regular=p.employees.filter(e=>matches(e.employee_code));
  const outside=p.permissions.filter(x=>matches(x.employee_code)&&(status==="ALL"||(status==="ACTIVE"&&["ACTIVE","UPCOMING"].includes(x.effective_status))||(status==="CANCELLED"&&x.effective_status==="CANCELLED"))&&(year==="ALL"||x.effective_to.startsWith(year)));
  const current=Math.min(page,Math.max(1,Math.ceil(regular.length/pageSize)));
  const currentOutside=Math.min(outsidePage,Math.max(1,Math.ceil(outside.length/outsideSize)));
  const reset=()=>{setPage(1);setOutsidePage(1);};
  return <section className={styles.panel}>
    <section className={styles.section}>
      <div className={styles.sectionTitle}><div><h3>โครงการพัฒนาระบบ</h3></div></div>
    <form className={styles.searchForm} onSubmit={e=>{e.preventDefault();reset();}}>
      <div className={shared.locationSearchField}>
      <div className={shared.locationSearchControl}><input id="direct-location-search" aria-label="ค้นหาพนักงาน" type="search" value={search} onChange={e=>{setSearch(e.target.value);reset();}} placeholder="ค้นหารหัส หรือชื่อพนักงาน"/>
      {search&&<button type="button" className={shared.locationClear} aria-label="ล้างการค้นหา" onClick={()=>{setSearch("");reset();}}><X size={15}/></button>}
      <button type="submit" className={shared.locationSearchButton} aria-label="ค้นหา"><Search size={20}/></button></div></div>
    </form>
      <div className={`${workspace.tableScroll} ${styles.table} ${styles.regularTable}`}><table><thead><tr><th scope="col">อนุญาตให้ลงเวลาเข้า-ออก เป็นหลัก</th><th scope="col">ดำเนินการ</th><th>ประวัติการแก้ไข</th></tr></thead><tbody>
      {regular.slice((current-1)*pageSize,current*pageSize).map(e=>{
        const assigned=p.assignments.filter(a=>a.employee_code===e.employee_code&&Boolean(a.is_active));
        return <tr key={e.employee_code}><td className={styles.employeeLocationCell}><div className={styles.employeeLine}><strong>{e.employee_code}</strong><span> | {employeeName(e.employee_code)}</span></div>{assigned.length?<ul className={styles.locationList}>{assigned.map(a=><li key={a.assignment_code}><IoMdPin size={12} aria-hidden="true"/><span>{p.locations.find(l=>l.location_code===a.location_code)?.location_name??a.location_code}</span></li>)}</ul>:<span className={styles.muted}>ยังไม่ได้กำหนดพื้นที่</span>}</td><td><button type="button" className={styles.textAction} onClick={()=>p.onEditLocations(e.employee_code)}>แก้ไข</button></td><td><button type="button" className={styles.textAction} onClick={()=>p.onHistory(e.employee_code,'REGULAR')}>ดูประวัติ</button></td></tr>;
      })}
      {!regular.length&&<tr><td colSpan={3} className={styles.empty}>ไม่พบข้อมูล</td></tr>}</tbody></table></div>
      {regular.length>=20&&<TablePagination total={regular.length} page={current} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n=>{setPageSize(n);setPage(1);}} showSinglePageControls/>}
    </section>
    <section className={styles.section}>
      <div className={`${shared.locationFilters} ${styles.filters}`}><label><span>สถานะ</span><select value={status} onChange={e=>{setStatus(e.target.value);setOutsidePage(1);}}><option value="ACTIVE">ใช้งาน</option><option value="CANCELLED">ยกเลิก</option><option value="ALL">ทั้งหมด</option></select></label>
      <label><span>ปี</span><select value={year} onChange={e=>{setYear(e.target.value);setOutsidePage(1);}}><option value="ALL">ทุกปี</option>{years.map(y=><option key={y} value={y}>{y+543}</option>)}</select></label>
      </div>
      <div className={`${workspace.tableScroll} ${styles.table} ${styles.outsideTable}`}><table><colgroup><col style={{width:"55%"}}/><col style={{width:"15%"}}/><col style={{width:"15%"}}/><col style={{width:"15%"}}/></colgroup><thead><tr><th scope="col">อนุญาตให้ลงเวลาเข้า-ออก ชั่วคราว (กำหนดระยะเวลา)<span className={styles.headerNote}>หมายเหตุ: ห้ามบันทึกข้อมูลย้อนหลัง</span></th><th scope="col">สถานะ</th><th scope="col">ดำเนินการ</th><th scope="col">ประวัติการแก้ไข</th></tr></thead><tbody>
      <tr><td colSpan={4} className={styles.addCell}><button type="button" className={styles.addPermission} onClick={p.onAddPermission}><Plus size={14}/>เพิ่ม</button></td></tr>
      {outside.slice((currentOutside-1)*outsideSize,currentOutside*outsideSize).map(x=><tr key={x.unassigned_location_code}><td className={styles.outsideDetails}><div className={`${styles.employeeLine} ${styles.outsideIdentity}`}><span className={styles.outsideEmployeeCode}>{x.employee_code} |</span><span className={styles.permissionDateRange}>(<time dateTime={x.effective_from}>{formatDate(x.effective_from)}</time> ถึง <time dateTime={x.effective_to}>{formatDate(x.effective_to)}</time>)</span></div><div className={styles.outsideReason}><span>หมายเหตุ: </span>{x.reason}</div></td><td><span className={styles.outsideStatus} data-status={x.effective_status==="UPCOMING"?"ACTIVE":x.effective_status}>{labels[x.effective_status]}</span></td><td>{["ACTIVE","UPCOMING"].includes(x.effective_status)?<div className={styles.outsideActions}><button type="button" className={styles.textAction} onClick={()=>p.onEditPermission(x.unassigned_location_code)}>แก้ไข</button></div>:<span className={styles.muted}>—</span>}</td><td><button type="button" className={styles.textAction} onClick={()=>p.onHistory(x.employee_code,'UNASSIGNED',x.unassigned_location_code)}>ดูประวัติ</button></td></tr>)}
      {!outside.length&&<tr><td colSpan={4} className={styles.empty}>ไม่พบรายการอนุญาตชั่วคราว</td></tr>}
      </tbody></table></div>
      {outside.length>=20&&<TablePagination total={outside.length} page={currentOutside} pageSize={outsideSize} onPageChange={setOutsidePage} onPageSizeChange={n=>{setOutsideSize(n);setOutsidePage(1);}} showSinglePageControls/>}
    </section>
  </section>;
}
