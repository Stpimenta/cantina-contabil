import { PageHeader } from "@/components/layout/page-header";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import styles from "./deliveries.module.css";
export function DeliveryLoading({
  restricted = false,
}: {
  restricted?: boolean;
}) {
  return (
    <section
      className={restricted ? `${styles.shell} stack` : "stack"}
      aria-busy="true"
    >
      <span className="sr-only" role="status">
        {restricted ? "Carregando minhas entregas" : "Carregando rotas"}
      </span>
      {!restricted && (
        <Breadcrumbs
          loading
          items={[
            { label: "Home", href: "/" },
            { label: "Eventos", href: "/events" },
            { label: "Evento" },
            { label: "Rotas" },
          ]}
        />
      )}
      <PageHeader
        icon="route"
        title={restricted ? "Minhas entregas" : "Rotas"}
        description={
          restricted ? (
            <Skeleton shape="short" />
          ) : (
            <span>
              Evento: <Skeleton shape="amount" />
            </span>
          )
        }
        hideDescriptionOnMobile={!restricted}
        actionsBelowOnMobile={!restricted}
        actions={
          restricted ? undefined : (
            <>
              <Button variant="neutral" disabled>
                Equipe
              </Button>
              <Button variant="neutral" disabled>
                Gerenciar acessos
              </Button>
              <Button mobileIcon={<Icon name="plus" />} disabled>
                Montar rota
              </Button>
            </>
          )
        }
      />
      <dl className="details">
        <div>
          <dt>Ponto de saída</dt>
          <dd>
            <Skeleton />
          </dd>
        </div>
        {!restricted && (
          <div>
            <dt>Entregadores</dt>
            <dd>
              <Skeleton shape="short" />
            </dd>
          </div>
        )}
      </dl>
      {restricted ? (
        <div className="stack" aria-hidden="true">
          <section className={styles.driverRouteSection}>
            <div className={styles.driverRouteHeader}>
              <Skeleton shape="title" />
              <Skeleton shape="amount" />
            </div>
            <ol className={styles.routeStopList}>
              {[0, 1].map((stop) => (
                <li key={stop} className={styles.driverStopCard}>
                  <div className="stack-small">
                    <div className={styles.stopTop}>
                      <div className={styles.content}>
                        <Skeleton />
                      </div>
                      <Skeleton shape="amount" />
                    </div>
                    <Skeleton shape="short" />
                    <Skeleton />
                    <div className={styles.driverActions}>
                      <Button iconOnly disabled>
                        <Icon name="check" />
                      </Button>
                      <Button variant="neutral" disabled>
                        Detalhes
                      </Button>
                      <Button variant="neutral" iconOnly disabled>
                        <Icon name="navigation" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : (
        <div className="stack" aria-hidden="true">
          {[0, 1, 2].map((route) => (
            <section key={route} className={styles.routeCard}>
              <div className={styles.row}>
                <div className={`stack-small ${styles.content}`}>
                  <Skeleton shape="title" />
                  <Skeleton shape="short" />
                  <Skeleton shape="short" />
                </div>
                <div className={styles.controls}>
                  <Button variant="neutral" disabled>
                    Detalhes
                  </Button>
                  <Button
                    variant="neutral"
                    mobileIcon={<Icon name="edit" />}
                    iconBreakpoint="tablet"
                    disabled
                  >
                    Editar
                  </Button>
                  <Button
                    variant="danger"
                    mobileIcon={<Icon name="trash" />}
                    iconBreakpoint="tablet"
                    disabled
                  >
                    <Icon name="trash" />
                    Cancelar rota
                  </Button>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
