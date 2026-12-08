import { locationStatusStyle } from "@/lib/locationStatus";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { X, MapPin } from "lucide-react";

import LocationPopupLoading from "@/components/LoadingLayout/LocationPopupLoading";
import { resolveMapColor } from "@/components/Maps/mapGeometry";
import type { AttendanceAllowedLocation } from "@/types/users/attendance";

import styles from "./LocationMapModal.module.css";

function assignmentMapColor(location: AttendanceAllowedLocation): string {
  return location.assignment_status ? locationStatusStyle(location.assignment_status).color : "#1e5079";
}

function actionLabel(actions: AttendanceAllowedLocation["allowed_actions"]): string {
  if (actions.includes("CHECKIN") && actions.includes("CHECKOUT")) {
    return "เข้าและออกงาน";
  }
  if (!actions.length) return "ไม่อนุญาต";
  return actions.includes("CHECKIN") ? "เข้างาน" : "ออกงาน";
}

const MIN_ZOOM = 12;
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

function locationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === 1) return "ไม่ได้รับอนุญาตให้ใช้ตำแหน่งในเบราว์เซอร์";
  if (error.code === 3) return "ระบุตำแหน่งไม่ทันเวลา กรุณาลองอีกครั้ง";
  return "อุปกรณ์ไม่ส่งตำแหน่ง กรุณาตรวจสอบบริการตำแหน่ง";
}

