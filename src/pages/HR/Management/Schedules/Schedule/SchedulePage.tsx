import EmployeeShiftWorkspace from "@/components/Management/Schedules/EmployeeShiftWorkspace";
import type { Props } from "@/utils/schedules/planning.types";
export default function SchedulePage(props: Omit<Props,"kind"> & {readOnly?:boolean}) {return <EmployeeShiftWorkspace teamMode={props.teamMode} data={props.data} readOnly={props.readOnly}/>;}
