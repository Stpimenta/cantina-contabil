"use client";
import type { StockConfirmation } from "@/server/products/inputs/stock-confirmation.input";
import { OrderStockShortageModal } from "@/presentation/products/components/order-stock-shortage-modal";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DeliveryRoute } from "@/server/deliveries/models/delivery-route.model";
import type { DeliveryOrder } from "@/server/deliveries/models/delivery-order.model";
import { routeState } from "@/server/deliveries/models/route-state";
import { deliverOrderAction } from "@/server/deliveries/actions/deliver-order.action";
import { finalizeRouteAction } from "@/server/deliveries/actions/finalize-route.action";
import { cancelRouteAction } from "@/server/deliveries/actions/cancel-route.action";
import { createRequestId } from "@/shared/identifiers/request-id";
import { useServerAction } from "@/shared/hooks/use-server-action";
import { maskBrazilianPhone } from "@/shared/masks/input-masks";
import { useToast } from "@/components/ui/toast-provider";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SectionFeedback } from "@/components/ui/section-feedback";
import { Modal } from "@/components/modals/modal";
import { ErrorModal } from "@/components/modals/error-modal";
import { ConfirmationModal } from "@/components/modals/confirmation-modal";
import { DeliveryAddress } from "./delivery-address";
import { MoveDeliveryForm } from "./move-delivery-form";
import styles from "./deliveries.module.css";
export type DisplayRoute = Pick<
  DeliveryRoute,
  "id" | "name" | "driverId" | "startedAt" | "finalizedAt" | "version"