function GoogleRadiusPreview({ location, children }: { location: AttendanceAllowedLocation; children: ReactNode }) {
  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);
  const valid = location.latitude !== null && location.longitude !== null &&
    Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 85 && Math.abs(longitude) <= 180;
  const radiusMeters = Math.max(0, Number(location.radius_meter ?? 0) || 0);
  const graceMeters = Math.max(0, Number(location.grace_meter ?? 0) || 0);
  const radiusColor = resolveMapColor(assignmentMapColor(location));
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [satelliteView, setSatelliteView] = useState(true);
  const lastWheelZoomRef = useRef(0);
  const [center, setCenter] = useState({ lat: latitude, lng: longitude });
  const [dragDelta, setDragDelta] = useState<Point>({ x: 0, y: 0 });
  const [currentLocation, setCurrentLocation] = useState<Coordinates | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationRetry, setLocationRetry] = useState(0);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const pointersRef = useRef(new Map<number, Point>());
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!valid) return;
    if (!navigator.geolocation) return;
    let active = true;
    let fallbackPending = false;
    let receivedWatchPosition = false;
    const acceptPosition = ({ coords }: GeolocationPosition) => {
      if (!active || !Number.isFinite(coords.latitude) || !Number.isFinite(coords.longitude)) return;
      setCurrentLocation({ lat: coords.latitude, lng: coords.longitude });
      setLocationError(null);
    };
    const requestFallback = () => {
      if (fallbackPending) return;
      fallbackPending = true;
      navigator.geolocation.getCurrentPosition(
        (position) => {
          fallbackPending = false;
          if (!receivedWatchPosition) acceptPosition(position);
        },
        (error) => {
          fallbackPending = false;
          if (active && !receivedWatchPosition) setLocationError(locationErrorMessage(error));
        },
        { enableHighAccuracy: false, maximumAge: 30_000, timeout: 20_000 },
      );
    };
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        receivedWatchPosition = true;
        acceptPosition(position);
      },
      (error) => {
        if (!active) return;
        if (error.code === 1) setLocationError(locationErrorMessage(error));
        else requestFallback();
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 15_000 },
    );
    requestFallback();
    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [valid, locationRetry]);

  const visibleLocationError = locationError ??
    (!navigator.geolocation ? "เบราว์เซอร์นี้ใช้ตำแหน่งไม่ได้ กรุณาเปิดผ่าน HTTPS หรือ localhost" : null);

  if (!valid) return <div className={styles.detailLayout}>
    {children}
    <div className={styles.noMap}>สถานที่นอกระบบ ไม่มีจุดพิกัดตายตัว</div>
  </div>;

  const sitePoint = project(latitude, longitude, zoom);
  const centerPoint = project(center.lat, center.lng, zoom);
  const officeX = sitePoint.x - centerPoint.x + dragDelta.x;
  const officeY = sitePoint.y - centerPoint.y + dragDelta.y;
  const userPoint = currentLocation ? project(currentLocation.lat, currentLocation.lng, zoom) : null;
  const userX = userPoint ? userPoint.x - centerPoint.x + dragDelta.x : 0;
  const userY = userPoint ? userPoint.y - centerPoint.y + dragDelta.y : 0;
  const distanceToSite = currentLocation
    ? distanceMeters(currentLocation, { lat: latitude, lng: longitude })
    : null;
  const isOutsideRadius = distanceToSite !== null && distanceToSite > radiusMeters + graceMeters;
  const isWithinGrace = distanceToSite !== null && distanceToSite > radiusMeters && !isOutsideRadius;
  const userDotColor = isOutsideRadius ? "#dc2626" : "#2563eb";
  const radiusPixels = metersToPixels(radiusMeters, latitude, zoom);
  const gracePixels = metersToPixels(radiusMeters + graceMeters, latitude, zoom);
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
    <div className={styles.detailLayout}>
      {children}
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
        aria-label={`Google Maps พร้อมแสดงรัศมี ${radiusMeters} เมตร ลากเพื่อเลื่อนแผนที่หรือใช้สองนิ้วเพื่อซูม`}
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
        <svg className={styles.radiusOverlay} aria-hidden="true">
          {graceMeters > 0 && (
            <circle cx="50%" cy="50%" style={{ transform: `translate(${officeX}px, ${officeY}px)` }}
              r={gracePixels} fill={radiusColor} fillOpacity="0.22"
              stroke={radiusColor} strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="6 6" />
          )}
          {radiusMeters > 0 && (
            <circle cx="50%" cy="50%" style={{ transform: `translate(${officeX}px, ${officeY}px)` }}
              r={radiusPixels} fill={radiusColor} fillOpacity="0.4" stroke="none" />
          )}
          {/* Anchor the pin tip and radius to the same point on the map. */}
          <svg
            x="50%" y="50%" width="24" height="33" overflow="visible"
            style={{ transform: `translate(${officeX - 12}px, ${officeY - 33}px)` }}
          >
            <path d="M12 0C5.38 0 0 5.38 0 12c0 8 12 21 12 21s12-13 12-21C24 5.38 18.62 0 12 0Z"
              fill={radiusColor} stroke="white" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" fill="white" />
          </svg>
          {userPoint && (
            <>
              <circle className={styles.userLocationPulse} cx="50%" cy="50%" r="4" style={{ transform: `translate(${userX}px, ${userY}px)` }} fill={userDotColor}>
                <animate attributeName="r" values="4;14" dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.45;0" dur="2s" repeatCount="indefinite" />
              </circle>
              <circle cx="50%" cy="50%" r="4" style={{ transform: `translate(${userX}px, ${userY}px)` }} fill={userDotColor} stroke="white" strokeWidth="1" />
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
            <span className={styles.distanceLabel}>ระยะจากตำแหน่งคุณถึงหมุดสถานที่ -</span>{" "}
            <span className={`${styles.distanceValue} ${isOutsideRadius ? styles.distanceOutside : ""}`}>
              {distanceToSite !== null
                ? <>{Math.round(distanceToSite).toLocaleString("th-TH")}<span className={styles.distanceUnit}>เมตร</span></>
                : visibleLocationError ?? "กำลังระบุตำแหน่ง..."}
            </span>
          </span>
          {!currentLocation && locationError && (
            <button type="button" className={styles.locationRetry} onClick={() => { setLocationError(null); setLocationRetry((count) => count + 1); }}>ลองอีกครั้ง</button>
          )}
          {distanceToSite !== null && (
            <div className={styles.distanceState}>
              {isOutsideRadius ? "อยู่นอกรัศมีและระยะผ่อนผัน" : isWithinGrace ? "อยู่ในระยะผ่อนผัน (ลงเวลาได้ตามเงื่อนไข)" : "อยู่ในรัศมีที่กำหนด"}
            </div>
          )}
        </div>
        <a
          className={styles.mapLink}
          href={`https://www.google.com/maps?q=${latitude},${longitude}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          เปิดใน Google Maps
        </a>
      </div>
    </div>
  );
}

type Props = {
  location: AttendanceAllowedLocation;
  onClose: () => void;
  loading?: boolean;
  error?: string;
};

export default function LocationMapModal({ location, onClose, loading = false, error = "" }: Props) {
  const hasCoordinates = location.latitude !== null && location.longitude !== null &&
    Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude));

  return (
    <div className={styles.modalBackdrop} role="presentation" onMouseDown={onClose}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-busy={loading} aria-labelledby="location-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className={styles.modalHeader}>
          <button className={styles.close} type="button" onClick={onClose} aria-label="ปิด"><X /></button>
          <div className={styles.headerTitleRow}>
            <span className={styles.headerIcon} style={location.assignment_status ? {color: assignmentMapColor(location), background: locationStatusStyle(location.assignment_status).background} : undefined}><MapPin size={21} strokeWidth={2.2} aria-hidden="true" /></span>
            <div className={styles.headerText}>
              <h2 id="location-title" className={styles.title}>ข้อมูลหน่วยงาน</h2>
              <p className={styles.description}>(แสดงพิกัด รัศมีที่กำหนด และรายละเอียดสถานที่ของหน่วยงาน)</p>
            </div>
          </div>
        </header>
        <div className={styles.locationNameSection}>
          <h3 className={styles.unitName}>{location.location_name}</h3>{location.assignment_status && <small style={{color:locationStatusStyle(location.assignment_status).color}}>{locationStatusStyle(location.assignment_status).label}</small>}
        </div>
        <div className={styles.modalBody}>
        {loading ? <LocationPopupLoading /> : error ? <p className={styles.error} role="alert">{error}</p> : <>
        <GoogleRadiusPreview key={`${location.location_type}:${location.location_id ?? location.location_name}:${location.latitude}:${location.longitude}`} location={location}>
        <div className={styles.infoBox}>
          <p><strong>พิกัด:</strong> {hasCoordinates ? `${Number(location.latitude).toFixed(6)}, ${Number(location.longitude).toFixed(6)}` : "-"}</p>
          <p><strong>รัศมีที่กำหนด:</strong> {location.radius_meter !== null ? `${location.radius_meter} เมตร` : "-"}</p>
          <p><strong>ระยะผ่อนผัน:</strong> {location.grace_meter !== null ? `${location.grace_meter} เมตร` : "-"}</p>
          {location.location_detail?.trim() && (
            <p><strong>หมายเหตุ:</strong> {location.location_detail.trim()}</p>
          )}
          {location.allowed_actions.length > 0 && <p><strong>ใช้สำหรับ:</strong> {actionLabel(location.allowed_actions)}</p>}
        </div>
        </GoogleRadiusPreview>
        </>}
        </div>
      </section>
    </div>
  );
}
