import { useRef, useState } from "react";
import { TbMapPinCheck, TbMapPinSearch } from "react-icons/tb";
import { CROP, MAX_ZOOM, MIN_ZOOM, project, resolveMapColor, unproject, type Point } from "./mapGeometry";
import styles from "./MapEditor.module.css";

type Props = {
  latitude: string | number;
  longitude: string | number;
  radiusMeter?: string | number;
  graceMeter?: string | number;
  statusColor?: string;
  height?: number;
  disabled?: boolean;
  onCoordinatesChange?: (value: { latitude: number; longitude: number }) => void;
};

const DEFAULT_LATITUDE = 13.756331;
const DEFAULT_LONGITUDE = 100.501762;

export default function MapEditor({
  latitude, longitude, radiusMeter = 100, graceMeter = 0,
  statusColor = "Green", height = 380, disabled = false, onCoordinatesChange,
}: Props) {
  const latText = String(latitude).trim();
  const lngText = String(longitude).trim();
  const lat = Number(latText);
  const lng = Number(lngText);
  const valid = latText !== "" && lngText !== "" &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    Math.abs(lat) <= 85 && Math.abs(lng) <= 180;
  const mapLat = valid ? lat : DEFAULT_LATITUDE;
  const mapLng = valid ? lng : DEFAULT_LONGITUDE;
  const [zoom, setZoom] = useState(17);
  const [satellite, setSatellite] = useState(true);
  const inputKey = `${latText},${lngText}`;
  const [centerState, setCenter] = useState({ inputKey, lat: mapLat, lng: mapLng });
  const [placedPin, setPlacedPin] = useState<{ lat: number; lng: number } | null>(null);
  const pinMatchesInput = placedPin !== null &&
    Math.abs(lat - placedPin.lat) < 0.000001 && Math.abs(lng - placedPin.lng) < 0.000001;
  const center = centerState.inputKey === inputKey
    ? centerState
    : pinMatchesInput
      ? { ...centerState, inputKey }
      : { inputKey, lat: mapLat, lng: mapLng };
  if (centerState.inputKey !== inputKey) setCenter(center);
  const [delta, setDelta] = useState<Point>({ x: 0, y: 0 });
  const [placingPin, setPlacingPin] = useState(!valid);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const wheelAt = useRef(0);

  const radius = Math.max(0, Number(radiusMeter) || 0);
  const grace = Math.max(0, Number(graceMeter) || 0);
  const metersPerPx = 156543.03392 * Math.cos(mapLat * Math.PI / 180) / 2 ** zoom;
  const radiusPx = metersPerPx > 0 ? radius / metersPerPx : 0;
  const gracePx = metersPerPx > 0 ? (radius + grace) / metersPerPx : 0;
  const site = valid ? project(lat, lng, zoom) : null;
  const mapCenter = project(center.lat, center.lng, zoom);
  const dx = site ? site.x - mapCenter.x + delta.x : 0;
  const dy = site ? site.y - mapCenter.y + delta.y : 0;
  const embedCenter = unproject(mapCenter.x, mapCenter.y - CROP / 2, zoom);
  const url = `https://maps.google.com/maps?ll=${embedCenter.lat.toFixed(7)},${embedCenter.lng.toFixed(7)}&z=${zoom}&t=${satellite ? "k" : "m"}&output=embed`;
  const color = resolveMapColor(statusColor);
  const cursorSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="28" viewBox="0 0 24 33"><path d="M12 1C6 1 1 6 1 12c0 8 11 20 11 20s11-12 11-20C23 6 18 1 12 1Z" fill="${color}" stroke="white" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="white"/></svg>`;
  const pinCursor = `url("data:image/svg+xml,${encodeURIComponent(cursorSvg)}") 10 27, crosshair`;

  function finish(event: React.PointerEvent<HTMLDivElement>) {
    const point = start.current;
    if (!point || point.id !== event.pointerId) return;
    start.current = null;
    const changeX = event.clientX - point.x;
    const changeY = event.clientY - point.y;
    setDelta({ x: 0, y: 0 });
    if (Math.abs(changeX) + Math.abs(changeY) < 5) {
      if (placingPin && onCoordinatesChange) {
        const bounds = event.currentTarget.getBoundingClientRect();
        const projected = project(center.lat, center.lng, zoom);
        const clicked = unproject(
          projected.x + event.clientX - bounds.left - bounds.width / 2,
          projected.y + event.clientY - bounds.top - bounds.height / 2,
          zoom,
        );
        setPlacedPin({ lat: clicked.lat, lng: clicked.lng });
        onCoordinatesChange({ latitude: clicked.lat, longitude: clicked.lng });
      }
      return;
    }
    setCenter(old => {
      const projected = project(old.lat, old.lng, zoom);
      return { ...unproject(projected.x - changeX, projected.y - changeY, zoom), inputKey };
    });
  }

  return <div className={styles.mapEditor} style={{ height }}>
    <div className={styles.viewport}
      style={placingPin && !disabled ? { cursor: pinCursor } : undefined}
      onWheel={event => {
        event.preventDefault();
        if (disabled || Date.now() - wheelAt.current < 240) return;
        wheelAt.current = Date.now();
        setZoom(value => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value + (event.deltaY < 0 ? 1 : -1))));
      }}
      onPointerDown={event => {
        if (disabled || (event.pointerType === "mouse" && event.button !== 0)) return;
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
      aria-label="Google Maps พร้อมจุดพิกัดและรัศมี ลากเพื่อเลื่อนแผนที่"
    >
      <iframe key={url} className={styles.mapFrame}
        style={{ top: -CROP, height: `calc(100% + ${CROP}px)`, transform: `translate(${delta.x}px, ${delta.y}px)` }}
        src={url} title="Google Maps สถานที่ลงเวลา" loading="lazy"
        referrerPolicy="no-referrer-when-downgrade" tabIndex={-1} />
      <svg className={styles.overlay} aria-hidden="true">
        {valid && grace > 0 && <circle cx="50%" cy="50%" r={gracePx}
          style={{ transform: `translate(${dx}px,${dy}px)` }}
          fill={color} fillOpacity="0.22" stroke={color} strokeOpacity="0.55"
          strokeWidth="1.5" strokeDasharray="6 6" />}
        {valid && radius > 0 && <circle cx="50%" cy="50%" r={radiusPx}
          style={{ transform: `translate(${dx}px,${dy}px)` }}
          fill={color} fillOpacity="0.4" stroke="none" />}
        {valid && <svg x="50%" y="50%" width="24" height="33" overflow="visible"
          style={{ transform: `translate(${dx - 12}px,${dy - 33}px)` }}>
          <path d="M12 0C5.38 0 0 5.38 0 12c0 8 12 21 12 21s12-13 12-21C24 5.38 18.62 0 12 0Z"
            fill={color} stroke="white" strokeWidth="2" />
          <circle cx="12" cy="12" r="4" fill="white" />
        </svg>}
      </svg>
      {!valid && <div className={styles.placeHint}>แตะแผนที่เพื่อวางหมุด</div>}
      <div className={styles.mapToolbar}>
        <div className={styles.zoomControls}>
          <button type="button" onClick={() => setZoom(value => Math.min(MAX_ZOOM, value + 1))}
            disabled={disabled || zoom >= MAX_ZOOM} aria-label="ซูมเข้า">+</button>
          <button type="button" onClick={() => setZoom(value => Math.max(MIN_ZOOM, value - 1))}
            disabled={disabled || zoom <= MIN_ZOOM} aria-label="ซูมออก">−</button>
        </div>
        <button type="button" className={styles.pinToggle} onClick={() => setPlacingPin(value => !value)}
          disabled={disabled || !onCoordinatesChange} aria-pressed={placingPin}
          aria-label={placingPin ? "ล็อกหมุด" : "ปลดล็อกหมุดเพื่อเลือกพิกัด"}
          title={placingPin ? "คลิกแผนที่เพื่อวางหมุด · กดเพื่อล็อก" : "ปลดล็อกหมุด"}>
          {placingPin ? <TbMapPinSearch className={styles.pinIcon} aria-hidden="true" /> : <TbMapPinCheck className={styles.pinIcon} aria-hidden="true" />}
        </button>
      </div>
      <button className={styles.satelliteToggle} type="button" disabled={disabled}
        aria-pressed={satellite} aria-label={satellite ? "แผนที่ปกติ" : "ภาพดาวเทียม"}
        title="สลับแผนที่และดาวเทียม" onClick={() => setSatellite(value => !value)} />
    </div>
  </div>;
}
