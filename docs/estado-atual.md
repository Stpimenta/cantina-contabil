# Estado atual — 07/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `fix/order-form-pickup-status`, criada a partir de `origin/main` (`c9682be`, versão `0.6.37`). Versão `0.6.38` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Inclusão do seletor **Retirada** (`A retirar` / `Retirado`) no modal de criação e edição de pedidos para eventos sem entrega (`!deliveryEnabled`), acionando a confirmação de falta de estoque (`OrderStockShortageModal` / `prepareOrderStock`) ao salvar como retirado:
  - [save-order.input.ts](../src/server/events/inputs/save-order.input.ts) e [event-rules.ts](../src/server/events/models/event-rules.ts): aceitam `fulfilled` opcional mesmo sem `fulfillmentMode` quando `!deliveryEnabled`, aplicando `withdrawals` (padrão/recorrente) ou `collected` (cantina) e preservando `ORDER_BELOW_WITHDRAWN` e `EVENT_DELIVERY_DISABLED` para campos de entrega.
  - [order-form-modal.tsx](../src/presentation/events/components/order-form-modal.tsx): exibe o campo **Retirada** na etapa de pagamento quando `!event.deliveryEnabled` e preserva retiradas parciais existentes se o campo não for alterado na edição.
  - [event-stock.test.ts](../tests/integration/event-stock.test.ts): novo teste cobrindo criação de pedido já retirado em evento sem entrega com confirmação de falta no estoque.

## Banco, código e produção

- **Migrações D1:** nenhuma migração nova nesta branch (última aplicada na `main`: [0040_event_shared_stock.sql](../migrations/0040_event_shared_stock.sql)).
- **Verificações locais (07/12/2026):** `validatePackageVersion` (`0.6.37 -> 0.6.38`), `npm run typecheck` e `npm test` (39 arquivos, 455 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (será validado no CI do PR).
- **Produção:** última versão na `main`: `0.6.37` (`c9682be`). Branch `fix/order-form-pickup-status` (`0.6.38`) preparada localmente aguardando push, abertura e merge de PR.
