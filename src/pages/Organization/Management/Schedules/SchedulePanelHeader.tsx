import type { ReactNode } from "react";
import { CalendarDays, Clock3, ListChecks, Link2, CalendarClock } from "lucide-react";
import type { ScheduleSection } from "./SchedulesController";
import styles from "./SchedulePanelHeader.module.css";

const icons = {
  shifts: Clock3,
  schedules: CalendarDays,
  schedule_items: ListChecks,
  assignments: Link2,
  overrides: CalendarClock,
};

type Props = {
  section: ScheduleSection;
  title: string;
  description?: string;
  actions?: ReactNode;
};

export default function SchedulePanelHeader({ section, title, description, actions }: Props) {
  const Icon = icons[section];
  return (
    <header className={styles.header}>
      <div className={styles.intro}>
        <span className={styles.icon}><Icon size={19} aria-hidden="true" /></span>
        <div className={styles.text}>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}
