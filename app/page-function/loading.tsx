import { LoaderCircle } from "lucide-react";
import styles from "../page/page.module.css";

export default function Loading() {
  return (
    <div className={styles.site}>
      <main className={`${styles.page} ${styles.functionPage}`}>
        <p className={styles.settingsHelp} role="status">
          <LoaderCircle size={20} className={styles.loadingIcon} aria-hidden="true" /> Loading…
        </p>
      </main>
    </div>
  );
}
