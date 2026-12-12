"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { DeliveryOrder } from "@/server/deliveries/models/delivery-order.model";
import { routeState } from "@/server/deliveries/models/route-state";
import { deliverOrderAction } from "@/server/deliveries/actions/deliver-order.action";
import { reorderDriverRouteAction } from "@/server/deliveries/actions/reorder-driver-route.action";
import { createRequestId } from "@/shared/identifiers/request-id";
import { useServerAction } from "@/shared/hooks/use-server-action";
import { maskBrazilianPhone } from "@/shared/masks/input-masks";
import { orderMapsUrl } from "@/shared/formatting/order-address";
import { useToast } from "@/components/ui/toast-provider";
import { Button, buttonClassName } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SectionFeedback } from "@/components/ui/section-feedback";
import { Modal } from "@/components/modals/modal";
import { ErrorModal } from "@/components/modals/error-modal";
import { addressText, DeliveryAddress } from "./delivery-address";
import type { DisplayRoute } from "./delivery-route-list";
import styles from "./deliveries.module.css";

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function orderByPendingFirst(list: DeliveryOrder[]): DeliveryOrder[] {
  return [
    ...list.filter((item) => !item.fulfilled),
    ...list.filter((item) => item.fulfilled),
  ];
}

export function DriverDeliveryBoard({
  eventId,
  routes,
}: {
  eventId: string;
  routes: DisplayRoute[];
}) {
  if (!routes.length) {
    return (
      <SectionFeedback area="rotas">
        Nenhuma entrega atribuída no momento.
      </SectionFeedback>
    );
  }
  return (
    <div className="stack">
      {routes.map((route) => (
        <DriverRouteSection key={route.id} eventId={eventId} route={route} />
      ))}
    </div>
  );
}

