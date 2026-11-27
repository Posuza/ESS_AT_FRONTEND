type Props = {
  value: string;
  size?: number;
  inverted?: boolean;
  offDay?: boolean;
};

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarDateIcon({ value, size = 26, inverted = false, offDay = false }: Props) {
  const [year, month, day] = value.split("-").map(Number);
  const weekday = year && month && day
    ? weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
    : "";

  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
    <rect x="2" y="5" width="28" height="26" rx="4" fill={inverted ? "#fff" : offDay ? "#496383" : "#1d2d50"} />
    <path d="M2 13h28" stroke={inverted ? "#6e747b" : "#fff"} strokeOpacity=".85" strokeWidth="1.2" />
    <path d="M10 2v5M24 2v5" stroke={inverted ? "#fff" : "#1d2d50"} strokeWidth="2.4" strokeLinecap="round" />
    <text x="16" y="24" textAnchor="middle" fill={inverted ? "#6e747b" : "#fff"} fontSize="10" fontWeight="600" fontFamily="Arial, sans-serif">{weekday}</text>
  </svg>;
}
