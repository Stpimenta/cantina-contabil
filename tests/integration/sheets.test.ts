import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { harness, type Harness } from "../support/harness";
import { eventInput, uuid } from "../support/data";
import { replenishEvent } from "../support/event-stock";
import type { Session } from "@/server/auth/models/session.model";
import { CreateEventUseCase } from "@/server/events/use-cases/create-event.use-case";
import { CreateOrderUseCase } from "@/server/events/use-cases/create-order.use-case";
import { DeleteOrderUseCase } from "@/server/events/use-cases/delete-order.use-case";
import { D1OrderSheetRepository } from "@/server/sheets/infrastructure/d1-order-sheet.repository";
import { ListSheetSourcesUseCase } from "@/server/sheets/use-cases/list-sheet-sources.use-case";
import { GetOrderSheetUseCase } from "@/server/sheets/use-cases/get-order-sheet.use-case";

let h: Harness;
beforeEach(async () => {
  h = await harness();
});
afterEach(async () => {
  await h?.close();
});

const denied = { details: { code: "ACCESS_DENIED" } };

describe("planilhas de pedidos", () => {
  it("restringe acesso a admin e financeiro no escopo de seus caixas, recusando operador", async () => {
    const allowedBox = await h.box("Caixa permitido");
    const otherBox = await h.box("Caixa restrito");
    const createEvent = new CreateEventUseCase(h.events, h.boxes);
    const allowedEvent = await createEvent.execute(h.actor, {
      ...eventInput(allowedBox.id),
      name: "Evento permitido",
    });
    const otherEvent = await createEvent.execute(h.actor, {
      ...eventInput(otherBox.id),
      name: "Evento restrito",
    });

    const repo = new D1OrderSheetRepository(h.db);
    const listSources = new ListSheetSourcesUseCase(repo);
    const getSheet = new GetOrderSheetUseCase(repo);

    const finance: Session = {
      ...h.actor,
      role: "finance",
      cashBoxIds: [allowedBox.id],
      cashBoxWriteIds: [],
    };
    const operator: Session = {
      ...h.actor,
      role: "operator",
      eventIds: [allowedEvent.id],
      eventWriteIds: [allowedEvent.id],
    };

    const adminSources = await listSources.execute(h.actor);
    expect(adminSources.map((s) => s.id)).toEqual(
      expect.arrayContaining([allowedEvent.id, otherEvent.id]),
    );

    const financeSources = await listSources.execute(finance);
    expect(financeSources.map((s) => s.id)).toEqual([allowedEvent.id]);

    const financeSheet = await getSheet.execute(finance, {
      source: allowedEvent.id,
      status: "all",
      period: "all",
    });
    expect(financeSheet?.source.id).toBe(allowedEvent.id);

    await expect(
      getSheet.execute(finance, { source: otherEvent.id }),
    ).rejects.toMatchObject(denied);

    await expect(listSources.execute(operator)).rejects.toMatchObject(denied);
    await expect(
      getSheet.execute(operator, { source: allowedEvent.id }),
    ).rejects.toMatchObject(denied);
    await expect(listSources.execute(null)).rejects.toMatchObject({
      details: { code: "SESSION_EXPIRED" },
    });
  });

  it("filtra pedidos de eventos por situação e período de cadastro, ignorando excluídos", async () => {
    const box = await h.box("Cantina");
    const p1 = uuid();
    const p2 = uuid();
    const event = await new CreateEventUseCase(h.events, h.boxes).execute(
      h.actor,
      {
        ...eventInput(box.id),
        name: "Festa dos doces",
        products: [
          { id: p1, name: "Bolo", icon: "cake", price: "10" },
          { id: p2, name: "Pudim", icon: "cupcake", price: "15" },
        ],
      },
    );
    await replenishEvent(h, event);

    const createOrder = new CreateOrderUseCase(h.events);
    vi.useFakeTimers({ toFake: ["Date"] });
    let paidOrder;
    let pendingOrder;
    try {
      vi.setSystemTime(new Date("2026-11-15T15:00:00.000Z"));
      paidOrder = await createOrder.execute(h.actor, event.id, {
        requestId: uuid(),
        catalogVersion: 1,
        customerName: "Maria",
        note: "",
        items: [
          { productId: p1, quantity: 2 },
          { productId: p2, quantity: 1 },
        ],
        total: "30",
        paid: true,
        fulfilled: true,
        cash: "0",
        pix: "30",
      });
      vi.setSystemTime(new Date("2026-12-05T15:00:00.000Z"));
      pendingOrder = await createOrder.execute(h.actor, event.id, {
        requestId: uuid(),
        catalogVersion: 1,
        customerName: "João",
        note: "",
        items: [{ productId: p1, quantity: 1 }],
        total: "10",
        paid: false,
        cash: "0",
        pix: "0",
      });
    } finally {
      vi.useRealTimers();
    }
    const deletedOrder = await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Excluído",
      note: "",
      items: [{ productId: p2, quantity: 5 }],
      total: "75",
      paid: true,
      cash: "0",
      pix: "75",
    });
    await new DeleteOrderUseCase(h.events).execute(
      h.actor,
      event.id,
      deletedOrder.id,
      deletedOrder.version,
    );
    expect(paidOrder.id).toBeTruthy();
    expect(pendingOrder.id).toBeTruthy();

    const getSheet = new GetOrderSheetUseCase(new D1OrderSheetRepository(h.db));

    const all = await getSheet.execute(h.actor, {
      source: event.id,
      status: "all",
      period: "all",
    });
    expect(all?.rows.map((r) => r.customerName)).toEqual(["Maria", "João"]);
    expect(all?.totalCents).toBe(4000);
    expect(all?.totalQuantities).toEqual([3, 1]);

    const paid = await getSheet.execute(h.actor, {
      source: event.id,
      status: "paid",
      period: "all",
    });
    expect(paid?.rows.map((r) => r.customerName)).toEqual(["Maria"]);
    expect(paid?.totalCents).toBe(3000);
    expect(paid?.totalQuantities).toEqual([2, 1]);

    const pending = await getSheet.execute(h.actor, {
      source: event.id,
      status: "pending",
      period: "all",
    });
    expect(pending?.rows.map((r) => r.customerName)).toEqual(["João"]);
    expect(pending?.totalCents).toBe(1000);

    const december = await getSheet.execute(h.actor, {
      source: event.id,
      status: "all",
      period: "custom",
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(december?.rows.map((r) => r.customerName)).toEqual(["João"]);
    expect(december?.rows[0].date).toBe("2026-12-05");

    const completed = await getSheet.execute(h.actor, {
      source: event.id,
      fulfillment: "completed",
    });
    expect(completed?.rows.map((r) => r.customerName)).toEqual(["Maria"]);
    expect(completed?.rows[0].completed).toBe(true);

    const notCompleted = await getSheet.execute(h.actor, {
      source: event.id,
      fulfillment: "pending",
    });
    expect(notCompleted?.rows.map((r) => r.customerName)).toEqual(["João"]);
    expect(notCompleted?.rows[0].completed).toBe(false);
  });

  it("filtra pedidos de produtos recorrentes pela data de entrega/retirada", async () => {
    const box = await h.box("Doces");
    const p1 = uuid();
    const category = await new CreateEventUseCase(h.events, h.boxes).execute(
      h.actor,
      {
        ...eventInput(box.id),
        kind: "product_category",
        occursOn: "",
        name: "Bolos recorrentes",
        products: [{ id: p1, name: "Bolo de cenoura", icon: "cake", price: "20" }],
      },
    );
    await replenishEvent(h, category);

    const createOrder = new CreateOrderUseCase(h.events);
    await createOrder.execute(h.actor, category.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Carla",
      note: "",
      pickupOn: "2026-12-02",
      items: [{ productId: p1, quantity: 2 }],
      total: "40",
      paid: true,
      cash: "40",
      pix: "0",
    });
    await createOrder.execute(h.actor, category.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Diego",
      note: "",
      pickupOn: "2026-12-20",
      items: [{ productId: p1, quantity: 1 }],
      total: "20",
      paid: false,
      cash: "0",
      pix: "0",
    });

    const getSheet = new GetOrderSheetUseCase(new D1OrderSheetRepository(h.db));

    const firstHalf = await getSheet.execute(h.actor, {
      source: category.id,
      status: "all",
      period: "custom",
      from: "2026-12-01",
      to: "2026-12-10",
    });
    expect(firstHalf?.rows).toEqual([
      {
        customerName: "Carla",
        date: "2026-12-02",
        totalCents: 4000,
        paid: true,
        completed: false,
        quantities: [2],
      },
    ]);
    expect(firstHalf?.totalQuantities).toEqual([2]);
  });

  it("filtra planilha por dinheiro e Pix, usando somente a parcela correspondente nos pedidos fracionados", async () => {
    const box = await h.box("Feijoada");
    const p1 = uuid();
    const event = await new CreateEventUseCase(h.events, h.boxes).execute(
      h.actor,
      {
        ...eventInput(box.id),
        name: "Almoço comunitário",
        products: [{ id: p1, name: "Marmita", icon: "meal", price: "25" }],
      },
    );
    await replenishEvent(h, event);

    const createOrder = new CreateOrderUseCase(h.events);
    await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Ana Dinheiro",
      note: "",
      items: [{ productId: p1, quantity: 1 }],
      total: "25",
      paid: true,
      cash: "25",
      pix: "0",
    });
    await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Bruno Pix",
      note: "",
      items: [{ productId: p1, quantity: 1 }],
      total: "25",
      paid: true,
      cash: "0",
      pix: "25",
    });
    await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Carla Fracionado",
      note: "",
      items: [{ productId: p1, quantity: 2 }],
      total: "50",
      paid: true,
      cash: "20",
      pix: "30",
    });
    await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Diego Gratuito",
      note: "",
      items: [{ productId: p1, quantity: 1 }],
      total: "0",
      paid: true,
      cash: "0",
      pix: "0",
    });
    await createOrder.execute(h.actor, event.id, {
      requestId: uuid(),
      catalogVersion: 1,
      customerName: "Eva Pendente",
      note: "",
      items: [{ productId: p1, quantity: 1 }],
      total: "25",
      paid: false,
      cash: "0",
      pix: "0",
    });

    const getSheet = new GetOrderSheetUseCase(new D1OrderSheetRepository(h.db));

    const cash = await getSheet.execute(h.actor, {
      source: event.id,
      status: "cash",
      period: "all",
    });
    expect(
      cash?.rows.map((r) => ({
        customerName: r.customerName,
        totalCents: r.totalCents,
        quantities: r.quantities,
      })),
    ).toEqual([
      { customerName: "Ana Dinheiro", totalCents: 2500, quantities: [1] },
      { customerName: "Carla Fracionado", totalCents: 2000, quantities: [2] },
    ]);
    expect(cash?.totalCents).toBe(4500);
    expect(cash?.totalQuantities).toEqual([3]);

    const pix = await getSheet.execute(h.actor, {
      source: event.id,
      status: "pix",
      period: "all",
    });
    expect(
      pix?.rows.map((r) => ({
        customerName: r.customerName,
        totalCents: r.totalCents,
        quantities: r.quantities,
      })),
    ).toEqual([
      { customerName: "Bruno Pix", totalCents: 2500, quantities: [1] },
      { customerName: "Carla Fracionado", totalCents: 3000, quantities: [2] },
    ]);
    expect(pix?.totalCents).toBe(5500);
    expect(pix?.totalQuantities).toEqual([3]);

    const paid = await getSheet.execute(h.actor, {
      source: event.id,
      status: "paid",
      period: "all",
    });
    expect(paid?.rows.map((r) => r.customerName)).toEqual([
      "Ana Dinheiro",
      "Bruno Pix",
      "Carla Fracionado",
      "Diego Gratuito",
    ]);
    expect(paid?.totalCents).toBe(10000);
  });
});
