import { StrictMode } from "react";
import AttendanceLocationSelection from "../../src/pages/User/Locations/AttendanceLocationSelection";
import UserCheckInOut from "../../src/pages/User/CheckInOut/UserCheckInOut";
import { createRoot } from "react-dom/client";
import GroupSchedulingWorkspace from "../../src/components/Management/Schedules/GroupSchedulingWorkspace";
const params=new URLSearchParams(window.location.search);
const mode=params.get("mode")==="team"?"team":"hr";
const root = createRoot(document.getElementById("root")!);
if (params.get("mode") === "eligibility") {
  const session = "GS" + "a".repeat(48);
  root.render(<StrictMode><UserCheckInOut empCode="TEST01" workDate="2099-01-04" sessionId={session} onBack={() => {}} onCheckIn={() => { document.body.dataset.punch = "in"; }} onCheckOut={() => { document.body.dataset.punch = "out"; }} /></StrictMode>);
} else if (params.get("mode") === "location-selection") {
  const session = "GS" + "a".repeat(48);
  root.render(<StrictMode><AttendanceLocationSelection empCode="TEST01" displayName="Test" workDate="2099-01-04" sessionId={session} onBack={() => {}} onSelect={(location) => { document.body.dataset.selectedSite = String(location.location_id); document.body.dataset.selectedType = location.location_type; }} /></StrictMode>);
} else root.render(<GroupSchedulingWorkspace mode={mode} employees={[{employee_code:"TEST01",first_name:"Test",last_name:"Employee",is_active:true}]} initialTab={mode==="team"?"resolved":"calendar-items"}/>);
