import { createDeliveries } from "@/server/deliveries/composition";
import { deliveryCredential } from "@/server/deliveries/infrastructure/http-identity";
import { executeOperation } from "@/shared/errors/execute-operation";
import { PageFailure } from "@/components/ui/page-failure";
import { PageHeader } from "@/components/layout/page-header";
import { Pagination } from "@/components/ui/pagination";
import { DriverDeliveryBoard } from "@/presentation/deliveries/components/driver-delivery-board";
import { DeliveryAddress } from "@/presentation/deliveries/components/delivery-address";
import { DeliveryLiveSync } from "@/presentation/deliveries/components/delivery-live-sync";
import styles from "@/presentation/deliveries/components/deliveries.module.css";
export const metadata = {
  title: "Minhas entregas",
  referrer: "no-referrer" as const,
};
export default async function DriverPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { id } = await params,
    query = await searchParams;
  const result = await executeOperation(
    {
      operation: "deliveries.driverPage",
      message: "Não foi possível carregar suas entregas.",
      source: "src/app/deliveries/[id]/page.tsx",
      route: "/deliveries/[id]",
      method: "GET",
    },
    async () =>
      createDeliveries().driverList.execute(
        await deliveryCredential(),
        id,
        query,
      ),
  );
  return (
    <main className={`${styles.shell} stack`}>
      <PageHeader
        icon="route"
        title="Minhas entregas"
        description={
          result.ok
            ? `${result.value.eventName} · ${result.value.driverName}`
            : "Acesso às entregas"
        }
      />
      {result.ok ? (
        <>
          <DeliveryLiveSync eventId={id} />
          {result.value.origin && (
            <dl className="details">
              <div>
                <dt>Ponto de saída</dt>
                <dd>
                  <DeliveryAddress address={result.value.origin} navigation />
                </dd>
              </div>
            </dl>
          )}
          <DriverDeliveryBoard
            eventId={id}
            routes={result.value.routes.items}
          />
          <Pagination basePath={`/deliveries/${id}`} {...result.value.routes} />
        </>
      ) : (
        <PageFailure error={result.error} />
      )}
    </main>
  );
}
