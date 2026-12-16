import { createRoot } from "react-dom/client";
import GroupSchedulingWorkspace from "../../src/components/Management/Schedules/GroupSchedulingWorkspace";
const params=new URLSearchParams(window.location.search);
const mode=params.get("mode")==="team"?"team":"hr";
createRoot(document.getElementById("root")!).render(<GroupSchedulingWorkspace mode={mode} employees={[{employee_code:"TEST01",first_name:"Test",last_name:"Employee",is_active:true}]} initialTab={mode==="team"?"resolved":"calendar-items"}/>);
