// src/components/AuthLoginForm.tsx
import { useState } from "react";
import Header from "@/layout/Header";
import ForgotPasswordModal from "@/components/Modal/ForgotPasswordModal";
import ChangePasswordModal from "@/components/Modal/ChangePasswordModal";
import TimingMessagePopUp from "@/components/Popup/TimingMessagePopUp";
import { User, Lock, Eye, EyeOff } from "lucide-react";
import { useStore } from "@/store/store";
import { EMP_CODE_KEY } from "@/lib/authSession";
import { normalizeEmployeeCode } from "@/utils/adminAccess";

import styles from "./AuthLoginForm.module.css";

type Props = {
  onLoginSuccess: (empCode: string, displayName: string) => void;
  adminRole?: "admin" | "super_admin";
};

const USER_MANUAL_URL =
  "https://sites.google.com/view/guts-ess/%E0%B8%A3%E0%B8%B0%E0%B8%9A%E0%B8%9A%E0%B8%A5%E0%B8%87%E0%B9%80%E0%B8%A7%E0%B8%A5%E0%B8%B2%E0%B9%80%E0%B8%82%E0%B8%B2%E0%B9%81%E0%B8%A5%E0%B8%B0%E0%B8%AD%E0%B8%AD%E0%B8%81%E0%B8%AB%E0%B8%99%E0%B8%A7%E0%B8%A2%E0%B8%87%E0%B8%B2%E0%B8%99";

