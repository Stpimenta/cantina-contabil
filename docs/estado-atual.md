# Estado atual — 11/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `feat/flexible-delivery-routes`, criada a partir de `origin/main` (`3d10fd7`, versão `0.6.39`). Versão `0.6.40` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` aprovado).
- Flexibilização da criação e edição de **Rotas** em eventos com entregas:
  - [0041_flexible_delivery_routes.sql](../migrations/0041_flexible_delivery_routes.sql) e [delivery-route.schema.ts](../src/server/deliveries/infrastructure/delivery-route.schema.ts): `driver_id` opcional em `delivery_routes`, permissão de rotas vazias (`0` pedidos), ajuste de `delivery_settings_update_guard` para ignorar rotas sem entregador e bloqueio atômico de alteração/remoção do entregador após qualquer entrega concluída na rota (e de edição em rotas finalizadas).
  - [delivery-route.model.ts](../src/server/deliveries/models/delivery-route.model.ts), [delivery.input.ts](../src/server/deliveries/inputs/delivery.input.ts), [d1-delivery.repository.ts](../src/server/deliveries/infrastructure/d1-delivery.repository.ts), [save-route.use-case.ts](../src/server/deliveries/use-cases/save-route.use-case.ts), [move-delivery.use-case.ts](../src/server/deliveries/use-cases/move-delivery.use-case.ts) e [list-deliveries.use-case.ts](../src/server/deliveries/use-cases/list-deliveries.use-case.ts): criação/edição de rotas vazias e/ou sem entregador sem exigir ponto de saída ou equipe; trava do entregador após entrega concluída; ordenação de rotas sem classificar rota vazia como concluída; mover o último pedido mantém a rota de origem vazia em vez de cancelá-la.
  - [delivery-manager.tsx](../src/presentation/deliveries/components/delivery-manager.tsx), [route-form.tsx](../src/presentation/deliveries/components/route-form.tsx), [delivery-route-list.tsx](../src/presentation/deliveries/components/delivery-route-list.tsx), [driver-delivery-board.tsx](../src/presentation/deliveries/components/driver-delivery-board.tsx), [deliveries.module.css](../src/presentation/deliveries/components/deliveries.module.css) e [present-business-failure.ts](../src/presentation/errors/present-business-failure.ts): botão **Montar rota** sempre habilitado para quem edita o evento; campo **Entregador (opcional)** com opção *Sem entregador*, orientação quando ainda não há equipe e bloqueio visual após entrega concluída; exibição de *Sem entregador* e estado vazio nos detalhes/painel do entregador.
  - [delivery-planning.test.ts](../tests/unit/delivery-planning.test.ts) e [delivery-routes.test.ts](../tests/integration/delivery-routes.test.ts): testes unitários e de integração atualizados.
  - [entregas-e-enderecos.md](funcionalidades/entregas-e-enderecos.md) e [banco-e-auditoria.md](arquitetura/banco-e-auditoria.md): contratos atualizados.
- Pendência anterior a decidir: branch local `feat/antigravity-docs-and-release-skill` (`38edfa6`, 29/11/2026) tem um commit fora da `main`.

## Banco, código e produção

- **Migrações D1:** [0041_flexible_delivery_routes.sql](../migrations/0041_flexible_delivery_routes.sql) **aplicada ao D1 local** em 12/12/2026 via `npm run db:local` (20 comandos executados com sucesso). **Ainda não aplicada à produção** (última migração confirmada na `main`/produção: `0040_event_shared_stock.sql`).
- **Verificações locais (12/12/2026):** `validatePackageVersion` (`0.6.39 -> 0.6.40`), `npm run typecheck` e `npm test` (41 arquivos / 463 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (validado também no CI do PR).
- **Produção:** última versão na `main`: `0.6.39` (`3d10fd7`, tag `v0.6.39`). Entrega atual somente em working tree local na branch `feat/flexible-delivery-routes` (`0.6.40`), aguardando revisão funcional e autorização de commit/push.
