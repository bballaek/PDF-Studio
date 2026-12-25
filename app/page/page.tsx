import { ToolCatalog } from "./ToolCatalog";
import styles from "./page.module.css";

export const metadata = {
  title: "File Tools | Toolbox",
};

export default function Page() {
  return (
    <div className={styles.site}>
      <ToolCatalog />
    </div>
  );
}
