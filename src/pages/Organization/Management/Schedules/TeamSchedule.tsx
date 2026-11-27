import HRWorkspace from "@/pages/HR/Management/HRWorkspace";

export default function TeamSchedule({ empCode, displayName, onBack }: { empCode: string; displayName: string; onBack: () => void }) {
  return <HRWorkspace
    empCode={empCode}
    displayName={displayName}
    onBack={onBack}
    onGoShifts={() => {}}
    onGoAttendanceRecords={() => {}}
    initialSection="shifts"
    teamMode
  />;
}
