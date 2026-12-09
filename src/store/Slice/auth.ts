// src/store/Slice/auth.ts
import type { StateCreator } from "zustand";
import { authService } from "@/services/auth.Service";
import {
  ACCESS_TOKEN_KEY,
  AUTH_EMPLOYEE_KEY,
  AUTH_TOKEN_KEY,
  DISPLAY_NAME_KEY,
  EMP_CODE_KEY,
  clearAuthSession,
  getStoredAuthToken,
  isAuthSessionExpired,
  setAuthSessionExpiration,
} from "@/lib/authSession";
import { getManagementRole } from "@/utils/adminAccess";
import type { StoreState } from "../store";

export interface AuthEmployee {
  employee_code: string;
  email: string | null;
  first_name: string;
  last_name: string;
  role_name: string;
  name_prefix: string;
  position_name: string;
  department_id?: number | null;
  position_id?: number | null;
  can_manage?: boolean;
  can_manage_team?: boolean;
  can_manage_hr?: boolean;
  department_name?: string | null;
}

type AuthContact = {
  team?: string;
  email?: string;
};

type AuthActionResult = {
  success: boolean;
  message: string;
  error?: string;
  contacts?: AuthContact[];
};

type LoginData = {
  employee: AuthEmployee;
  token?: string;
  access_token?: string;
};

type LoginResult = {
  success: boolean;
  message?: string;
  error?: string | null;
  contacts?: AuthContact[];
  data?: LoginData | null;
};

export interface AuthSlice {
  // State
  authEmployee: AuthEmployee | null;
  authToken: string | null;
  authLoading: boolean;
  authError: string | null;
  authErrorKey: string | null;
  authContacts: AuthContact[] | undefined;
  refreshManagementCapability: () => Promise<void>;

  // Actions
  login: (employee_code: string, password: string, adminRole?: "admin" | "super_admin") => Promise<boolean>;
  logout: (employee_code: string) => Promise<void>;
  clearAuthError: () => void;

  changePassword: (
    employee_code: string,
    oldPin: string,
    newPin: string,
  ) => Promise<AuthActionResult>;

  forgotPassword: (employee_code: string) => Promise<AuthActionResult>;
}

function isLoginData(data: unknown): data is LoginData {
  if (!data || typeof data !== "object") return false;

  return "employee" in data;
}

function getDisplayName(emp: AuthEmployee): string {
  return `${emp.first_name} ${emp.last_name}`.trim() || emp.employee_code;
}

function saveAuthSession(emp: AuthEmployee, token: string): boolean {
  if (!setAuthSessionExpiration(token)) return false;
  const displayName = getDisplayName(emp);

  sessionStorage.setItem(AUTH_EMPLOYEE_KEY, JSON.stringify(emp));
  sessionStorage.setItem(EMP_CODE_KEY, emp.employee_code);
  sessionStorage.setItem(DISPLAY_NAME_KEY, displayName);

  sessionStorage.setItem(AUTH_TOKEN_KEY, token);
  sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
  return true;
}

function loadStoredAuth(): { employee: AuthEmployee; token: string } | null {
  try {
    if (isAuthSessionExpired()) {
      clearAuthSession();
      return null;
    }

    const raw = sessionStorage.getItem(AUTH_EMPLOYEE_KEY);
    const token = getStoredAuthToken();

    if (!raw || !token) {
      clearAuthSession();
      return null;
    }

    const parsed = JSON.parse(raw) as AuthEmployee;

    if (!parsed.employee_code) {
      clearAuthSession();
      return null;
    }

    return { employee: parsed, token };
  } catch (error) {
    console.error("load auth session error:", error);
    clearAuthSession();
    return null;
  }
}

const storedAuth = loadStoredAuth();

