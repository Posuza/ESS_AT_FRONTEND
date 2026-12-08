import DismissibleNotice from "@/components/Management/DismissibleNotice";
import ReadinessSuccessModal from "@/components/Modal/ReadinessSuccessModal";
import { useEffect, useState } from "react";
import BackButton from "@/components/BackButton";
import Header from "@/layout/Header";
import api from "@/lib/api";
import { siteLocationService } from "@/services/siteLocation.service";
import type { SiteLocation } from "@/types/admin/siteLocation";
import type { ManagementRole } from "@/utils/adminAccess";
import HRWorkPlaceLocation, { type HRLocation } from "@/pages/HR/Management/WorkPlaceLocation/WorkPlaceLocation";
import SingleWorkPlaceLocation from "./SingleWorkPlaceLocation";
import styles from "./WorkPlaceLocation.module.css";

type Props = { empCode: string; displayName: string; onBack: () => void; role?: ManagementRole };

function toLocation(site: SiteLocation): HRLocation {
  return {
    id: site.location_id ?? site.site_location_id ?? 0,
    location_code: site.location_code,
    contract_code: "",
    name: site.location_name,
    latitude: Number(site.latitude),
    longitude: Number(site.longitude),
    radius_meter: site.radius_meter,
    grace_meter: site.grace_meter,
    location_detail: site.location_detail ?? null,
    remark: site.remark ?? site.location_detail ?? null,


    is_active: site.is_active,
    created_by: site.created_by ?? undefined,
    updated_by: site.updated_by,
    created_at: site.created_at,
    updated_at: site.updated_at,
  };
}

export default function WorkPlaceLocation({ empCode, displayName, onBack, role }: Props) {
  const [locations, setLocations] = useState<HRLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationSaved, setLocationSaved] = useState(false);
  const [locationEditorPageOpen,setLocationEditorPageOpen]=useState(false);
  const [editor, setEditor] = useState<HRLocation | "new" | null>(null);

  const reload = async (minimumLoadingMs = 0) => {
    const startedAt = performance.now();
    if (minimumLoadingMs > 0) setLoading(true);
    try {
      const sites = await siteLocationService.getSiteLocations({ limit: 1000 });
      const mapped = await Promise.all(sites.map(async site => {
        const location = toLocation(site);
        try {
          const permission = await api.get<{can_manage:boolean;is_assigned:boolean}>(`/site-locations/${location.id}/management-permissions`);
          return {...location,...permission};
        } catch { return {...location,can_manage:false}; }
      }));
      setLocations(mapped);
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "โหลดข้อมูลสถานที่ไม่สำเร็จ");
      throw reason;
    } finally {
      const remaining = minimumLoadingMs - (performance.now() - startedAt);
      if (remaining > 0) await new Promise(resolve => window.setTimeout(resolve, remaining));
      setLoading(false);
    }
  };

  useEffect(() => { void reload(800).catch(() => {}); }, []);
  const canEditAll = role === "hr" || role === "admin" || role === "super_admin";

  return <main className={styles.page}>
    <div className={styles.shell}>
      <Header empCode={empCode} displayName={displayName} centerUserCard />
      <ReadinessSuccessModal open={locationSaved} title="บันทึกสำเร็จ" message="บันทึกสถานที่แล้ว" onOk={() => setLocationSaved(false)} onClose={() => setLocationSaved(false)} />
      {editor ? <SingleWorkPlaceLocation
        key={editor === "new" ? "new" : editor.id}
        location={editor === "new" ? undefined : editor}
        onBack={() => setEditor(null)}
        onSaved={async () => { await reload().catch(() => {}); setEditor(null); setLocationSaved(true); }}
      /> : <>
        {error && <DismissibleNotice role="alert" className={styles.error} message={error}>{error}</DismissibleNotice>}
        <HRWorkPlaceLocation onEditorPageChange={setLocationEditorPageOpen} canManageAssignments={canEditAll || role === "supervisor"} locations={locations} loading={loading} onCreate={() => { setLocationSaved(false); setEditor("new"); }} onEdit={(location) => { setLocationSaved(false); setEditor(location); }} onReload={() => reload()} canEditLocation={(location) => location.can_manage ?? (canEditAll || location.created_by === empCode)} />
        {!locationEditorPageOpen && <div className={styles.back}><BackButton onClick={onBack} /></div>}
      </>}
    </div>
  </main>;
}
