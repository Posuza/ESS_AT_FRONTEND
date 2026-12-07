import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import type { ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import type { ShiftListRecord } from "../SchedulesController";
import ShiftPage from "./ShiftPage";

// The template API currently exposes shift_id/code/name as wire aliases for
// template_id/code/name. Convert only for display; all writes remain template scoped.
type Template = ShiftFormValues & {
  shift_id: string;
  created_at?: string;
  updated_at?: string;
  created_by?: string;
  updated_by?: string | null;
};
function toListRecord(item: Template): ShiftListRecord {
  return { ...item, id: item.shift_id, code: item.shift_code, name: item.shift_name,
    start: item.start_time.slice(0, 5), end: item.end_time.slice(0, 5) };
}
export default function ShiftTemplates({ userCode, teamMode = false }: { userCode: string; teamMode?: boolean }) {
  const [items, setItems] = useState<ShiftListRecord[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    const endpoint = teamMode ? "/team-schedules/shift-templates" : "/shift-templates/";
    const rows: Template[] = [];
    const limit = 100;
    for (let skip = 0; ; skip += limit) {
      const batch = await api.get<Template[]>(endpoint, { skip, limit, ...(teamMode ? { management: true } : {}) });
      rows.push(...batch);
      if (batch.length < limit) break;
    }
    setItems(rows.map(toListRecord));
  }, [teamMode]);
  useEffect(() => {
    setLoading(true); setError("");
    void reload().catch(e => setError(e instanceof Error ? e.message : String(e))).finally(() => setLoading(false));
  }, [reload, userCode]);
  return <>
    {loading ? <p role="status">กำลังโหลดแม่แบบกะ...</p> : <ShiftPage
      key={`templates-${teamMode}-${userCode}`}
      templateMode section="shifts" teamMode={teamMode}
      currentUserCode={userCode} data={{ shifts: items }}
      error={error} setError={setError} reload={reload}
    />}
  </>;
}
