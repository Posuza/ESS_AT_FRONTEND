// src/lib/api.ts
import { AUTH_EMPLOYEE_KEY, AUTH_TOKEN_KEY, ACCESS_TOKEN_KEY, clearAuthSession, notifyAuthSessionEnded, showGlobalApiNotice, getStoredAuthToken as readStoredAuthToken } from "./authSession";
import { getRouteArea, pathAfterLogout, ROUTE_PATHS } from "../routeConfig";

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").trim();

/**
 * VITE_API_BASE_URL options:
 *
 * - "same-origin", "sameorigin", "same_origin" หรือเว้นว่าง
 *   = ใช้ domain ปัจจุบัน + /api เช่น
 *   https://xxxxx.trycloudflare.com/api
 *   http://localhost:8090/api
 *
 * - URL เต็ม
 *   = ใช้ URL นั้นตรง ๆ เช่น
 *   http://127.0.0.1:10000
 *   https://xxxxx.trycloudflare.com/api
 */
const sameOriginValues = ["same-origin", "sameorigin", "same_origin"];

const normalizedRawApiBaseUrl = rawApiBaseUrl.toLowerCase();

export const API_ORIGIN =
  !rawApiBaseUrl || sameOriginValues.includes(normalizedRawApiBaseUrl)
    ? `${window.location.origin}/api`
    : rawApiBaseUrl.replace(/\/+$/, "");

// คงชื่อ API_BASE_URL ไว้ เพื่อไม่ให้ service เดิมที่ import ชื่อนี้พัง
export const API_BASE_URL = API_ORIGIN;

export type QueryParams = Record<
  string,
  string | number | boolean | undefined | null
>;

export type RequestOptions = Omit<RequestInit, "body"> & {
  params?: QueryParams;
  body?: unknown;
};

const IS_DEV = import.meta.env.DEV;
let authRedirectStarted = false;

export function endAuthSession(): void {
  if (authRedirectStarted) return;
  const pathname = window.location.pathname;
  let roleName: string | null = null;
  try {
    const employee = JSON.parse(sessionStorage.getItem(AUTH_EMPLOYEE_KEY) || "null") as { role_name?: unknown } | null;
    if (typeof employee?.role_name === "string") roleName = employee.role_name;
  } catch {
    // A malformed stored session is still invalid and should be cleared.
  }
  const loginPath = pathname.startsWith("/super-admin/")
    ? ROUTE_PATHS.superAdminLogin
    : pathAfterLogout(getRouteArea(pathname), roleName);
  authRedirectStarted = true;
  clearAuthSession();
  void notifyAuthSessionEnded().then(() => {
    // Never redirect a replacement login that happened while the warning was open.
    if (sessionStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY)) {
      authRedirectStarted = false;
      return;
    }
    window.location.replace(loginPath);
  });
}

export function getStoredAuthToken(): string | null {
  return readStoredAuthToken();
}

function normalizePath(path: string) {
  let normalizedPath = path.startsWith("/") ? path : `/${path}`;

  /**
   * กันปัญหา URL ซ้ำเป็น /api/api/...
   *
   * เช่น:
   * API_ORIGIN = https://domain.com/api
   * path       = /api/patrol-report
   *
   * ถ้าไม่ตัด จะกลายเป็น:
   * https://domain.com/api/api/patrol-report
   */
  if (
    API_ORIGIN.endsWith("/api") &&
    (normalizedPath === "/api" || normalizedPath.startsWith("/api/"))
  ) {
    normalizedPath = normalizedPath.replace(/^\/api(?=\/|$)/, "");
  }

  return normalizedPath;
}

function isPublicAuthPath(path: string) {
  const normalizedPath = normalizePath(path);

  return (
    normalizedPath === "/auth/login" ||
    normalizedPath.startsWith("/auth/login") ||
    normalizedPath === "/auth/admin/login" ||
    normalizedPath === "/auth/super-admin/login" ||
    normalizedPath === "/auth/forgot-password" ||
    normalizedPath.startsWith("/auth/forgot-password")
  );
}

