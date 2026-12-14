import type { TeamScheduleDay, TeamScheduleSegment } from "./TeamMonthlySchedule";

// UI-only fixtures. Never sent to attendance or scheduling APIs.
export const SAMPLE_MONTH="2026-12-01";
const plan="ผู้บริหารระดับสูง (08:00 – 17:00 น.)";
const date=(n:number)=>"2026-12-"+String(n).padStart(2,"0");
const segment=(id:string,workingPeriod:string,extra:Partial<TeamScheduleSegment>={}):TeamScheduleSegment=>({id,planLabel:plan,workingPeriod,...extra});
const days:TeamScheduleDay[]=Array.from({length:31},(_,i)=>{
 const n=i+1,w=new Date(date(n)+"T00:00:00Z").getUTCDay(),off=w===0||w===6;
 return {date:date(n),status:off?"OFF":"WORK",announcement:w===6?"วันหยุดประจำสัปดาห์":undefined,segments:[segment("sample-"+n,off?"วันหยุดประจำสัปดาห์":"เต็มวัน (08:00 – 17:00)")]};
});
function put(n:number,status:TeamScheduleDay["status"],segments:TeamScheduleSegment[],announcement?:string){days[n-1]={date:date(n),status,segments,announcement};}
put(2,"PARTIAL",[segment("2","ครึ่งแรก (08:00 – 11:30)",{nonWorkingPeriod:"ครึ่งหลัง (11:30 – 17:00)",reason:"ลากิจ"})]);
put(3,"PARTIAL",[segment("3","ครึ่งหลัง (11:30 – 17:00)",{nonWorkingPeriod:"ครึ่งแรก (08:00 – 11:30)",reason:"ลาพักร้อน"})]);
put(4,"PARTIAL",[segment("4","กำหนดช่วง (09:00 – 17:00)",{nonWorkingPeriod:"08:00 – 09:00",reason:"ลาพักร้อน"})]);
put(5,"OFF",[segment("5","วันหยุดนักขัตฤกษ์")],"วันหยุดนักขัตฤกษ์");
put(10,"PARTIAL",[segment("10","สลับวันทำงานเป็นวันหยุดเต็มวัน",{nonWorkingPeriod:"08:00 – 17:00",swapDate:date(12),swapRole:"SOURCE",swapGroup:"full-swap"})]);
put(12,"SWAPPED",[segment("12","สลับวันหยุดเป็นวันทำงานเต็มวัน (08:00 – 17:00)",{swapDate:date(10),swapRole:"TARGET",swapGroup:"full-swap"})],"วันหยุดประจำสัปดาห์");
put(11,"PARTIAL",[segment("11","ครึ่งหลัง (11:30 – 17:00)",{nonWorkingPeriod:"08:00 – 11:30",swapDate:date(19),swapRole:"SOURCE",swapGroup:"half-swap",remark:"สลับวันทำงานครึ่งแรก"})]);
put(18,"PARTIAL",[segment("18","08:00 – 10:00 / 11:30 – 17:00",{nonWorkingPeriod:"10:00 – 11:30",swapDate:date(19),swapRole:"SOURCE",swapGroup:"hour-swap",remark:"สลับช่วงเวลา 1.5 ชั่วโมง"})]);
put(19,"SWAPPED",[
 segment("19a","กำหนดช่วง (10:00 – 11:30)",{nonWorkingPeriod:"08:00 – 10:00",swapDate:date(18),swapRole:"TARGET",swapGroup:"hour-swap"}),
 segment("19b","ครึ่งหลัง (11:30 – 17:00)",{swapDate:date(11),swapRole:"TARGET",swapGroup:"half-swap"})
],"วันหยุดประจำสัปดาห์");
put(26,"WORK",[segment("26","เต็มวัน (08:00 – 17:00)")],"ประกาศวันทำงาน");
put(31,"OFF",[segment("31","วันหยุดนักขัตฤกษ์")]);
export const SAMPLE_DAYS=days;
