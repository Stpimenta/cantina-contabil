# Planilhas

Documento dono da área de exportação de planilhas (`/sheets`). [Mapa](../README.md). Contratos compartilhados: [estrutura e camadas](../arquitetura/estrutura-e-camadas.md), [visual](../interface/DESIGN.md) e [UX](../interface/UX.md).

## Regras e escopo

- **Acesso:** exclusivo de **admin** (todos os eventos e grupos de produtos ativos) e **financeiro** (somente os vinculados aos caixas que já pode consultar). **Operador** não vê o item no menu e o servidor recusa consulta e download com `ACCESS_DENIED`.
- **Somente leitura:** a área não cria, edita nem exclui pedidos. Não há migração de banco.
- **Origens (uma por vez):** eventos (`kind = "event"`) e grupos de produtos recorrentes (`kind = "product_category"`) não excluídos.
- **Pagamento:** `Todos`, `Pagos`, `Pendentes`, `Dinheiro` ou `Pix`, usando `paid`, `cashCents` e `pixCents` dos pedidos ativos (`deleted_at IS NULL`). `Dinheiro` e `Pix` incluem somente pedidos pagos com parcela maior que zero naquela forma (incluindo pagamentos fracionados e excluindo gratuitos de R$ 0,00). Nos filtros `Dinheiro` e `Pix`, pedidos fracionados exibem e totalizam somente a parcela paga na forma filtrada, preservando normalmente as quantidades de produtos.
- **Retirada / Entrega:** `Todos`, `Retirados` (ou `Entregues ou retirados` quando o evento tem entrega) e `Não retirados` (ou `A entregar ou retirar`), reutilizando a mesma regra de conclusão das listagens (`withdrawals` em Produtos e eventos padrão, `collected` na Cantina e `fulfilled` em entregas).
- **Período:** `Todo o período` (padrão), `Este mês`, `Mês passado`, `Últimos 30 dias` ou `Escolher datas` (`De` e `Até`, inclusivo, com `De <= Até`).
  - Em **Produtos** (`product_category`), o período filtra pela data de entrega/retirada do pedido (`pickupOn`).
  - Em **Eventos** (`event`), o período filtra pela data de cadastro do pedido (`createdAt`) convertida para o dia em `America/Sao_Paulo`.
- **Colunas e totais:** Nome, data (`Data de entrega` em Produtos ou `Data do pedido` em Eventos), Pagamento (`Pago` / `Pendente`, ou `Pago (Dinheiro)` / `Pago (Pix)` quando filtrado pela respectiva forma), Retirada (`Retirado` / `Não retirado`, ou `Entregue/Retirado` / `Pendente` em eventos com entrega), Valor (valor ajustado `totalCents` do pedido, ou somente `cashCents`/`pixCents` quando filtrado por Dinheiro/Pix) e uma coluna por produto com a quantidade. Produtos presentes apenas em snapshots de pedidos antigos continuam aparecendo após o catálogo atual. Linha final `Total` soma o valor exibido e cada coluna de quantidade.

## Formato do arquivo e download

- **Download:** Route Handler GET em `/sheets/export` seguindo o caminho de download aprovado em [estrutura e camadas](../arquitetura/estrutura-e-camadas.md), com `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment`, `Cache-Control: private, no-store` e `X-Content-Type-Options: nosniff`.
- **Excel (`.xlsx`):** gerado com `write-excel-file/universal-single-thread` (compatível com Cloudflare Workers) em duas abas:
  - **Pedidos:** cabeçalho terracota fixo, coluna `Nome` fixa, linhas com zebra suave, cores para `Pago` / `Pendente`, valores em moeda (`R$ #,##0.00`), quantidades inteiras, larguras ajustadas automaticamente e linha final **Total** destacada.
  - **Resumo:** origem, filtros aplicados, contagem e soma de pedidos pagos/pendentes, valor total e tabela consolidada de quantidade vendida por produto.

## Interface

- Item **Planilhas** no menu principal (ícone `sheet`), oculto para operadores.
- Cabeçalho `PageHeader` com título, subtítulo oculto abaixo de 600px e ação principal **Baixar Excel** quando há pedidos na prévia.
- Barra principal limpa com `Origem` em largura flexível, botão retrátil **Filtros** (com contagem de filtros ativos e seta para expandir/retrair) e botão ícone **Limpar filtros** (`reset`, mantendo a origem escolhida).
- Ao expandir **Filtros**, abre painel discreto em superfície branca com borda fina em até duas linhas: `Pagamento`, `Retirada` (ou `Entrega / Retirada`) e `Período` na primeira linha; quando `Período` é `Escolher datas`, exibe `De` e `Até` (`DateField`) na segunda linha do painel, aplicando automaticamente assim que ambas as datas válidas são preenchidas.
- Prévia em tabela com coluna `Nome` fixa ao rolar horizontalmente, ordenação por clique no cabeçalho e link no nome de cada pedido levando diretamente à lista de pedidos filtrada em Produtos (`/products/[id]/orders?q=...`) ou Eventos (`/events/[id]/orders?q=...`). Estados vazios reutilizam `SectionFeedback`.
