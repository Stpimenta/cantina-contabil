# Estado atual — 14/12/2026

Retomada curta. Use o [mapa de leitura](README.md) e os contratos das áreas.

## Entrega local

- Branch `feat/movement-filters`, criada a partir de `origin/main` (`77edacf`, tag `v0.6.41`). Versão `0.6.42` preparada em `package.json` e nas duas entradas de `package-lock.json` (`validatePackageVersion` validado).
- Filtros por **Caixa** e por **Tipo** (**Entradas e saídas**, **Entrada** e **Saída**) na tela **Movimentações** (`/movements`):
  - [movement.input.ts](../src/server/movements/inputs/movement.input.ts), [movement.repository.ts](../src/server/movements/repositories/movement.repository.ts), [list-movements.use-case.ts](../src/server/movements/use-cases/list-movements.use-case.ts) e [d1-movement.repository.ts](../src/server/movements/infrastructure/d1-movement.repository.ts): validação de `cashBoxId` e `direction` (`all`/`incoming`/`outgoing`, com fallback seguro para `all`) e filtragem no D1 preservando sempre o escopo de leitura do usuário.
  - [movement-filters.tsx](../src/presentation/movements/components/movement-filters.tsx), [movement-filters.module.css](../src/presentation/movements/components/movement-filters.module.css), [movement-list.tsx](../src/presentation/movements/components/movement-list.tsx), [movements/page.tsx](../src/app/(authenticated)/movements/page.tsx) e [route-loading.tsx](../src/components/layout/route-loading.tsx): botão **Filtros** no cabeçalho (com destaque, contagem e `mobileIcon` abaixo de 600px), modal **Filtros de movimentações**, preservação dos caixas de leitura para filtro sem alterar os caixas graváveis do formulário, sincronização com URL/paginação e fallback de carregamento alinhado.
  - [rules.test.ts](../tests/unit/rules.test.ts), [finance.test.ts](../tests/integration/finance.test.ts) e [access-scopes.test.ts](../tests/integration/access-scopes.test.ts): testes unitários e de integração adicionados.
  - [movimentacoes.md](funcionalidades/movimentacoes.md): contrato atualizado.
- Pendência anterior a decidir: branch local `feat/antigravity-docs-and-release-skill` (`38edfa6`, 29/11/2026) tem um commit fora da `main`.

## Banco, código e produção

- **Migrações D1:** nenhuma nova migração nesta entrega. Última migração na `main`: `0041_flexible_delivery_routes.sql` (já aplicada localmente em 12/12/2026; aplicação remota não reconfirmada neste chat).
- **Verificações locais (14/12/2026):** `validatePackageVersion` (`0.6.41 -> 0.6.42`), `npm run typecheck` e `npm test` (41 arquivos / 476 testes aprovados em Miniflare descartável). `npm run deploy -- --build-only` pendente (validado também no CI do PR).
- **Produção / `origin/main`:** última referência em `origin/main`: `77edacf` (tag `v0.6.41`; deploy em produção não reconfirmado neste chat). Entrega atual na branch `feat/movement-filters` (`0.6.42`), enviada ao remoto (`origin/feat/movement-filters`) para abertura e revisão do PR.
