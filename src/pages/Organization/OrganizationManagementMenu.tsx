import { CalendarDays, Calendars, Clock3, ShieldCheck, UserRound } from "lucide-react";
import { FaWalking } from "react-icons/fa";
import { GrMapLocation } from "react-icons/gr";
import Header from "@/layout/Header";
import type { ManagementRole } from "@/utils/adminAccess";
import styles from "./OrganizationManagementMenu.module.css";

type Props = {
  role: ManagementRole;
  empCode: string;
  displayName: string;
  onGoAdmin: () => void;



  onGoTeamLocations: () => void;
  onGoAttendanceRecords: () => void;
  onGoReadinessList: () => void;
  onGoPersonal: () => void;
  onGoTeamShifts?: () => void;
  onGoTeamSchedules?: () => void;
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
  role, empCode, displayName, onGoAdmin,
  onGoTeamLocations, onGoAttendanceRecords, onGoReadinessList, onGoPersonal, onGoTeamSchedules,
}: Props) {
  const isAdmin = role === "admin" || role === "super_admin";
  // HR operations use the same guarded workspace for HR and system administrators.
  // Team scheduling is available only when guarded navigation callbacks are supplied.
  const managementItems = [
    { label: "รายงานประวัติการลงเวลาเข้า-ออกงาน", icon: AttendanceCalendarIcon, onClick: onGoAttendanceRecords },
    { label: "ตรวจสอบพื้นที่ได้รับอนุญาต (ลงเวลาเข้า-ออกงาน)", icon: GrMapLocation, onClick: onGoTeamLocations },
  ];

  const items = isAdmin
    ? [{ label: "เมนูผู้ดูแลระบบ", icon: ShieldCheck, onClick: onGoAdmin }, ...managementItems]
    : managementItems;
  // Shift templates are intentionally hidden from the team menu; the route remains unchanged.
  if (onGoTeamSchedules) items.push({ label: "ตรวจสอบตารางงาน", icon: Calendars, onClick: onGoTeamSchedules });
  // Legacy Admin navigation is temporarily hidden; retain the original menu definition.
  const adminIndex = items.findIndex(item => item.onClick === onGoAdmin);
  if (adminIndex >= 0) items.splice(adminIndex, 1);
  items.unshift({ label: "รายงานแจ้งความพร้อมทำงานวันนี้ (เช็คยอดทีมงานล่วงหน้า)", icon: WalkingClockIcon, onClick: onGoReadinessList });
  return <main className={styles.page}>
    <section className={styles.shell} aria-label="เมนูจัดการ">
      <Header empCode={empCode} displayName={displayName} centerUserCard />
      <h1 className={styles.title}>{isAdmin ? "เมนูผู้ดูแลระบบ" : "เมนูจัดการทีมงาน"}</h1>
      <nav className={styles.menu} aria-label="เมนูจัดการ">
        {items.map(({ label, icon: Icon, onClick }) => <button key={label} type="button" className={styles.menuButton} onClick={onClick}>
          <span className={styles.menuBox}><span className={styles.iconWrap} aria-hidden="true"><Icon size={Icon === Calendars ? 25 : Icon === AttendanceCalendarIcon || Icon === WalkingClockIcon ? 26 : 21} strokeWidth={Icon === Calendars ? 1.8 : 2.2}/></span><span className={styles.menuText}>{label.includes(" (") ? <>{label.slice(0, label.indexOf(" ("))}<br /><span className={styles.menuDetail}>{label.slice(label.indexOf(" (") + 1)}</span></> : label}</span></span>
        </button>)}
      </nav>
      <div className={styles.actions}><button className={styles.personalButton} type="button" onClick={onGoPersonal}><UserRound size={20} aria-hidden="true"/> หน้าส่วนตัว</button></div>
    </section>
  </main>;
}