function buildUrl(path: string, params?: QueryParams) {
  const normalizedPath = normalizePath(path);

  const url = new URL(`${API_ORIGIN}${normalizedPath}`);

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.append(key, String(value));
      }
    });
  }

  // Explicit location API namespaces are authorized by the backend.
  if (/\/management\/(overview|readiness)(?:\/|$)/.test(url.pathname)) {
    const page = window.location.pathname;
    const area = /^\/workspace\/team(?:\/|-|$)/.test(page) ? "team" : /^\/(?:super-admin|admin)(?:\/|$)/.test(page) ? "admin" : "hr";
    url.pathname = url.pathname.replace(/\/management\/(overview|readiness)(?=\/|$)/, `/management/${area}/$1`);
    url.searchParams.delete("team_only");
  }
  if (!/\/(?:team|hr|admin)\/locations\//.test(url.pathname) && /\/(?:site-locations|hr\/user-location-assignments)(?:\/|$)/.test(url.pathname)) {
    const page = window.location.pathname;
    if (/^\/workspace\/team(?:\/|-|$)/.test(page)) url.pathname = url.pathname.replace(/\/(site-locations|hr\/user-location-assignments)(?=\/|$)/, "/team/locations/$1");
    else if (/^\/(?:super-admin|admin)(?:\/|$)/.test(page)) url.pathname = url.pathname.replace(/\/(site-locations|hr\/user-location-assignments)(?=\/|$)/, "/admin/locations/$1");
    else if (/^\/workspace\/hr(?:\/|$)/.test(page)) url.pathname = url.pathname.replace(/\/(site-locations|hr\/user-location-assignments)(?=\/|$)/, "/hr/locations/$1");
  }

  return url.toString();
}

function toErrorMessage(detail: unknown): string {
  if (typeof detail === "string") {
    return detail;
  }

  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === "string") {
          return item;
        }

        if (item && typeof item === "object") {
          const obj = item as { loc?: unknown; msg?: unknown };
          const loc = Array.isArray(obj.loc) ? obj.loc.join(" > ") : "";
          const msg =
            typeof obj.msg === "string" ? obj.msg : JSON.stringify(item);

          return loc ? `${loc}: ${msg}` : msg;
        }

        return String(item);
      })
      .join("\n");
  }

  if (detail && typeof detail === "object") {
    return JSON.stringify(detail, null, 2);
  }

  return String(detail);
}

