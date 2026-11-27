import { datesBetween } from './planBuilder.utils';
import { today, type Plan, type Day, type Data } from './planning.types';
export type Member = { employee_code:string; effective_from:string; effective_to:string };
export type Slot = Day & {shift_sequence:number};
export type Roster = Omit<Plan,'items'> & {members:Member[];items:Slot[];status:'DRAFT'|'PUBLISHED'};
export type Published = {session_id:number;employee_code:string;work_date:string;shift_sequence:number;day_type:string;shift_name:string|null;planned_start_at:string|null;planned_end_at:string|null;checkin_location_type:string|null;checkin_location_name:string|null;checkout_location_type:string|null;checkout_location_name:string|null;published_at:string;published_by:string};
export const rosterEndpoint='/schedule-planning/hr/rosters';
export const formatDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?`${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`:v||'—';
export const dateTime=(v:string|null)=>v?.replace('T',' ').slice(0,16)??'—';
export const dayLabel=(v:string|null)=>v==='WORK'?'ทำงาน':v==='OFF'?'วันหยุด':v==='HOLIDAY'?'นักขัตฤกษ์':'ยังไม่กำหนด';
export const siteLabel=(name:string|null,type:string|null)=>name??(type==='UNREGISTERED'?'ไม่ลงทะเบียน':'—');
export function rosterReview(p:Roster,data:Data,designVersion?:number){
 const dates=datesBetween(p.start,p.end), valid=new Set(dates), errors:string[]=[];
 if(!p.code.trim()||!p.name.trim())errors.push('ระบุรหัสและชื่อตารางงาน');
 if(!p.target_id)errors.push('เลือกหน่วยงานหรือพนักงาน');
 if(!dates.length||dates.length>31)errors.push('ช่วงเวลาต้องอยู่ระหว่าง 1–31 วัน');
 if(p.start<today())errors.push('ไม่สามารถบันทึกหรือเผยแพร่วันที่ย้อนหลัง');
 if(!p.members.length)errors.push('เลือกพนักงานอย่างน้อย 1 คน');
 if(p.members.length>5000)errors.push('สมาชิกต้องไม่เกิน 5,000 คน');
 if(p.items.length>10000)errors.push('รายการวางแผนต้องไม่เกิน 10,000 รายการ');
 if(p.source_design_id&&(p.source_design_version==null||(designVersion!==undefined&&p.source_design_version!==designVersion)))errors.push('สร้างปฏิทินจากแม่แบบที่เลือกอีกครั้ง');
 const members=new Map(p.members.map(m=>[m.employee_code,m]));
 if(members.size!==p.members.length||p.members.some(m=>!valid.has(m.effective_from)||!valid.has(m.effective_to)||m.effective_from>m.effective_to))errors.push('ตรวจสอบช่วงวันที่ของสมาชิกและสมาชิกซ้ำ');
 const groups=new Map<string,Slot[]>(); const key=(d:string,e:string|null)=>`${d}|${e??''}`;
 let invalidItems=0, invalidShifts=0;
 const shiftMap=new Map(data.shifts.map(s=>[s.id,s]));
 const sites=new Set(data.locations.filter(l=>l.is_active).map(l=>l.id));
 const validLoc=(kind:string|null,id:number|null)=>kind==='UNREGISTERED'?id===null:kind==='REGISTERED'&&id!==null&&sites.has(id);
 if(!validLoc(p.checkin_location_type,p.checkin_location_id)||!validLoc(p.checkout_location_type,p.checkout_location_id))errors.push('ตรวจสอบสถานที่เริ่มต้นทั้งเช็กอินและเช็กเอาต์');
 for(const i of p.items){const m=i.employee_code?members.get(i.employee_code):undefined;
  if(!valid.has(i.work_date)||i.employee_code&&(!m||i.work_date<m.effective_from||i.work_date>m.effective_to))invalidItems++;
  if(!i.day_type||i.day_type==='WORK'&&(!i.shift_id||!shiftMap.get(i.shift_id)?.is_active))invalidShifts++;
  if(i.day_type==='WORK'&&((i.checkin_location_type!==null&&!validLoc(i.checkin_location_type,i.checkin_location_id))||(i.checkout_location_type!==null&&!validLoc(i.checkout_location_type,i.checkout_location_id))))invalidItems++;
  const k=key(i.work_date,i.employee_code);const g=groups.get(k)??[];g.push(i);groups.set(k,g);
 }
 if(invalidItems)errors.push('พบรายการนอกช่วงวันที่ สมาชิก หรือสถานที่ไม่ถูกต้อง');
 if(invalidShifts)errors.push('พบวันที่ยังไม่กำหนดหรือกะงานไม่พร้อมใช้งาน');
 const missing=dates.filter(d=>!groups.get(key(d,null))?.length);
 if(missing.length)errors.push(`ตารางหลักยังไม่ครบ ${missing.length} วัน`);
 if([...groups.values()].some(g=>g.length>12||g.some(i=>i.day_type!=='WORK')&&g.length!==1||g.map(i=>i.shift_sequence).sort((a,b)=>a-b).some((n,i)=>n!==i+1)))errors.push('ลำดับกะงานไม่ถูกต้อง หรือมีวันหยุดร่วมกับกะงาน');
 let count=0,work=0;
 // Compute from effective membership and replacement rules, never from the number of planning rows alone.
 for(const m of p.members)for(const d of dates){if(d<m.effective_from||d>m.effective_to)continue;const slots=groups.get(key(d,m.employee_code))??groups.get(key(d,null))??[];count+=slots.length;work+=slots.filter(i=>i.day_type==='WORK').length;}
 if(count>100000)errors.push('จำนวนรอบงานเกิน 100,000 รายการ กรุณาแบ่งตารางงาน');
 return {errors,count,work,days:dates.length,custom:p.items.filter(i=>i.employee_code!==null).length};
}