export default function AuthLoginForm({ onLoginSuccess, adminRole }: Props) {
  const adminOnly = Boolean(adminRole);
  const adminLabel = adminRole === "super_admin" ? "ผู้ดูแลระบบสูงสุด" : "ผู้ดูแลระบบ";
  const [empCode, setEmpCode] = useState(
    () => sessionStorage.getItem(EMP_CODE_KEY) || "",
  );
  const [pin, setPin] = useState("");

  const [forgotOpen, setForgotOpen] = useState(false);
  const [changePassOpen, setChangePassOpen] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const [changeOldPin, setChangeOldPin] = useState("");
  const [changeNewPin, setChangeNewPin] = useState("");

  const [localErrorMessage, setLocalErrorMessage] = useState<string | null>(
    null,
  );

  const authError = useStore((s) => s.authError);
  const authErrorKey = useStore((s) => s.authErrorKey);
  const authContacts = useStore((s) => s.authContacts);
  const clearAuthError = useStore((s) => s.clearAuthError);

  const openUserManual = () => {
    window.open(USER_MANUAL_URL, "_blank", "noopener,noreferrer");
  };

  const handleSubmit = async () => {
    const cleanEmpCode = normalizeEmployeeCode(empCode);
    const cleanPin = pin.trim();

    const empValidNow = adminOnly
      ? /^[A-Z0-9]{6}$/.test(cleanEmpCode)
      : /^\d{6}$/.test(cleanEmpCode) || /^D(?:HR|MG|SV|US|WF|NT)\d{3}$/.test(cleanEmpCode);
    const pinValidNow = cleanPin.length === 6;

    if (cleanEmpCode === "" && cleanPin === "") {
      setLocalErrorMessage(
        adminOnly
          ? `กรุณากรอกรหัส${adminLabel} 6 ตัวอักษร และรหัสผ่าน 6 ตัวอักษร`
          : "กรุณากรอกรหัสพนักงานหรือรหัสทดสอบ 6 ตัว และรหัสผ่าน 6 ตัวอักษร",
      );
      return;
    }

    if (!empValidNow) {
      setLocalErrorMessage(
        adminOnly
          ? `กรุณากรอกรหัส${adminLabel} 6 ตัวอักษร`
          : "กรุณากรอกรหัสพนักงาน 6 หลัก หรือรหัสทดสอบ 6 ตัว",
      );
      return;
    }

    if (!pinValidNow) {
      setLocalErrorMessage("กรุณากรอกรหัสผ่าน 6 ตัวอักษร");
      return;
    }

    setLocalErrorMessage(null);

    const success = await useStore.getState().login(cleanEmpCode, cleanPin, adminRole);

    if (success) {
      const emp = useStore.getState().authEmployee;

      if (emp) {
        const displayName =
          `${emp.first_name} ${emp.last_name}`.trim() || emp.employee_code;

        setEmpCode(emp.employee_code);
        onLoginSuccess(emp.employee_code, displayName);
      }
    }
  };

  const handleForgotPassword = async () => {
    const cleanEmpCode = normalizeEmployeeCode(empCode);

    if (!/^[A-Z0-9]{6}$/.test(cleanEmpCode)) {
      return {
        success: false,
        message: "กรุณากรอกรหัสพนักงาน 6 ตัวอักษรให้ถูกต้อง",
      };
    }

    const { forgotPassword } = useStore.getState();

    return await forgotPassword(cleanEmpCode);
  };

  const handleChangePassword = async (oldPin: string, newPin: string) => {
    const cleanEmpCode = normalizeEmployeeCode(empCode);

    if (!/^[A-Z0-9]{6}$/.test(cleanEmpCode)) {
      return {
        success: false,
        message: "กรุณากรอกรหัสพนักงาน 6 ตัวอักษรให้ถูกต้อง",
      };
    }

    const { changePassword } = useStore.getState();

    return await changePassword(cleanEmpCode, oldPin, newPin);
  };

  return (
    <main className={styles["guts-bg"]}>
      <div
        className={styles["guts-app-header"]}
        aria-label="Employee Self Service"
      >
        <Header showUserCard={false} />
      </div>

      <section className={styles["guts-card"]} aria-label="Login form">
        <div className={styles["guts-card-title"]}>
          {adminOnly ? `เข้าสู่ระบบ${adminLabel}` : "เข้าสู่ระบบ"}
        </div>

        <form
          className={styles["guts-form"]}
          onSubmit={(e) => {
            e.preventDefault();
            void handleSubmit();
          }}
        >
          <div>
            <div className={styles["guts-label"]}>
              {adminOnly ? `รหัส${adminLabel} (6 ตัวอักษร)` : "รหัสพนักงาน / รหัสทดสอบ (6 ตัว)"}
            </div>

            <div className={styles["guts-field"]}>
              <span className={styles["guts-icon-left"]} aria-hidden="true">
                <User size={18} />
              </span>

              <input
                className={[
                  styles["guts-input"],
                  styles["guts-input--with-left"],
                ].join(" ")}
                value={empCode}
                onChange={(e) => {
                  setEmpCode(normalizeEmployeeCode(e.target.value));

                  if (localErrorMessage) {
                    setLocalErrorMessage(null);
                  }
                }}
                inputMode="text"
                autoComplete="off"
                maxLength={6}
                aria-label={adminRole === "super_admin" ? "Super Admin code 6 characters" : adminOnly ? "Admin code 6 characters" : "Employee or demo code 6 characters"}
              />
            </div>
          </div>

          <div>
            <div className={styles["guts-label"]}>กรอกรหัส (6 ตัวอักษร)</div>

            <div className={styles["guts-field"]}>
              <span className={styles["guts-icon-left"]} aria-hidden="true">
                <Lock size={18} />
              </span>

              <input
                className={[
                  styles["guts-input"],
                  styles["guts-input--with-left"],
                  styles["guts-input--with-right"],
                ].join(" ")}
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value.replace(/\s/g, "").slice(0, 6));

                  if (localErrorMessage) {
                    setLocalErrorMessage(null);
                  }
                }}
                inputMode="text"
                autoComplete="off"
                type={showPin ? "text" : "password"}
                maxLength={6}
                aria-label="Password 6 characters"
              />

              <button
                type="button"
                className={styles["guts-icon-right-btn"]}
                onClick={() => setShowPin((v) => !v)}
                aria-label={showPin ? "ซ่อนรหัส PIN" : "แสดงรหัส PIN"}
                title={showPin ? "ซ่อนรหัส" : "แสดงรหัส"}
              >
                {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button className={styles["guts-btn"]} type="submit">
            กดเข้าสู่ระบบ
          </button>

          <div className={styles["guts-links"]}>
            <button
              type="button"
              className={[styles["guts-link"], styles.primary].join(" ")}
              onClick={() => setForgotOpen(true)}
            >
              คลิกลืมรหัสผ่าน
            </button>

            <button
              type="button"
              className={[styles["guts-link"], styles.primary].join(" ")}
              onClick={() => setChangePassOpen(true)}
            >
              เปลี่ยนรหัสผ่าน
            </button>

            <button
              type="button"
              className={[styles["guts-link"], styles.secondary].join(" ")}
              onClick={openUserManual}
            >
              คลิกอ่านคู่มือ
            </button>
          </div>
        </form>
      </section>

      <TimingMessagePopUp
        open={Boolean(localErrorMessage || authError)}
        variant={localErrorMessage ? "warning" : "error"}
        message={localErrorMessage || authError || ""}
        errorKey={authErrorKey || null}
        contacts={authContacts}
        onClose={() => {
          setLocalErrorMessage(null);
          clearAuthError();
        }}
      />

      <ForgotPasswordModal
        open={forgotOpen}
        empCode={empCode}
        onChangeEmp={(value) => setEmpCode(normalizeEmployeeCode(value))}
        onClose={() => {
          setPin("");
          setForgotOpen(false);
        }}
        onSend={handleForgotPassword}
      />

      <ChangePasswordModal
        open={changePassOpen}
        empCode={empCode}
        oldPin={changeOldPin}
        newPin={changeNewPin}
        onChangeEmp={(value) => setEmpCode(normalizeEmployeeCode(value))}
        onChangeOldPin={setChangeOldPin}
        onChangeNewPin={setChangeNewPin}
        onClose={() => {
          setChangePassOpen(false);
          setChangeOldPin("");
          setChangeNewPin("");
        }}
        onForgotPassword={() => {
          setChangePassOpen(false);
          setChangeOldPin("");
          setChangeNewPin("");
          setForgotOpen(true);
        }}
        onSubmit={() => handleChangePassword(changeOldPin, changeNewPin)}
      />
    </main>
  );
}
