import { locationStatusStyle } from "@/lib/locationStatus";
import { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

import BackButton from "@/components/BackButton";
import LocationListLoading from "@/components/LoadingLayout/LocationListLoading";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import Header from "@/layout/Header";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { attendanceService } from "@/services/attendance.service";
import { siteLocationService } from "@/services/siteLocation.service";
import type { AttendanceAllowedLocation } from "@/types/users/attendance";


import styles from "./AllowedLocations.module.css";

type Props = {
  empCode: string;
  displayName: string;
  onBack: () => void;
};



export default function AllowedLocations({ empCode, displayName, onBack }: Props) {
  const [locations, setLocations] = useState<AttendanceAllowedLocation[] | null>(null);
  const [selected, setSelected] = useState<AttendanceAllowedLocation | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    withMinimumLoadingTime(Promise.all([siteLocationService.getActiveSiteLocations("personal"), attendanceService.getContext(undefined, true)]))
      .then(([sites, result]) => {
        if (!cancelled) {
          if (!result.group_location_statuses) throw new Error("ไม่สามารถโหลดสถานะกลุ่มผู้ใช้ได้");
          const statuses = result.group_location_statuses;
          setLocations(sites.filter(site => site.is_active).map(site => {
            const id = site.location_id ?? site.site_location_id ?? null;
            return {
              location_id: id, location_type: "SPECIFIED" as const,
              location_name: site.location_name,
              latitude: site.latitude == null ? null : Number(site.latitude),
              longitude: site.longitude == null ? null : Number(site.longitude),
              radius_meter: site.radius_meter, grace_meter: site.grace_meter,
              location_detail: site.location_detail ?? null,
              assignment_status: statuses[String(id)] ?? null,
              allowed_actions: [],
            };
          }).sort((a, b) => Number(b.assignment_status === "NORMAL") - Number(a.assignment_status === "NORMAL")));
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

  function showLocation(location: AttendanceAllowedLocation) { setSelected(location); }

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
                  key={location.location_id ?? location.location_name}
                  onClick={() => showLocation(location)}
                  type="button"
                >
                  <span className={styles.locationIcon} data-assignment={location.assignment_status ?? "DEFAULT"} aria-hidden="true"><MapPin size={20} strokeWidth={2} /></span>
                  <span className={styles.locationText}>
                    <span className={styles.locationName} style={location.assignment_status?{color:locationStatusStyle(location.assignment_status).color}:undefined}>{location.location_name}</span>
                    <small>รัศมี {location.radius_meter} เมตร{location.assignment_status && <span style={{color:locationStatusStyle(location.assignment_status).color}}> · {locationStatusStyle(location.assignment_status).label}</span>}</small>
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

// ESS_GROUP_SHIFT_MODE_V1

// ESS_ALL_LOCATION_MENU_V1
