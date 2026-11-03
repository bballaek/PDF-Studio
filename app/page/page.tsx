import { PageHeader } from "./PageHeader";
import { ToolCatalog } from "./ToolCatalog";
import styles from "./page.module.css";

export const metadata = {
  title: "เครื่องมือ PDF | PDF Studio",
};

export default function Page() {
  return (
    <div className={`${styles.site} min-h-screen`}>
      <PageHeader />
      <ToolCatalog />
    </div>
  );
}
