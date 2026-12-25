// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { getStoredAuthToken } from "./authSession";
const enabled = import.meta.env.VITE_ENABLE_TIME_SIMULATION === "true";
const key = "ess-dev-clock";
export function simulationEnabled() { return enabled; }
export function setBusinessTime(value: string | null) {
  if (value) sessionStorage.setItem(key, value);
  else sessionStorage.removeItem(key);
}
export function businessToday(): string {
  const value = enabled && getStoredAuthToken() ? sessionStorage.getItem(key) : null;
  return value ? value.slice(0, 10) : new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
}
export function businessNow(): Date {
  const value = enabled && getStoredAuthToken() ? sessionStorage.getItem(key) : null;
  return value ? new Date(value + ":00+07:00") : new Date();
}
