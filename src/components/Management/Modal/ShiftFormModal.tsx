import { shiftDurationLabel } from "../shiftTableFormat";
import { HiOutlineAdjustments } from "react-icons/hi";
import ShiftRuleModal from "./ShiftRuleModal";
// SHIFT_RULE_MODAL_V1
import { Save } from "lucide-react";
import {
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";

export type ShiftFormValues = {
  template_id?: string;
  shift_code: string;
  shift_name: string;
  start_time: string;
  end_time: string;
  crosses_midnight: boolean;
  break_minutes: number;
  break_start_time: string | null;
  break_end_time: string | null;
  work_minutes: number;
  grace_in_minutes: number;
  grace_out_minutes: number;
  checkin_open_before_minutes: number;
  checkin_open_after_minutes: number;
  checkout_open_before_minutes: number;
  checkout_open_after_minutes: number;
  overtime_mode: "NONE" | "FIXED" | "ADDITIONAL";
  overtime_start_time: string | null;
  overtime_end_time: string | null;
  effective_from: string;
  effective_to: string | null;
  is_active: boolean;
};

type ShiftFormModalProps = {
  existingNames?: string[];
  shiftRecordId?: string;
  templateMode?: boolean;
  isOpen: boolean;
  mode: "create" | "edit";
  initialValues?: Partial<ShiftFormValues>;
  onClose: () => void;
  onSubmit: (values: ShiftFormValues) => void;
  inline?: boolean;
};

function normalizeDateInput(value?: string | null) {
  if (!value) return "";
  return value.slice(0, 10);
}

function getDefaultValues(): ShiftFormValues {
  return {
    shift_code: "",
    shift_name: "",
    start_time: "",
    end_time: "",
    crosses_midnight: false,
    break_minutes: 0,
    break_start_time: null,
    break_end_time: null,
    work_minutes: 0,
    grace_in_minutes: 0,
    grace_out_minutes: 0,
    checkin_open_before_minutes: 0,
    checkin_open_after_minutes: 0,
    checkout_open_before_minutes: 0,
    checkout_open_after_minutes: 0,
    overtime_mode: "NONE",
    overtime_start_time: null,
    overtime_end_time: null,
    effective_from: "1900-01-01",
    effective_to: null,
    is_active: true,
  };
}

function isValidTimeFormat(value: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}

function toMinutes(timeValue: string) {
  if (!isValidTimeFormat(timeValue)) return 0;

  const [hour, minute] = timeValue.split(":").map(Number);
  return hour * 60 + minute;
}

function normalizeTimeInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);

  if (digits.length === 0) return "";
  if (digits.length <= 2) return digits;

  if (digits.length === 3) {
    const firstTwoDigitsAsHour = Number(digits.slice(0, 2));

    if (firstTwoDigitsAsHour <= 23) {
      return `${digits.slice(0, 2)}:${digits.slice(2)}`;
    }

    return `0${digits.slice(0, 1)}:${digits.slice(1)}`;
  }

  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function finalizeTimeInput(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 4);

  if (digits.length === 0) return "";

  let hour = 0;
  let minute = 0;

  if (digits.length <= 2) {
    hour = Number(digits);
    minute = 0;
  } else if (digits.length === 3) {
    const firstTwoDigitsAsHour = Number(digits.slice(0, 2));

    if (firstTwoDigitsAsHour <= 23) {
      hour = firstTwoDigitsAsHour;
      minute = Number(digits.slice(2).padEnd(2, "0"));
    } else {
      hour = Number(digits.slice(0, 1));
      minute = Number(digits.slice(1));
    }
  } else {
    hour = Number(digits.slice(0, 2));
    minute = Number(digits.slice(2));
  }

  hour = Math.min(Math.max(hour, 0), 23);
  minute = Math.min(Math.max(minute, 0), 59);

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function normalizeInitialValues(
  initialValues?: Partial<ShiftFormValues>,
): ShiftFormValues {
  const defaultValues = getDefaultValues();
  // API detail records also contain read-only IDs and audit metadata.
  const editableValues = Object.fromEntries(Object.entries(initialValues ?? {}).filter(([key]) =>
    Object.prototype.hasOwnProperty.call(defaultValues, key),
  )) as Partial<ShiftFormValues>;

  return {
    ...defaultValues,
    ...editableValues,
    start_time: initialValues?.start_time
      ? finalizeTimeInput(initialValues.start_time)
      : defaultValues.start_time,
    end_time: initialValues?.end_time
      ? finalizeTimeInput(initialValues.end_time)
      : defaultValues.end_time,
    break_start_time: initialValues?.break_start_time
      ? finalizeTimeInput(initialValues.break_start_time)
      : null,
    break_end_time: initialValues?.break_end_time
      ? finalizeTimeInput(initialValues.break_end_time)
      : null,
    overtime_start_time: initialValues?.overtime_start_time
      ? finalizeTimeInput(initialValues.overtime_start_time)
      : null,
    overtime_end_time: initialValues?.overtime_end_time
      ? finalizeTimeInput(initialValues.overtime_end_time)
      : null,
    effective_from:
      normalizeDateInput(initialValues?.effective_from) || "1900-01-01",
    effective_to: normalizeDateInput(initialValues?.effective_to) || null,
  };
}

function calculateWorkMinutes(
  values: Pick<
    ShiftFormValues,
    "start_time" | "end_time" | "crosses_midnight" | "break_minutes"
  >,
) {
  if (!isValidTimeFormat(values.start_time) || !isValidTimeFormat(values.end_time)) {
    return 0;
  }

  const start = toMinutes(values.start_time);
  const end = toMinutes(values.end_time);

  const diff = values.crosses_midnight ? 24 * 60 - start + end : end - start;

  const total = diff - Number(values.break_minutes || 0);
  return total > 0 ? total : 0;
}

function syncBreakMinutes(values: ShiftFormValues): ShiftFormValues {
  if (!values.break_start_time || !values.break_end_time ||
      !isValidTimeFormat(values.break_start_time) || !isValidTimeFormat(values.break_end_time)) return values;
  const minutes = (toMinutes(values.break_end_time) - toMinutes(values.break_start_time) + 1440) % 1440;
  return minutes > 0 ? { ...values, break_minutes: minutes } : values;
}