export const createAuthSlice: StateCreator<StoreState, [], [], AuthSlice> = (set, get) => ({
  authEmployee: storedAuth?.employee ?? null,
  authToken: storedAuth?.token ?? null,
  authLoading: false,
  authError: null,
  authErrorKey: null,
  authContacts: undefined,

  refreshManagementCapability: async () => {
    const current = get().authEmployee;
    if (!current || !get().authToken) return;
    try {
      const { can_manage, can_manage_team, can_manage_hr } = await authService.getManagementCapability();
      const latest = get().authEmployee;
      if (!latest || latest.employee_code !== current.employee_code || (latest.can_manage === can_manage && latest.can_manage_team === can_manage_team && latest.can_manage_hr === can_manage_hr)) return;
      const updated = { ...latest, can_manage, can_manage_team, can_manage_hr };
      sessionStorage.setItem(AUTH_EMPLOYEE_KEY, JSON.stringify(updated));
      set({ authEmployee: updated });
    } catch {
      // Keep the existing session; protected backend routes still enforce access.
    }
  },

  login: async (employee_code, password, adminRole) => {
    get().clearEmployees();
    get().clearPolicies();
    get().clearAssignments();
    get().clearAuthorities();
    get().clearActionRegistry();
    get().clearActionLogs();
    get().clearAttendanceRecords();
    get().clearManagementAccess();
    set({
      authLoading: true,
      authError: null,
      authErrorKey: null,
      authContacts: undefined,
    });

    try {
      const result = (await authService.login(
        employee_code,
        password,
        adminRole,
      )) as LoginResult;

      if (result.success && isLoginData(result.data)) {
        const emp = result.data.employee;
        if (adminRole && getManagementRole(emp.role_name) !== adminRole) {
          clearAuthSession();
          set({
            authEmployee: null,
            authToken: null,
            authLoading: false,
            authError: adminRole === "super_admin"
              ? "บัญชีนี้ไม่มีสิทธิ์เข้าหน้าผู้ดูแลระบบสูงสุด"
              : "บัญชีนี้ไม่มีสิทธิ์เข้าหน้าผู้ดูแลระบบ",
            authErrorKey: "ADMIN_REQUIRED",
            authContacts: undefined,
          });
          return false;
        }
        const token = result.data.access_token || result.data.token || null;

        if (!token) {
          clearAuthSession();
          set({ authEmployee: null, authToken: null, authLoading: false, authError: "ไม่พบโทเค็นสำหรับเข้าสู่ระบบ", authErrorKey: "MISSING_TOKEN" });
          return false;
        }

        if (!saveAuthSession(emp, token)) {
          clearAuthSession();
          set({ authEmployee: null, authToken: null, authLoading: false, authError: "เซสชันเข้าสู่ระบบหมดอายุ", authErrorKey: "INVALID_TOKEN" });
          return false;
        }

        set({
          authEmployee: emp,
          authToken: token,
          authLoading: false,
          authError: null,
          authErrorKey: null,
          authContacts: undefined,
        });

        return true;
      }

      clearAuthSession();

      set({
        authEmployee: null,
        authToken: null,
        authLoading: false,
        authError: result.message || "เข้าสู่ระบบไม่สำเร็จ",
        authErrorKey: result.error || null,
        authContacts: result.contacts,
      });

      return false;
    } catch (error) {
      console.error("login error:", error);

      set({
        authLoading: false,
        authError: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์",
        authErrorKey: null,
        authContacts: undefined,
      });

      return false;
    }
  },

  logout: async (employee_code) => {
    const logoutRequest = authService.logout(employee_code);
    clearAuthSession();
    get().clearEmployees();
    get().clearPolicies();
    get().clearAssignments();
    get().clearAuthorities();
    get().clearActionRegistry();
    get().clearActionLogs();
    get().clearAttendanceRecords();
    get().clearManagementAccess();

    set({
      authEmployee: null,
      authToken: null,
      authLoading: false,
      authError: null,
      authErrorKey: null,
      authContacts: undefined,
    });

    try {
      await logoutRequest;
    } catch (error) {
      console.error("logout error:", error);
    }
  },

  clearAuthError: () =>
    set({
      authError: null,
      authErrorKey: null,
      authContacts: undefined,
    }),

  changePassword: async (employee_code, oldPin, newPin) => {
    set({
      authLoading: true,
      authError: null,
      authErrorKey: null,
      authContacts: undefined,
    });

    try {
      const result = (await authService.changePassword(
        employee_code,
        oldPin,
        newPin,
      )) as AuthActionResult;

      set({
        authLoading: false,
      });

      return result;
    } catch (error) {
      console.error("changePassword error:", error);

      const fallback: AuthActionResult = {
        success: false,
        message: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์",
      };

      set({
        authLoading: false,
        authError: fallback.message,
        authErrorKey: null,
        authContacts: undefined,
      });

      return fallback;
    }
  },

  forgotPassword: async (employee_code) => {
    set({
      authLoading: true,
      authError: null,
      authErrorKey: null,
      authContacts: undefined,
    });

    try {
      const result = (await authService.forgotPassword(
        employee_code,
      )) as AuthActionResult;

      set({
        authLoading: false,
      });

      return result;
    } catch (error) {
      console.error("forgotPassword error:", error);

      const fallback: AuthActionResult = {
        success: false,
        message: "ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์",
      };

      set({
        authLoading: false,
        authError: fallback.message,
        authErrorKey: null,
        authContacts: undefined,
      });

      return fallback;
    }
  },
});
