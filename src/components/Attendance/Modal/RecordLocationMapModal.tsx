import { useRef, useState } from "react";
import { X } from "lucide-react";

import type { AttendanceAllowedLocation } from "@/types/users/attendance";

import styles from "./RecordLocationMapModal.module.css";

const MIN_ZOOM = 3;
const MAX_ZOOM = 21;
const DEFAULT_ZOOM = 17;
const EMBED_TOP_CROP_PX = 104;

// This is a visual approximation over an embedded Google map, not a
// Google Maps geographical overlay. It remains centered only because all
// interaction with the iframe is disabled and our controls own its zoom.
function metersToPixels(meters: number, latitude: number, zoom: number): number {
  const metersPerPixel =
    156543.03392 * Math.cos((latitude * Math.PI) / 180) / 2 ** zoom;
  return metersPerPixel > 0 ? meters / metersPerPixel : 0;
}

// Web Mercator projection used to keep the office radius aligned while panning.
const TILE_SIZE = 256;
function project(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const sin = Math.sin(lat * Math.PI / 180);
  return {
    x: (lng + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}
function unproject(x: number, y: number, zoom: number) {
  const scale = TILE_SIZE * 2 ** zoom;
  const lng = x / scale * 360 - 180;
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI;
  return { lat: latitude, lng: ((lng + 540) % 360) - 180 };
}

type Point = { x: number; y: number };
type Coordinates = { lat: number; lng: number };

function distanceMeters(a: Coordinates, b: Coordinates): number {
  const toRadians = Math.PI / 180;
  const latitudeChange = (b.lat - a.lat) * toRadians;
  const longitudeChange = (b.lng - a.lng) * toRadians;
  const haversine = Math.sin(latitudeChange / 2) ** 2 +
    Math.cos(a.lat * toRadians) * Math.cos(b.lat * toRadians) *
    Math.sin(longitudeChange / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

function validCoordinates(value: Coordinates | null): value is Coordinates {
  return value !== null && Number.isFinite(value.lat) && Number.isFinite(value.lng) &&
    Math.abs(value.lat) <= 85 && Math.abs(value.lng) <= 180;
}

function initialMapView(office: Coordinates | null, recorded: Coordinates | null) {
  if (office && recorded) {
    for (let zoom = DEFAULT_ZOOM; zoom >= MIN_ZOOM; zoom -= 1) {
      const officePoint = project(office.lat, office.lng, zoom);
      const recordPoint = project(recorded.lat, recorded.lng, zoom);
      if (Math.abs(officePoint.x - recordPoint.x) <= 170 && Math.abs(officePoint.y - recordPoint.y) <= 130) {
        return { zoom, center: unproject((officePoint.x + recordPoint.x) / 2, (officePoint.y + recordPoint.y) / 2, zoom) };
      }
    }
    const officePoint = project(office.lat, office.lng, MIN_ZOOM);
    const recordPoint = project(recorded.lat, recorded.lng, MIN_ZOOM);
    return { zoom: MIN_ZOOM, center: unproject((officePoint.x + recordPoint.x) / 2, (officePoint.y + recordPoint.y) / 2, MIN_ZOOM) };
  }
  return { zoom: DEFAULT_ZOOM, center: office ?? recorded ?? { lat: 0, lng: 0 } };
}

function GoogleRadiusPreview({ location, recordedPosition, kind }: {
  location: AttendanceAllowedLocation;
  recordedPosition: Coordinates | null;
  kind: "checkin" | "checkout";
}) {
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const validOffice = location.latitude !== null && location.longitude !== null &&
    Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 85 && Math.abs(longitude) <= 180;
  const recordPoint = validCoordinates(recordedPosition) ? recordedPosition : null;
  const office = validOffice ? { lat: latitude, lng: longitude } : null;
  const initialView = initialMapView(office, recordPoint);
  const radiusMeters = validOffice ? Math.max(0, Number(location.radius_meter ?? 0) || 0) : 0;
  const [zoom, setZoom] = useState(initialView.zoom);
  const [satelliteView, setSatelliteView] = useState(false);
  const lastWheelZoomRef = useRef(0);
  const [center, setCenter] = useState(initialView.center);
  const [dragDelta, setDragDelta] = useState<Point>({ x: 0, y: 0 });
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const pointersRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  if (!validOffice && !recordPoint) return <div className={styles.noMap}>ไม่มีพิกัดหน่วยงานหรือพิกัดลงเวลาที่บันทึกไว้</div>;

  const sitePoint = validOffice ? project(latitude, longitude, zoom) : null;
  const centerPoint = project(center.lat, center.lng, zoom);
  const officeX = sitePoint ? sitePoint.x - centerPoint.x + dragDelta.x : 0;
  const officeY = sitePoint ? sitePoint.y - centerPoint.y + dragDelta.y : 0;
  const savedPoint = recordPoint ? project(recordPoint.lat, recordPoint.lng, zoom) : null;
  const savedX = savedPoint ? savedPoint.x - centerPoint.x + dragDelta.x : 0;
  const savedY = savedPoint ? savedPoint.y - centerPoint.y + dragDelta.y : 0;
  const distanceToSite = recordPoint && validOffice
    ? distanceMeters(recordPoint, { lat: latitude, lng: longitude })
    : null;
  const isOutsideRadius = distanceToSite !== null && distanceToSite > radiusMeters;
  const savedDotColor = "#a16207";
  const radiusPixels = validOffice ? metersToPixels(radiusMeters, latitude, zoom) : 0;
  // No `q` marker: Google would move its marker to the center of every pan.
  // The site pin and circle are instead anchored to the fixed site coordinates.
  // The embed draws its own "Open in Maps" control at the top. Move that
  // portion outside the viewport and compensate for the shifted map center.
  const embedCenter = unproject(centerPoint.x, centerPoint.y - EMBED_TOP_CROP_PX / 2, zoom);
  const mapUrl = `https://maps.google.com/maps?ll=${embedCenter.lat.toFixed(7)},${embedCenter.lng.toFixed(7)}&z=${zoom}&t=${satelliteView ? "k" : "m"}&output=embed`;

  function changeZoom(direction: number) {
    setZoom((current) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, current + direction)));
  }
  function finishDrag(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragRef.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    dragRef.current = null;
    setDragDelta({ x: 0, y: 0 });
    if (Math.abs(dx) + Math.abs(dy) < 3) return;
    setCenter((current) => {
      const currentPoint = project(current.lat, current.lng, zoom);
      return unproject(currentPoint.x - dx, currentPoint.y - dy, zoom);
    });
  }

  return (
    <>
      <div
        ref={viewportRef}
        className={styles.mapViewport}
        onWheel={(event) => {
          event.preventDefault();
          // Limit wheel zoom to one level per gesture interval, so it feels less sensitive.
          const now = Date.now();
          if (now - lastWheelZoomRef.current < 240 || Math.abs(event.deltaY) < 2) return;
          lastWheelZoomRef.current = now;
          changeZoom(event.deltaY < 0 ? 1 : -1);
        }}
        onPointerDown={(event) => {
          if (event.button !== 0 && event.pointerType === "mouse") return;
          if ((event.target as HTMLElement).closest("button")) return;
          const pointers = pointersRef.current;
          if (pointers.size >= 2) return;
          pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          event.currentTarget.setPointerCapture(event.pointerId);
          if (pointers.size === 1) {
            dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
            return;
          }

          // Finish any one-finger pan before the two-finger pinch begins.
          const dragStart = dragRef.current;
          const first = dragStart && pointers.get(dragStart.pointerId);
          if (dragStart && first) {
            const dx = first.x - dragStart.x;
            const dy = first.y - dragStart.y;
            if (Math.abs(dx) + Math.abs(dy) >= 3) {
              setCenter((current) => {
                const point = project(current.lat, current.lng, zoom);
                return unproject(point.x - dx, point.y - dy, zoom);
              });
            }
          }
          dragRef.current = null;
          setDragDelta({ x: 0, y: 0 });
          const [a, b] = Array.from(pointers.values());
          pinchRef.current = { distance: Math.max(8, Math.hypot(a.x - b.x, a.y - b.y)), zoom };
        }}
        onPointerMove={(event) => {
          const pointers = pointersRef.current;
          if (!pointers.has(event.pointerId)) return;
          pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          const pinch = pinchRef.current;
          if (pinch && pointers.size === 2 && pinch.distance > 0) {
            const [a, b] = Array.from(pointers.values());
            const distance = Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
            const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM,
              Math.round(pinch.zoom + Math.log2(distance / pinch.distance))));
            setZoom(nextZoom);
            return;
          }
          const start = dragRef.current;
          if (start?.pointerId !== event.pointerId) return;
          setDragDelta({ x: event.clientX - start.x, y: event.clientY - start.y });
        }}
        onPointerUp={(event) => {
          const pointers = pointersRef.current;
          if (!pointers.delete(event.pointerId)) return;
          if (pinchRef.current) {
            pinchRef.current = null;
            const remaining = Array.from(pointers.entries())[0];
            dragRef.current = remaining
              ? { pointerId: remaining[0], x: remaining[1].x, y: remaining[1].y }
              : null;
            setDragDelta({ x: 0, y: 0 });
            return;
          }
          finishDrag(event);
        }}
        onPointerCancel={(event) => {
          const pointers = pointersRef.current;
          pointers.delete(event.pointerId);
          pinchRef.current = null;
          const remaining = Array.from(pointers.entries())[0];
          dragRef.current = remaining
            ? { pointerId: remaining[0], x: remaining[1].x, y: remaining[1].y }
            : null;
          setDragDelta({ x: 0, y: 0 });
        }}
        aria-label={`Google Maps แสดงจุดลงเวลา${kind === "checkin" ? "เข้า" : "ออก"}${validOffice ? ` พร้อมรัศมีหน่วยงาน ${radiusMeters} เมตร` : ""} ลากเพื่อเลื่อนแผนที่หรือใช้สองนิ้วเพื่อซูม`}
      >
        <iframe
          key={mapUrl}
          className={styles.mapFrame}
          style={{
            top: -EMBED_TOP_CROP_PX,
            height: `calc(100% + ${EMBED_TOP_CROP_PX}px)`,
            transform: `translate(${dragDelta.x}px, ${dragDelta.y}px)`,
          }}
          src={mapUrl}
          title={`Google Maps ${location.location_name}`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          tabIndex={-1}
        />
        {validOffice && radiusMeters > 0 && (
          <div
            className={styles.officeRadius}
            style={{
              left: `calc(50% + ${officeX}px)`,
              top: `calc(50% + ${officeY}px)`,
              width: radiusPixels * 2,
              height: radiusPixels * 2,
            }}
            aria-hidden="true"
          />
        )}
        {validOffice && (
          <svg
            className={styles.officePin}
            style={{ left: `calc(50% + ${officeX}px)`, top: `calc(50% + ${officeY}px)` }}
            width="24"
            height="33"
            viewBox="0 0 24 33"
            aria-hidden="true"
          >
            <path d="M12 0C5.38 0 0 5.38 0 12c0 8 12 21 12 21s12-13 12-21C24 5.38 18.62 0 12 0Z" fill="#137a45" stroke="white" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" fill="white" />
          </svg>
        )}
        <svg className={styles.radiusOverlay} aria-hidden="true">
          {savedPoint && (
            <>
              <circle cx="50%" cy="50%" r="5" style={{ transform: `translate(${savedX}px, ${savedY}px)` }} fill={savedDotColor} stroke="white" strokeWidth="2" />
            </>
          )}
        </svg>
        <div className={styles.zoomControls} aria-label="ปรับระดับการซูม">
          <button type="button" onClick={() => changeZoom(1)} disabled={zoom >= MAX_ZOOM} aria-label="ซูมเข้า">+</button>
          <button type="button" onClick={() => changeZoom(-1)} disabled={zoom <= MIN_ZOOM} aria-label="ซูมออก">−</button>
        </div>
        <button
          className={styles.satelliteToggle}
          type="button"
          aria-pressed={satelliteView}
          aria-label={satelliteView ? "กลับไปแผนที่ปกติ" : "แสดงภาพดาวเทียม"}
          title={satelliteView ? "กลับไปแผนที่ปกติ" : "แสดงภาพดาวเทียม"}
          onClick={() => setSatelliteView((current) => !current)}
        />
      </div>
      <div className={styles.mapFooter}>
        <div className={`${styles.distanceCard} ${isOutsideRadius ? styles.distanceCardOutside : ""}`}>
          <span>
            <span className={styles.distanceLabel}>ระยะจากจุดลงเวลา{kind === "checkin" ? "เข้า" : "ออก"}ถึงหน่วยงาน -</span>{" "}
            <span className={`${styles.distanceValue} ${isOutsideRadius ? styles.distanceOutside : ""}`}>
              {distanceToSite !== null
                ? <>{Math.round(distanceToSite).toLocaleString("th-TH")}<span className={styles.distanceUnit}>เมตร</span></>
                : recordPoint ? "ไม่มีพิกัดหน่วยงาน" : "ไม่มีพิกัดที่บันทึกไว้"}
            </span>
          </span>
          {distanceToSite !== null && (
            <div className={styles.distanceState}>
              {isOutsideRadius ? "อยู่นอกรัศมีที่กำหนด" : "อยู่ในรัศมีที่กำหนด"}
            </div>
          )}
        </div>
        <a
          className={styles.mapLink}
          href={`https://www.google.com/maps?q=${validOffice ? latitude : recordPoint?.lat},${validOffice ? longitude : recordPoint?.lng}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {validOffice ? "เปิดหน่วยงานใน Google Maps" : "เปิดจุดลงเวลาใน Google Maps"}
        </a>
      </div>
    </>
  );
}

type Props = {
  location: AttendanceAllowedLocation;
  recordedLocationName?: string | null;
  recordedPosition: Coordinates | null;
  kind: "checkin" | "checkout";
  onClose: () => void;
};

export default function RecordLocationMapModal({ location, recordedLocationName, recordedPosition, kind, onClose }: Props) {
  const hasCoordinates = location.latitude !== null && location.longitude !== null &&
    Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude));
  const savedPosition = validCoordinates(recordedPosition) ? recordedPosition : null;
  const punchLabel = kind === "checkin" ? "เข้า" : "ออก";

  return (
    <div className={styles.modalBackdrop} role="presentation" onMouseDown={onClose}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="location-title" onMouseDown={(event) => event.stopPropagation()}>
        <button className={styles.close} type="button" onClick={onClose} aria-label="ปิด"><X /></button>
        <h2 id="location-title" className={styles.title}>ตำแหน่งลงเวลา{punchLabel}</h2>
        <p className={styles.unitName}>{location.location_name}</p>
        <p className={styles.description}>
          {hasCoordinates
            ? `จุดสีเขียวคือหน่วยงาน จุดสีน้ำตาลคือพิกัดที่บันทึกเวลา${punchLabel}`
            : `ไม่มีพิกัดหน่วยงานที่ลงทะเบียน จึงแสดงเฉพาะพิกัดที่บันทึกเวลา${punchLabel}`}
        </p>
        <div className={styles.infoBox}>
          <p><strong>พิกัดหน่วยงาน:</strong> {hasCoordinates ? `${Number(location.latitude).toFixed(6)}, ${Number(location.longitude).toFixed(6)}` : "-"}</p>
          <p><strong>รัศมีที่กำหนด:</strong> {location.radius_meter !== null ? `${location.radius_meter} เมตร` : "-"}</p>
          <p><strong>พิกัดที่บันทึกเวลา{punchLabel}:</strong> {savedPosition ? `${savedPosition.lat.toFixed(6)}, ${savedPosition.lng.toFixed(6)}` : "ไม่มีพิกัดที่บันทึกไว้"}</p>
          {recordedLocationName && recordedLocationName !== location.location_name && (
            <p><strong>สถานที่ที่บันทึก:</strong> {recordedLocationName}</p>
          )}
          {location.location_detail?.trim() && (
            <p><strong>หมายเหตุ:</strong> {location.location_detail.trim()}</p>
          )}
        </div>
        <GoogleRadiusPreview location={location} recordedPosition={savedPosition} kind={kind} />
      </section>
    </div>
  );
}
