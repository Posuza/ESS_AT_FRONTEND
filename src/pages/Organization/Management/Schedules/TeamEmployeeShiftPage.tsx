import TeamShiftContent from "@/components/Organization/Schedule_Shift/TeamShiftContent";
import Header from "@/layout/Header";
import BackButton from "@/components/BackButton";
import styles from "./TeamEmployeeShiftPage.module.css";

type Props = {
  empCode: string;
  displayName: string;
  title: string;
  onBack: () => void;
};

/** Independent team scheduling shell. Uses independent Organization scheduling components. */
export default function TeamEmployeeShiftPage({ empCode, displayName, title, onBack }: Props) {
  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <Header empCode={empCode} displayName={displayName} centerUserCard />
        <section className={styles.content} aria-labelledby="team-schedule-title">
          <h1 id="team-schedule-title" className={styles.title}>{title}</h1>
          <TeamShiftContent empCode={empCode} displayName={displayName} />
        </section>
        <div className={styles.back}><BackButton onClick={onBack} /></div>
      </div>
    </main>
  );
}
