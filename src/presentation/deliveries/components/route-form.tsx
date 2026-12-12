"use client";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { Driver } from "@/server/deliveries/models/driver.model";
import type { DeliveryOrder } from "@/server/deliveries/models/delivery-order.model";
import type { DeliveryPage } from "@/server/deliveries/models/delivery-page.model";
import type { RouteView } from "@/server/deliveries/models/route-view.model";
import { suggestAddressOrder } from "@/server/deliveries/models/suggest-address-order";
import { validateRoute } from "@/server/deliveries/inputs/delivery.input";
import { saveRouteAction } from "@/server/deliveries/actions/save-route.action";
import { listDeliveryCandidatesAction } from "@/server/deliveries/actions/list-delivery-candidates.action";
import { createRequestId } from "@/shared/identifiers/request-id";
import { useServerAction } from "@/shared/hooks/use-server-action";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-error";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { ErrorModal } from "@/components/modals/error-modal";
import { DeliveryForm } from "./delivery-form";
import { DeliveryAddress } from "./delivery-address";
import styles from "./deliveries.module.css";
export function RouteForm({
  eventId,
  route: initialValue,
  drivers,
  onClose,
}: {
  eventId: string;
  route?: RouteView;
  drivers: Driver[];
  onClose: () => void;
}) {
  const [route] = useState(initialValue);
  const id = useId(),
    [requestId] = useState(createRequestId),
    [routeId] = useState(() => route?.id ?? createRequestId()),
    [name, setName] = useState(route?.name ?? ""),
    [driverId, setDriverId] = useState(route?.driverId ?? ""),
    [orders, setOrders] = useState<DeliveryOrder[]>(route?.orders ?? []),
    [searchText, setSearchText] = useState(""),
    [request, setRequest] = useState({ q: "", page: 1 }),
    [candidates, setCandidates] = useState<DeliveryPage<DeliveryOrder> | null>(
      null,
    ),
    [loadingCandidates, setLoadingCandidates] = useState(true),
    [leavingIds, setLeavingIds] = useState<string[]>([]),
    [draggingId, setDraggingId] = useState<string | null>(null);
  const stopNodes = useRef(new Map<string, HTMLLIElement>());
  const previousTops = useRef(new Map<string, number>());
  const exitTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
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
  } | null>(null);
  useEffect(() => {
    const timers = exitTimers.current;
    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, []);
  function prefersReducedMotion() {
    return (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }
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
            { duration: 240, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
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
  useEffect(() => {
    const trimmed = searchText.trim();
    if (trimmed === request.q) return;
    const timer = setTimeout(() => {
      setRequest({ q: trimmed, page: 1 });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchText, request.q]);
  const hasFulfilled = Boolean(route?.orders.some((o) => o.fulfilled));
  const input = {
    requestId,
    id: routeId,
    version: route?.version ?? 0,
    name,
    driverId: driverId || null,
    orderIds: orders.map((o) => o.id),
  };
  function move(index: number, offset: number) {
    if (index + offset < 0 || index + offset >= ordersRef.current.length)
      return;
    captureStopPositions();
    setOrders((previous) => {
      if (index + offset < 0 || index + offset >= previous.length)
        return previous;
      const next = previous.slice();
      [next[index], next[index + offset]] = [
        next[index + offset]!,
        next[index]!,
      ];
      return next;
    });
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
    if (index > 0) {
      const prevNode = stopNodes.current.get(list[index - 1]!.id);
      if (prevNode) {
        const rect = prevNode.getBoundingClientRect();
        if (ghostCenterY < rect.top + rect.height / 2) {
          move(index, -1);
          return;
        }
      }
    }
    if (index < list.length - 1) {
      const nextNode = stopNodes.current.get(list[index + 1]!.id);
      if (nextNode) {
        const rect = nextNode.getBoundingClientRect();
        if (ghostCenterY > rect.top + rect.height / 2) {
          move(index, 1);
        }
      }
    }
  }
  function endDrag() {
    if (dragState.current) {
      settleDrop.current = {
        id: dragState.current.id,
        top: dragState.current.currentY,
      };
    }
    dragState.current = null;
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
  function addCandidate(order: DeliveryOrder) {
    if (leavingIds.includes(order.id)) return;
    if (prefersReducedMotion()) {
      setOrders((all) =>
        all.some((item) => item.id === order.id) ? all : [...all, order],
      );
      return;
    }
    setLeavingIds((current) => [...current, order.id]);
    const timer = setTimeout(() => {
      captureStopPositions();
      setOrders((all) =>
        all.some((item) => item.id === order.id) ? all : [...all, order],
      );
      setLeavingIds((current) => current.filter((item) => item !== order.id));
    }, 220);
    exitTimers.current.push(timer);
  }
  const visibleCandidates =
    candidates?.items.filter(
      (o) => !orders.some((selected) => selected.id === o.id),
    ) ?? [];
  const addedNewCount = orders.filter(
    (o) => !route?.orderIds.includes(o.id),
  ).length;
  const remainingCandidatesCount = candidates
    ? request.q
      ? visibleCandidates.filter((o) => !leavingIds.includes(o.id)).length
      : Math.max(0, candidates.total - addedNewCount - leavingIds.length)
    : null;
  const totalPages = candidates
    ? Math.max(1, Math.ceil(candidates.total / candidates.pageSize))
    : 1;
  return (
    <DeliveryForm
      title={route ? "Editar rota" : "Montar rota"}
      submitLabel={route ? "Salvar rota" : "Criar rota"}
      successMessage={route ? "Rota atualizada." : "Rota criada."}
      dirty={
        name !== (route?.name ?? "") ||
        (driverId || null) !== (route?.driverId ?? null) ||
        JSON.stringify(input.orderIds) !== JSON.stringify(route?.orderIds ?? [])
      }
      input={input}
      validate={validateRoute}
      fieldIds={{
        name: `${id}-name`,
        driverId: `${id}-driver`,
        orderIds: `${id}-orders`,
      }}
      save={() => saveRouteAction(eventId, input)}
      saveWithStock={(stockConfirmation) =>
        saveRouteAction(eventId, { ...input, stockConfirmation })
      }
      onClose={onClose}
    >
      {(fields, pending) => (
        <>
          <div className={styles.routeFields}>
            <Field
              id={`${id}-name`}
              label="Nome da rota"
              value={name}
              maxLength={100}
              disabled={pending}
              error={fields?.name}
              onChange={(e) => setName(e.target.value)}
            />
            <div className="stack-small">
              <SelectField
                id={`${id}-driver`}
                label="Entregador (opcional)"
                value={driverId}
                disabled={pending || hasFulfilled}
                error={fields?.driverId}
                onValueChange={setDriverId}
                options={[
                  { value: "", label: "Sem entregador" },
                  ...drivers.map((d) => ({ value: d.id, label: d.name })),
                ]}
              />
              {hasFulfilled ? (
                <p className="muted record-meta">
                  Não é possível alterar o entregador após registrar entregas
                  nesta rota.
                </p>
              ) : (
                !drivers.length && (
                  <p className="muted record-meta">
                    Adicione entregadores em Equipe para atribuir depois.
                  </p>
                )
              )}
            </div>
          </div>
          <section
            className={styles.routeSection}
            aria-labelledby={`${id}-orders`}
          >
            <div className={styles.sectionHeader}>
              <h3
                id={`${id}-orders`}
                tabIndex={-1}
                className={styles.routeSectionTitle}
              >
                Entregas da rota ({orders.length})
              </h3>
              {orders.length >= 2 && (
                <Button
                  type="button"
                  variant="neutral"
                  mobileIcon={<Icon name="sort" />}
                  aria-label="Organizar por endereço"
                  title="Organizar por endereço"
                  disabled={pending}
                  onClick={() => {
                    captureStopPositions();
                    setOrders(suggestAddressOrder(orders));
                  }}
                >
                  Organizar por endereço
                </Button>
              )}
            </div>
            <FieldError id={`${id}-orders-error`} error={fields?.orderIds} />
            {orders.length ? (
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
                      className={`${styles.routeStop}${dragging ? ` ${styles.routeStopDragging}` : ""}`}
                    >
                      <div className={styles.routeStopGrid}>
                        <p className={`record-title ${styles.routeStopTitle}`}>
                          {index + 1}. {o.customerName}
                          {o.fulfilled ? " · Entregue" : ""}
                        </p>
                        <div className={`stack-small ${styles.routeStopMeta}`}>
                          <p className="record-meta">
                            {o.items
                              .map((i) => `${i.quantity}× ${i.name}`)
                              .join(" · ")}
                          </p>
                          <DeliveryAddress address={o.address} compact />
                        </div>
                        <div className={styles.routeStopRemove}>
                          <button
                            type="button"
                            className={styles.routeStopRemoveButton}
                            disabled={pending || o.fulfilled}
                            aria-label={`Remover ${o.customerName} da rota`}
                            title="Remover da rota"
                            onClick={() => {
                              captureStopPositions();
                              setOrders((all) =>
                                all.filter((item) => item.id !== o.id),
                              );
                            }}
                          >
                            <Icon name="trash" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className={styles.dragHandle}
                          disabled={pending || orders.length < 2}
                          aria-label={`Segure e arraste ou use as setas para mover ${index + 1}. ${o.customerName}`}
                          title="Segure e arraste para reordenar"
                          onPointerDown={(e) => {
                            if (pending || orders.length < 2) return;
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
                            };
                            setDraggingId(o.id);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "ArrowUp") {
                              e.preventDefault();
                              move(index, -1);
                            } else if (e.key === "ArrowDown") {
                              e.preventDefault();
                              move(index, 1);
                            }
                          }}
                        >
                          <Icon name="grip" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className={styles.routeEmpty}>
                <p className="muted record-meta">Nenhum pedido selecionado.</p>
              </div>
            )}
            {draggingId &&
              (() => {
                const index = orders.findIndex(
                  (item) => item.id === draggingId,
                );
                const dragged = index >= 0 ? orders[index] : null;
                if (!dragged) return null;
                return (
                  <div
                    ref={ghostNode}
                    className={styles.routeStopGhost}
                    aria-hidden="true"
                  >
                    <div className={styles.routeStopGrid}>
                      <p className={`record-title ${styles.routeStopTitle}`}>
                        {index + 1}. {dragged.customerName}
                        {dragged.fulfilled ? " · Entregue" : ""}
                      </p>
                      <div className={`stack-small ${styles.routeStopMeta}`}>
                        <p className="record-meta">
                          {dragged.items
                            .map((i) => `${i.quantity}× ${i.name}`)
                            .join(" · ")}
                        </p>
                        <DeliveryAddress address={dragged.address} compact />
                      </div>
                      <div className={styles.routeStopRemove}>
                        <span className={styles.routeStopRemoveButton}>
                          <Icon name="trash" />
                        </span>
                      </div>
                      <span className={styles.dragHandle}>
                        <Icon name="grip" />
                      </span>
                    </div>
                  </div>
                );
              })()}
            {route?.orders
              .filter((o) => !orders.some((selected) => selected.id === o.id))
              .map((o) => (
                <div className={styles.row} key={o.id}>
                  <p className={styles.content}>{o.customerName}</p>
                  <Button
                    type="button"
                    variant="neutral"
                    disabled={pending}
                    onClick={() => {
                      captureStopPositions();
                      setOrders((all) => [...all, o]);
                    }}
                  >
                    Recolocar na rota
                  </Button>
                </div>
              ))}
          </section>
          <section
            className={styles.routeSection}
            aria-label="Pedidos sem rota"
          >
            <h3 className={styles.routeSectionTitle}>
              Pedidos sem rota
              {remainingCandidatesCount !== null
                ? ` (${remainingCandidatesCount})`
                : ""}
            </h3>
            <div className={styles.modalSearch} aria-busy={loadingCandidates}>
              <span className={styles.modalSearchIcon} aria-hidden="true">
                <Icon name="search" />
              </span>
              <input
                id={`${id}-candidate-search`}
                type="search"
                className={styles.modalSearchInput}
                aria-label="Buscar pedido sem rota por nome"
                placeholder="Buscar por nome"
                value={searchText}
                maxLength={100}
                disabled={pending}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    setRequest({ q: searchText.trim(), page: 1 });
                  }
                }}
              />
              {searchText && (
                <Button
                  type="button"
                  variant="ghost"
                  iconOnly
                  className={styles.modalSearchClear}
                  aria-label="Limpar busca"
                  title="Limpar busca"
                  disabled={pending}
                  onClick={() => {
                    setSearchText("");
                    setRequest({ q: "", page: 1 });
                    document.getElementById(`${id}-candidate-search`)?.focus();
                  }}
                >
                  <Icon name="close" />
                </Button>
              )}
            </div>
            <CandidateLoader
              key={`${request.page}:${request.q}`}
              eventId={eventId}
              query={request.q}
              page={request.page}
              onPending={setLoadingCandidates}
              onLoaded={setCandidates}
            />
            {visibleCandidates.length > 0 && (
              <ul className={styles.candidateList}>
                {visibleCandidates.map((o) => {
                  const leaving = leavingIds.includes(o.id);
                  return (
                    <li
                      className={`${styles.candidateItem}${leaving ? ` ${styles.candidateLeaving}` : ""}`}
                      key={o.id}
                    >
                      <div className={styles.candidateInner}>
                        <div className={styles.candidateRow}>
                          <div className={`stack-small ${styles.content}`}>
                            <p className="record-title">{o.customerName}</p>
                            <p className="record-meta">
                              {o.items
                                .map((i) => `${i.quantity}× ${i.name}`)
                                .join(" · ")}
                            </p>
                            <DeliveryAddress address={o.address} compact />
                          </div>
                          <Button
                            type="button"
                            variant="neutral"
                            iconOnly
                            aria-label={`Adicionar ${o.customerName} à rota`}
                            title="Adicionar à rota"
                            disabled={pending || loadingCandidates || leaving}
                            onClick={() => addCandidate(o)}
                          >
                            <Icon name="plus" />
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {candidates && candidates.total === 0 && (
              <p className="muted">
                {request.q
                  ? "Nenhum pedido sem rota encontrado para esta busca."
                  : "Nenhum pedido de entrega disponível sem rota."}
              </p>
            )}
            {candidates &&
              candidates.total > 0 &&
              visibleCandidates.length === 0 && (
                <p className="muted record-meta">
                  Todos os pedidos desta página já foram adicionados à rota.
                </p>
              )}
            {candidates && candidates.total > candidates.pageSize && (
              <div className={styles.controls}>
                <Button
                  type="button"
                  variant="neutral"
                  disabled={
                    pending || loadingCandidates || candidates.page <= 1
                  }
                  onClick={() =>
                    setRequest((current) => ({
                      ...current,
                      page: candidates.page - 1,
                    }))
                  }
                >
                  Anterior
                </Button>
                <span className="muted record-meta">
                  Página {candidates.page} de {totalPages}
                </span>
                <Button
                  type="button"
                  variant="neutral"
                  disabled={
                    pending ||
                    loadingCandidates ||
                    candidates.page * candidates.pageSize >= candidates.total
                  }
                  onClick={() =>
                    setRequest((current) => ({
                      ...current,
                      page: candidates.page + 1,
                    }))
                  }
                >
                  Próxima
                </Button>
              </div>
            )}
          </section>
        </>
      )}
    </DeliveryForm>
  );
}
function CandidateLoader({
  eventId,
  query,
  page,
  onPending,
  onLoaded,
}: {
  eventId: string;
  query: string;
  page: number;
  onPending: (pending: boolean) => void;
  onLoaded: (result: DeliveryPage<DeliveryOrder>) => void;
}) {
  const receive = useRef(onLoaded);
  const started = useRef(false);
  const { execute, pending, error, closeError } = useServerAction({
    connectionMessage: "Não foi possível carregar os pedidos.",
  });
  useEffect(() => {
    onPending(pending);
  }, [onPending, pending]);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    execute(
      () => listDeliveryCandidatesAction(eventId, { q: query, page }),
      (result) => receive.current(result),
    );
  }, []);
  return (
    <>
      <span className="sr-only" role="status">
        {pending ? "Carregando pedidos sem rota" : ""}
      </span>
      <ErrorModal error={error} onClose={closeError} />
    </>
  );
}
