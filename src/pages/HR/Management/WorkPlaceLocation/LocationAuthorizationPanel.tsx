import { useState } from "react";
import styles from "./LocationAuthorizationPanel.module.css";

export type RegularAssignment = {
  assignment_code: string; employee_code: string; location_code: string;
  is_active: boolean | number;
};
export type OutsidePermission = {
  unassigned_location_code: string; employee_code: string; expires_at: string;
  reason: string; is_active: boolean | number;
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
  onHistory: (employeeCode: string) => void;
};
export default function LocationAuthorizationPanel(p: Props) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const employeeName = (code: string) => {
    const e = p.employees.find(x => x.employee_code === code);
    return e ? e.first_name + " " + e.last_name : code;
  };
  const matches = (code: string) => (code + " " + employeeName(code)).toLowerCase().includes(search.trim().toLowerCase());
  const labels = { ACTIVE: "ใช้งาน", EXPIRED: "หมดอายุ", CANCELLED: "ยกเลิก" };
  return <section className={styles.panel}>
    <h1>ตรวจสอบพื้นที่ได้รับอนุญาต</h1>
    <label className={styles.field}>ค้นหาพนักงาน
      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="ชื่อหรือรหัสพนักงาน" />
    </label>
    <section className={styles.section}>
      <h2>อนุญาตให้ลงเวลาเข้า-ออก เป็นหลัก</h2>
      <p>พื้นที่ประจำ ไม่มีวันหมดอายุ</p>
      {p.employees.filter(e => matches(e.employee_code)).map(e => {
        const assigned = p.assignments.filter(a => a.employee_code === e.employee_code && Boolean(a.is_active));
        return <article key={e.employee_code} className={styles.record}>
          <strong>{employeeName(e.employee_code)}</strong><small>{e.employee_code}</small>
          {assigned.length ? <ul>{assigned.map(a => <li key={a.assignment_code}>{p.locations.find(l => l.location_code === a.location_code)?.location_name ?? a.location_code}</li>)}</ul> : <p>ยังไม่ได้กำหนดพื้นที่</p>}
          <div className={styles.actions}><button onClick={() => p.onEditLocations(e.employee_code)}>แก้ไขพื้นที่</button><button onClick={() => p.onHistory(e.employee_code)}>ประวัติ</button></div>
        </article>;
      })}
    </section>
    <section className={styles.section}>
      <h2>อนุญาตให้ลงเวลาเข้า-ออก นอกพื้นที่ชั่วคราว</h2>
      <p>มีผลทันทีเมื่อบันทึก และสิ้นสุดเมื่อครบกำหนด</p>
      <div className={styles.actions}>
        <label>สถานะ <select value={status} onChange={e => setStatus(e.target.value)}><option value="ALL">ทั้งหมด</option>{Object.entries(labels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button className={styles.primary} onClick={p.onAddPermission}>+ เพิ่มการอนุญาต</button>
      </div>
      {p.permissions.filter(x => matches(x.employee_code) && (status === "ALL" || x.effective_status === status)).map(x => <article key={x.unassigned_location_code} className={styles.record}>
        <div className={styles.heading}><strong>{employeeName(x.employee_code)}</strong><span data-status={x.effective_status} className={styles.status}>{labels[x.effective_status]}</span></div>
        <small>{x.employee_code}</small><p>อนุญาตถึง {x.expires_at.replace("T", " ")}</p><p>{x.reason}</p>
        <div className={styles.actions}>
          {x.effective_status === "ACTIVE" && <><button onClick={() => p.onEditPermission(x.unassigned_location_code)}>แก้ไข</button><button onClick={() => p.onCancelPermission(x.unassigned_location_code)}>ยกเลิกสิทธิ์</button></>}
          <button onClick={() => p.onHistory(x.employee_code)}>ประวัติ</button>
        </div>
      </article>)}
    </section>
  </section>;
}
