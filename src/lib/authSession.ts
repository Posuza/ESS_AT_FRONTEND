export const AUTH_EMPLOYEE_KEY = "auth_employee";
export const AUTH_TOKEN_KEY = "auth_token";
export const ACCESS_TOKEN_KEY = "access_token";
export const AUTH_EXPIRES_AT_KEY = "auth_expires_at";
export const EMP_CODE_KEY = "emp_code";
export const DISPLAY_NAME_KEY = "display_name";

const SESSION_TIMEOUT_MS = 2 * 60 * 60 * 1000;
export type GlobalApiNotice = {
  id: number;
  title: string;
  message: string;
  tone: "warning" | "error" | "info" | "success";
  sessionEnded: boolean;
  resolve: () => void;
  promise: Promise<void>;
};

let notices: GlobalApiNotice[] = [];
let nextNoticeId = 0;
const noticeListeners = new Set<() => void>();
function publishNotices() { noticeListeners.forEach(listener => listener()); }

export function subscribeGlobalApiNotice(listener: () => void): () => void {
  noticeListeners.add(listener);
  return () => { noticeListeners.delete(listener); };
}

export function getGlobalApiNotice(): GlobalApiNotice | null {
  return notices[0] ?? null;
}

export function showGlobalApiNotice(title: string, message: string, tone: GlobalApiNotice["tone"] = "warning", sessionEnded = false): Promise<void> {
  const existing = notices.find(n => n.title === title && n.message === message && n.sessionEnded === sessionEnded);
  if (existing) return existing.promise;
  // Once a session-ending notice is shown, suppress unrelated request failures.
  if (!sessionEnded && notices.some(n => n.sessionEnded)) return Promise.resolve();
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  const notice = { id: ++nextNoticeId, title, message, tone, sessionEnded, resolve, promise };
  if (sessionEnded) {
    const stale = notices;
    notices = [notice];
    stale.forEach(n => n.resolve());
  } else {
    notices = [...notices, notice];
  }
  publishNotices();
  return promise;
}

export function acknowledgeGlobalApiNotice(id: number): void {
  const current = notices[0];
  if (!current || current.id !== id) return;
  notices = notices.slice(1);
  current.resolve();
  publishNotices();
}

export function notifyAuthSessionEnded(): Promise<void> {
  return showGlobalApiNotice("เซสชันหมดอายุ", "เซสชันหมดอายุหรือไม่สามารถยืนยันตัวตนได้ กรุณาเข้าสู่ระบบอีกครั้ง", "warning", true);
}
const AUTH_KEYS = [AUTH_EMPLOYEE_KEY, AUTH_TOKEN_KEY, ACCESS_TOKEN_KEY, AUTH_EXPIRES_AT_KEY, DISPLAY_NAME_KEY] as const;

// Move an existing browser-wide login into this tab once, then remove the
// shared copy so future tabs can sign in independently.
for (const key of AUTH_KEYS) {
  const existing = localStorage.getItem(key);
  if (existing !== null && sessionStorage.getItem(key) === null) {
    sessionStorage.setItem(key, existing);
  }
  localStorage.removeItem(key);
}
localStorage.removeItem(EMP_CODE_KEY);

function rawAuthToken(): string | null {
  return sessionStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
}

function tokenExpiration(token: string | null): number | null {
  if (!token) return null;
  try {
    const payload = token.split(".")[1];
    const encoded = payload.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(encoded)) as { exp?: unknown };
    return typeof claims.exp === "number" && Number.isFinite(claims.exp)
      ? claims.exp * 1000
      : null;
  } catch {
    return null;
  }
}

export function readAuthExpiration(): number | null {
  const expiresAt = Number(sessionStorage.getItem(AUTH_EXPIRES_AT_KEY));
  const tokenExpiresAt = tokenExpiration(rawAuthToken());
  return Number.isFinite(expiresAt) && expiresAt > 0 && tokenExpiresAt !== null
    ? Math.min(expiresAt, tokenExpiresAt)
    : null;
}

export function isAuthSessionExpired(): boolean {
  const expiresAt = readAuthExpiration();
  return expiresAt === null || Date.now() >= expiresAt;
}

export function setAuthSessionExpiration(token: string): boolean {
  const expiresAt = tokenExpiration(token);
  if (expiresAt === null || expiresAt <= Date.now()) return false;
  sessionStorage.setItem(AUTH_EXPIRES_AT_KEY, String(Math.min(Date.now() + SESSION_TIMEOUT_MS, expiresAt)));
  return true;
}

export function getStoredAuthToken(): string | null {
  if (isAuthSessionExpired()) return null;
  return rawAuthToken();
}

export function clearAuthSession(): void {
  for (const key of AUTH_KEYS) sessionStorage.removeItem(key);
  sessionStorage.removeItem(EMP_CODE_KEY);
}