export default function ShiftFormModal({
  existingNames = [],
  shiftRecordId,
  templateMode = false,
  isOpen,
  mode,
  initialValues,
  onClose,
  onSubmit,
  inline = false,
}: ShiftFormModalProps) {
  const [form, setForm] = useState<ShiftFormValues>(() => getDefaultValues());
  const [validationError, setValidationError] = useState("");
  const [nameFocused, setNameFocused] = useState(false);
  const nameQuery = form.shift_name.trim().toLowerCase();
  const duplicateName = Boolean(nameQuery) && existingNames.some(name => name.trim().toLowerCase() === nameQuery);
  const nameMatches = useMemo(() => {
    if (!nameQuery) return [];
    const unique = Array.from(new Set(existingNames.map(name => name.trim()).filter(Boolean)));
    return unique.filter(name => name.toLowerCase().includes(nameQuery))
      .sort((a, b) => Number(b.toLowerCase().startsWith(nameQuery)) - Number(a.toLowerCase().startsWith(nameQuery)) || a.localeCompare(b))
      .slice(0, 5);
  }, [existingNames, nameQuery]);
  // Editing range is independent of the persisted midnight flag.
  const [extendedMode, setExtendedMode] = useState(false);
  const [endDraft, setEndDraft] = useState<string | null>(null);
  const displayEnd = endDraft ?? (form.crosses_midnight && isValidTimeFormat(form.end_time)
    ? `${Number(form.end_time.slice(0, 2)) + 24}:${form.end_time.slice(3)}`
    : form.end_time);

  const changeExtendedEnd = (raw: string) => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    const value = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
    setEndDraft(value);
    const match = /^(\d{2}):([0-5]\d)$/.exec(value);
    const hour = match ? Number(match[1]) : -1;
    const valid = !!match && hour >= 0 && hour <= (extendedMode ? 47 : 23);
    setForm(prev => ({ ...prev,
      end_time: valid && match ? `${String(hour % 24).padStart(2, "0")}:${match[2]}` : "",
      crosses_midnight: valid && hour >= 24,
    }));
  };

  const toggleExtendedMode = (enabled: boolean) => {
    setExtendedMode(enabled);
    if (!enabled && form.crosses_midnight) {
      setEndDraft(null);
      setForm(prev => ({ ...prev, crosses_midnight: false }));
    } else if (!enabled && endDraft !== null) {
      setEndDraft(null);
    }
  };

  const [breakMode, setBreakMode] = useState<
    "NONE" | "FLEX" | "SCHEDULED"
  >(() => {
    const minutes = Number(initialValues?.break_minutes || 0);

    if (minutes <= 0) return "NONE";

    return (
      initialValues?.break_start_time &&
      initialValues?.break_end_time
    ) ? "SCHEDULED" : "FLEX";
  });

  const [ruleModal, setRuleModal] = useState<"in" | "out" | null>(null);
  const [additionalEndFixed, setAdditionalEndFixed] =
    useState(false);
  const [additionalEndTime, setAdditionalEndTime] =
    useState("");


  useEffect(() => {
    if (!isOpen) return;

    const initial = syncBreakMinutes(normalizeInitialValues(initialValues));
    setForm(initial);
    setBreakMode(initial.break_minutes <= 0 ? "NONE" : initial.break_start_time && initial.break_end_time ? "SCHEDULED" : "FLEX");
    setExtendedMode(Boolean(initialValues?.crosses_midnight));
    setEndDraft(null);
    setValidationError("");
  }, [initialValues, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const workMinutes = calculateWorkMinutes({
      start_time: form.start_time,
      end_time: form.end_time,
      crosses_midnight: form.crosses_midnight,
      break_minutes: form.break_minutes,
    });

    setForm((prev) =>
      prev.work_minutes === workMinutes
        ? prev
        : {
            ...prev,
            work_minutes: workMinutes,
          },
    );
  }, [
    form.start_time,
    form.end_time,
    form.crosses_midnight,
    form.break_minutes,
    isOpen,
  ]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (!inline && event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose, inline]);

  const modalTitle = useMemo(
    () => `${mode === "create" ? "เพิ่ม" : "แก้ไข"}${templateMode ? "แม่แบบกะ" : "กะงาน"}`,
    [mode, templateMode],
  );

  const handleTextChange = (
    key: keyof ShiftFormValues,
    value: string | boolean | number | null,
  ) => {
    setForm((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleNumberChange = (key: keyof ShiftFormValues, value: string) => {
    setForm((prev) => {
      const amount = value === "" ? 0 : Number(value);
      return key === "break_minutes" && amount === 0
        ? { ...prev, break_minutes: 0, break_start_time: null, break_end_time: null }
        : { ...prev, [key]: amount };
    });
  };

  const handleTimeChange = (key: "start_time" | "end_time" | "break_start_time" | "break_end_time" | "overtime_start_time" | "overtime_end_time", value: string) => {
    setForm((prev) => {
      const next = { ...prev, [key]: normalizeTimeInput(value) || (key.startsWith("break_") ? null : "") };
      return key.startsWith("break_") ? syncBreakMinutes({ ...next, break_minutes: 0 }) : next;
    });
  };

  const handleTimeBlur = (key: "start_time" | "end_time" | "break_start_time" | "break_end_time" | "overtime_start_time" | "overtime_end_time") => {
    setForm((prev) => {
      const next = { ...prev, [key]: finalizeTimeInput(prev[key] ?? "") || (key.startsWith("break_") ? null : "") };
      return key.startsWith("break_") ? syncBreakMinutes({ ...next, break_minutes: 0 }) : next;
    });
  };

  const handleReset = () => {
    setForm(syncBreakMinutes(normalizeInitialValues(initialValues)));
    setExtendedMode(Boolean(initialValues?.crosses_midnight));
    setEndDraft(null);
    setBreakMode(() => {
      if (!Number(initialValues?.break_minutes || 0)) return "NONE";
      return initialValues?.break_start_time && initialValues?.break_end_time
        ? "SCHEDULED" : "FLEX";
    });
    setValidationError("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError("");

    if (inline && (!isValidTimeFormat(form.end_time) || !isValidTimeFormat(form.start_time))) {
      setValidationError("กรุณาระบุเวลาให้ถูกต้อง (HH:mm)");
      return;
    }

    const normalizedForm: ShiftFormValues = {
      ...form,
      shift_code: mode === "create" ? "" : form.shift_code.trim(),
      shift_name: form.shift_name.trim(),
      start_time: finalizeTimeInput(form.start_time),
      end_time: finalizeTimeInput(form.end_time),
      break_start_time: form.break_start_time ? finalizeTimeInput(form.break_start_time) : null,
      break_end_time: form.break_end_time ? finalizeTimeInput(form.break_end_time) : null,
      overtime_start_time: form.overtime_mode === "FIXED" ? finalizeTimeInput(form.overtime_start_time ?? "") : null,
      overtime_end_time: form.overtime_mode === "FIXED" ? finalizeTimeInput(form.overtime_end_time ?? "") : null,
      effective_from: normalizeDateInput(form.effective_from) || "1900-01-01",
      effective_to: normalizeDateInput(form.effective_to) || null,
    };

    setForm(normalizedForm);

    if (mode === "edit" && (!normalizedForm.shift_code || normalizedForm.shift_code.length > 32)) {
      setValidationError("กรุณากรอกรหัสกะ (ไม่เกิน 32 ตัวอักษร)");
      return;
    }

    if (duplicateName) { setValidationError("ชื่อนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น"); return; }

    if (!normalizedForm.shift_name || normalizedForm.shift_name.length > 100) {
      setValidationError("กรุณากรอกชื่อกะ (ไม่เกิน 100 ตัวอักษร)");
      return;
    }

    if (!normalizedForm.start_time || !normalizedForm.end_time) {
      setValidationError("กรุณากรอกเวลาเริ่มงานและเวลาสิ้นสุดงาน");
      return;
    }

    if (
      !isValidTimeFormat(normalizedForm.start_time) ||
      !isValidTimeFormat(normalizedForm.end_time)
    ) {
      setValidationError("กรุณากรอกเวลาเป็นรูปแบบ 24 ชั่วโมง HH:mm เช่น 08:00 หรือ 20:00");
      return;
    }

    if (
      !normalizedForm.crosses_midnight &&
      toMinutes(normalizedForm.end_time) <= toMinutes(normalizedForm.start_time)
    ) {
      setValidationError("เวลาสิ้นสุดงานต้องมากกว่าเวลาเริ่มงาน ถ้าเป็นกะข้ามวันให้เปิดสวิตช์กะข้ามวัน");
      return;
    }

    if (normalizedForm.crosses_midnight && toMinutes(normalizedForm.end_time) >= toMinutes(normalizedForm.start_time)) {
      setValidationError("กะข้ามวันต้องมีเวลาสิ้นสุดก่อนเวลาเริ่มงาน");
      return;
    }

    if (breakMode === "SCHEDULED" && (!normalizedForm.break_start_time || !normalizedForm.break_end_time)) {
      setValidationError("กรุณาระบุเวลาเริ่มพักและสิ้นสุดพัก");
      return;
    }
    if (breakMode === "FLEX" && normalizedForm.break_minutes <= 0) {
      setValidationError("กรุณาระบุจำนวนนาทีพักมากกว่า 0");
      return;
    }
    if (Boolean(normalizedForm.break_start_time) !== Boolean(normalizedForm.break_end_time)) {
      setValidationError("กรุณาระบุเวลาเริ่มพักและสิ้นสุดพักทั้งสองช่อง");
      return;
    }

    if (normalizedForm.break_start_time && normalizedForm.break_end_time) {
      if (!isValidTimeFormat(normalizedForm.break_start_time) || !isValidTimeFormat(normalizedForm.break_end_time)) {
        setValidationError("กรุณากรอกเวลาพักเป็นรูปแบบ HH:mm");
        return;
      }
      const shiftStart = toMinutes(normalizedForm.start_time);
      const shiftEnd = toMinutes(normalizedForm.end_time) + (normalizedForm.crosses_midnight ? 1440 : 0);
      let breakStart = toMinutes(normalizedForm.break_start_time);
      let breakEnd = toMinutes(normalizedForm.break_end_time);
      if (breakStart < shiftStart) breakStart += 1440;
      if (breakEnd < shiftStart) breakEnd += 1440;
      if (breakEnd <= breakStart) breakEnd += 1440;
      if (breakStart < shiftStart || breakEnd > shiftEnd) {
        setValidationError("เวลาพักต้องอยู่ภายในช่วงเวลากะ");
        return;
      }
      if (breakEnd - breakStart !== normalizedForm.break_minutes) {
        setValidationError("ช่วงเวลาเริ่มและสิ้นสุดพักต้องตรงกับจำนวนนาทีพัก");
        return;
      }
    }

    if (normalizedForm.overtime_mode === "FIXED" && (
      !normalizedForm.overtime_start_time || !normalizedForm.overtime_end_time ||
      !isValidTimeFormat(normalizedForm.overtime_start_time) ||
      !isValidTimeFormat(normalizedForm.overtime_end_time) ||
      normalizedForm.overtime_start_time === normalizedForm.overtime_end_time
    )) {
      setValidationError("กรุณากรอกเวลา OT เริ่มและสิ้นสุดให้ถูกต้อง");
      return;
    }

    if (!normalizedForm.effective_from) {
      setValidationError("กรุณาเลือกวันที่เริ่มใช้");
      return;
    }

    if (
      normalizedForm.effective_to &&
      normalizedForm.effective_to < normalizedForm.effective_from
    ) {
      setValidationError("วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มใช้");
      return;
    }

    onSubmit({
      ...normalizedForm,
      work_minutes: calculateWorkMinutes({
        start_time: normalizedForm.start_time,
        end_time: normalizedForm.end_time,
        crosses_midnight: normalizedForm.crosses_midnight,
        break_minutes: normalizedForm.break_minutes,
      }),
    });
  };

  if (!isOpen) return null;

  return (
    <div style={inline ? { width: "100%" } : overlayStyle} onClick={inline ? undefined : onClose}>
      <div style={inline ? { ...modalStyle, maxWidth: "none", maxHeight: "none", borderRadius: 10, boxShadow: "none", overflow: "visible" } : modalStyle} role={inline ? undefined : "dialog"} aria-modal={inline ? undefined : true} aria-label={modalTitle} onClick={(e) => e.stopPropagation()}>
        {!inline && <div style={headerStyle}>
          <h2 style={titleStyle}>{modalTitle}</h2>
          <button type="button" style={closeButtonStyle} aria-label="ปิดหน้าต่าง" onClick={onClose}>
            ×
          </button>
        </div>}

        {/* SHIFT_TIMING_WINDOW_CONTROL_V1 */}
<form onSubmit={handleSubmit} style={inline ? { ...formStyle, maxHeight: "none" } : formStyle}>
          <div style={inline ? { ...contentStyle, overflowY: "visible", padding: "16px" } : contentStyle}>
            <section style={sectionStyle}>
              <h3 style={{
                ...sectionTitleStyle,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px"
              }}>
                <span>ข้อมูลพื้นฐาน</span>
                {inline && shiftRecordId && (
                  <span style={{
                    color: "#64748b",
                    fontSize: "0.9em",
                    fontWeight: 500,
                    whiteSpace: "nowrap"
                  }}>
                    #{shiftRecordId}
                  </span>
                )}
              </h3>

              <div className="shift-basic-identity-grid" style={{ ...grid2Style, gridTemplateColumns: "minmax(0, 35fr) minmax(0, 65fr)" }}>
                <div style={fieldStyle}>
                  <label style={labelStyle}>{templateMode ? "รหัสแม่แบบ" : "รหัสกะ"}</label>
                  <input
                    style={{ ...inputStyle, background: "#f3f5f8", color: "#526983" }}
                    type="text"
                    placeholder={templateMode ? "#TPL-XXXXX" : "#SH-XXXXX"}
                    title="สร้างรหัสจริงอัตโนมัติเมื่อบันทึก"
                    maxLength={32}
                    value={mode === "create" ? "" : `#${form.shift_code.replace(/^#+/, "")}`} 
                    readOnly
                  />
                </div>

                <div style={fieldStyle}>
                  <label style={labelStyle} htmlFor="shift-name-input">{templateMode ? "ชื่อแม่แบบ" : "ชื่อกะ"}</label>
                  <div style={{ position: "relative", minWidth: 0 }}>
                    <input
                      id="shift-name-input"
                      className="shift-name-validation-input"
                      style={{ ...inputStyle, ...(duplicateName ? { borderColor: "#dc2626" } : {}) }}
                      type="text"
                      placeholder="เช่น กะกลางวัน"
                      maxLength={100}
                      autoComplete="off"
                      aria-invalid={duplicateName}
                      aria-describedby={duplicateName || (nameFocused && nameMatches.length > 0) ? "shift-name-matches" : undefined}
                      value={form.shift_name}
                      onFocus={() => setNameFocused(true)}
                      onBlur={() => setNameFocused(false)}
                      onChange={(e) => handleTextChange("shift_name", e.target.value)}
                    />
                    {(duplicateName || (nameFocused && nameMatches.length > 0)) && (
                      <div id="shift-name-matches" role="status" style={{ position: "absolute", top: "calc(100% + 5px)", left: 0, right: 0, zIndex: 30, border: "1px solid #dbe5ef", borderRadius: 7, background: "#ffffff", boxShadow: "0 5px 14px rgba(27,43,74,.13)", padding: "8px 10px", minWidth: 0, overflowWrap: "anywhere", fontSize: 12, color: "#344b65" }}>
                        {nameFocused && nameMatches.length > 0 && (
                          <>
                            {nameMatches.map(name => <div key={name} style={{ padding: "3px 0", color: name.trim().toLowerCase() === nameQuery ? "#b42318" : "#344b65" }}>{name}</div>)}
                          </>
                        )}
                        {duplicateName && (
                          <>
                            {nameFocused && nameMatches.length > 0 && <hr style={{ border: 0, borderTop: "1px solid #e2e8f0", margin: "5px 0" }} />}
                            <div style={{ color: "#b42318", fontSize: 10, fontWeight: 400 }}>ชื่อนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น</div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div style={grid2Style}>
                {!inline && (
<div style={switchFieldStyle}>
                  <span style={labelStyle}>สถานะใช้งาน</span>
                  <label style={toggleStyle}>
                    <input
                      style={hiddenSwitchInputStyle}
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => handleTextChange("is_active", e.target.checked)}
                    />
                    <span style={sliderStyle(form.is_active)}>
                      <span style={sliderKnobStyle(form.is_active)} />
                    </span>
                  </label>
                </div>
)}

                
              </div>
            </section>

            <section style={sectionStyle}>
              <h3 style={sectionTitleStyle}>เวลาทำงาน</h3>

              <div style={grid2Style}>
                <div style={fieldStyle}>
                  <label style={labelStyle}>เวลาเข้า</label>
                  {inline ? (
                      <div className="shift-rule-time-combined">
                        <input
                    style={timeInputStyle}
                    type="text"
                    inputMode="numeric"
                    placeholder="เช่น 08:00"
                    maxLength={5}
                    value={form.start_time}
                    onChange={(e) => handleTimeChange("start_time", e.target.value)}
                    onBlur={() => handleTimeBlur("start_time")}
                  />
                        <button
                          type="button"
                          className={`shift-rule-open ${form.grace_in_minutes > 0 || form.checkin_open_before_minutes > 0 || form.checkin_open_after_minutes > 0 ? "shift-rule-open-active" : ""}`}
                          aria-label="กติกาเช็กอิน"
                          title="กติกาเช็กอิน"
                          onClick={() => setRuleModal("in")}
                        >
                          <HiOutlineAdjustments size={19} aria-hidden="true" />
                          <span>กติกา</span>
                        </button>
                      </div>
                    ) : (<input
                    style={timeInputStyle}
                    type="text"
                    inputMode="numeric"
                    placeholder="เช่น 08:00"
                    maxLength={5}
                    value={form.start_time}
                    onChange={(e) => handleTimeChange("start_time", e.target.value)}
                    onBlur={() => handleTimeBlur("start_time")}
                  />)}
                </div>

                <div style={fieldStyle}>
                  <label style={labelStyle}>เวลาออก</label>
                  {inline ? (
                      <div className="shift-rule-time-combined">
                        <input
                    style={timeInputStyle}
                    type="text"
                    inputMode="numeric"
                    placeholder="เช่น 17:00"
                    maxLength={5}
                    value={displayEnd}
                    onChange={(e) => changeExtendedEnd(e.target.value)}
                    onBlur={() => {
                      if (/^\d{1,2}$/.test(displayEnd)) changeExtendedEnd(displayEnd.padStart(2, "0") + "00");
                    }}
                  />
                        <button
                          type="button"
                          className={`shift-rule-open ${form.grace_out_minutes > 0 || form.checkout_open_before_minutes > 0 || form.checkout_open_after_minutes > 0 ? "shift-rule-open-active" : ""}`}
                          aria-label="กติกาเช็กเอาต์"
                          title="กติกาเช็กเอาต์"
                          onClick={() => setRuleModal("out")}
                        >
                          <HiOutlineAdjustments size={19} aria-hidden="true" />
                          <span>กติกา</span>
                        </button>
                      </div>
                    ) : (<input
                    style={timeInputStyle}
                    type="text"
                    inputMode="numeric"
                    placeholder="เช่น 17:00"
                    maxLength={5}
                    value={form.end_time}
                    onChange={(e) => handleTimeChange("end_time", e.target.value)}
                    onBlur={() => handleTimeBlur("end_time")}
                  />)}
                </div>
              </div>

{/* SHIFT_OVERNIGHT_IN_WORKING_HOURS_V1 */}



              <div style={grid2Style}>
                <div style={fieldStyle}>
                  <label style={labelStyle}>เวลาพัก (นาที)</label>
                  

{/* SHIFT_BREAK_THREE_MODES_V1 */}
<div className="shift-break-combined">
  <select
    aria-label="รูปแบบเวลาพัก"
    value={breakMode}
    onChange={(event) => {
      const mode = event.target.value as
        "NONE" | "FLEX" | "SCHEDULED";

      setBreakMode(mode);

      setForm(prev => {
        if (mode === "NONE") {
          return {
            ...prev,
            break_minutes: 0,
            break_start_time: null,
            break_end_time: null
          };
        }

        if (mode === "FLEX") {
          return {
            ...prev,
            break_minutes: prev.break_minutes || 60,
            break_start_time: null,
            break_end_time: null
          };
        }

        return {
          ...prev,
          break_minutes: 0,
          break_start_time: null,
          break_end_time: null
        };
      });
    }}
  >
    <option value="NONE">ไม่พัก</option>
    <option value="FLEX">ไม่กำหนด</option>
    <option value="SCHEDULED">กำหนดเวลา</option>
  </select>

  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.break_minutes}
                    onChange={(e) => handleNumberChange("break_minutes", e.target.value)} aria-label="จำนวนนาทีพัก" disabled={breakMode === "NONE"} readOnly={breakMode === "SCHEDULED"} />
</div>


                </div>

                
              </div>
              <div className="shift-break-time-field">
  <label style={labelStyle}>
    เริ่มพัก / สิ้นสุดพัก (ถ้ามี)
  </label>
  <div className="shift-break-time-pair">
    <input style={timeInputStyle} type="text" inputMode="numeric" placeholder={breakMode === "NONE" ? "ไม่มี" : breakMode === "FLEX" ? "เวลาใดก็ได้" : "เช่น 12:00"} maxLength={5}
                    value={breakMode === "SCHEDULED" ? (form.break_start_time ?? "") : ""} onChange={(event) => handleTimeChange("break_start_time", event.target.value)}
                    onBlur={() => handleTimeBlur("break_start_time")}  disabled={breakMode !== "SCHEDULED"} />
    <input style={timeInputStyle} type="text" inputMode="numeric" placeholder={breakMode === "NONE" ? "ไม่มี" : breakMode === "FLEX" ? "เวลาใดก็ได้" : "เช่น 13:00"} maxLength={5}
                    value={breakMode === "SCHEDULED" ? (form.break_end_time ?? "") : ""} onChange={(event) => handleTimeChange("break_end_time", event.target.value)}
                    onBlur={() => handleTimeBlur("break_end_time")}  disabled={breakMode !== "SCHEDULED"} />
  </div>
</div>

<div className="shift-overnight-area">
  <div className="shift-overnight-control" style={switchFieldStyle}>
                  <span style={labelStyle}>Overnight</span>
                  <label style={toggleStyle}>
                    <input
                      style={hiddenSwitchInputStyle}
                      type="checkbox"
                      checked={inline ? extendedMode : form.crosses_midnight}
                      onChange={(e) =>
                        inline ? toggleExtendedMode(e.target.checked) : handleTextChange("crosses_midnight", e.target.checked)
                      }
                    />
                    <span style={sliderStyle(inline ? extendedMode : form.crosses_midnight)}>
                      <span style={sliderKnobStyle(inline ? extendedMode : form.crosses_midnight)} />
                    </span>
                  </label>
                </div>

  {(() => {
    const startMinute = isValidTimeFormat(form.start_time) ? toMinutes(form.start_time) : null;
    const endMinute = isValidTimeFormat(form.end_time) ? toMinutes(form.end_time) + (form.crosses_midnight ? 1440 : 0) : null;
    const total = startMinute !== null && endMinute !== null ? endMinute - startMinute : null;
    const valid = total !== null && total > 0;
    const formatClock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

    const segments: {
      from: number;
      to: number;
      type: "rest" | "ot";
    }[] = [];

    if (valid && startMinute !== null && endMinute !== null) {
      if (
        breakMode === "SCHEDULED" &&
        form.break_start_time &&
        form.break_end_time &&
        isValidTimeFormat(form.break_start_time) &&
        isValidTimeFormat(form.break_end_time)
      ) {
        let restStart = toMinutes(form.break_start_time);
        let restEnd = toMinutes(form.break_end_time);

        if (restStart < startMinute) restStart += 1440;
        if (restEnd < restStart) restEnd += 1440;

        if (
          restStart >= startMinute &&
          restEnd <= endMinute &&
          restEnd > restStart
        ) {
          segments.push({
            from: restStart,
            to: restEnd,
            type: "rest"
          });
        }
      }

      if (
        form.overtime_mode === "FIXED" &&
        form.overtime_start_time &&
        form.overtime_end_time &&
        isValidTimeFormat(form.overtime_start_time) &&
        isValidTimeFormat(form.overtime_end_time)
      ) {
        let otStart = toMinutes(form.overtime_start_time);
        let otEnd = toMinutes(form.overtime_end_time);

        if (form.crosses_midnight && otStart < startMinute) {
          otStart += 1440;
        }

        if (otEnd < otStart) otEnd += 1440;

        if (otEnd > otStart) {
          segments.push({
            from: otStart,
            to: otEnd,
            type: "ot"
          });
        }
      }
    }


    let legendOT: number | null = 0;

    if (form.overtime_mode === "FIXED") {
      const start = form.overtime_start_time;
      const end = form.overtime_end_time;

      if (start && end &&
          isValidTimeFormat(start) &&
          isValidTimeFormat(end)) {
        legendOT = (
          toMinutes(end) - toMinutes(start) + 1440
        ) % 1440;
      }
    } else if (form.overtime_mode === "ADDITIONAL") {
      legendOT = null;

      if (additionalEndFixed &&
          isValidTimeFormat(form.end_time) &&
          isValidTimeFormat(additionalEndTime)) {
        legendOT = (
          toMinutes(additionalEndTime) -
          toMinutes(form.end_time) + 1440
        ) % 1440;
      }
    }


    // Flexible breaks have a duration, but no known time range to draw.

    const days = (inline ? extendedMode : form.crosses_midnight) ? [0, 1] : [0];
    return (
      <div className="shift-overnight-preview">
        {days.map(index => {
          const base = index * 1440;
          const from = valid && startMinute !== null ? Math.max(0, Math.min(1440, startMinute - base)) : 0;
          const to = valid && endMinute !== null ? Math.max(0, Math.min(1440, endMinute - base)) : 0;
          const width = Math.max(0, to - from);
          const name = index === 0 ? "วันนี้" : "วันถัดไป";
          const range = width > 0 ? `${formatClock(from)}–${formatClock(to)}` : "—";
          return (
            <div className="shift-day-row" key={index}>
              <div className="shift-day-heading"><strong>{name}</strong><span>{range}</span></div>
              <div className="shift-day-track" role="img" aria-label={`${name} ${range}`}>
                {width > 0 && <span className="shift-day-active" style={{ left: `${from / 1440 * 100}%`, width: `${width / 1440 * 100}%` }} />}
                {segments.map((segment, segmentIndex) => {
                  const left = Math.max(segment.from, base);
                  const right = Math.min(segment.to, base + 1440);

                  if (right <= left) return null;

                  return (
                    <span
                      key={segmentIndex}
                      className={`shift-day-active shift-day-${segment.type}`}
                      style={{
                        left: `${(left - base) / 1440 * 100}%`,
                        width: `${(right - left) / 1440 * 100}%`
                      }}
                    />
                  );
                })}

              </div>
              <div className="shift-day-axis">
                {[0, 6, 12, 18, 24].map(hour => (
                  <span className="shift-day-tick" key={hour}>
                    <span>{String(hour).padStart(2, "0")}:00</span>
                    {index === 1 && <small className="shift-day-extended">({hour + 24}:00)</small>}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
        
        
        <div className="shift-day-legend">
          <span className="shift-legend-item">
            <i className="shift-legend-work" />
            {`${shiftDurationLabel(calculateWorkMinutes(form))} - `}
            เวลาทำงาน
          </span>

          <span className="shift-legend-item">
            <i className="shift-legend-rest" />
            {`${Number(form.break_minutes || 0)} นาที - `}
            เวลาพัก
          </span>

          <span className="shift-legend-item">
            <i className="shift-legend-ot" />
            {`${legendOT === null ? "ตามจริง" : shiftDurationLabel(legendOT)} - `}
            OT
          </span>
        </div>
        {total === null ? <p className="shift-day-hint">กรุณาระบุเวลาเริ่มงานและสิ้นสุดงาน</p> : total <= 0 ? <p className="shift-day-hint" role="alert">เวลาสิ้นสุดงานต้องมากกว่าเวลาเริ่มงาน</p> : total >= 1440 ? <p className="shift-day-hint" role="alert" style={{ color: "#9b2c22" }}>ระยะเวลากะต้องน้อยกว่า 24 ชั่วโมง</p> : null}
      </div>
    );
  })()}
            </div>
</section>

            <section style={sectionStyle}>
              <h3 style={sectionTitleStyle}>OT ตามกะ</h3>
              <div style={fieldStyle}>
                <label style={labelStyle}>รูปแบบ OT</label>
                <select style={inputStyle} value={form.overtime_mode} onChange={(event) => {
                  const overtimeMode = event.target.value as ShiftFormValues["overtime_mode"];
                  setForm((previous) => ({
                    ...previous,
                    overtime_mode: overtimeMode,
                    overtime_start_time: overtimeMode === "FIXED" ? previous.overtime_start_time : null,
                    overtime_end_time: overtimeMode === "FIXED" ? previous.overtime_end_time : null,
                  }));
                }}>
                  <option value="NONE">ไม่มี OT</option>
                  <option value="ADDITIONAL">OT หลังเลิกกะตามเวลาออกจริง</option>
                  <option value="FIXED">OT ช่วงเวลาคงที่</option>
                </select>
              </div>
              <div style={grid2Style}>
                <div style={fieldStyle}>
                  <label style={labelStyle}>{form.overtime_mode === "ADDITIONAL" ? "เริ่ม OT (หลังกะ)" : "เริ่ม OT"}</label>
                  <input style={timeInputStyle} type="text" inputMode="numeric" placeholder="เช่น 17:00" maxLength={5}
                    value={form.overtime_mode === "ADDITIONAL" ? form.end_time : (form.overtime_start_time ?? "")}
                    onChange={(event) => handleTimeChange("overtime_start_time", event.target.value)}
                    onBlur={() => handleTimeBlur("overtime_start_time")}  readOnly={form.overtime_mode === "ADDITIONAL"} disabled={form.overtime_mode === "NONE"} />
                </div>
                
{/* SINGLE_SHIFT_COMBINED_OT_END */}
{inline && form.overtime_mode === "ADDITIONAL" ? (
  <div style={fieldStyle}>
    <label style={labelStyle}>
      สิ้นสุด OT (หลังกะ)
    </label>

    <div
      className="shift-ot-end-combined"
      style={{
        display: "flex",
        alignItems: "stretch",
        width: "100%",
        height: 40,
        border: "1px solid #cbd8e7",
        borderRadius: 7,
        background: "#fff",
        overflow: "hidden",
        boxSizing: "border-box"
      }}
    >
      <select
        aria-label="รูปแบบสิ้นสุด OT"
        value={additionalEndFixed ? "FIX" : "AUTO"}
        onChange={event => {
          const fixed = event.target.value === "FIX";
          setAdditionalEndFixed(fixed);
          if (!fixed) setAdditionalEndTime("");
        }}
        style={{
          width: "38%",
          minWidth: 0,
          height: "100%",
          padding: "0 8px",
          border: 0,
          borderRight: "1px solid #cbd8e7",
          borderRadius: 0,
          outline: "none",
          boxShadow: "none",
          background: "transparent",
          color: "#1b2b4a",
          font: "inherit",
          fontSize: 13
        }}
      >
        <option value="AUTO">ไม่กำหนด</option>
        <option value="FIX">กำหนด</option>
      </select>

      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        aria-label="เวลาสิ้นสุด OT"
        placeholder={
          additionalEndFixed
            ? "เช่น 23:00"
            : "อัตโนมัติ"
        }
        value={additionalEndTime}
        disabled={!additionalEndFixed}
        onChange={event =>
          setAdditionalEndTime(event.target.value)
        }
        style={{
          flex: 1,
          width: "62%",
          minWidth: 0,
          height: "100%",
          padding: "0 10px",
          border: "0",
          borderRadius: 0,
          outline: "none",
          boxShadow: "none",
          background: "transparent",
          color: "#1b2b4a",
          font: "inherit",
          fontSize: 13
        }}
      />
    </div>
  </div>
) : (
<div style={fieldStyle}>
                  <label style={labelStyle}>{form.overtime_mode === "ADDITIONAL" ? "สิ้นสุด OT (หลังกะ)" : "สิ้นสุด OT"}</label>
                  <input style={timeInputStyle} type="text" inputMode="numeric" placeholder="เช่น 20:00" maxLength={5} disabled={form.overtime_mode !== "FIXED"}
                    value={form.overtime_end_time ?? ""}
                    onChange={(event) => handleTimeChange("overtime_end_time", event.target.value)}
                    onBlur={() => handleTimeBlur("overtime_end_time")} />
                </div>
)}

              </div>
            </section>

            <section style={sectionStyle} className="shift-rule-original-section">
              <h3 style={sectionTitleStyle}>กติกาการลงเวลา</h3>

              <div className="shift-timing-group">
                
                <div className="shift-timing-fields">
                  <div style={fieldStyle}>
                  <label style={labelStyle}>ผ่อนผันเวลาเข้างาน (นาที)</label>
                  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.grace_in_minutes}
                    onChange={(e) =>
                      handleNumberChange("grace_in_minutes", e.target.value)
                    }
                  />
                </div>
<div style={fieldStyle}>
                  <label style={labelStyle}>เปิดเช็กอินก่อนเวลา (นาที)</label>
                  
{inline ? (
  <div className="shift-timing-window-combined">
    <select
      aria-label="เปิดเช็กอินก่อนเวลา - รูปแบบ"
      value={form.checkin_open_before_minutes > 0 ? "FIX" : "AUTO"}
      onChange={event =>
        handleNumberChange(
          "checkin_open_before_minutes",
          event.target.value === "FIX"
            ? String(form.checkin_open_before_minutes || 1)
            : "0"
        )
      }
    >
      <option value="FIX">กำหนด</option>
      <option value="AUTO">ไม่กำหนด</option>
    </select>

    <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkin_open_before_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkin_open_before_minutes", e.target.value)
                    }
                   disabled={form.checkin_open_before_minutes === 0} aria-label="จำนวนนาที" />
  </div>
) : (
  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkin_open_before_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkin_open_before_minutes", e.target.value)
                    }
                  />
)}
                </div>
<div style={fieldStyle}>
                  <label style={labelStyle}>เปิดเช็กอินหลังเวลา (นาที)</label>
                  
{inline ? (
  <div className="shift-timing-window-combined">
    <select
      aria-label="เปิดเช็กอินหลังเวลา - รูปแบบ"
      value={form.checkin_open_after_minutes > 0 ? "FIX" : "AUTO"}
      onChange={event =>
        handleNumberChange(
          "checkin_open_after_minutes",
          event.target.value === "FIX"
            ? String(form.checkin_open_after_minutes || 1)
            : "0"
        )
      }
    >
      <option value="FIX">กำหนด</option>
      <option value="AUTO">ไม่กำหนด</option>
    </select>

    <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkin_open_after_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkin_open_after_minutes", e.target.value)
                    }
                   disabled={form.checkin_open_after_minutes === 0} aria-label="จำนวนนาที" />
  </div>
) : (
  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkin_open_after_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkin_open_after_minutes", e.target.value)
                    }
                  />
)}
                </div>
                </div>
              </div>

              <div className="shift-timing-group">
                
                <div className="shift-timing-fields">
                  <div style={fieldStyle}>
                  <label style={labelStyle}>ผ่อนผันเวลาออกงาน (นาที)</label>
                  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.grace_out_minutes}
                    onChange={(e) =>
                      handleNumberChange("grace_out_minutes", e.target.value)
                    }
                  />
                </div>
<div style={fieldStyle}>
                  <label style={labelStyle}>เปิดเช็กเอาต์ก่อนเวลา (นาที)</label>
                  
{inline ? (
  <div className="shift-timing-window-combined">
    <select
      aria-label="เปิดเช็กเอาต์ก่อนเวลา - รูปแบบ"
      value={form.checkout_open_before_minutes > 0 ? "FIX" : "AUTO"}
      onChange={event =>
        handleNumberChange(
          "checkout_open_before_minutes",
          event.target.value === "FIX"
            ? String(form.checkout_open_before_minutes || 1)
            : "0"
        )
      }
    >
      <option value="FIX">กำหนด</option>
      <option value="AUTO">ไม่กำหนด</option>
    </select>

    <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkout_open_before_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkout_open_before_minutes", e.target.value)
                    }
                   disabled={form.checkout_open_before_minutes === 0} aria-label="จำนวนนาที" />
  </div>
) : (
  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkout_open_before_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkout_open_before_minutes", e.target.value)
                    }
                  />
)}
                </div>
<div style={fieldStyle}>
                  <label style={labelStyle}>เปิดเช็กเอาต์หลังเวลา (นาที)</label>
                  
{inline ? (
  <div className="shift-timing-window-combined">
    <select
      aria-label="เปิดเช็กเอาต์หลังเวลา - รูปแบบ"
      value={form.checkout_open_after_minutes > 0 ? "FIX" : "AUTO"}
      onChange={event =>
        handleNumberChange(
          "checkout_open_after_minutes",
          event.target.value === "FIX"
            ? String(form.checkout_open_after_minutes || 1)
            : "0"
        )
      }
    >
      <option value="FIX">กำหนด</option>
      <option value="AUTO">ไม่กำหนด</option>
    </select>

    <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkout_open_after_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkout_open_after_minutes", e.target.value)
                    }
                   disabled={form.checkout_open_after_minutes === 0} aria-label="จำนวนนาที" />
  </div>
) : (
  <input
                    style={inputStyle}
                    type="number"
                    min={0}
                    placeholder="0"
                    value={form.checkout_open_after_minutes}
                    onChange={(e) =>
                      handleNumberChange("checkout_open_after_minutes", e.target.value)
                    }
                  />
)}
                </div>
                </div>
              </div>

            </section>

            {inline && <section style={sectionStyle}>
  <h3 style={sectionTitleStyle}>สถานะการใช้งาน</h3>

  <div className="shift-usage-grid" style={grid2Style}>
      <div
        className="shift-usage-status"
        style={fieldStyle}
      >
        <label style={labelStyle}>{templateMode ? "สถานะแม่แบบกะ" : "สถานะกะงาน"}</label>

        <div className="shift-usage-status-control">
          <label style={toggleStyle}>
            <input
              style={hiddenSwitchInputStyle}
              type="checkbox"
              checked={form.is_active}
              onChange={(e) =>
                handleTextChange(
                  "is_active",
                  e.target.checked
                )
              }
              aria-label={templateMode ? "สถานะแม่แบบกะ" : "สถานะกะงาน"}
            />
            <span style={sliderStyle(form.is_active)}>
              <span
                style={sliderKnobStyle(form.is_active)}
              />
            </span>
          </label>

          <span className="shift-usage-status-value">
            {form.is_active ? "ใช้งาน" : "ไม่ใช้งาน"}
          </span>
        </div>
      </div>
  </div>
</section>}



          </div>

          {validationError && <p role="alert" style={{ margin: "0 24px 12px", padding: "10px 12px", borderRadius: 9, color: "#9b2c22", background: "#fff0ee" }}>{validationError}</p>}
          <div style={footerStyle}>
            <button type="submit" disabled={duplicateName} style={saveButtonStyle}>
              {inline && <Save size={16} aria-hidden="true" style={{ marginRight: 7, verticalAlign: "middle" }} />}
              บันทึก
</button>
            {!inline && (
<button type="button" style={resetButtonStyle} onClick={handleReset}>
              ล้างข้อมูล
            </button>
)}
            <button type="button" style={cancelButtonStyle} onClick={onClose}>
              ยกเลิก
            </button>
          </div>
        {inline && ruleModal && (
              <ShiftRuleModal
                direction={ruleModal}
                values={form}
                onClose={() => setRuleModal(null)}
                onSave={(updates) => {
                  setForm(previous => ({ ...previous, ...updates }));
                  setRuleModal(null);
                }}
              />
            )}
            </form>
      </div>
    </div>
  );
}

const overlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(15, 23, 42, 0.28)",
  backdropFilter: "blur(4px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  zIndex: 1000,
};

const modalStyle: CSSProperties = {
  width: "100%",
  maxWidth: "980px",
  maxHeight: "90vh",
  background: "#ffffff",
  borderRadius: "24px",
  boxShadow: "0 24px 64px rgba(16, 24, 40, 0.18)",
  overflow: "hidden",
  border: "1px solid #e4e7ec",
};

const headerStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  padding: "20px 24px",
  borderBottom: "1px solid #eaecf0",
  background: "#ffffff",
};

const titleStyle: CSSProperties = {
  margin: 0,
  fontSize: "31px",
  fontWeight: 800,
  color: "#101828",
};

const closeButtonStyle: CSSProperties = {
  width: "40px",
  height: "40px",
  border: "none",
  borderRadius: "10px",
  background: "#f2f4f7",
  color: "#344054",
  fontSize: "27px",
  cursor: "pointer",
};

const formStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  maxHeight: "calc(90vh - 81px)",
};

