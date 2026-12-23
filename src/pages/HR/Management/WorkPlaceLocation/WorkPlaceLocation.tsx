import { currentManagementArea } from "@/services/managementAccess.service";
import { displayAttendanceCode } from "@/utils/attendanceCode";
import { showGlobalApiNotice } from "@/lib/authSession";
import { useEffect, useState } from "react";
import { ChevronDown, CircleAlert, MapPin, MapPinPlus, Pencil, Search, X } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";
import MapDisplay from "@/components/Maps/MapDisplay";
import ManagementListLoading from "@/components/LoadingLayout/ManagementListLoading";
import LocationDetailCardLoading, { WorkPlaceLocationItemInnerDetailLoading } from "./LocationDetailCardLoading";
import TablePagination from "@/components/TablePagination";
import WorkPlaceLocationDetailModal from "@/components/Management/Modal/WorkPlaceLocationDetailModal";
import ConfirmActionDialog from "@/components/Management/Modal/ConfirmActionDialog";
import api from "@/lib/api";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import styles from "@/components/Management/Workspace.module.css";
import modalStyles from "./WorkPlaceLocation.module.css";
import LocationAssignments from "./LocationAssignments";
import DirectLocationWorkspace from "./DirectLocationWorkspace";
import { Users } from "lucide-react";
export type HRLocation = { can_manage?: boolean; is_assigned?: boolean; id: number; location_code?: string | null; contract_code: string; name: string; latitude: number; longitude: number; radius_meter: number; grace_meter: number; location_detail: string | null; remark?: string | null; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
const shortCreatedDate = (value?: string) => {
  if (!value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(day)} ${months[Number(month) - 1]} ${String(Number(year) + 543).slice(-2)}${time ? ` · ${time}` : ""}`;
};
export default function WorkPlaceLocation({locations, loading = false, readOnly = false, canManageAssignments = false, canEditLocation, onCreate, onEdit, onEditorPageChange, onReload, permissionsOnly = false}: {locations: HRLocation[]; loading?: boolean; readOnly?: boolean; canManageAssignments?: boolean; canEditLocation?: (location: HRLocation) => boolean; onCreate: () => void; onEdit: (location: HRLocation) => void; onEditorPageChange?: (open:boolean)=>void; onReload?: ()=>Promise<void>; permissionsOnly?: boolean}) {
  const [locationTab,setLocationTab]=useState<"locations"|"groups"|"assignments">("locations");
  const [search,setSearch] = useState("");
  const [statusFilter,setStatusFilter] = useState("all");
  const [radiusFilter,setRadiusFilter] = useState("all");
  const [page,setPage] = useState(1);
  const [pageSize,setPageSize] = useState(20);
  const [view,setView] = useState<HRLocation | null>(null);
  const [openLocationId, setOpenLocationId] = useState<number | null>(null);
  const [readyLocationId, setReadyLocationId] = useState<number | null>(null);
  useEffect(() => {
    if (openLocationId === null) return;
    const timer = window.setTimeout(() => setReadyLocationId(openLocationId), 700);
    return () => window.clearTimeout(timer);
  }, [openLocationId]);
  const radiusOptions = [...new Set(locations.map(location => location.radius_meter))].sort((a,b) => a-b);
  const filteredLocations = locations.filter(location => (statusFilter === "all" || location.is_active === (statusFilter === "active")) && (radiusFilter === "all" || location.radius_meter === Number(radiusFilter)) && `${location.id} ${location.location_code ?? ""} ${displayAttendanceCode(location.location_code)} ${location.contract_code} ${location.name} ${location.latitude} ${location.longitude}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const safePage = Math.min(page,Math.max(1,Math.ceil(filteredLocations.length/pageSize)));
  const sliceFiltered = <T,>(rows:T[])=>rows.slice((safePage-1)*pageSize,safePage*pageSize);
  const pages = <TablePagination total={filteredLocations.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1);}} showSinglePageControls />;
  const when = (value?: string | null) => value ? value.replace("T", " ").slice(0, 19) : "—";
  const auditMetaCell = (person?: string | null, date?: string | null) => <span className={modalStyles.auditMetaCell}><strong>{person?.trim() || "—"}</strong><small>{shortCreatedDate(date ?? undefined)}</small></span>;
  const [notice,setNotice] = useState("");
  const [deleteTarget,setDeleteTarget] = useState<HRLocation|null>(null);
  const [actionBusy,setActionBusy] = useState(false);
  const lockedMessage = "สถานที่นี้มีพนักงานได้รับสิทธิ์ กรุณายกเลิกสิทธิ์พื้นที่ก่อนลบ";
  const mayEdit = (location: HRLocation) => !readOnly && (location.can_manage ?? (!canEditLocation || canEditLocation(location)));
  const requestAction = async (location: HRLocation, action: "edit"|"delete") => {
    if (readOnly || actionBusy) return;
    setActionBusy(true);
    try {
      const permission = await api.get<{can_manage:boolean;is_assigned:boolean}>(`/${currentManagementArea()}/locations/site-locations/${location.id}/management-permissions`);
      if (!permission.can_manage) { setNotice("คุณไม่มีสิทธิ์จัดการสถานที่นี้"); return; }
      if (action === "delete" && permission.is_assigned) { setNotice(lockedMessage); return; }
      if (action === "edit") onEdit({...location,...permission});
      else setDeleteTarget(location);
    } catch (error) { setNotice(error instanceof Error ? error.message : "ตรวจสอบสิทธิ์ไม่สำเร็จ"); }
    finally { setActionBusy(false); }
  };
  const confirmDelete = async () => {
    if (!deleteTarget || actionBusy) return;
    setActionBusy(true);
    try { await api.delete(`/${currentManagementArea()}/locations/site-locations/${deleteTarget.id}`); setDeleteTarget(null); void showGlobalApiNotice("ลบสำเร็จ","ปิดใช้งานสถานที่เรียบร้อยแล้ว","success"); await onReload?.(); }
    catch (error) { setDeleteTarget(null); setNotice(error instanceof Error ? error.message : "ลบสถานที่ไม่สำเร็จ"); }
    finally { setActionBusy(false); }
  };
  const locationActions = (l: HRLocation) => <RowActionsMenu label="เปิดเมนูจัดการรายการ" compact><button type="button" onClick={() => setView(l)}><CircleAlert size={15} aria-hidden="true" />ดูรายละเอียด</button><button type="button" disabled={!mayEdit(l) || actionBusy} onClick={() => void requestAction(l,"edit")}><Pencil size={15} aria-hidden="true" />แก้ไข</button>{l.is_active && <button type="button" disabled={!mayEdit(l) || actionBusy || Boolean(l.is_assigned)} title={l.is_assigned ? lockedMessage : undefined} onClick={() => void requestAction(l,"delete")}>ลบ</button>}</RowActionsMenu>;
  const tabs = !permissionsOnly && canManageAssignments && !readOnly ? <nav className={styles.subTabs} aria-label="จัดการสถานที่และสิทธิ์พนักงาน">{([{id:"locations",label:"สถานที่",Icon:MapPin},{id:"groups",label:"สิทธิ์ลงเวลาตามพื้นที่",Icon:Users}] as const).map(({id,label,Icon})=><button key={id} type="button" aria-pressed={locationTab===id} className={`${styles.subTab} ${locationTab===id?styles.subTabActive:""}`} onClick={()=>setLocationTab(id)}><Icon size={16}/>{label}</button>)}</nav> : null;
  if(canManageAssignments&&!readOnly&&(permissionsOnly||locationTab!=="locations")) return <DirectLocationWorkspace locations={locations} tabs={tabs} legacy={<LocationAssignments key={locationTab} mode={locationTab==="assignments"&&!permissionsOnly?"assignments":"groups"} locations={locations} tabs={tabs} onEditorPageChange={onEditorPageChange}/>}/>;
  return <>{tabs}
          <div className={`${styles.sectionHead} ${modalStyles.locationHeading}`}><h2 className={modalStyles.locationTitle}>จัดการสถานที่ลงเวลา</h2></div>
          {loading ? <ManagementListLoading filterLabels={["สถานะ", "รัศมีที่อนุญาต"]} searchLabel="ค้นหาสถานที่" columns={10} label="กำลังโหลดสถานที่ลงเวลา" mobileCards={<LocationDetailCardLoading />} /> : <>
          <form className={`${modalStyles.locationFilters} ${readOnly ? modalStyles.locationFiltersReadOnly : ""}`} onSubmit={event => {event.preventDefault();setPage(1);}}>
            <label><span>สถานะ</span><select value={statusFilter} onChange={event => {setStatusFilter(event.target.value);setPage(1);}}><option value="all">ทุกสถานะ</option><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></select></label>
            <label><span>รัศมีที่อนุญาต</span><select value={radiusFilter} onChange={event => {setRadiusFilter(event.target.value);setPage(1);}}><option value="all">ทุกรัศมี</option>{radiusOptions.map(radius => <option key={radius} value={radius}>{radius} เมตร</option>)}</select></label>
            <div className={modalStyles.locationSearchField}>
              <label htmlFor="hr-location-search">ค้นหาสถานที่</label>
              <div className={modalStyles.locationSearchControl}>
                <input id="hr-location-search" type="search" value={search} placeholder="ค้นหารหัสหรือชื่อสถานที่" onChange={event => {setSearch(event.target.value);setPage(1);}} />
                {search && <button type="button" className={modalStyles.locationClear} aria-label="ล้างคำค้นหา" onClick={() => {setSearch("");setPage(1);}}><X size={15} aria-hidden="true" /></button>}
                <button type="submit" className={modalStyles.locationSearchButton} aria-label="ค้นหาสถานที่"><Search size={20} aria-hidden="true" /></button>
              </div>
            </div>
            {!readOnly && <button type="button" className={modalStyles.locationAdd} onClick={onCreate} aria-label="เพิ่มสถานที่ใหม่" title="เพิ่มสถานที่ใหม่"><MapPinPlus size={20} aria-hidden="true" /></button>}
          </form><div className={`${styles.tableScroll} ${modalStyles.locationTable}`}><table><thead><tr><th>รหัส</th><th>สถานที่</th><th>พิกัด GPS</th><th>รัศมีที่อนุญาต</th><th>ระยะผ่อนผัน</th><th>หมายเหตุ</th><th>สร้างโดย</th><th>แก้ไขโดย</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>{sliceFiltered(filteredLocations).map(l => <tr key={l.id}><td title={l.location_code ?? undefined}>{displayAttendanceCode(l.location_code ?? l.id)}</td><td>{l.name}</td><td>{l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}</td><td>{l.radius_meter} เมตร</td><td>{l.grace_meter} เมตร</td><td>{l.remark ?? l.location_detail ?? "—"}</td><td>{auditMetaCell(l.created_by,l.created_at)}</td><td>{auditMetaCell(l.updated_by,l.updated_at)}</td><td><span className={`${modalStyles.locationStatus} ${l.is_active ? modalStyles.locationStatusActive : modalStyles.locationStatusInactive}`}>{l.is_active ? "ใช้งาน" : "ปิด"}</span></td><td>{locationActions(l)}</td></tr>)}</tbody></table></div>
          <ul className={modalStyles.locationCards} aria-label="รายการสถานที่ลงเวลา">
            {sliceFiltered(filteredLocations).map((location, index) => <li key={location.id}>
              <details className={modalStyles.locationCard} name="hr-workplace-locations" onToggle={event => {
                const isOpen = event.currentTarget.open;
                if (isOpen) setReadyLocationId(null);
                else setReadyLocationId(current => current === location.id ? null : current);
                setOpenLocationId(current => isOpen ? location.id : current === location.id ? null : current);
              }}>
                <summary className={modalStyles.locationCardHeading}>
                  <span className={modalStyles.locationCardIcon}><MapPin size={23} aria-hidden="true" /></span>
                  <span className={modalStyles.locationCardIdentity}>
                    <strong>{(safePage - 1) * pageSize + index + 1}. {location.name}</strong>
                  </span>
                  <span className={modalStyles.locationCardMeta}>
                    <span className={`${modalStyles.locationStatus} ${location.is_active ? modalStyles.locationStatusActive : modalStyles.locationStatusInactive}`}>{location.is_active ? "ใช้งาน" : "ปิด"}</span>
                  </span>
                  <ChevronDown className={modalStyles.locationCardChevron} size={17} aria-hidden="true" />
                  <span className={modalStyles.locationCardSubline}>
                    <span>รัศมี {location.radius_meter} เมตร</span>
                    <time className={modalStyles.locationCreated} dateTime={location.created_at || undefined} title={`สร้างเมื่อ ${when(location.created_at)}`}>{shortCreatedDate(location.created_at)}</time>
                  </span>
                </summary>
                <div className={modalStyles.locationCardDetails}>
                  {readyLocationId !== location.id ? <WorkPlaceLocationItemInnerDetailLoading /> : <>
                  <ol className={modalStyles.locationHistory} aria-label="ประวัติสถานที่">
                    <li>
                      <span className={modalStyles.locationHistoryEvent}><time dateTime={location.created_at || undefined}>{shortCreatedDate(location.created_at)}</time><span className={`${modalStyles.locationHistoryBadge} ${modalStyles.locationHistoryCreated}`}>ผู้สร้าง</span></span>
                      <span className={modalStyles.locationHistoryPerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{location.created_by?.trim() || "—"}</strong></span>
                    </li>
                    <li>
                      <span className={modalStyles.locationHistoryEvent}><time dateTime={location.updated_at || undefined}>{shortCreatedDate(location.updated_at)}</time><span className={`${modalStyles.locationHistoryBadge} ${modalStyles.locationHistoryUpdated}`}>ผู้แก้ไข</span></span>
                      <span className={modalStyles.locationHistoryPerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{location.updated_by?.trim() || "—"}</strong></span>
                    </li>
                  </ol>
                  <dl>
                    <div><dt>รหัสสถานที่</dt><dd title={location.location_code ?? undefined}>{displayAttendanceCode(location.location_code ?? `#${location.id}`)}</dd></div>
                    <div><dt>พิกัด GPS</dt><dd>{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</dd></div>
                    <div><dt>รัศมีที่อนุญาต</dt><dd>{location.radius_meter} เมตร</dd></div>
                    <div><dt>ระยะผ่อนผัน</dt><dd>{location.grace_meter} เมตร</dd></div>
                  </dl>
                  <div className={modalStyles.locationCardMap}>
                    <MapDisplay latitude={location.latitude} longitude={location.longitude}
                      radiusMeter={location.radius_meter} graceMeter={location.grace_meter}
                      statusColor="#1e5079" height={220} compact />
                  </div>
                  <dl>
                    <div><dt>หมายเหตุ</dt><dd>{location.remark ?? location.location_detail ?? "—"}</dd></div>
                  </dl>
                  <button type="button" className={modalStyles.locationEditButton} disabled={!mayEdit(location) || actionBusy} onClick={() => void requestAction(location,"edit")}><Pencil size={15} aria-hidden="true" />แก้ไขสถานที่</button>
                  {location.is_active && <button type="button" className={modalStyles.locationEditButton} disabled={!mayEdit(location) || actionBusy || Boolean(location.is_assigned)} title={location.is_assigned ? lockedMessage : undefined} onClick={() => void requestAction(location,"delete")}>ลบสถานที่</button>}
                  </>}
                </div>
              </details>
            </li>)}
          </ul>
          {filteredLocations.length === 0 && <p className={modalStyles.locationEmpty}>ไม่พบสถานที่ที่ตรงกับตัวกรอง</p>}
          {pages}
          </>}
    <ConfirmActionDialog open={Boolean(notice)} title="ไม่สามารถจัดการสถานที่" description={notice} acknowledgeOnly confirmLabel="ตกลง" onCancel={()=>setNotice("")} onConfirm={()=>setNotice("")}/>
    <ConfirmActionDialog open={Boolean(deleteTarget)} title="ลบสถานที่" description="ต้องการลบสถานที่นี้หรือไม่? ระบบจะปิดการใช้งานและเก็บประวัติเดิมไว้" tone="danger" confirmLabel="ลบ" cancelLabel="ยกเลิก" busy={actionBusy} onCancel={()=>setDeleteTarget(null)} onConfirm={()=>void confirmDelete()}/>
    {view && <WorkPlaceLocationDetailModal location={view} statusColor="#1e5079" onClose={() => setView(null)} />}
  </>;
}

// ESS_LOCATION_FULL_PAGE_V1