> & { orders: DeliveryOrder[] };
export function DeliveryRouteList({
  eventId,
  routes,
  temporary = false,
  writable = false,
  drivers = [],
  onEdit,
  options = [],
}: {
  eventId: string;
  routes: DisplayRoute[];
  temporary?: boolean;
  writable?: boolean;
  drivers?: { id: string; name: string }[];
  onEdit?: (id: string) => void;
  options?: Pick<DeliveryRoute, "id" | "name" | "version">[];
}) {
  const operation = useRef<{
    orderId: string;
    input: {
      requestId: string;
      routeId: string;
      version: number;
      fulfilled: boolean;
      stockConfirmation?: StockConfirmation;
    };
  } | null>(null);
  const router = useRouter(),
    toast = useToast(),
    [openRouteId, setOpenRouteId] = useState<string | null>(null),
    [finalizing, setFinalizing] = useState<DisplayRoute | null>(null),
    [cancel, setCancel] = useState<DisplayRoute | null>(null),
    [moving, setMoving] = useState<{
      route: DisplayRoute;
      orderId: string;
    } | null>(null);
  const openedRoute = openRouteId
    ? (routes.find((r) => r.id === openRouteId) ?? null)
    : null;
  const openedState = openedRoute ? routeState(openedRoute) : null;
  const openedCompletedCount = openedRoute
    ? openedRoute.orders.filter((o) => o.fulfilled).length
    : 0;
  const openedDriverName = openedRoute
    ? drivers.find((d) => d.id === openedRoute.driverId)?.name
    : undefined;
  const { execute, pending, error, closeError } = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a alteração. Atualize as rotas antes de repetir.",
  });
  function finish() {
    setCancel(null);
    toast("Rota atualizada.");
    router.refresh();
  }
  const renderProgress = (
    state: ReturnType<typeof routeState>,
    completedCount: number,
    total: number,
    finalized?: string | null,
  ) => (
    <p
      className={`record-meta ${styles.statusLine}${
        finalized || state === "completed"
          ? " muted"
          : completedCount > 0
            ? ` ${styles.statusActive}`
            : ""
      }`}
    >
      {(finalized || state === "completed") && <Icon name="check" />}
      <span>
        {finalized
          ? "Finalizada · "
          : state === "completed"
            ? "Concluída · "
            : ""}
        <span className={styles.progressCount}>
          {completedCount}/{total}
        </span>{" "}
        {total === 1 ? "entrega" : "entregas"}
      </span>
    </p>
  );
  if (!routes.length)
    return (
      <SectionFeedback area="rotas">Nenhuma rota encontrada.</SectionFeedback>
    );
  return (
    <>
      <div className="stack">
        {routes.map((route) => {
          const state = routeState(route);
          const completedCount = route.orders.filter((o) => o.fulfilled).length;
          const driverName = drivers.find((d) => d.id === route.driverId)?.name;
          return (
            <section
              key={route.id}
              className={styles.routeCard}
              aria-label={route.name}
            >
              <div className={styles.row}>
                <div className={`stack-small ${styles.content}`}>
                  <h2>{route.name}</h2>
                  {renderProgress(
                    state,
                    completedCount,
                    route.orders.length,
                    route.finalizedAt,
                  )}
                  {!temporary && (
                    <p className="muted record-meta">
                      Entregador: {driverName ?? "Sem entregador"}
                    </p>
                  )}
                </div>
                <div className={styles.controls}>
                  <Button
                    variant="neutral"
                    disabled={pending}
                    onClick={() => setOpenRouteId(route.id)}
                  >
                    Detalhes
                  </Button>
                  {writable && !route.finalizedAt && (
                    <>
                      <Button
                        variant="neutral"
                        mobileIcon={<Icon name="edit" />}
                        iconBreakpoint="tablet"
                        aria-label={`Editar rota ${route.name}`}
                        title="Editar rota"
                        disabled={pending}
                        onClick={() => onEdit?.(route.id)}
                      >
                        Editar
                      </Button>
                      <Button
                        variant="danger"
                        mobileIcon={<Icon name="trash" />}
                        iconBreakpoint="tablet"
                        aria-label={`Cancelar rota ${route.name}`}
                        title="Cancelar rota"
                        disabled={
                          pending || route.orders.some((o) => o.fulfilled)
                        }
                        onClick={() => setCancel(route)}
                      >
                        <Icon name="trash" />
                        Cancelar rota
                      </Button>
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {openedRoute && openedState && (
        <Modal
          open
          title={openedRoute.name}
          size="formCompact"
          onClose={() => {
            if (!pending) setOpenRouteId(null);
          }}
          footer={
            <>
              <Button
                variant="neutral"
                disabled={pending}
                onClick={() => setOpenRouteId(null)}
              >
                Fechar
              </Button>
              {writable &&
                !openedRoute.finalizedAt &&
                openedState === "completed" && (
                  <Button
                    variant="primary"
                    disabled={pending}
                    onClick={() => setFinalizing(openedRoute)}
                  >
                    Finalizar rota
                  </Button>
                )}
            </>
          }
        >
          <div className={styles.modalRouteBody}>
            <div className={styles.modalRouteSummary}>
              {renderProgress(
                openedState,
                openedCompletedCount,
                openedRoute.orders.length,
                openedRoute.finalizedAt,
              )}
              {!temporary && (
                <p className="muted record-meta">
                  Entregador: {openedDriverName ?? "Sem entregador"}
                </p>
              )}
            </div>
            {openedRoute.orders.length > 0 ? (
              <ol className={styles.modalStopList}>
              {openedRoute.orders.map((o, index) => (
                <li key={o.id} className={styles.modalStop}>
                  <div className={styles.modalStopHeader}>
                    <p className={`record-title ${styles.content}`}>
                      {index + 1}. {o.customerName}
                    </p>
                    <p
                      className={`record-meta ${styles.statusLine} ${styles.modalStopStatus}${
                        o.fulfilled ? " muted" : ` ${styles.waiting}`
                      }`}
                    >
                      {o.fulfilled && <Icon name="check" />}
                      <span>{o.fulfilled ? "Entregue" : "A entregar"}</span>
                    </p>
                  </div>
                  <p className={styles.driverQuantities}>
                    {o.items.map((i, itemIndex) => (
                      <span key={itemIndex}>
                        {itemIndex > 0 ? " · " : ""}
                        <span className={styles.quantity}>
                          {i.quantity}×
                        </span>{" "}
                        {i.name}
                      </span>
                    ))}
                  </p>
                  <DeliveryAddress address={o.address} compact />
                  {(o.note || o.contactPhone) && (
                    <p className={`muted record-meta ${styles.modalStopNote}`}>
                      {o.note && (
                        <span className="preserve-lines">{o.note}</span>
                      )}
                      {o.note && o.contactPhone ? " · " : ""}
                      {o.contactPhone && (
                        <a
                          className="text-link"
                          href={`tel:+55${o.contactPhone}`}
                        >
                          {maskBrazilianPhone(o.contactPhone)}
                        </a>
                      )}
                    </p>
                  )}
                  {(temporary || writable) && !openedRoute.finalizedAt && (
                    <div className={styles.modalStopActions}>
                      <Button
                        variant={o.fulfilled ? "neutral" : "primary"}
                        disabled={pending}
                        onClick={() => {
                          if (
                            !operation.current ||
                            operation.current.orderId !== o.id ||
                            operation.current.input.routeId !==
                              openedRoute.id ||
                            operation.current.input.version !== o.version ||
                            operation.current.input.fulfilled === o.fulfilled
                          ) {
                            operation.current = {
                              orderId: o.id,
                              input: {
                                requestId: createRequestId(),
                                routeId: openedRoute.id,
                                version: o.version,
                                fulfilled: !o.fulfilled,
                              },
                            };
                          }
                          const attempt = operation.current;
                          execute(
                            () =>
                              deliverOrderAction(
                                eventId,
                                attempt.orderId,
                                attempt.input,
                                temporary,
                              ),
                            () => {
                              operation.current = null;
                              toast(
                                o.fulfilled
                                  ? "Entrega desfeita."
                                  : "Entrega confirmada.",
                              );
                              router.refresh();
                            },
                          );
                        }}
                      >
                        {o.fulfilled ? "Desfazer entrega" : "Marcar entregue"}
                      </Button>
                      {writable && !o.fulfilled && options.length >= 2 && (
                        <Button
                          variant="neutral"
                          disabled={pending}
                          onClick={() =>
                            setMoving({ route: openedRoute, orderId: o.id })
                          }
                        >
                          Mover para outra rota
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
              </ol>
            ) : (
              <p className="muted record-meta">
                Nenhum pedido adicionado a esta rota.
              </p>
            )}
          </div>
        </Modal>
      )}
      {!temporary &&
      operation.current &&
      error?.code === "STOCK_INSUFFICIENT" &&
      error.stockShortages?.length ? (
        <OrderStockShortageModal
          error={error}
          busy={pending}
          onClose={closeError}
          onConfirm={() => {
            const attempt = operation.current;
            if (!attempt || pending) return;
            attempt.input = {
              ...attempt.input,
              stockConfirmation: error.stockShortages!.map(
                ({ productId, missing, available }) => ({
                  productId,
                  missing,
                  available,
                }),
              ),
            };
            execute(
              () => deliverOrderAction(eventId, attempt.orderId, attempt.input),
              () => {
                operation.current = null;
                toast("Entrega confirmada.");
                router.refresh();
              },
            );
          }}
        />
      ) : (
        <ErrorModal
          error={
            temporary && error?.code === "STOCK_INSUFFICIENT"
              ? {
                  ...error,
                  message:
                    "Estoque insuficiente. Peça ao responsável para regularizar o estoque antes de concluir.",
                }
              : error
          }
          onClose={closeError}
        />
      )}
      {finalizing && (
        <ConfirmationModal
          title="Finalizar rota?"
          message="Após finalizar, o entregador não poderá mais alterar ou desfazer entregas desta rota."
          confirmLabel="Finalizar rota"
          busy={pending}
          onCancel={() => setFinalizing(null)}
          onConfirm={() =>
            execute(
              () =>
                finalizeRouteAction(eventId, finalizing.id, {
                  requestId: createRequestId(),
                  version: finalizing.version,
                }),
              () => {
                setFinalizing(null);
                setOpenRouteId(null);
                toast("Rota finalizada.");
                router.refresh();
              },
            )
          }
        />
      )}
      {cancel && (
        <ConfirmationModal
          title="Cancelar rota?"
          message="Os pedidos voltarão a ficar disponíveis para montar outra rota. O histórico será preservado."
          confirmLabel="Cancelar rota"
          busy={pending}
          onCancel={() => setCancel(null)}
          onConfirm={() =>
            execute(
              () =>
                cancelRouteAction(eventId, cancel.id, {
                  requestId: createRequestId(),
                  version: cancel.version,
                }),
              finish,
            )
          }
        />
      )}
      {moving && (
        <MoveDeliveryForm
          eventId={eventId}
          from={moving.route}
          orderId={moving.orderId}
          options={options}
          onClose={() => setMoving(null)}
        />
      )}
    </>
  );
}
