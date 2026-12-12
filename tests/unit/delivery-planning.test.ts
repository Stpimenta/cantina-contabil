import { describe, expect, it } from "vitest";
import { suggestAddressOrder } from "@/server/deliveries/models/suggest-address-order";
import { routeState } from "@/server/deliveries/models/route-state";
import {
  validateDeliveryAccess,
  validateDriver,
  validateMove,
  validateRoute,
} from "@/server/deliveries/inputs/delivery.input";
import { deliveryAccessWhatsAppUrl } from "@/presentation/deliveries/delivery-share";
import { type DeliveryOrder } from "@/server/deliveries/models/delivery-order.model";
import { emptyOrderAddress } from "@/server/events/inputs/order-delivery.input";
const order = (id: string, number: string | null): DeliveryOrder => ({
  id,
  version: 1,
  customerName: id,
  note: "",
  address: number
    ? {
        ...emptyOrderAddress,
        street: "Rua Teste",
        number,
        neighborhood: "Centro",
        city: "Cidade",
        state: "SP",
      }
    : null,
  contactPhone: "",
  fulfilled: false,
  items: [],
  routeId: null,
});
describe("planejamento simples de entregas", () => {
  it("ordena números naturalmente, preserva empates e posições sem endereço sem modificar o rascunho", () => {
    const original = [
      order("dez", "10"),
      order("sem-endereco", null),
      order("dois", "2"),
      order("mesmo-numero", "2"),
    ];
    expect(suggestAddressOrder(original).map((o) => o.id)).toEqual([
      "dois",
      "sem-endereco",
      "mesmo-numero",
      "dez",
    ]);
    expect(original.map((o) => o.id)).toEqual([
      "dez",
      "sem-endereco",
      "dois",
      "mesmo-numero",
    ]);
  });
  it("conclui por todas as entregas e reabre ao desfazer, sem confundir rota vazia com concluída", () => {
    const startedAt = "2026-11-22T12:00:00Z",
      orders = [{ fulfilled: true }, { fulfilled: true }];
    expect(routeState({ startedAt, orders })).toBe("completed");
    expect(
      routeState({
        startedAt,
        orders: [{ fulfilled: true }, { fulfilled: false }],
      }),
    ).toBe("started");
    expect(routeState({ startedAt: null, orders: [] })).toBe("ready");
  });
  it("mapeia issues específicas de entregador, rota, destino e acesso", () => {
    const id = "00000000-0000-4000-8000-000000000001";
    const driver = validateDriver({
      id,
      requestId: id,
      version: 0,
      name: "",
      phone: "",
    });
    expect(driver.ok).toBe(false);
    if (!driver.ok)
      expect(driver.error.issues?.name).toBe("INVALID_DRIVER_NAME");

    const route = validateRoute({
      id,
      requestId: id,
      version: 0,
      name: "",
      driverId: "invalido",
      orderIds: [id, id],
    });
    expect(route.ok).toBe(false);
    if (!route.ok) {
      expect(route.error.issues?.name).toBe("INVALID_ROUTE_NAME");
      expect(route.error.issues?.driverId).toBe("INVALID_DELIVERY_DRIVER");
      expect(route.error.issues?.orderIds).toBe("INVALID_DELIVERY_ORDERS");
    }

    const emptyRoute = validateRoute({
      id,
      requestId: id,
      version: 0,
      name: "Rota inicial",
      driverId: "",
      orderIds: [],
    });
    expect(emptyRoute.ok).toBe(true);
    if (emptyRoute.ok) {
      expect(emptyRoute.value.driverId).toBeNull();
      expect(emptyRoute.value.orderIds).toEqual([]);
    }

    const move = validateMove({
      requestId: id,
      fromId: id,
      fromVersion: 1,
      toId: "",
      toVersion: 0,
      orderId: id,
    });
    expect(move.ok).toBe(false);
    if (!move.ok)
      expect(move.error.issues?.toId).toBe("INVALID_DESTINATION_ROUTE");

    const access = validateDeliveryAccess({
      requestId: id,
      driverId: "",
      name: "Entregador",
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    });
    expect(access.ok).toBe(false);
    if (!access.ok)
      expect(access.error.issues?.driverId).toBe("INVALID_DELIVERY_DRIVER");
  });
  it("gera link wa.me com ou sem telefone preservando a chave na mensagem", () => {
    const link = "https://exemplo.test/delivery-access#chave=abc-123";
    const withPhone = deliveryAccessWhatsAppUrl({
      phone: "11999998888",
      driverName: "Carlos",
      eventName: "Almoço",
      link,
    });
    expect(withPhone.startsWith("https://wa.me/5511999998888?text=")).toBe(
      true,
    );
    expect(decodeURIComponent(withPhone.split("?text=")[1]!)).toContain(link);

    const withoutPhone = deliveryAccessWhatsAppUrl({
      phone: "",
      driverName: "Carlos",
      eventName: "Almoço",
      link,
    });
    expect(withoutPhone.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(withoutPhone.split("?text=")[1]!)).toContain(
      link,
    );
  });
});
