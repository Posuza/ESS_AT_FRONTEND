import { CalendarDays, Calendars, Clock3, ShieldCheck, UserRound, Users } from "lucide-react";
import { FaWalking } from "react-icons/fa";
import { GrMapLocation } from "react-icons/gr";
import Header from "@/layout/Header";
import type { ManagementRole } from "@/utils/adminAccess";
import type { HRWorkspaceSection } from "./Management/HRWorkspace";
import styles from "./HRManagementMenu.module.css";

type Props = {
  role: ManagementRole;
  readOnlyHR?: boolean;
  empCode: string;
  displayName: string;
  onGoAdmin: () => void;



  onGoOverview: () => void;
  onGoHRWorkspace: (section?: HRWorkspaceSection) => void;
  onGoAttendanceRecords: () => void;
  onGoReadinessList: () => void;
  onGoPersonal: () => void;
};

function WalkingClockIcon({ size }: { size: number; strokeWidth?: number }) {
  return <span className={styles.walkingClockIcon} style={{ width: size, height: size }}>
    <FaWalking aria-hidden="true" />
    <Clock3 aria-hidden="true" />
  </span>;
}

function AttendanceCalendarIcon({ size }: { size: number; strokeWidth?: number }) {
  return <span className={styles.attendanceCalendarIcon} style={{ width: size, height: size }}>
    <CalendarDays aria-hidden="true" />
    <Clock3 aria-hidden="true" />
  </span>;
}

export default function ManagementMenu({
  role, readOnlyHR = false, empCode, displayName, onGoAdmin, onGoOverview,
  onGoHRWorkspace, onGoAttendanceRecords, onGoReadinessList, onGoPersonal,
}: Props) {
  const isAdmin = role === "admin" || role === "super_admin";
  const isHR = role === "hr";
  // HR operations use the same guarded workspace for HR and system administrators.
  // HR scheduling is the current workflow.
  const managementItems = [
    { label: "รายงานการลงเวลา", icon: AttendanceCalendarIcon, onClick: onGoAttendanceRecords },
    { label: "ข้อมูลทีมและสิทธิ์", icon: ShieldCheck, onClick: onGoOverview },
  ];
  const hrGroups = [
    { label: "การลงเวลา", icon: AttendanceCalendarIcon, onClick: () => onGoHRWorkspace("attendance") },
    { label: "พนักงาน", icon: Users, onClick: () => onGoHRWorkspace("employees") },
    { label: "สถานที่", icon: GrMapLocation, onClick: () => onGoHRWorkspace("locations") },
    { label: "แม่แบบกะและตารางงาน", icon: Calendars, onClick: () => onGoHRWorkspace("shift_templates") },
    { label: "กะงานพนักงาน", icon: CalendarDays, onClick: () => onGoHRWorkspace("schedules") },
    // { label: "นโยบายและสิทธิ์", icon: ShieldCheck, onClick: () => onGoHRWorkspace("policies") },
  ];
  const items = readOnlyHR
    ? [{ label: "พนักงาน", icon: Users, onClick: () => onGoHRWorkspace("employees") }]
    : isAdmin
    ? [{ label: "เมนูผู้ดูแลระบบ", icon: ShieldCheck, onClick: onGoAdmin }, ...hrGroups]
    : isHR ? hrGroups : managementItems;
  // Legacy Admin navigation is temporarily hidden; retain the original menu definition.
  const adminIndex = items.findIndex(item => item.onClick === onGoAdmin);
  if (adminIndex >= 0) items.splice(adminIndex, 1);
  items.unshift({ label: "รายงานความพร้อมปฏิบัติงาน", icon: WalkingClockIcon, onClick: onGoReadinessList });
  return <main className={styles.page}>
    <section className={styles.shell} aria-label="เมนูทรัพยากรบุคคล">
      <Header empCode={empCode} displayName={displayName} centerUserCard />
      <h1 className={styles.title}>เมนูทรัพยากรบุคคล</h1>
      <nav className={styles.menu} aria-label="เมนูทรัพยากรบุคคล">
        {items.map(({ label, icon: Icon, onClick }) => <button key={label} type="button" className={styles.menuButton} onClick={onClick}>
          <span className={styles.menuBox}><span className={styles.iconWrap} aria-hidden="true"><Icon size={Icon === Calendars ? 25 : Icon === AttendanceCalendarIcon || Icon === WalkingClockIcon ? 26 : 21} strokeWidth={Icon === Calendars ? 1.8 : 2.2}/></span><span className={styles.menuText}>{label}</span></span>
        </button>)}
      </nav>
      <div className={styles.actions}><button className={styles.personalButton} type="button" onClick={onGoPersonal}><UserRound size={20} aria-hidden="true"/> หน้าส่วนตัว</button></div>
    </section>
  </main>;
}
