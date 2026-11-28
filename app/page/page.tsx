import { ToolCatalog } from "./ToolCatalog";
import styles from "./page.module.css";

export const metadata = {
  title: "File Tools | PDF Studio",
};

export default function Page() {
  return (
    <div className={`${styles.site} min-h-screen`}>
      <ToolCatalog />
    </div>
  );
}
