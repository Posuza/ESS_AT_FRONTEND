import PlanningWorkspace from "@/components/Management/Schedules/PlanningWorkspace";
import type { Props } from "@/utils/schedules/planning.types";
import styles from "./SchedulePage.module.css";

export default function SchedulePage(props: Omit<Props, "kind">) {
  return <div className={styles.page}><PlanningWorkspace {...props} kind="schedules" /></div>;
}
