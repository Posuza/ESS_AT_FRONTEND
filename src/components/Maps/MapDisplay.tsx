import { useRef, useState } from "react";
import { CROP, MAX_ZOOM, MIN_ZOOM, project, resolveMapColor, unproject, type Point } from "./mapGeometry";
import styles from "./MapDisplay.module.css";

type Props = {
  latitude: string | number;
  longitude: string | number;
  radiusMeter?: string | number;
  graceMeter?: string | number;
  statusColor?: string;
  height?: number;
  compact?: boolean;
  recordedPoint?: { lat: number; lng: number } | null;
  showSitePin?: boolean;
};

function initialView(lat: number, lng: number, recordedPoint?: { lat: number; lng: number } | null) {
  if (!recordedPoint) return { zoom: 17, center: { lat, lng } };
  for (let zoom = 17; zoom >= 3; zoom -= 1) {
    const site = project(lat, lng, zoom);
    const recorded = project(recordedPoint.lat, recordedPoint.lng, zoom);
    if (Math.abs(site.x - recorded.x) <= 110 && Math.abs(site.y - recorded.y) <= 95) {
      return { zoom, center: unproject((site.x + recorded.x) / 2, (site.y + recorded.y) / 2, zoom) };
    }
  }
  return { zoom: 3, center: { lat, lng } };
}

