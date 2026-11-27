import PlanningWorkspace from "@/components/Management/Schedules/PlanningWorkspace";
import type { Props } from "@/utils/schedules/planning.types";
import styles from "./PlanPage.module.css";

export default function PlanPage(props: Omit<Props, "kind">) {
  return <div className={styles.page}><PlanningWorkspace {...props} kind="designs" /></div>;
}