const contentStyle: CSSProperties = {
  padding: "24px",
  overflowY: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "20px",
};

const sectionStyle: CSSProperties = {
  border: "1px solid #eaecf0",
  borderRadius: "18px",
  padding: "18px",
  background: "#fcfcfd",
};

const sectionTitleStyle: CSSProperties = {
  margin: "0 0 16px",
  fontSize: "23px",
  fontWeight: 800,
  color: "#101828",
};

const grid2Style: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "16px",
  marginBottom: "16px",
};

const fieldStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: "8px",
};

const labelStyle: CSSProperties = {
  fontSize: "15px",
  fontWeight: 700,
  color: "#344054",
};

const inputStyle: CSSProperties = {
  width: "100%",
  height: "46px",
  border: "1px solid #d0d5dd",
  borderRadius: "12px",
  padding: "0 14px",
  outline: "none",
  fontSize: "15px",
  color: "#101828",
  background: "#ffffff",
  boxSizing: "border-box",
};

const timeInputStyle: CSSProperties = {
  ...inputStyle,
  fontVariantNumeric: "tabular-nums",
  letterSpacing: "0.04em",
};


const switchFieldStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  minHeight: "46px",
  padding: "0 4px 0 0",
};

const toggleStyle: CSSProperties = {
  position: "relative",
  width: "54px",
  height: "30px",
  display: "inline-flex",
  cursor: "pointer",
};

