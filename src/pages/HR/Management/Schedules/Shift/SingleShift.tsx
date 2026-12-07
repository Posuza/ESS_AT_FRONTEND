import { IoChevronBackOutline } from "react-icons/io5";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Clock3, Info, X } from "lucide-react";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import styles from "./SingleShift.module.css";

type Props = {
  existingNames?: string[];
  dialogMode?: boolean;
  initialCreateType?: "WORK" | "OFF" | "HOLIDAY";
  title: string;
  rows: [string, string][];
  onBack: () => void;
  createMode?: boolean;
  allowTemplates?: boolean;
  teamMode?: boolean;
  templateMode?: boolean;
  editValues?: Partial<ShiftFormValues>;
  onSave?: (values: ShiftFormValues) => void;
  busy?: boolean;
  error?: string;
};

export default function SingleShift({
  title, rows, onBack, editValues, onSave, existingNames, initialCreateType, dialogMode = false,
  createMode = false, allowTemplates = false, teamMode = false, templateMode = false, busy = false, error
}: Props) {
  const [templates, setTemplates] = useState<Array<ShiftFormValues & { shift_id: string }>>([]);
  const [templateId, setTemplateId] = useState("");
  const [useTemplate, setUseTemplate] = useState(false);
  const [templateError, setTemplateError] = useState("");
  const [templateLoading, setTemplateLoading] = useState(false);
  useEffect(() => {
    if (!createMode || !allowTemplates) return;
    let live = true;
    setTemplateLoading(true); setTemplateError("");
    const load = async () => {
      const rows: Array<ShiftFormValues & { shift_id: string }> = [];
      for (let skip = 0; ; skip += 100) {
        const batch = await api.get<Array<ShiftFormValues & { shift_id: string }>>(teamMode ? "/team-schedules/shift-templates" : "/shift-templates/", { is_active: true, limit: 100, skip });
        rows.push(...batch.filter(t => t.is_active && (!t.shift_type || t.shift_type === "WORK" || t.shift_type === "OTHER")));
        if (batch.length < 100) break;
      }
      if (live) setTemplates(rows);
    };
    void load().catch(e => { if (live) setTemplateError(e instanceof Error ? e.message : "โหลดแม่แบบไม่สำเร็จ"); }).finally(() => { if (live) setTemplateLoading(false); });
    return () => { live = false; };
  }, [createMode, allowTemplates, teamMode]);
  const [copiedValues, setCopiedValues] = useState<Partial<ShiftFormValues> | undefined>();
  const [initialTypedValues] = useState<Partial<ShiftFormValues> | undefined>(() => initialCreateType ? {shift_type:initialCreateType, ...(initialCreateType==="WORK"?{}:{start_time:"00:00",end_time:"23:59",break_minutes:1439,break_start_time:"00:00",break_end_time:"23:59"})} : undefined);
  const recordLabel = templateMode ? "แม่แบบกะ" : "กะงาน";
  const editing = Boolean(editValues && onSave);
  const formVisible = Boolean((createMode || editing) && onSave);
  const shiftRecordId = title.match(/#\s*(\d+)/)?.[1];
  const cleanTitle = title.replace(/\s*#\s*\d+\b/, "").trim();

  return <article
    className={styles.page}
    data-schedule-detail="true"
  >
    <header className={styles.header}>
      {!dialogMode && (
      <button
        type="button"
        className={styles.back}
        onClick={onBack}
        disabled={busy}
        aria-label={`กลับไป${recordLabel}`}
      >
        <IoChevronBackOutline size={26} aria-hidden="true" />
      </button>
      )}
      <span className={styles.icon}>
        <Clock3 size={21} />
      </span>
      <div className={styles.heading}>
        <h2>{createMode ? `เพิ่ม${recordLabel}` : editing ? `แก้ไข${cleanTitle}` : cleanTitle}</h2>
        <p>{createMode ? `สร้างข้อมูล${recordLabel}ใหม่` : editing ? `แก้ไขข้อมูล${recordLabel}` : `รายละเอียด${recordLabel}`}</p>
      </div>
      {dialogMode && <button type="button" aria-label="ปิด" title="ปิด" disabled={busy} onClick={onBack} style={{marginLeft:"auto",flex:"none",width:36,height:36,display:"grid",placeItems:"center",border:"1px solid #d5dfe8",borderRadius:7,background:"#fff",color:"#205570",cursor:busy?"default":"pointer"}}><X size={20}/></button>}
    </header>

    {error && <p className={styles.error} role="alert">{error}</p>}

    {createMode && allowTemplates && (
      <section className={styles.templatePicker}>
        <label htmlFor="shift-template-mode">เลือกแม่แบบกะ</label>
        <div className={styles.templateSplit}>
          <select id="shift-template-mode" aria-label="การใช้แม่แบบกะ" value={useTemplate ? "yes" : "no"} disabled={busy} onChange={event => {
            setUseTemplate(event.target.value === "yes");
            setTemplateId("");
            setCopiedValues(undefined);
          }}>
            <option value="no">ไม่ใช้แม่แบบ</option>
            <option value="yes">ใช้แม่แบบ</option>
          </select>
          <select id="shift-template-picker" aria-label="เลือกแม่แบบกะ" value={templateId} disabled={!useTemplate || busy || templateLoading || !!templateError || !templates.length} onChange={event => {
            const id = event.target.value;
            setTemplateId(id);
            const item = templates.find(t => String(t.shift_id) === id);
            setCopiedValues(item ? { ...item, shift_code: "", shift_name: "" } : undefined);
          }}>
            <option value="">เลือกแม่แบบกะ</option>
            {templates.map(t => <option key={t.shift_id} value={t.shift_id}>{t.shift_name} ({t.start_time.slice(0,5)} – {t.end_time.slice(0,5)})</option>)}
          </select>
        </div>
        <div className={`${styles.templateInfo} ${useTemplate ? styles.templateInfoActive : styles.templateInfoInactive}`} >
          <Info size={16} aria-hidden="true" />
        {!useTemplate ? (
          <p role="status">ไม่ใช้แม่แบบ: กำหนดข้อมูลกะงานใหม่ด้วยตนเอง</p>
        ) : templateLoading ? (
          <p role="status">กำลังโหลดแม่แบบ...</p>
        ) : templateError ? (
          <p role="alert">{templateError}</p>
        ) : !templates.length ? (
          <p role="status">ไม่พบแม่แบบกะที่ใช้งาน</p>
        ) : !templateId ? (
          <p role="status">กรุณาเลือกแม่แบบกะก่อนบันทึก ระบบจะนำข้อมูลแม่แบบมาใส่ในแบบฟอร์ม</p>
        ) : (
          <p role="status">ใช้แม่แบบ: สามารถปรับข้อมูลก่อนบันทึกได้ การเปลี่ยนแม่แบบจะแทนที่ข้อมูลในแบบฟอร์ม</p>
        )}
        </div>
      </section>
    )}
    {formVisible && onSave ? (
      <ShiftFormModal
        existingNames={existingNames}
        templateMode={templateMode}
        shiftRecordId={createMode ? undefined : shiftRecordId}
        isOpen
        inline
        mode={createMode ? "create" : "edit"}
        key={`${templateMode ? "template" : "shift"}-${createMode ? (useTemplate ? templateId || "pending" : "custom") : shiftRecordId}`}
        initialValues={createMode ? copiedValues ?? initialTypedValues : editValues}
        onClose={() => { if (!busy) onBack(); }}
        onSubmit={values => {
          if (createMode && allowTemplates && useTemplate && !templateId) {
            document.getElementById("shift-template-picker")?.focus();
            return;
          }
          onSave(createMode && templateId ? { ...values, template_id: templateId } : values);
        }}
      />
    ) : (
      <section className={styles.section}>
        <h3>ข้อมูล{recordLabel}</h3>
        <dl>
          {rows.map(([name, value], index) => (
            <div key={`${index}-${name}`}>
              <dt>{name}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
    )}
  </article>;
}
