export type Point = { x: number; y: number };

export const CROP = 104;
export const MIN_ZOOM = 12;
export const MAX_ZOOM = 21;
const TILE = 256;

export function project(lat: number, lng: number, zoom: number): Point {
  const scale = TILE * 2 ** zoom;
  const sin = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180);
  return {
    x: (lng + 180) / 360 * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

export function unproject(x: number, y: number, zoom: number) {
  const scale = TILE * 2 ** zoom;
  const lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * y / scale))) * 180 / Math.PI;
  const lng = ((x / scale * 360 - 180 + 540) % 360) - 180;
  return { lat, lng };
}

const COLORS: Record<string, string> = {
  Green: "#16a34a", Yellow: "#eab308", Orange: "#f97316",
  Red: "#dc2626", Pink: "#ec4899",
};

export function resolveMapColor(statusColor: string) {
  return /^#[0-9a-fA-F]{6}$/.test(statusColor)
    ? statusColor
    : COLORS[statusColor] ?? "#1e5079";
}
