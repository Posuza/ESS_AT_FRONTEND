import {
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
  Coffee,
  Building2,
  House,
} from "lucide-react";

import styles from "./ScheduleOverview.module.css";

type DetailRow = [string, string];

type Props = {
  rows: DetailRow[];
};

const weekdays = [
  "จันทร์",
  "อังคาร",
  "พุธ",
  "พฤหัส",
  "ศุกร์",
  "เสาร์",
  "อาทิตย์",
];

const shortDays = [
  "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."
];

const translations: Record<string, string> = {
  FIXED: "ตารางงานคงที่",
  CUSTOM: "ตารางงานกำหนดเอง",
  PUBLISHED: "เผยแพร่แล้ว",
  DRAFT: "ฉบับร่าง",
  ARCHIVED: "เก็บถาวร",
  WEEK: "สัปดาห์",
  MONTH: "เดือน",
  DAY: "วัน",
  WEEKLY: "รายสัปดาห์",
  MONTHLY: "รายเดือน",
  DAILY: "รายวัน",
};

function displayValue(value: string) {
  const period = value.match(
    /^(DAY|WEEK|MONTH) × (\d+)$/
  );

  if (period) {
    return `${period[2]} ${translations[period[1]]}`;
  }

  const repeat = value.match(
    /^(DAILY|WEEKLY|MONTHLY) ทุก (\d+)$/
  );

  if (repeat) {
    const unit =
      repeat[1] === "DAILY" ? "วัน" :
      repeat[1] === "WEEKLY" ? "สัปดาห์" : "เดือน";

    return `ทุก ${repeat[2]} ${unit}`;
  }

  return translations[value] ?? value;
}

function isDayRow(label: string) {
  return (
    weekdays.includes(label) ||
    /^สัปดาห์\s+\d+\s*·/.test(label) ||
    /^\d{4}-\d{2}-\d{2}$/.test(label)
  );
}

function getDayType(value: string) {
  if (value.startsWith("ทำงาน")) return "work";
  if (value.startsWith("หยุดประจำสัปดาห์")) return "off";
  if (value.startsWith("วันหยุด")) return "holiday";
  return "unknown";
}

function formatDays(days: string[]) {
  const indices = days.map(day => weekdays.indexOf(day));

  const consecutive = indices.every(
    (index, i) =>
      index >= 0 &&
      (i === 0 || index === indices[i - 1] + 1)
  );

  if (days.length > 2 && consecutive) {
    return `${days[0]} – ${days[days.length - 1]}`;
  }

  return days.join(", ");
}

