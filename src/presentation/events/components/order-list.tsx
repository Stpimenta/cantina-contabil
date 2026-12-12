"use client";
import { useCashBoxAccess } from "@/components/ui/cash-box-access";
import { formatDateOnly } from "@/shared/formatting/date-time";
import { OrderStatusModal } from "./order-status-modal";
import { SectionFeedback } from "@/components/ui/section-feedback";
import styles from "./order-list.module.css";
import { deleteOrderAction } from "@/server/events/actions/delete-order.action";
import { useServerAction } from "@/shared/hooks/use-server-action";
import {
  ConfirmationModal,
  deletionConfirmationMessage,
} from "@/components/modals/confirmation-modal";
import { ErrorModal } from "@/components/modals/error-modal";
import { useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { useRouter } from "next/navigation";
import type { Event } from "@/server/events/models/event.model";
import type { EventOrder } from "@/server/events/models/event-order.model";
import type { OrderStatus } from "@/server/events/inputs/event-query.input";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast-provider";
import { formatCurrency } from "@/shared/formatting/currency";
import { OrderFormModal } from "./order-form-modal";
export function OrderList({
  event,
  orders,
  status = "all",
  search,
}: {
  event: Event;
  orders: EventOrder[];
  status?: OrderStatus;
  search?: ReactNode;
}) {
  const recurring = event.kind === "product_category";
  const standard =
    !recurring && !event.deliveryEnabled && !event.canteenEnabled;
  const [selected, setSelected] = useState<EventOrder | "new" | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<EventOrder | null>(null);
  const [deleting, setDeleting] = useState<EventOrder | null>(null);
  const { execute, pending, isPending, error, closeError } = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a exclusão. Confira os pedidos antes de tentar novamente.",
  });
  const router = useRouter();
  const notify = useToast();
  const { canWriteEvent } = useCashBoxAccess();
  const writable = canWriteEvent(event);
  return (
    <>
      <PageHeader
        title="Pedidos"
        description={`${recurring ? "Grupo" : "Evento"}: ${event.name}`}
        hideDescriptionOnMobile
        compactActionsOnMobile
        actions={
          <Button
            mobileIcon={<Icon name="plus" />}
            disabled={pending || !writable || event.products.length === 0}
            aria-label="Adicionar pedido"
            title="Adicionar pedido"
            onClick={() => setSelected("new")}
          >
            Adicionar pedido
          </Button>
        }
      />
      {search}
      {orders.length === 0 && (
        <SectionFeedback area="pedidos">
          {event.products.length === 0
            ? "Adicione produtos para cadastrar pedidos."
            : "Nenhum pedido encontrado."}
        </SectionFeedback>
      )}
      <ul
        className="record-list"
        aria-label={recurring ? "Pedidos do grupo" : "Pedidos do evento"}
      >
        {orders.map((order) => (
          <li key={order.id} className={`record-row ${styles.row}`}>
            <p className={styles.customerName}>{order.customerName}</p>
            <div className={`stack-small ${styles.content}`}>
              <p className="muted record-meta">
                {!order.paid
                  ? "Pendente"
                  : status === "cash"
                    ? "Pago (Dinheiro)"
                    : status === "pix"
                      ? "Pago (Pix)"
                      : "Pago"}{" "}
                ·{" "}
                {formatCurrency(
                  status === "cash"
                    ? order.cashCents
                    : status === "pix"
                      ? order.pixCents
                      : order.totalCents,
                )}
              </p>
              <p className={`record-meta ${styles.itemsSummary}`}>
                {order.items
                  .map((p) => `${p.quantity} × ${p.name}`)
                  .join(" · ")}
              </p>
              {(recurring || standard) && (
                <>
                  <p className="muted record-meta">
                    {order.items.every(
                      (p) =>
                        (order.withdrawals?.find((w) => w.productId === p.id)
                          ?.quantity ?? 0) === p.quantity,
                    )
                      ? "Retirado"
                      : "A retirar"}
                  </p>
                  {order.pickupOn && (
                    <p className="muted record-meta">
                      Data de entrega: {formatDateOnly(order.pickupOn)}
                    </p>
                  )}
                </>
              )}
              {event.canteenEnabled && (
                <p className="muted record-meta">
                  {order.collected ? "Retirado" : "A retirar"}
                </p>
              )}
              {event.deliveryEnabled && (
                <p className="muted record-meta">
                  {order.fulfillmentMode === "delivery"
                    ? order.fulfilled
                      ? "Entregue"
                      : "A entregar"
                    : order.fulfillmentMode === "pickup"
                      ? order.fulfilled
                        ? "Retirado"
                        : "A retirar"
                      : "Entrega/retirada não definida"}
                </p>
              )}
              {order.note && (
                <p className={`muted ${styles.note}`}>{order.note}</p>
              )}
            </div>
            <div className={`action-group ${styles.actions}`}>
              {(recurring ||
                standard ||
                !order.paid ||
                event.deliveryEnabled ||
                event.canteenEnabled) && (
                <Button
                  variant="neutral"
                  disabled={pending || !writable}
                  iconOnly
                  aria-label={`Atualizar situação do pedido de ${order.customerName}`}
                  title="Mais"
                  onClick={() => setUpdatingStatus(order)}
                >
                  <Icon name="plus" />
                </Button>
              )}
              <Button
                disabled={pending || !writable}
                variant="neutral"
                iconBreakpoint="tablet"
                mobileIcon={<Icon name="edit" />}
                aria-label={`Editar pedido de ${order.customerName}`}
                title="Editar pedido"
                onClick={() => setSelected(order)}
              >
                Editar
              </Button>
              <Button
                variant="danger"
                disabled={pending || !writable}
                iconBreakpoint="tablet"
                mobileIcon={<Icon name="trash" />}
                aria-label={`Excluir pedido de ${order.customerName}`}
                title="Excluir pedido"
                onClick={() => setDeleting(order)}
              >
                <Icon name="trash" />
                Excluir
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {updatingStatus && (
        <OrderStatusModal
          order={updatingStatus}
          deliveryEnabled={event.deliveryEnabled}
          recurring={recurring}
          standard={standard}
          canteen={event.canteenEnabled}
          onClose={() => setUpdatingStatus(null)}
          onSaved={() => {
            setUpdatingStatus(null);
            notify("Pedido atualizado.");
            router.refresh();
          }}
        />
      )}
      {deleting && (
        <ConfirmationModal
          title="Excluir pedido?"
          message={deletionConfirmationMessage}
          confirmLabel="Excluir pedido"
          busy={pending}
          onCancel={() => {
            if (!isPending()) setDeleting(null);
          }}
          onConfirm={() =>
            execute(
              () => deleteOrderAction(event.id, deleting.id, deleting.version),
              () => {
                setDeleting(null);
                notify("Pedido excluído.");
                router.refresh();
              },
            )
          }
        />
      )}
      <ErrorModal error={error} onClose={closeError} />
      {selected && (
        <OrderFormModal
          event={event}
          order={selected === "new" ? undefined : selected}
          onClose={() => setSelected(null)}
          onSaved={() => {
            notify(
              selected === "new" ? "Pedido registrado." : "Pedido atualizado.",
            );
            setSelected(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
