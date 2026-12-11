import { useState } from "react";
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
  return <section className={styles.panel}>
    <h1>ตรวจสอบพื้นที่ได้รับอนุญาต</h1>
    <label className={styles.field}>ค้นหาพนักงาน
      <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ชื่อหรือรหัสพนักงาน"/>
    </label>
    <section className={styles.section}>
      <h2>อนุญาตให้ลงเวลาเข้า-ออก เป็นหลัก</h2>
      <p>พื้นที่ประจำ ไม่มีวันหมดอายุ</p>
      <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>พนักงาน / พื้นที่ได้รับอนุญาต</th><th>ดำเนินการ</th><th>ประวัติการแก้ไข</th></tr></thead><tbody>
      {p.employees.filter(e=>matches(e.employee_code)).map(e=>{
        const assigned=p.assignments.filter(a=>a.employee_code===e.employee_code&&Boolean(a.is_active));
        return <tr key={e.employee_code}><td><strong>{e.employee_code} · {employeeName(e.employee_code)}</strong>{assigned.length?<ul>{assigned.map(a=><li key={a.assignment_code}>{p.locations.find(l=>l.location_code===a.location_code)?.location_name??a.location_code}</li>)}</ul>:<p>ยังไม่ได้กำหนดพื้นที่</p>}</td><td><button onClick={()=>p.onEditLocations(e.employee_code)}>แก้ไข</button></td><td><button onClick={()=>p.onHistory(e.employee_code,'REGULAR')}>ดูประวัติ</button></td></tr>;
      })}</tbody></table></div>
    </section>
    <section className={styles.section}>
      <h2>อนุญาตให้ลงเวลาเข้า-ออก นอกพื้นที่ชั่วคราว</h2>
      <p>มีผลทันทีเมื่อบันทึก · ห้ามบันทึกย้อนหลัง</p>
      <div className={styles.actions}><label>สถานะ <select value={status} onChange={e=>setStatus(e.target.value)}><option value="ALL">ทั้งหมด</option>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
      <label>ปี <select value={year} onChange={e=>setYear(e.target.value)}><option value="ALL">ทั้งหมด</option>{years.map(y=><option key={y} value={y}>{y+543}</option>)}</select></label>
      <button className={styles.primary} onClick={p.onAddPermission}>+ เพิ่มการอนุญาต</button></div>
      <div className={styles.tableScroll}><table className={styles.table}><thead><tr><th>พนักงาน / ระยะเวลา / เหตุผล</th><th>สถานะ</th><th>ดำเนินการ</th><th>ประวัติการแก้ไข</th></tr></thead><tbody>
      {p.permissions.filter(x=>matches(x.employee_code)&&(status==="ALL"||x.effective_status===status)&&(year==="ALL"||x.expires_at.startsWith(year))).map(x=><tr key={x.unassigned_location_code}><td><strong>{x.employee_code} · {employeeName(x.employee_code)}</strong><p>{formatDate(x.created_at)} – {formatDate(x.expires_at)}</p><p>{x.reason}</p></td><td><span className={styles.status} data-status={x.effective_status}>{labels[x.effective_status]}</span></td><td>{x.effective_status==="ACTIVE"&&<div className={styles.actions}><button onClick={()=>p.onEditPermission(x.unassigned_location_code)}>แก้ไข</button><button onClick={()=>p.onCancelPermission(x.unassigned_location_code)}>ยกเลิก</button></div>}</td><td><button onClick={()=>p.onHistory(x.employee_code,'UNASSIGNED',x.unassigned_location_code)}>ดูประวัติ</button></td></tr>)}
      {!p.permissions.some(x=>matches(x.employee_code)&&(status==="ALL"||x.effective_status===status)&&(year==="ALL"||x.expires_at.startsWith(year)))&&<tr><td colSpan={4}>ไม่พบรายการอนุญาตชั่วคราว</td></tr>}
      </tbody></table></div>
    </section>
  </section>;
}