export default function ScheduleOverview({ rows }: Props) {
  const generalRows = rows.filter(
    ([label]) => !isDayRow(label)
  );

  const dayRows = rows.filter(
    ([label]) => isDayRow(label)
  );

  const name = generalRows.find(
    ([label]) => label === "ชื่อ"
  )?.[1];

  const code = generalRows.find(
    ([label]) => label === "รหัส"
  )?.[1];

  const status = generalRows.find(
    ([label]) => label === "สถานะ"
  )?.[1];

  const metadata = generalRows.filter(
    ([label]) => !["ชื่อ", "รหัส", "สถานะ"].includes(label)
  );

  // Only show a weekly overview for an ordinary
  // weekday-based schedule without repeated day entries.


  // ESS_CUSTOM_SCHEDULE_OVERVIEW

  const regularDays = dayRows.filter(
    ([label]) => weekdays.includes(label)
  );

  const specialDays = dayRows.filter(
    ([label]) => !weekdays.includes(label)
  );

  const conditionalDays = weekdays.filter(day =>
    specialDays.some(([label]) =>
      label.split(" · ").pop()?.trim() === day
    )
  );

  const simpleWeekly =
    regularDays.length > 0 &&
    new Set(regularDays.map(([label]) => label)).size ===
      regularDays.length;


  const baseDays = regularDays.filter(
    ([day]) => !conditionalDays.includes(day)
  );

  const workDays = baseDays.filter(
    ([, value]) => getDayType(value) === "work"
  ).length;

  const offDays = baseDays.filter(
    ([, value]) =>
      ["off", "holiday"].includes(getDayType(value))
  ).length;

  const groups: {
    days: string[];
    value: string;
  }[] = [];


  const orderedDays = [
    ...regularDays.sort(
      (a, b) =>
        weekdays.indexOf(a[0]) - weekdays.indexOf(b[0])
    ),
    ...specialDays
  ];

  for (const [day, value] of orderedDays) {
    const existing = simpleWeekly && weekdays.includes(day)
      ? groups.find(group =>
          group.days.every(d => weekdays.includes(d)) &&
          group.value === value
        )
      : undefined;

    if (existing) {
      existing.days.push(day);
    } else {
      groups.push({ days: [day], value });
    }
  }

  return (
    <div className={styles.overview}>

      <section className={styles.general}>
        <div className={styles.identity}>
          <div className={styles.identityText}>
            <h3>{name || "ตารางงาน"}</h3>
            {code && <span>{code}</span>}
          </div>

          {status && (
            <span className={[
              styles.status,
              status === "PUBLISHED"
                ? styles.published
                : styles.neutral
            ].join(" ")}>
              {displayValue(status)}
            </span>
          )}
        </div>

        <dl className={styles.metaGrid}>
          {metadata.map(([label, value], index) => (
            <div
              key={`${label}-${index}`}
              className={styles.metaField}
            >
              <dt>{label}</dt>
              <dd>{displayValue(value || "—")}</dd>
            </div>
          ))}
        </dl>
      </section>

      {dayRows.length > 0 && (
        <section className={styles.scheduleSection}>

          <h3 className={styles.sectionHeading}>
            <CalendarDays size={16} aria-hidden="true" />
            {simpleWeekly
              ? "รูปแบบการทำงานประจำสัปดาห์"
              : "รูปแบบวันและกะงาน"}
          </h3>

          {simpleWeekly && (
            <>
              <div className={styles.summaryGrid}
                data-conditional={conditionalDays.length > 0}>

                <div className={styles.summaryCard}>
                  <BriefcaseBusiness size={21} />
                  <div>
                    <span>วันทำงาน</span>
                    <strong>{workDays} วัน</strong>
                  </div>
                </div>

                <div className={[
                  styles.summaryCard,
                  styles.offSummary
                ].join(" ")}>
                  <Coffee size={21} />
                  <div>
                    <span>วันหยุด</span>
                    <strong>{offDays} วัน</strong>
                  </div>
                </div>


                {conditionalDays.length > 0 && (
                  <div className={`${styles.summaryCard} ${styles.conditional}`}>
                    <CalendarDays size={21} />
                    <div>
                      <span>ตามเงื่อนไข</span>
                      <strong>{conditionalDays.length} วัน</strong>
                    </div>
                  </div>
                )}

              </div>

              <div className={styles.weekGrid}>
                {weekdays.map((day, index) => {
                  const entry = dayRows.find(
                    ([label]) => label === day
                  );

                  
                  const conditional =
                    conditionalDays.includes(day);

                  const type = conditional
                    ? "conditional"
                    : entry
                      ? getDayType(entry[1])
                      : "unknown";

                  const label =
                    type === "conditional" ? "ตามรอบ" :
                    type === "work" ? "ทำงาน" :
                    type === "off" ? "หยุด" :
                    type === "holiday" ? "วันหยุด" :
                    "ไม่ระบุ";

                  return (
                    <div
                      key={day}
                      className={[
                        styles.dayCell,
                        
                        type === "conditional"
                          ? styles.conditional
                          : type === "work"
                            ? styles.workDay
                            : styles.offDay
                      ].join(" ")}
                    >
                      <strong>{shortDays[index]}</strong>

                      
                      {type === "conditional"
                        ? <CalendarDays size={18} />
                        : type === "work"
                        ? <BriefcaseBusiness size={18} />
                        : type === "unknown"
                          ? <span>—</span>
                          : <Coffee size={18} />}

                      <small>{label}</small>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          <div className={styles.shiftList}>
            {groups.map((group, index) => {
              const type = getDayType(group.value);
              const work = type === "work";

              const parts = group.value.split(" · ");

              const shiftName = work ? parts[1] : parts[0];
              const time = work ? parts[2] : "";
              const mode = work ? parts[3] : "";

              const reason = work
                ? parts.slice(4).join(" · ")
                : parts.slice(1).join(" · ");

              return (
                <div
                  key={index}
                  className={styles.shiftRow}
                >
                  <span className={[
                    styles.shiftIcon,
                    work ? styles.workDay : styles.offDay
                  ].join(" ")}>
                    {work
                      ? <Clock3 size={19} />
                      : type === "unknown"
                        ? <CalendarDays size={19} />
                        : <Coffee size={19} />}
                  </span>

                  <div className={styles.shiftInfo}>
                    <strong>
                      {formatDays(group.days)}
                    </strong>

                    <span>
                      {type === "unknown"
                        ? group.value
                        : shiftName}
                    </span>

                    {type !== "unknown" && reason && (
                      <small>หมายเหตุ: {reason}</small>
                    )}
                  </div>

                  {work && (
                    <div className={styles.shiftTime}>
                      <strong>{time || "—"}</strong>

                      <span>
                        {mode === "ทำงานจากบ้าน"
                          ? <House size={13} />
                          : <Building2 size={13} />}
                        {mode || "—"}
                      </span>
                    </div>
                  )}

                  {!work && type !== "unknown" && (
                    <span className={styles.offLabel}>
                      หยุด
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}
