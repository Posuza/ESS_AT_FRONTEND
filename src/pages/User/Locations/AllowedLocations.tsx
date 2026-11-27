import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

import BackButton from "@/components/BackButton";
import LocationListLoading from "@/components/LoadingLayout/LocationListLoading";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import Header from "@/layout/Header";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { siteLocationService } from "@/services/siteLocation.service";
import type { AttendanceAllowedLocation } from "@/types/users/attendance";
import type { SiteLocation } from "@/types/admin/siteLocation";

import styles from "./AllowedLocations.module.css";

type Props = {
  empCode: string;
  displayName: string;
  onBack: () => void;
};

const archivedDemoLocationIds = new Set([901, 902, 903, 904]);

export default function AllowedLocations({ empCode, displayName, onBack }: Props) {
  const [locations, setLocations] = useState<SiteLocation[] | null>(null);
  const [selected, setSelected] = useState<AttendanceAllowedLocation | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    withMinimumLoadingTime(siteLocationService.getSiteLocations({ limit: 1000 }))
      .then((result) => {
        if (!cancelled) {
          setLocations(result.filter((location) => !archivedDemoLocationIds.has(location.location_id ?? location.site_location_id ?? -1)));
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "โหลดข้อมูลสถานที่ไม่สำเร็จ");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function showLocation(location: SiteLocation) {
    setSelected({
      location_id: location.location_id ?? location.site_location_id ?? null,
      location_type: "REGISTERED",
      location_name: location.location_name,
      latitude: Number(location.latitude),
      longitude: Number(location.longitude),
      radius_meter: location.radius_meter,
      grace_meter: location.grace_meter,
      location_detail: location.location_detail ?? null,
      radius_status: location.radius_status ?? null,
      radius_status_color: location.radius_status_color ?? null,
      allowed_actions: [],
    });
  }

  return (
    <main className="guts-bg">
      <div className={styles.shell}>
        <section className="guts-home-card" aria-label="ข้อมูลสถานที่">
          <Header empCode={empCode} displayName={displayName} />
          <h1 className={styles.title}>ข้อมูลสถานที่</h1>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {locations && locations.length === 0 && (
            <p className={styles.empty}>ยังไม่มีข้อมูลสถานที่</p>
          )}
          <section className={styles.locationList} aria-label="รายการสถานที่">
            <h2 className={styles.listHeader}>สถานที่ทั้งหมด</h2>
            <div className={styles.locationItems}>
              {!locations && !error && <LocationListLoading variant="sites" />}
              {locations?.map((location) => (
                <button
                  className={styles.locationRow}
                  key={location.location_id ?? location.site_location_id ?? location.location_name}
                  onClick={() => showLocation(location)}
                  type="button"
                >
                  <span className={styles.locationIcon} aria-hidden="true"><MapPin size={20} strokeWidth={2} /></span>
                  <span className={styles.locationText}>
                    <span className={styles.locationName}>{location.location_name}</span>
                    <small>รัศมี {location.radius_meter} เมตร</small>
                  </span>
                </button>
              ))}
            </div>
          </section>
          <div className={styles.bottom}><BackButton onClick={onBack} /></div>
        </section>
      </div>

      {selected && <LocationMapModal location={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}
