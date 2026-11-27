import { useEffect, useState } from "react";
import { ChevronDown, CircleAlert, MapPin, MapPinPlus, Pencil, Search, X } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";
import MapDisplay from "@/components/Maps/MapDisplay";
import ManagementListLoading from "@/components/LoadingLayout/ManagementListLoading";
import LocationDetailCardLoading, { WorkPlaceLocationItemInnerDetailLoading } from "./LocationDetailCardLoading";
import TablePagination from "@/components/TablePagination";
import WorkPlaceLocationDetailModal from "@/components/Management/Modal/WorkPlaceLocationDetailModal";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import styles from "@/components/Management/Workspace.module.css";
import modalStyles from "./WorkPlaceLocation.module.css";
export type HRLocation = { id: number; contract_code: string; name: string; latitude: number; longitude: number; radius_meter: number; grace_meter: number; location_detail: string | null; remark?: string | null; radius_status?: string | null; radius_status_color?: string | null; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
const radiusStatusColors: Record<string, string> = {
  Green: "#16a34a", Yellow: "#eab308", Orange: "#f97316", Red: "#dc2626",
};
const radiusStatusColor = (location: HRLocation) =>
  location.radius_status_color && /^#[0-9a-fA-F]{6}$/.test(location.radius_status_color)
    ? location.radius_status_color
    : radiusStatusColors[location.radius_status ?? ""] ?? "#94a3b8";
const shortCreatedDate = (value?: string) => {
  if (!value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(day)} ${months[Number(month) - 1]} ${String(Number(year) + 543).slice(-2)}${time ? ` · ${time}` : ""}`;
};
export default function WorkPlaceLocation({locations, loading = false, readOnly = false, canEditLocation, onCreate, onEdit}: {locations: HRLocation[]; loading?: boolean; readOnly?: boolean; canEditLocation?: (location: HRLocation) => boolean; onCreate: () => void; onEdit: (location: HRLocation) => void}) {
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
  const filteredLocations = locations.filter(location => (statusFilter === "all" || location.is_active === (statusFilter === "active")) && (radiusFilter === "all" || location.radius_meter === Number(radiusFilter)) && `${location.id} ${location.contract_code} ${location.name} ${location.latitude} ${location.longitude}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const safePage = Math.min(page,Math.max(1,Math.ceil(filteredLocations.length/pageSize)));
  const sliceFiltered = <T,>(rows:T[])=>rows.slice((safePage-1)*pageSize,safePage*pageSize);
  const pages = <TablePagination total={filteredLocations.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1);}} showSinglePageControls />;
  const when = (value?: string | null) => value ? value.replace("T", " ").slice(0, 19) : "—";
  const auditMetaCell = (person?: string | null, date?: string | null) => <span className={modalStyles.auditMetaCell}><strong>{person?.trim() || "—"}</strong><small>{shortCreatedDate(date ?? undefined)}</small></span>;
  const mayEdit = (location: HRLocation) => !readOnly && (!canEditLocation || canEditLocation(location));
  const locationActions = (l: HRLocation) => <RowActionsMenu label="เปิดเมนูจัดการรายการ" compact><button type="button" onClick={() => setView(l)}><CircleAlert size={15} aria-hidden="true" />ดูรายละเอียด</button><button type="button" disabled={!mayEdit(l)} title={!mayEdit(l) ? "แก้ไขได้เฉพาะสถานที่ที่คุณสร้าง" : undefined} onClick={() => onEdit(l)}><Pencil size={15} aria-hidden="true" />แก้ไข</button></RowActionsMenu>;
  return <>
          <div className={`${styles.sectionHead} ${modalStyles.locationHeading}`}><h2 className={modalStyles.locationTitle}>จัดการสถานที่ลงเวลา</h2></div>
          {loading ? <ManagementListLoading filterLabels={["สถานะ", "รัศมีที่อนุญาต"]} searchLabel="ค้นหาสถานที่" columns={11} label="กำลังโหลดสถานที่ลงเวลา" mobileCards={<LocationDetailCardLoading />} /> : <>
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
          </form><div className={`${styles.tableScroll} ${modalStyles.locationTable}`}><table><thead><tr><th>รหัส</th><th>สถานที่</th><th>พิกัด GPS</th><th>รัศมีที่อนุญาต</th><th>ระยะผ่อนผัน</th><th>หมายเหตุ</th><th>หมายเหตุสถานะ</th><th>สร้างโดย</th><th>แก้ไขโดย</th><th>สถานะ</th><th>จัดการ</th></tr></thead><tbody>{sliceFiltered(filteredLocations).map(l => <tr key={l.id}><td>{l.id}</td><td>{l.name}</td><td>{l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}</td><td>{l.radius_meter} เมตร</td><td>{l.grace_meter} เมตร</td><td>{l.remark ?? l.location_detail ?? "—"}</td><td>{l.radius_status ?? "—"}</td><td>{auditMetaCell(l.created_by,l.created_at)}</td><td>{auditMetaCell(l.updated_by,l.updated_at)}</td><td><span className={`${modalStyles.locationStatus} ${l.is_active ? modalStyles.locationStatusActive : modalStyles.locationStatusInactive}`}>{l.is_active ? "ใช้งาน" : "ปิด"}</span></td><td>{locationActions(l)}</td></tr>)}</tbody></table></div>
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
                    <div><dt>รหัสสถานที่</dt><dd>#{location.id}</dd></div>
                    <div><dt>พิกัด GPS</dt><dd>{location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}</dd></div>
                    <div><dt>รัศมีที่อนุญาต</dt><dd>{location.radius_meter} เมตร</dd></div>
                    <div><dt>ระยะผ่อนผัน</dt><dd>{location.grace_meter} เมตร</dd></div>
                    <div><dt>สถานะรัศมี</dt><dd>{location.radius_status ? <span className={modalStyles.radiusStatusDisplay}>
                      <span className={modalStyles.radiusStatusCode}>
                        <span className={modalStyles.radiusStatusSwatch} style={{ backgroundColor: radiusStatusColor(location) }} />
                        <span>{radiusStatusColor(location).toUpperCase()}</span>
                      </span>
                      <span>{location.radius_status}</span>
                    </span> : "—"}</dd></div>
                  </dl>
                  <div className={modalStyles.locationCardMap}>
                    <MapDisplay latitude={location.latitude} longitude={location.longitude}
                      radiusMeter={location.radius_meter} graceMeter={location.grace_meter}
                      statusColor={radiusStatusColor(location)} height={220} compact />
                  </div>
                  <dl>
                    <div><dt>หมายเหตุ</dt><dd>{location.remark ?? location.location_detail ?? "—"}</dd></div>
                  </dl>
                  <button type="button" className={modalStyles.locationEditButton} disabled={!mayEdit(location)} title={!mayEdit(location) ? "แก้ไขได้เฉพาะสถานที่ที่คุณสร้าง" : undefined} onClick={() => onEdit(location)}><Pencil size={15} aria-hidden="true" />แก้ไขสถานที่</button>
                  </>}
                </div>
              </details>
            </li>)}
          </ul>
          {filteredLocations.length === 0 && <p className={modalStyles.locationEmpty}>ไม่พบสถานที่ที่ตรงกับตัวกรอง</p>}
          {pages}
          </>}
    {view && <WorkPlaceLocationDetailModal location={view} statusColor={radiusStatusColor(view)} onClose={() => setView(null)} />}
  </>;
}