const hiddenSwitchInputStyle: CSSProperties = {
  opacity: 0,
  width: 0,
  height: 0,
  position: "absolute",
};

const sliderStyle = (checked: boolean): CSSProperties => ({
  position: "absolute",
  inset: 0,
  background: checked ? "#2563eb" : "#d0d5dd",
  borderRadius: "999px",
  transition: "0.2s ease",
  boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.03)",
});

const sliderKnobStyle = (checked: boolean): CSSProperties => ({
  position: "absolute",
  left: checked ? "28px" : "4px",
  top: "4px",
  width: "22px",
  height: "22px",
  background: "#ffffff",
  borderRadius: "50%",
  transition: "0.2s ease",
  boxShadow: "0 2px 8px rgba(16, 24, 40, 0.16)",
});

const footerStyle: CSSProperties = {
  display: "flex",
  gap: "12px",
  justifyContent: "flex-start",
  padding: "18px 24px 24px",
  borderTop: "1px solid #eaecf0",
  background: "#ffffff",
};

const saveButtonStyle: CSSProperties = {
  height: "46px",
  padding: "0 18px",
  borderRadius: "12px",
  border: "1px solid #2563eb",
  background: "#2563eb",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 800,
  cursor: "pointer",
};

const resetButtonStyle: CSSProperties = {
  height: "46px",
  padding: "0 18px",
  borderRadius: "12px",
  border: "1px solid #d0d5dd",
  background: "#ffffff",
  color: "#344054",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
};

const cancelButtonStyle: CSSProperties = {
  height: "46px",
  padding: "0 18px",
  borderRadius: "12px",
  border: "1px solid #fda29b",
  background: "#fff5f5",
  color: "#b42318",
  fontSize: "15px",
  fontWeight: 800,
  cursor: "pointer",
};
