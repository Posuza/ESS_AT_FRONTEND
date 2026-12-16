import { useEffect, useState } from "react";
import api from "@/lib/api";
import GroupSchedulingWorkspace from "@/components/Management/Schedules/GroupSchedulingWorkspace";
import styles from "./TeamMonthlySchedule.module.css";
type Employee={employee_code:string;first_name:string;last_name:string;is_active?:boolean};
export default function TeamShiftContent({empCode,title}:{empCode:string;displayName:string;title:string}){
  const [employees,setEmployees]=useState<Employee[]>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  useEffect(()=>{
    let live=true;
    void api.get<{employees:Employee[]}>("/team-schedules/workspace").then(data=>{if(live)setEmployees(data.employees);}).catch(e=>{if(live)setError(e instanceof Error?e.message:String(e));}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[empCode]);
  return <div className={styles.workspace}><h2 id="team-schedule-title">{title}</h2>{error?<p role="alert">{error}</p>:loading?<p role="status">กำลังโหลดข้อมูล...</p>:<GroupSchedulingWorkspace mode="team" employees={employees} initialTab="resolved"/>}</div>;
}