export default function MapDisplay({
  latitude, longitude, radiusMeter = 100, graceMeter = 0,
  statusColor = "Green", height = 380, compact = false,
  recordedPoint = null, showSitePin = true,
}: Props) {
  const latText = String(latitude).trim();
  const lngText = String(longitude).trim();
  const lat = Number(latText);
  const lng = Number(lngText);
  const valid = latText !== "" && lngText !== "" &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat) <= 85 && Math.abs(lng) <= 180;
  const view = initialView(lat, lng, recordedPoint);
  const minZoom = recordedPoint ? 3 : MIN_ZOOM;
  const [zoom, setZoom] = useState(view.zoom);
  const [satellite, setSatellite] = useState(true);
  const inputKey = `${latText},${lngText},${recordedPoint?.lat ?? ""},${recordedPoint?.lng ?? ""}`;
  const [centerState, setCenter] = useState({ inputKey, ...view.center });
  if (centerState.inputKey !== inputKey) setCenter({ inputKey, ...view.center });
  const center = centerState.inputKey === inputKey ? centerState : { inputKey, ...view.center };
  const [delta, setDelta] = useState<Point>({ x: 0, y: 0 });
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const wheelAt = useRef(0);

  if (!valid) return <div className={styles.placeholder}>ไม่มีพิกัดสถานที่ที่แสดงบนแผนที่ได้</div>;

  const radius = Math.max(0, Number(radiusMeter) || 0);
  const grace = Math.max(0, Number(graceMeter) || 0);
  const metersPerPx = 156543.03392 * Math.cos(lat * Math.PI / 180) / 2 ** zoom;
  const radiusPx = metersPerPx > 0 ? radius / metersPerPx : 0;
  const gracePx = metersPerPx > 0 ? (radius + grace) / metersPerPx : 0;
  const site = project(lat, lng, zoom);
  const saved = recordedPoint ? project(recordedPoint.lat, recordedPoint.lng, zoom) : null;
  const mapCenter = project(center.lat, center.lng, zoom);
  const dx = site.x - mapCenter.x + delta.x;
  const dy = site.y - mapCenter.y + delta.y;
  const savedX = saved ? saved.x - mapCenter.x + delta.x : 0;
  const savedY = saved ? saved.y - mapCenter.y + delta.y : 0;
  const embedCenter = unproject(mapCenter.x, mapCenter.y - CROP / 2, zoom);
  const url = `https://maps.google.com/maps?ll=${embedCenter.lat.toFixed(7)},${embedCenter.lng.toFixed(7)}&z=${zoom}&t=${satellite ? "k" : "m"}&output=embed`;
  const color = resolveMapColor(statusColor);

  function finish(event: React.PointerEvent<HTMLDivElement>) {
    const point = start.current;
    if (!point || point.id !== event.pointerId) return;
    start.current = null;
    const changeX = event.clientX - point.x;
    const changeY = event.clientY - point.y;
    setDelta({ x: 0, y: 0 });
    if (Math.abs(changeX) + Math.abs(changeY) < 5) return;
    setCenter(old => {
      const projected = project(old.lat, old.lng, zoom);
      return { ...unproject(projected.x - changeX, projected.y - changeY, zoom), inputKey };
    });
  }

  return <div className={`${styles.mapDisplay} ${compact ? styles.compact : ""}`} style={{ height }}>
    <div className={styles.viewport}
      onWheel={event => {
        event.preventDefault();
        if (Date.now() - wheelAt.current < 240) return;
        wheelAt.current = Date.now();
        setZoom(value => Math.max(minZoom, Math.min(MAX_ZOOM, value + (event.deltaY < 0 ? 1 : -1))));
      }}
      onPointerDown={event => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if ((event.target as HTMLElement).closest("button")) return;
        start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        const point = start.current;
        if (point?.id === event.pointerId) setDelta({ x: event.clientX - point.x, y: event.clientY - point.y });
      }}
      onPointerUp={finish}
      onPointerCancel={() => { start.current = null; setDelta({ x: 0, y: 0 }); }}
      aria-label="แผนที่แสดงสถานที่และรัศมี ลากเพื่อเลื่อนแผนที่"
    >
      <iframe key={url} className={styles.mapFrame}
        style={{ top: -CROP, height: `calc(100% + ${CROP}px)`, transform: `translate(${delta.x}px, ${delta.y}px)` }}
        src={url} title="แผนที่สถานที่ลงเวลา" loading="lazy"
        referrerPolicy="no-referrer-when-downgrade" tabIndex={-1} />
      <svg className={styles.overlay} aria-hidden="true">
        {showSitePin && grace > 0 && <circle cx="50%" cy="50%" r={gracePx}
          style={{ transform: `translate(${dx}px,${dy}px)` }}
          fill={color} fillOpacity="0.22" stroke={color} strokeOpacity="0.55"
          strokeWidth="1.5" strokeDasharray="6 6" />}
        {showSitePin && radius > 0 && <circle cx="50%" cy="50%" r={radiusPx}
          style={{ transform: `translate(${dx}px,${dy}px)` }}
          fill={color} fillOpacity="0.4" stroke="none" />}
        {showSitePin && <svg x="50%" y="50%" width="24" height="33" overflow="visible"
          style={{ transform: `translate(${dx - 12}px,${dy - 33}px)` }}>
          <path d="M12 0C5.38 0 0 5.38 0 12c0 8 12 21 12 21s12-13 12-21C24 5.38 18.62 0 12 0Z"
            fill={color} stroke="white" strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill="white" />
        </svg>}
        {saved && <circle cx="50%" cy="50%" r="5.5"
          style={{ transform: `translate(${savedX}px,${savedY}px)` }}
          fill="#b42318" stroke="#fff" strokeWidth="1.5" />}
      </svg>
      <div className={styles.zoomControls}>
        <button type="button" onClick={() => setZoom(value => Math.min(MAX_ZOOM, value + 1))}
          disabled={zoom >= MAX_ZOOM} aria-label="ซูมเข้า">+</button>
        <button type="button" onClick={() => setZoom(value => Math.max(minZoom, value - 1))}
          disabled={zoom <= minZoom} aria-label="ซูมออก">−</button>
      </div>
      <button className={styles.satelliteToggle} type="button" aria-pressed={satellite}
        aria-label={satellite ? "แผนที่ปกติ" : "ภาพดาวเทียม"}
        title="สลับแผนที่และดาวเทียม" onClick={() => setSatellite(value => !value)} />
    </div>
  </div>;
}
