import { useEffect, useState } from "react";
import Header from "@/layout/Header";
import BackButton from "@/components/BackButton";
import api from "@/lib/api";
import type { CatalogRow } from "@/services/groupScheduling.service";
import styles from "@/components/Management/Schedules/GroupSchedulingWorkspace.module.css";

type Props={onBack:()=>void;currentUserCode:string;displayName:string};
const columns=[["group_shift_code","รหัสกะ"],["shift_name","ชื่อกะ"],["version","เวอร์ชัน"],["work_period","ช่วงงาน"],["duration_type","กรอบเวลา (ชม.)"],["plan_check_in","เริ่มงาน"],["plan_check_out","เลิกงาน"],["ot_type","OT"],["ot_duration","OT (นาที)"],["effective_at","เริ่มมีผล"],["terminated_at","สิ้นสุด"]];
export default function AdminShifts({onBack,currentUserCode,displayName}:Props){
 const [rows,setRows]=useState<CatalogRow[]>([]),[search,setSearch]=useState(""),[error,setError]=useState(""),[loading,setLoading]=useState(true),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let live=true;setLoading(true);setError("");void api.get<CatalogRow[]>("/admin/group-shifts").then(data=>{if(live)setRows(data);}).catch(e=>{if(live)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[refresh]);
 const filtered=rows.filter(row=>Object.values(row).some(value=>String(value??"").toLowerCase().includes(search.trim().toLowerCase())));
 return <main><Header empCode={currentUserCode} displayName={displayName} centerUserCard/><section className={styles.workspace} style={{padding:16}}><header className={styles.heading}><div><h2>ทะเบียนกะงานกลุ่ม</h2><p>ข้อมูลเวอร์ชันกะงานสำหรับผู้ดูแลระบบ · จัดการกะในส่วน HR</p></div><button type="button" onClick={()=>setRefresh(n=>n+1)} disabled={loading}>โหลดใหม่</button></header><div className={styles.filters}><label>ค้นหากะงาน<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>{error&&<p role="alert" className={styles.error}>{error}</p>}{loading?<p role="status">กำลังโหลดข้อมูล...</p>:<div className={styles.tableWrap}><table><thead><tr>{columns.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{filtered.map(row=><tr key={String(row.group_shift_code)}>{columns.map(([key])=><td key={key}>{row[key]==null?"—":String(row[key]).replace("T"," ")}</td>)}</tr>)}</tbody></table>{!filtered.length&&<p className={styles.empty}>ไม่พบรายการ</p>}</div>}<BackButton onClick={onBack}/></section></main>;
}
