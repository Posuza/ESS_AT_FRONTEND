import type { ManagementArea } from "@/services/managementAccess.service";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import MapEditor from "@/components/Maps/MapEditor";


import ActiveToggleButton from "@/components/ActiveToggleButton/ActiveToggleButton";
import { useEffect, useState, type FormEvent } from "react";
import { CircleAlert, Save } from "lucide-react";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import { IoChevronBackOutline } from "react-icons/io5";
import { siteLocationService } from "@/services/siteLocation.service";
import type { HRLocation } from "@/pages/HR/Management/WorkPlaceLocation/WorkPlaceLocation";
import styles from "./SingleWorkPlaceLocation.module.css";

type Props = {
  area: ManagementArea;
  location?: HRLocation;
  onBack: () => void;
  onSaved: () => Promise<void>;
};

export default function SingleWorkPlaceLocation({ location, onBack, onSaved, area }: Props) {
  const [name, setName] = useState(location?.name ?? "");
  const [latitude, setLatitude] = useState(location ? String(location.latitude) : "");
  const [longitude, setLongitude] = useState(location ? String(location.longitude) : "");
  const [radius, setRadius] = useState(location ? String(location.radius_meter) : "100");
  const [grace, setGrace] = useState(location ? String(location.grace_meter) : "0");
  const [remark, setRemark] = useState(location?.remark ?? location?.location_detail ?? "");
  const [active, setActive] = useState(location?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [showWorkplaceMap, setShowWorkplaceMap] = useState(false);
  const [error, setError] = useState("");
  const hasRemark = remark.trim().length > 0;

  useEffect(() => { window.scrollTo(0, 0); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!hasRemark) {
      setError("กรุณาระบุหมายเหตุก่อนบันทึกสถานที่");
      return;
    }
    const payload = {
      location_name: name.trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      radius_meter: Number(radius),
      grace_meter: Number(grace),
      remark: remark.trim(),
      is_active: active,
    };
    if (!payload.location_name || !Number.isFinite(payload.latitude) || !Number.isFinite(payload.longitude) ||
      Math.abs(payload.latitude) > 90 || Math.abs(payload.longitude) > 180 ||
      !Number.isInteger(payload.radius_meter) || payload.radius_meter < 0 || payload.radius_meter > 32767 ||
      !Number.isInteger(payload.grace_meter) || payload.grace_meter < 0 || payload.grace_meter > 32767) {
      setError("กรุณาตรวจสอบข้อมูลสถานที่และพิกัดก่อนบันทึก");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (location) await siteLocationService.updateSiteLocation(location.id, payload, area);
      else await siteLocationService.createSiteLocation(payload, area);
      await onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "บันทึกสถานที่ไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  }

  return <section className={styles.page} aria-label={location ? "แก้ไขสถานที่" : "เพิ่มสถานที่ใหม่"}>
    <div className={styles.heading}>
      <button type="button" className={styles.back} onClick={onBack} disabled={busy} aria-label="กลับไปรายการสถานที่" title="กลับไปรายการสถานที่">
        <IoChevronBackOutline size={26} aria-hidden="true" />
      </button>
      <div className={styles.headingText}>
        <h1>{location ? "แก้ไขสถานที่" : "เพิ่มสถานที่ใหม่"}</h1>
        <p>{location ? `รหัส ${location.location_code ?? `#${location.id}`} · ${location.name}` : "สร้างสถานที่ลงเวลา (ระบบสร้างรหัส SL อัตโนมัติเมื่อบันทึก)"}</p>
      </div>
    </div>
    <form className={styles.form} onSubmit={event => void save(event)}>
      {error && <DismissibleNotice className={styles.error} role="alert" message={error}>{error}</DismissibleNotice>}
      <div className={styles.formSection}>
        <div className={styles.sectionHeading}><h2>ข้อมูลสถานที่</h2><p title="ชื่อที่พนักงานจะเห็นในรายการสถานที่">(ชื่อที่พนักงานจะเห็นในรายการสถานที่)</p></div>
        <div className={styles.fields}>
          <label className={styles.wide}><span>ชื่อสถานที่ <span className={styles.required}>*</span></span><input required maxLength={150} value={name} onChange={event => setName(event.target.value)} disabled={busy} placeholder="เช่น สำนักงานใหญ่" /></label>
        </div>
      </div>
      <div className={`${styles.formSection} ${styles.coordinatesSection}`}>
        <div className={styles.sectionHeading}><h2>พิกัดและพื้นที่ลงเวลา</h2><p title="กำหนดจุดกึ่งกลางและระยะที่อนุญาตให้ลงเวลา">(กำหนดจุดกึ่งกลางและระยะที่อนุญาตให้ลงเวลา)</p></div>
        <div className={styles.fields}>
          <label><span>ละติจูด <span className={styles.required}>*</span></span><input required type="number" inputMode="decimal" step="any" min="-90" max="90" value={latitude} onChange={event => setLatitude(event.target.value)} disabled={busy} placeholder="13.756331" /></label>
          <label><span>ลองจิจูด <span className={styles.required}>*</span></span><input required type="number" inputMode="decimal" step="any" min="-180" max="180" value={longitude} onChange={event => setLongitude(event.target.value)} disabled={busy} placeholder="100.501762" /></label>
          <label><span>รัศมีที่อนุญาต (เมตร) <span className={styles.required}>*</span></span><input required type="number" inputMode="numeric" step="1" min="0" max="32767" value={radius} onChange={event => setRadius(event.target.value)} disabled={busy} /></label>
          <label><span>ระยะผ่อนผัน (เมตร) <span className={styles.required}>*</span></span><input required type="number" inputMode="numeric" step="1" min="0" max="32767" value={grace} onChange={event => setGrace(event.target.value)} disabled={busy} /></label>
          <div className={`${styles.wide} ${styles.mapWrapper}`}>
            <MapEditor
              latitude={latitude}
              longitude={longitude}
              radiusMeter={radius}
              graceMeter={grace}
              height={250}
              statusColor="#1e5079"
              disabled={busy}
              onCoordinatesChange={({ latitude: nextLatitude, longitude: nextLongitude }) => {
                setLatitude(nextLatitude.toFixed(6));
                setLongitude(nextLongitude.toFixed(6));
              }}
            />
          </div>

          <div className={styles.workplaceMapAction}>
            
          </div>
        </div>
      </div>
      <div className={styles.formSection}>
        <div className={styles.sectionHeading}><h2>หมายเหตุและสถานะ</h2><p title="บันทึกข้อความประกอบและกำหนดการใช้งาน">(บันทึกข้อความประกอบและกำหนดการใช้งาน)</p></div>
        <div className={styles.fields}>
          <label className={styles.wide}><span>หมายเหตุ <span className={styles.required}>*</span></span><textarea required maxLength={255} rows={3} value={remark} onChange={event => setRemark(event.target.value)} disabled={busy} placeholder="รายละเอียดเพิ่มเติมเกี่ยวกับสถานที่" aria-describedby="workplace-remark-hint" /><small id="workplace-remark-hint" style={{display:"flex",alignItems:"center",gap:6,color:hasRemark?"#64748b":"#b45309",fontSize:"12px",fontWeight:400}}><CircleAlert size={14} aria-hidden="true" />{hasRemark ? "กรุณาระบุรายละเอียดสถานที่ให้ชัดเจน" : "กรุณาระบุหมายเหตุก่อนบันทึกสถานที่"}</small></label>
          <div className={styles.statusToggle}>
            {location?.is_assigned && <small style={{color:"#b45309"}}>สถานที่นี้ถูกกำหนดสิทธิ์อยู่ จึงไม่สามารถเปลี่ยนสถานะได้</small>}
            <span className={styles.statusTitle}>สถานะ</span>
            <div className={styles.statusRow}>
            <ActiveToggleButton
              checked={active}
              onChange={setActive}
              onLabel="เปิดใช้งาน"
              offLabel="ปิดใช้งาน"
              ariaLabel="สถานะการใช้งานสถานที่"
              disabled={busy || Boolean(location?.is_assigned)}
              size="small"
                          showLabel={false}
            />
              <span className={`${styles.statusValue} ${active ? styles.statusActive : styles.statusInactive}`}>{active ? "(ใช้งาน)" : "(ไม่ใช้งาน)"}</span>
            </div>
          </div>
        </div>
      </div>
      <p className={styles.hint}><CircleAlert size={18} aria-hidden="true" /><span>การเปลี่ยนพิกัดหรือรัศมีมีผลต่อการอนุญาตลงเวลา กรุณาตรวจสอบก่อนบันทึก</span></p>
      <div className={styles.actions}>
        <button type="button" className={styles.cancel} onClick={onBack} disabled={busy}>ยกเลิก</button>
        <button type="submit" className={styles.save} disabled={busy || !hasRemark}><Save size={17} aria-hidden="true" />{busy ? "กำลังบันทึก..." : "บันทึกสถานที่"}</button>
      </div>
    </form>
    {showWorkplaceMap && (
      <LocationMapModal
        location={{
          location_id: location?.id ?? null,
          location_type: "SPECIFIED",
          location_name: name.trim() || "สถานที่ใหม่",
          latitude: latitude.trim() === "" ? null : Number(latitude),
          longitude: longitude.trim() === "" ? null : Number(longitude),
          radius_meter: radius.trim() === "" ? null : Number(radius),
          grace_meter: grace.trim() === "" ? null : Number(grace),
          location_detail: remark.trim() || null,
          allowed_actions: [],
        }}
        onClose={() => setShowWorkplaceMap(false)}
      />
    )}
  </section>;
}
