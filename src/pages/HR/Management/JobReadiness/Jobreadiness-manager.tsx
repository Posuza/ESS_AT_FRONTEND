import { currentManagementArea } from "@/services/managementAccess.service";
import ReadinessList from "@/pages/Organization/Management/JobReadiness/readiness-list";
import styles from "./Jobreadiness-manager.module.css";

type Props = {
  empCode: string;
  displayName: string;
  onBack: () => void;
};

export default function ReadinessManager(props: Props) {
  return <div className={styles.workspace}>
    <ReadinessList
      {...props}
      source={currentManagementArea()}
      title="รายงานความพร้อมปฏิบัติงานของพนักงาน"
      defaultToOwnDepartment={false}
    />
  </div>;
}
