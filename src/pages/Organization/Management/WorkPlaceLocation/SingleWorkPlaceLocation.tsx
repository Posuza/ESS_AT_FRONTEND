import MapEditor from "@/components/Maps/MapEditor";

const statusColorMap: Record<string, string> = {
  Green: "#16a34a",
  Yellow: "#eab308",
  Orange: "#f97316",
  Red: "#dc2626",
};

import ActiveToggleButton from "@/components/ActiveToggleButton/ActiveToggleButton";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Plus, CircleAlert, Save, Check, X, ChevronDown } from "lucide-react";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import { IoChevronBackOutline } from "react-icons/io5";
import { siteLocationService } from "@/services/siteLocation.service";
import type { HRLocation } from "@/pages/HR/Management/WorkPlaceLocation/WorkPlaceLocation";
import styles from "./SingleWorkPlaceLocation.module.css";

type Props = {
  location?: HRLocation;
  onBack: () => void;
  onSaved: () => Promise<void>;
};

export default function SingleWorkPlaceLocation({ location, onBack, onSaved }: Props) {
  const initialStatus = location?.radius_status || "Green";
  const [name, setName] = useState(location?.name ?? "");
  const [latitude, setLatitude] = useState(location ? String(location.latitude) : "");
  const [longitude, setLongitude] = useState(location ? String(location.longitude) : "");
  const [radius, setRadius] = useState(location ? String(location.radius_meter) : "100");
  const [grace, setGrace] = useState(location ? String(location.grace_meter) : "0");
  const [remark, setRemark] = useState(location?.remark ?? location?.location_detail ?? "");
  const [remarkStatus, setRemarkStatus] = useState(initialStatus);
  const [statusColor, setStatusColor] = useState(
    location?.radius_status_color ?? statusColorMap[initialStatus] ?? "#94a3b8"
  );
  const [addingStatus, setAddingStatus] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statusMenuRef = useRef<HTMLDivElement>(null);

  const [newStatus, setNewStatus] = useState("");
  const [newStatusColor, setNewStatusColor] = useState("#4f46e5");
  const [customStatuses, setCustomStatuses] = useState<string[]>([]);
  const [customStatusColors, setCustomStatusColors] = useState<Record<string, string>>({});
  const statusChoices = Array.from(new Set([
    "Green", "Yellow", "Orange", "Red",
    ...customStatuses,
    ...(remarkStatus ? [remarkStatus] : [])
  ]));
  const colorForStatus = (option: string) =>
    customStatusColors[option] ??
    (option === location?.radius_status ? location?.radius_status_color : null) ??
    statusColorMap[option] ?? "#94a3b8";

  const [active, setActive] = useState(location?.is_active ?? true);
  const [busy, setBusy] = useState(false);
  const [showWorkplaceMap, setShowWorkplaceMap] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => { window.scrollTo(0, 0); }, []);

  useEffect(() => {
    function closeStatusMenu(event: PointerEvent) {
      if (
        statusMenuRef.current &&
        !statusMenuRef.current.contains(event.target as Node)
      ) {
        setStatusMenuOpen(false);
      }
    }

    function closeStatusMenuOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setStatusMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeStatusMenu);
    document.addEventListener("keydown", closeStatusMenuOnEscape);

    return () => {
      document.removeEventListener("pointerdown", closeStatusMenu);
      document.removeEventListener("keydown", closeStatusMenuOnEscape);
    };
  }, []);


  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const payload = {
      location_name: name.trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
      radius_meter: Number(radius),
      grace_meter: Number(grace),
      remark: remark.trim() || null,
      radius_status: remarkStatus.trim() || null,
      radius_status_color: remarkStatus.trim() ? statusColor : null,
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
      if (location) await siteLocationService.updateSiteLocation(location.id, payload);
      else await siteLocationService.createSiteLocation(payload);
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
        <p>{location ? `รหัส #${location.id} · ${location.name}` : "สร้างสถานที่ลงเวลาพร้อมกำหนดพิกัดและรัศมี"}</p>
      </div>
    </div>
    <form className={styles.form} onSubmit={event => void save(event)}>
      {error && <p className={styles.error} role="alert">{error}</p>}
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
          <div className={styles.remarkStatusField}>
            <span className={styles.remarkStatusLabel}>
              สถานะรัศมี
            </span>

            
            {!addingStatus && (
              <div
                className={styles.remarkStatusControls}
                ref={statusMenuRef}
              >
                <button
                  type="button"
                  className={styles.colorSelectTrigger}
                  onClick={() => setStatusMenuOpen(open => !open)}
                  disabled={busy}
                  aria-label="เลือกสถานะรัศมี"
                  aria-expanded={statusMenuOpen}
                  aria-haspopup="listbox"
                >
                  <span className={styles.colorSelectValue}>
                    {remarkStatus && (
                      <span className={styles.colorChoiceColor}>
                        <span className={styles.colorSwatch} style={{ backgroundColor: statusColor }} />
                        <span className={styles.colorChoiceHex}>{statusColor.toUpperCase()}</span>
                      </span>
                    )}
                    <span className={styles.colorChoiceName}>
                      {remarkStatus}
                    </span>
                  </span>
                  <span className={styles.colorChevron}>
                    <ChevronDown
                      size={18}
                      aria-hidden="true"
                      style={{
                        transform: statusMenuOpen
                          ? "rotate(180deg)"
                          : "rotate(0deg)",
                        transition: "transform 150ms ease"
                      }}
                    />
                  </span>
                </button>

                {statusMenuOpen && (
                  <div
                    className={styles.colorSelectMenu}
                    role="listbox"
                    aria-label="สถานะรัศมี"
                  >
                    {statusChoices.map(option => (
                      <button
                        key={option}
                        type="button"
                        role="option"
                        aria-selected={remarkStatus === option}
                        className={styles.colorSelectOption}
                        onClick={() => {
                          setRemarkStatus(option);
                          setStatusColor(colorForStatus(option));
                          setStatusMenuOpen(false);
                        }}
                      >
                        <span className={styles.colorOptionColor}>
                          <span className={styles.colorSwatch} style={{ backgroundColor: colorForStatus(option) }} />
                          <span className={styles.colorChoiceHex}>{colorForStatus(option).toUpperCase()}</span>
                        </span>
                        <span className={styles.colorOptionText}>
                          {option}
                        </span>
                        {remarkStatus === option && (
                          <Check size={16} aria-hidden="true" />
                        )}
                      </button>
                    ))}

                    <div className={styles.colorMenuDivider} />

                    <button
                      type="button"
                      className={styles.colorSelectOption}
                      onClick={() => {
                        setStatusMenuOpen(false);
                        setAddingStatus(true);
                        setNewStatus("");
                        setNewStatusColor("#4f46e5");
                      }}
                    >
                      <Plus className={styles.colorAddIcon} size={18} aria-hidden="true" focusable="false" />
                      <span>เพิ่มสถานะใหม่</span>
                    </button>
                  </div>
                )}
              </div>
            )}


            {addingStatus && (
              <div className={styles.statusEditor}>
                <div className={styles.statusEntry}>
                  <label className={styles.statusColorPicker}>
                    <input type="color" value={newStatusColor} onChange={event => setNewStatusColor(event.target.value)} disabled={busy} aria-label="สีสถานะใหม่" />
                    <span>{newStatusColor.toUpperCase()}</span>
                  </label>
                  <input
                    type="text"
                    maxLength={255}
                    value={newStatus}
                    onChange={event => setNewStatus(event.target.value)}
                    placeholder="พิมพ์สถานะใหม่"
                    disabled={busy}
                    aria-label="ชื่อสถานะใหม่"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !newStatus.trim()}
                  onClick={() => {
                    const value = newStatus.trim();
                    if (!value) return;
                    setCustomStatuses(previous =>
                      previous.includes(value) ? previous : [...previous, value]
                    );
                    setCustomStatusColors(previous => ({ ...previous, [value]: newStatusColor }));
                    setRemarkStatus(value);
                    setStatusColor(newStatusColor);
                    setNewStatus("");
                    setAddingStatus(false);
                  }}
                 aria-label="เพิ่มสถานะ" title="เพิ่มสถานะ"><Check size={16} aria-hidden="true" /></button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setAddingStatus(false);
                    setNewStatus("");
                  }}
                 aria-label="ยกเลิก" title="ยกเลิก"><X size={16} aria-hidden="true" /></button>
              </div>
            )}
          </div>

          <div className={`${styles.wide} ${styles.mapWrapper}`}>
            <MapEditor
              latitude={latitude}
              longitude={longitude}
              radiusMeter={radius}
              graceMeter={grace}
              height={250}
              statusColor={remarkStatus ? statusColor : "#1e5079"}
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
          <label className={styles.wide}><span>หมายเหตุ <span className={styles.optional}>(ไม่บังคับ)</span></span><textarea maxLength={255} rows={3} value={remark} onChange={event => setRemark(event.target.value)} disabled={busy} placeholder="รายละเอียดเพิ่มเติมเกี่ยวกับสถานที่" /></label>
          <div className={styles.statusToggle}>
            <span className={styles.statusTitle}>สถานะ</span>
            <div className={styles.statusRow}>
            <ActiveToggleButton
              checked={active}
              onChange={setActive}
              onLabel="เปิดใช้งาน"
              offLabel="ปิดใช้งาน"
              ariaLabel="สถานะการใช้งานสถานที่"
              disabled={busy}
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
        <button type="submit" className={styles.save} disabled={busy}><Save size={17} aria-hidden="true" />{busy ? "กำลังบันทึก..." : "บันทึกสถานที่"}</button>
      </div>
    </form>
    {showWorkplaceMap && (
      <LocationMapModal
        location={{
          location_id: location?.id ?? null,
          location_type: "REGISTERED",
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
