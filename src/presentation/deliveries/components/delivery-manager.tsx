"use client";
import { useState } from "react";
import type { ListDeliveriesUseCase } from "@/server/deliveries/use-cases/list-deliveries.use-case";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Pagination } from "@/components/ui/pagination";
import { DeliverySettingsForm } from "./delivery-settings-form";
import { RouteForm } from "./route-form";
import { DeliveryRouteList } from "./delivery-route-list";
import { DeliveryAccesses } from "./delivery-accesses";
import { DeliveryAddress } from "./delivery-address";
import { DeliveryLiveSync } from "./delivery-live-sync";
type Board = Awaited<ReturnType<ListDeliveriesUseCase["execute"]>>;
export function DeliveryManager({ board }: { board: Board }) {
  const [settings, setSettings] = useState(false),
    [editingRoute, setEditingRoute] = useState<string | null>(null);
  const participants = board.drivers.filter((d) =>
    board.settings?.driverIds.includes(d.id),
  );
  const activeRoute =
    editingRoute && editingRoute !== "new"
      ? board.routes.items.find((r) => r.id === editingRoute)
      : undefined;
  const routeDrivers =
    activeRoute?.driverId &&
    !participants.some((d) => d.id === activeRoute.driverId)
      ? [
          ...participants,
          ...board.drivers.filter((d) => d.id === activeRoute.driverId),
        ]
      : participants;
  return (
    <div className="stack">
      <PageHeader
        icon="route"
        title="Rotas"
        description={`Evento: ${board.eventName}`}
        hideDescriptionOnMobile
        actionsBelowOnMobile
        actions={
          board.writable ? (
            <>
              <Button variant="neutral" onClick={() => setSettings(true)}>
                Equipe
              </Button>
              <DeliveryAccesses
                eventId={board.eventId}
                eventName={board.eventName}
                drivers={participants}
                accesses={board.accesses}
              />
              <Button
                mobileIcon={<Icon name="plus" />}
                aria-label="Montar rota"
                title="Montar rota"
                onClick={() => setEditingRoute("new")}
              >
                Montar rota
              </Button>
            </>
          ) : undefined
        }
      />
      <DeliveryLiveSync eventId={board.eventId} />
      {(board.settings || participants.length > 0) && (
        <dl className="details">
          {board.settings && (
            <div>
              <dt>Ponto de saída</dt>
              <dd>
                <DeliveryAddress address={board.settings.origin} />
              </dd>
            </div>
          )}
          {participants.length > 0 && (
            <div>
              <dt>Entregadores</dt>
              <dd>{participants.map((d) => d.name).join(", ")}</dd>
            </div>
          )}
        </dl>
      )}
      {board.unassignedCount > 0 ? (
        <p className="muted record-meta">
          {board.unassignedCount}{" "}
          {board.unassignedCount === 1
            ? "pedido de entrega aguardando rota"
            : "pedidos de entrega aguardando rota"}
        </p>
      ) : (
        board.routes.total > 0 && (
          <p className="muted record-meta">
            Todos os pedidos de entrega ativos já estão em rotas.
          </p>
        )
      )}
      <DeliveryRouteList
        eventId={board.eventId}
        routes={board.routes.items}
        drivers={board.drivers}
        writable={board.writable}
        onEdit={setEditingRoute}
        options={board.routeOptions}
      />
      <Pagination
        basePath={`/events/${board.eventId}/deliveries`}
        {...board.routes}
      />
      {settings && (
        <DeliverySettingsForm
          eventId={board.eventId}
          settings={board.settings}
          drivers={board.drivers}
          onClose={() => setSettings(false)}
        />
      )}
      {editingRoute && (
        <RouteForm
          eventId={board.eventId}
          drivers={routeDrivers}
          route={activeRoute}
          onClose={() => setEditingRoute(null)}
        />
      )}
    </div>
  );
}