function DriverRouteSection({
  eventId,
  route,
}: {
  eventId: string;
  route: DisplayRoute;
}) {
  const router = useRouter(),
    toast = useToast();
  const [orders, setOrders] = useState<DeliveryOrder[]>(() =>
    orderByPendingFirst(route.orders),
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const detailOrder = detailOrderId
    ? (orders.find((item) => item.id === detailOrderId) ?? null)
    : null;
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const stopNodes = useRef(new Map<string, HTMLLIElement>());
  const previousTops = useRef(new Map<string, number>());
  const ghostNode = useRef<HTMLDivElement | null>(null);
  const settleDrop = useRef<{ id: string; top: number } | null>(null);
  const dragState = useRef<{
    id: string;
    pointerId: number;
    grabOffsetY: number;
    left: number;
    width: number;
    height: number;
    currentY: number;
    initialIds: string[];
  } | null>(null);

  const serverSignature = `${route.version}:${route.orders.map((o) => `${o.id}:${o.version}:${o.fulfilled}`).join(",")}`;
  useEffect(() => {
    if (!dragState.current) {
      captureStopPositions();
      setOrders(orderByPendingFirst(route.orders));
    }
  }, [serverSignature, route.orders]);

  const { execute, pending, error, closeError } = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a alteração. Aguarde a atualização das entregas.",
  });

  function captureStopPositions() {
    if (prefersReducedMotion()) return;
    previousTops.current.clear();
    for (const [stopId, node] of stopNodes.current) {
      previousTops.current.set(stopId, node.getBoundingClientRect().top);
    }
  }

  const orderKey = orders.map((o) => o.id).join(",");
  useLayoutEffect(() => {
    if (!previousTops.current.size) return;
    if (!prefersReducedMotion()) {
      for (const [stopId, node] of stopNodes.current) {
        if (stopId === dragState.current?.id) continue;
        const previousTop = previousTops.current.get(stopId);
        if (previousTop === undefined) continue;
        const deltaY = previousTop - node.getBoundingClientRect().top;
        if (Math.abs(deltaY) > 1 && typeof node.animate === "function") {
          node.animate(
            [
              { transform: `translateY(${deltaY}px)` },
              { transform: "translateY(0)" },
            ],
            { duration: 320, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
          );
        }
      }
    }
    previousTops.current.clear();
  }, [orderKey]);

  useLayoutEffect(() => {
    if (draggingId && ghostNode.current && dragState.current) {
      const { left, currentY, width } = dragState.current;
      ghostNode.current.style.setProperty("--ghost-x", `${left}px`);
      ghostNode.current.style.setProperty("--ghost-y", `${currentY}px`);
      ghostNode.current.style.setProperty("--ghost-w", `${width}px`);
      return;
    }
    const drop = settleDrop.current;
    if (!draggingId && drop) {
      settleDrop.current = null;
      const node = stopNodes.current.get(drop.id);
      if (
        node &&
        !prefersReducedMotion() &&
        typeof node.animate === "function"
      ) {
        const deltaY = drop.top - node.getBoundingClientRect().top;
        node.animate(
          [
            {
              transform: `translate3d(0, ${deltaY}px, 0) scale(1.02)`,
              boxShadow: "var(--shadow-overlay)",
            },
            { transform: "translate3d(0, 0, 0) scale(1)", boxShadow: "none" },
          ],
          { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
      }
    }
  }, [draggingId]);

  function persistOrder(nextOrders: DeliveryOrder[]) {
    const orderIds = nextOrders.map((item) => item.id);
    if (
      orderIds.length === route.orders.length &&
      orderIds.every((id, index) => id === route.orders[index]?.id)
    )
      return;
    execute(
      async () => {
        const result = await reorderDriverRouteAction(eventId, {
          requestId: createRequestId(),
          routeId: route.id,
          version: route.version,
          orderIds,
        });
        if (!result.ok) setOrders(route.orders);
        return result;
      },
      () => {
        router.refresh();
      },
    );
  }

  function swap(index: number, offset: number): DeliveryOrder[] | null {
    const list = ordersRef.current;
    const target = index + offset;
    if (
      target < 0 ||
      target >= list.length ||
      list[index]?.fulfilled ||
      list[target]?.fulfilled
    )
      return null;
    captureStopPositions();
    const next = list.slice();
    [next[index], next[target]] = [next[target]!, next[index]!];
    ordersRef.current = next;
    setOrders(next);
    return next;
  }

  function handleDragMove(clientY: number) {
    const active = dragState.current;
    if (!active) return;
    active.currentY = clientY - active.grabOffsetY;
    ghostNode.current?.style.setProperty("--ghost-y", `${active.currentY}px`);
    const ghostCenterY = active.currentY + active.height / 2;
    const list = ordersRef.current;
    const index = list.findIndex((item) => item.id === active.id);
    if (index < 0) return;
    if (index > 0 && !list[index - 1]!.fulfilled) {
      const prevNode = stopNodes.current.get(list[index - 1]!.id);
      if (prevNode) {
        const rect = prevNode.getBoundingClientRect();
        if (ghostCenterY < rect.top + rect.height / 2) {
          swap(index, -1);
          return;
        }
      }
    }
    if (index < list.length - 1 && !list[index + 1]!.fulfilled) {
      const nextNode = stopNodes.current.get(list[index + 1]!.id);
      if (nextNode) {
        const rect = nextNode.getBoundingClientRect();
        if (ghostCenterY > rect.top + rect.height / 2) {
          swap(index, 1);
        }
      }
    }
  }

  function endDrag() {
    const active = dragState.current;
    if (active) {
      settleDrop.current = { id: active.id, top: active.currentY };
      const finalOrders = ordersRef.current;
      const changed = finalOrders.some(
        (item, index) => item.id !== active.initialIds[index],
      );
      dragState.current = null;
      setDraggingId(null);
      if (changed) persistOrder(finalOrders);
      return;
    }
    setDraggingId(null);
  }

  useEffect(() => {
    if (!draggingId) return;
    function onMove(event: PointerEvent) {
      if (dragState.current?.pointerId === event.pointerId) {
        handleDragMove(event.clientY);
      }
    }
    function onEnd(event: PointerEvent) {
      if (dragState.current?.pointerId === event.pointerId) endDrag();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [draggingId]);

  const state = routeState({ ...route, orders });
  const finalized = Boolean(route.finalizedAt);
  const completedCount = orders.filter((o) => o.fulfilled).length;
  const pendingCount = orders.length - completedCount;

  function renderStopBody(o: DeliveryOrder, index: number, isGhost = false) {
    const mapsUrl = finalized ? null : orderMapsUrl(o.address);
    const canDrag = !finalized && !o.fulfilled && pendingCount >= 2;
    return (
      <div className={styles.driverStopGrid}>
        <div className={`stack-small ${styles.driverStopContent}`}>
          <div className={styles.stopTop}>
            <p className="record-title">
              {index + 1}. {o.customerName}
            </p>
            <p
              className={`record-meta ${styles.statusLine}${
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
                <span className={styles.quantity}>{i.quantity}×</span> {i.name}
              </span>
            ))}
          </p>
          <p className={`muted record-meta ${styles.address}`}>
            {addressText(o.address)}
          </p>
          <div className={styles.driverActions}>
            {!finalized && (
              <Button
                type="button"
                variant={o.fulfilled ? "neutral" : "primary"}
                iconOnly
                aria-label={
                  o.fulfilled
                    ? `Desfazer entrega de ${o.customerName}`
                    : `Marcar ${o.customerName} como entregue`
                }
                title={
                  o.fulfilled ? "Desfazer entrega" : "Marcar como entregue"
                }
                disabled={pending || isGhost}
                tabIndex={isGhost ? -1 : undefined}
                onClick={
                  isGhost
                    ? undefined
                    : () => {
                        const nextFulfilled = !o.fulfilled;
                        execute(
                          () =>
                            deliverOrderAction(
                              eventId,
                              o.id,
                              {
                                requestId: createRequestId(),
                                routeId: route.id,
                                version: o.version,
                                fulfilled: nextFulfilled,
                              },
                              true,
                            ),
                          () => {
                            captureStopPositions();
                            setOrders((previous) => {
                              const updated = previous.map((item) =>
                                item.id === o.id
                                  ? {
                                      ...item,
                                      fulfilled: nextFulfilled,
                                      version: item.version + 1,
                                    }
                                  : item,
                              );
                              const moved = updated.find(
                                (item) => item.id === o.id,
                              );
                              if (!moved) return orderByPendingFirst(updated);
                              const others = updated.filter(
                                (item) => item.id !== o.id,
                              );
                              const pendingOthers = others.filter(
                                (item) => !item.fulfilled,
                              );
                              const doneOthers = others.filter(
                                (item) => item.fulfilled,
                              );
                              return nextFulfilled
                                ? [...pendingOthers, ...doneOthers, moved]
                                : [...pendingOthers, moved, ...doneOthers];
                            });
                            toast(
                              nextFulfilled
                                ? "Entrega confirmada."
                                : "Entrega desfeita.",
                            );
                            router.refresh();
                          },
                        );
                      }
                }
              >
                <Icon name={o.fulfilled ? "reset" : "check"} />
              </Button>
            )}
            <Button
              type="button"
              variant="neutral"
              disabled={pending || isGhost}
              tabIndex={isGhost ? -1 : undefined}
              onClick={isGhost ? undefined : () => setDetailOrderId(o.id)}
            >
              Detalhes
            </Button>
            {mapsUrl &&
              (isGhost ? (
                <span
                  className={buttonClassName({
                    variant: "neutral",
                    iconOnly: true,
                  })}
                >
                  <Icon name="navigation" />
                </span>
              ) : (
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({
                    variant: "neutral",
                    iconOnly: true,
                  })}
                  aria-label={`Abrir rota no mapa para ${o.customerName}`}
                  title="Abrir rota no mapa"
                >
                  <Icon name="navigation" />
                </a>
              ))}
          </div>
        </div>
        {canDrag &&
          (isGhost ? (
            <span className={styles.driverDragHandle}>
              <Icon name="grip" />
            </span>
          ) : (
            <button
              type="button"
              className={styles.driverDragHandle}
              disabled={pending}
              aria-label={`Segure e arraste ou use as setas para mover ${index + 1}. ${o.customerName}`}
              title="Segure e arraste para reordenar"
              onPointerDown={(e) => {
                if (pending || !canDrag) return;
                const node = stopNodes.current.get(o.id);
                if (!node) return;
                e.preventDefault();
                const rect = node.getBoundingClientRect();
                dragState.current = {
                  id: o.id,
                  pointerId: e.pointerId,
                  grabOffsetY: e.clientY - rect.top,
                  left: rect.left,
                  width: rect.width,
                  height: rect.height,
                  currentY: rect.top,
                  initialIds: ordersRef.current.map((item) => item.id),
                };
                setDraggingId(o.id);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  const next = swap(index, -1);
                  if (next) persistOrder(next);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  const next = swap(index, 1);
                  if (next) persistOrder(next);
                }
              }}
            >
              <Icon name="grip" />
            </button>
          ))}
      </div>
    );
  }

  return (
    <section className={styles.driverRouteSection} aria-label={route.name}>
      <header className={styles.driverRouteHeader}>
        <h2>{route.name}</h2>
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
              {completedCount}/{orders.length}
            </span>{" "}
            {orders.length === 1 ? "entrega" : "entregas"}
          </span>
        </p>
      </header>
      {orders.length > 0 ? (
        <ol
          className={`${styles.routeStopList}${draggingId ? ` ${styles.routeStopListDragging}` : ""}`}
        >
        {orders.map((o, index) => {
          const dragging = draggingId === o.id;
          return (
            <li
              key={o.id}
              ref={(node) => {
                if (node) stopNodes.current.set(o.id, node);
                else stopNodes.current.delete(o.id);
              }}
              className={`${styles.driverStopCard}${o.fulfilled ? ` ${styles.driverStopDone}` : ""}${dragging ? ` ${styles.routeStopDragging}` : ""}`}
            >
              {renderStopBody(o, index)}
            </li>
          );
        })}
        </ol>
      ) : (
        <p className="muted record-meta">
          Nenhum pedido adicionado a esta rota ainda.
        </p>
      )}
      {draggingId &&
        (() => {
          const index = orders.findIndex((item) => item.id === draggingId);
          const dragged = index >= 0 ? orders[index] : null;
          if (!dragged) return null;
          return (
            <div
              ref={ghostNode}
              className={styles.routeStopGhost}
              aria-hidden="true"
            >
              {renderStopBody(dragged, index, true)}
            </div>
          );
        })()}
      {detailOrder && (
        <Modal
          open
          title={detailOrder.customerName}
          size="standard"
          onClose={() => setDetailOrderId(null)}
          footer={
            <Button variant="neutral" onClick={() => setDetailOrderId(null)}>
              Fechar
            </Button>
          }
        >
          <dl className="details">
            <div>
              <dt>Itens</dt>
              <dd>
                <ul className={styles.items}>
                  {detailOrder.items.map((item, itemIndex) => (
                    <li key={itemIndex}>
                      <span className={styles.quantity}>{item.quantity}×</span>{" "}
                      {item.name}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt>Endereço</dt>
              <dd>
                <DeliveryAddress
                  address={detailOrder.address}
                  navigation={!finalized}
                />
              </dd>
            </div>
            {detailOrder.note && (
              <div>
                <dt>Observação</dt>
                <dd className="preserve-lines">{detailOrder.note}</dd>
              </div>
            )}
            {detailOrder.contactPhone && (
              <div>
                <dt>Telefone</dt>
                <dd>
                  <a
                    className="text-link"
                    href={`tel:+55${detailOrder.contactPhone}`}
                  >
                    {maskBrazilianPhone(detailOrder.contactPhone)}
                  </a>
                </dd>
              </div>
            )}
          </dl>
        </Modal>
      )}
      <ErrorModal
        error={
          error?.code === "STOCK_INSUFFICIENT"
            ? {
                ...error,
                message:
                  "Estoque insuficiente. Peça ao responsável para regularizar o estoque antes de concluir.",
              }
            : error
        }
        onClose={closeError}
      />
    </section>
  );
}
