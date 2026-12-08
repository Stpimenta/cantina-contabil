import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./sheets-panel.module.css";

export function SheetsLoading() {
  return (
    <section className="stack" aria-label="Planilhas" aria-busy="true">
      <span className="sr-only" role="status">
        Carregando planilhas…
      </span>
      <PageHeader
        hideDescriptionOnMobile
        compactActionsOnMobile
        title="Planilhas"
        icon="sheet"
        description="Confira e baixe planilhas de pedidos por evento ou produto."
      />
      <div className={styles.toolbar}>
        <div className={`stack-small ${styles.sourceField}`}>
          <Skeleton shape="short" />
          <Skeleton shape="control" />
        </div>
        <div className={styles.toolbarActions}>
          <Skeleton shape="control" />
        </div>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Nome</th>
              <th>Data</th>
              <th>Pagamento</th>
              <th>Retirada</th>
              <th className={styles.numberCell}>Valor</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 4 }, (_, index) => (
              <tr key={index}>
                <td>
                  <Skeleton shape="title" />
                </td>
                <td>
                  <Skeleton shape="short" />
                </td>
                <td>
                  <Skeleton shape="short" />
                </td>
                <td>
                  <Skeleton shape="short" />
                </td>
                <td className={styles.numberCell}>
                  <Skeleton shape="amount" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
