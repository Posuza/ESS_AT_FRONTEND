import styles from "./ReadinessDetailLoading.module.css";

type SkeletonEvent = {
  type: "ready" | "checkin" | "checkout";
  remark: boolean;
};

const events: SkeletonEvent[] = [
  { type: "ready", remark: true },
  { type: "checkin", remark: true },
  { type: "checkout", remark: true },
];

export default function ReadinessDetailLoading() {
  return (
    <div
      className={styles.detail}
      role="status"
      aria-live="polite"
      aria-label="กำลังโหลดประวัติการยืนยันและการลงเวลา"
    >
      <span className={styles.srOnly}>
        กำลังโหลดข้อมูล
      </span>

      <div className={styles.timeline} aria-hidden="true">
        {events.map((event, index) => {
          const isPunch = event.type !== "ready";

          return (
            <div
              className={`${styles.event} ${
                event.type === "checkin"
                  ? styles.checkin
                  : event.type === "checkout"
                    ? styles.checkout
                    : ""
              }`}
              key={`${event.type}-${index}`}
            >
              <div className={styles.eventLine}>
                <span
                  className={`${styles.shimmer} ${styles.eventTime}`}
                />
                <span
                  className={`${styles.shimmer} ${styles.eventStatus}`}
                />
              </div>

              {isPunch && (
                <div className={styles.punchEvidence}>
                  <span className={styles.photo}>
                    <span
                      className={`${styles.shimmer} ${styles.photoMark}`}
                    />
                  </span>

                  <div className={styles.punchDetails}>
                    <span
                      className={`${styles.shimmer} ${styles.punchTime}`}
                    />

                    <span className={styles.locationLine}>
                      <span
                        className={`${styles.shimmer} ${styles.punchLocation}`}
                      />
                    </span>
                  </div>
                </div>
              )}

              {event.remark && (
                <div className={styles.remark}>
                  <span
                    className={`${styles.shimmer} ${styles.remarkLine}`}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
