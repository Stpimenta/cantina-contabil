# Estado atual — 12/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `feat/payment-method-filter`, criada a partir de `origin/main` (`f7f27de`, tag `v0.6.40`). Versão `0.6.41` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` validado).
- Filtro por forma de pagamento (**Dinheiro** e **Pix**) em **Pedidos** (Eventos e Produtos) e **Planilhas / Excel**, e detalhamento de Dinheiro/Pix no modal **Situação do pedido (+)**:
  - [event-query.input.ts](../src/server/events/inputs/event-query.input.ts) e [d1-event.repository.ts](../src/server/events/infrastructure/d1-event.repository.ts): `orderStatusSchema` ampliado com `cash` e `pix`; `listOrders` filtra no banco pedidos pagos com `cashCents > 0` ou `pixCents > 0` (inclui fracionados e exclui gratuitos de R$ 0,00).
  - [order-sheet.model.ts](../src/server/sheets/models/order-sheet.model.ts), [d1-order-sheet.repository.ts](../src/server/sheets/infrastructure/d1-order-sheet.repository.ts), [order-sheet-rules.ts](../src/server/sheets/models/order-sheet-rules.ts) e [get-order-sheet.use-case.ts](../src/server/sheets/use-cases/get-order-sheet.use-case.ts): leitura de `cashCents`/`pixCents`, filtro `cash`/`pix` no D1 e cálculo da linha/total da planilha usando somente a parcela correspondente em pedidos fracionados (mantendo as quantidades de produtos).
  - [sheet-labels.ts](../src/presentation/sheets/sheet-labels.ts), [sheets-panel.tsx](../src/presentation/sheets/components/sheets-panel.tsx) e [order-sheet-xlsx.ts](../src/presentation/sheets/order-sheet-xlsx.ts): opções `Dinheiro` e `Pix` no filtro `Pagamento`, rótulo `Pago (Dinheiro)` / `Pago (Pix)` na prévia e no `.xlsx`, resumo e nome do arquivo atualizados (`-dinheiro` / `-pix`).
  - [order-filters.tsx](../src/presentation/events/components/order-filters.tsx), [order-list.tsx](../src/presentation/events/components/order-list.tsx), [events/[id]/orders/page.tsx](../src/app/(authenticated)/events/[id]/orders/page.tsx), [products/[id]/orders/page.tsx](../src/app/(authenticated)/products/[id]/orders/page.tsx) e [order-status-modal.tsx](../src/presentation/events/components/order-status-modal.tsx): opções `Dinheiro` e `Pix` no filtro de pedidos, exibição somente da parcela correspondente na lista (preservando os dados completos ao editar) e detalhamento discreto de Dinheiro/Pix em pedidos já pagos no modal **Situação do pedido (+)**.
  - [order-query.test.ts](../tests/unit/order-query.test.ts), [order-sheet.test.ts](../tests/unit/order-sheet.test.ts), [sheets.test.ts](../tests/integration/sheets.test.ts) e [order-fulfillment-filter.test.ts](../tests/integration/order-fulfillment-filter.test.ts): testes unitários e de integração atualizados.
  - [planilhas.md](funcionalidades/planilhas.md) e [eventos-e-pedidos.md](funcionalidades/eventos-e-pedidos.md): contratos atualizados.
- Pendência anterior a decidir: branch local `feat/antigravity-docs-and-release-skill` (`38edfa6`, 29/11/2026) tem um commit fora da `main`.

## Banco, código e produção

- **Migrações D1:** nenhuma nova migração nesta entrega. Última migração na `main`: `0041_flexible_delivery_routes.sql` (já aplicada localmente em 12/12/2026; aplicação remota não reconfirmada neste chat).
- **Verificações locais (12/12/2026):** `validatePackageVersion` (`0.6.40 -> 0.6.41`), `npm run typecheck` e `npm test` (41 arquivos / 474 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (validado também no CI do PR).
- **Produção / `origin/main`:** última referência em `origin/main`: `f7f27de` (tag `v0.6.40`; deploy em produção não reconfirmado neste chat). Entrega atual na branch `feat/payment-method-filter` (`0.6.41`), enviada ao remoto (`origin/feat/payment-method-filter`) para abertura e revisão do PR.
