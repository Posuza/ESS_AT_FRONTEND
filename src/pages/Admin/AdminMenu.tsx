import {
  CalendarClock,
  FileText,
  Link2,
  ListChecks,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import Header from "@/layout/Header";
import styles from "./AdminMenu.module.css";

type Props = {
  empCode: string;
  displayName?: string;
  onLogout: () => void;
  onGoEmployees: () => void;
  onGoShifts: () => void;
  onGoPolicies: () => void;
  onGoPolicyAssignments: () => void;
  onGoAuthorities: () => void;
  onGoActionRegistry: () => void;
  onGoActionLogs: () => void;
  onGoAttendanceRecords: () => void;
};

export default function AdminMenu({
  empCode,
  displayName,
  onLogout,
  onGoEmployees,
  onGoShifts,
  onGoPolicies,
  onGoPolicyAssignments,
  onGoAuthorities,
  onGoActionRegistry,
  onGoActionLogs,
  onGoAttendanceRecords,
}: Props) {
  const menuItems = [
    { label: "รายงานการลงเวลา", icon: CalendarClock, onClick: onGoAttendanceRecords },
    { label: "จัดการพนักงาน", icon: Users, onClick: onGoEmployees },
    { label: "จัดการกะงาน", icon: CalendarClock, onClick: onGoShifts },
    { label: "นโยบาย", icon: FileText, onClick: onGoPolicies },
    { label: "การมอบหมายนโยบาย", icon: Link2, onClick: onGoPolicyAssignments },
    { label: "ขอบเขตอำนาจ", icon: ShieldCheck, onClick: onGoAuthorities },
    { label: "ทะเบียนการกระทำ", icon: ListChecks, onClick: onGoActionRegistry },
    { label: "บันทึกการกระทำ", icon: FileText, onClick: onGoActionLogs },
  ];

  return (
    <main className={styles.page}>
      <section className={styles.shell} aria-label="เมนูผู้ดูแลระบบ">
        <Header empCode={empCode} displayName={displayName} centerUserCard />
        <h1 className={styles.title}>หน้าหลักผู้ดูแลระบบ</h1>

        <nav className={styles.menu} aria-label="เมนูผู้ดูแลระบบ">
          {menuItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className={styles.menuButton}
              onClick={item.onClick}
            >
              <span className={styles.menuBox}>
                <span className={styles.iconWrap} aria-hidden="true">
                  <item.icon size={22} strokeWidth={2.5} />
                </span>
                <span className={styles.menuText}>{item.label}</span>
              </span>
            </button>
          ))}
        </nav>

        <div className={styles.actions}>
          <button className={styles.logout} type="button" onClick={onLogout}>
            ออกจากระบบ <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </section>
    </main>
  );
}