async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined;
  }

  const raw = await response.text();

  if (!raw) {
    return undefined;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { params, headers, body, ...rest } = options;

  const url = buildUrl(path, params);
  const requestHeaders = new Headers(headers);

  const isFormData = body instanceof FormData;
  const hasBody = body !== undefined && body !== null;

  if (!requestHeaders.has("Accept")) {
    requestHeaders.set("Accept", "application/json");
  }

  if (hasBody && !isFormData && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }

  /**
   * แนบ token ให้ API หลัง login
   * ช่วยให้ refresh หน้าแล้วเรียก API ที่ต้อง login ได้ต่อ
   */
  const token = getStoredAuthToken();

  if (token && !isPublicAuthPath(path) && !requestHeaders.has("Authorization")) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  // สำหรับ LocalTunnel เท่านั้น
  if (API_ORIGIN.includes(".loca.lt")) {
    requestHeaders.set("bypass-tunnel-reminder", "1");
  }

  if (IS_DEV) {
    console.log("[API REQUEST]", {
      method: rest.method ?? "GET",
      url,
      params,
      hasToken: Boolean(token),
    });
  }

  let response: Response;
  let responseData: unknown;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
      body: isFormData ? body : hasBody ? JSON.stringify(body) : undefined,
    });
    responseData = await parseResponseBody(response);
  } catch (error) {
    if (!isPublicAuthPath(path) && !rest.signal?.aborted && !(error instanceof Error && error.name === "AbortError") && !authRedirectStarted) {
      void showGlobalApiNotice("ข้อผิดพลาดในการเชื่อมต่อ", "การเชื่อมต่อขัดข้อง กรุณาตรวจสอบการเชื่อมต่อและลองใหม่", "error");
    }
    throw error;
  }

  if (IS_DEV) {
    console.log("[API RESPONSE]", {
      method: rest.method ?? "GET",
      url,
      status: response.status,
      ok: response.ok,
    });
  }

  const publicAuth = isPublicAuthPath(path);
  const detail = responseData && typeof responseData === "object" && "detail" in responseData
    ? (responseData as Record<string, unknown>).detail : responseData;
  const structured = detail && typeof detail === "object" && !Array.isArray(detail)
    ? detail as { message?: unknown; error?: unknown } : null;
  const message = typeof structured?.message === "string" ? structured.message : typeof detail === "string" ? detail : "";
  const liveToken = getStoredAuthToken();
  const rawToken = sessionStorage.getItem(AUTH_TOKEN_KEY) || sessionStorage.getItem(ACCESS_TOKEN_KEY);
  const staleRequest = rawToken !== null && rawToken !== token;
  if (response.status === 401 && !publicAuth) {
    if (staleRequest) throw new Error("เซสชันมีการเปลี่ยนแปลง กรุณาลองใหม่");
    const explicitlyInvalid = message === "Invalid or expired actor session";
    if (!response.redirected && (!liveToken || (explicitlyInvalid && requestHeaders.get("Authorization") === `Bearer ${token}`))) {
      if (rawToken || token || sessionStorage.getItem(AUTH_EMPLOYEE_KEY)) endAuthSession();
      throw new Error("เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง");
    }
    const warning = response.redirected
      ? "ไม่สามารถยืนยันตัวตนหลังเปลี่ยนเส้นทาง API กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ"
      : "ไม่สามารถยืนยันตัวตนสำหรับรายการนี้ กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ";
    if (!authRedirectStarted) void showGlobalApiNotice("ไม่สามารถยืนยันตัวตนได้", warning, "warning");
    throw new Error(message || warning);
  }

  if (typeof responseData === "string" && responseData.trim().startsWith("<")) {
    if (!publicAuth && !staleRequest && !authRedirectStarted) void showGlobalApiNotice("ข้อผิดพลาดในการเชื่อมต่อ", "เซิร์ฟเวอร์ส่งข้อมูลไม่ถูกต้อง กรุณาลองใหม่หรือติดต่อผู้ดูแลระบบ", "error");
    throw new Error("API returned HTML instead of JSON. ตรวจสอบ backend, tunnel หรือ VITE_API_BASE_URL");
  }

  if (!response.ok) {
    const errorMessage = toErrorMessage(detail);
    if (!publicAuth && !staleRequest && !authRedirectStarted) {
      const status = response.status;
      const title = status === 403 ? "ไม่มีสิทธิ์ดำเนินการ"
        : status === 409 ? "ข้อมูลขัดแย้ง"
        : status === 400 || status === 422 ? "ข้อมูลไม่ถูกต้อง"
        : status === 503 ? "ไม่สามารถเชื่อมต่อฐานข้อมูลหรือบริการได้"
        : status >= 500 ? "ข้อผิดพลาดของเซิร์ฟเวอร์" : "ไม่สามารถดำเนินการได้";
      const fallback = status === 403 ? "คุณไม่มีสิทธิ์ดำเนินการนี้ กรุณาติดต่อผู้ดูแลระบบ"
        : status === 409 ? "กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง"
        : status >= 500 ? "กรุณาลองใหม่อีกครั้งหรือติดต่อผู้ดูแลระบบ"
        : "กรุณาตรวจสอบข้อมูลและลองใหม่อีกครั้ง";
      const display = message || (Array.isArray(detail) ? errorMessage : fallback);
      void showGlobalApiNotice(title, display, status >= 500 ? "error" : "warning");
    }
    // Preserve the existing page-level error contract, including structured auth details.
    throw new Error(errorMessage || `HTTP ${response.status}`);
  }

  return responseData as T;
}

const api = {
  get: <T>(path: string, params?: QueryParams, options?: RequestInit) =>
    request<T>(path, {
      ...options,
      method: "GET",
      params,
    }),

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body,
    }),

  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PUT",
      body,
    }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PATCH",
      body,
    }),

  delete: <T = void>(path: string, params?: QueryParams) =>
    request<T>(path, {
      method: "DELETE",
      params,
    }),
};

export default api;
export { api };
