import { DeliveryLoading } from "@/presentation/deliveries/components/delivery-loading";
import { SheetsLoading } from "@/presentation/sheets/components/sheets-loading";
import { OrderListLoading } from "@/presentation/events/components/order-list-loading";
import { ProductsLoading } from "@/presentation/products/components/products-loading";
import commandStyles from "@/presentation/canteen/components/command-board.module.css";
import { ApiDocumentationLoading } from "@/presentation/api/api-documentation-loading";
import { CommandLoading } from "@/presentation/canteen/components/command-loading";
import { BalanceVisibilityToggle } from "../ui/balance-visibility";
import { PageHeader } from "./page-header";
import { Breadcrumbs } from "./breadcrumbs";
import { Button } from "../ui/button";
import { Icon } from "../ui/icon";
import { SearchForm } from "../ui/search-form";
import { Skeleton } from "../ui/skeleton";
import { HomeOverview } from "@/presentation/home/components/home-overview";
import homePageStyles from "@/app/(authenticated)/page.module.css";
import eventStyles from "@/app/(authenticated)/events/[id]/page.module.css";
import donationStyles from "@/presentation/donations/components/donation-list.module.css";
import supplyStyles from "@/presentation/events/components/supply-list.module.css";
import balanceStyles from "@/presentation/cash-boxes/components/cash-box-balance.module.css";
import styles from "./route-loading.module.css";

const areas = {
  entregas: {
    title: "Rotas",
    icon: "route",
    description: undefined,
  },
  entregasTemporarias: {
    title: "Minhas entregas",
    icon: "route",
    description: undefined,
  },
  produtos: { title: "Produtos", icon: "box", description: undefined },
  grupoProdutos: {
    title: "Grupo de produtos",
    icon: "box",
    description: undefined,
  },
  pedidosProdutos: {
    title: "Pedidos",
    icon: undefined,
    description: undefined,
  },
  insumosProdutos: {
    title: "Insumos",
    icon: undefined,
    description: undefined,
  },
  estoqueProdutos: {
    title: "Entradas de estoque",
    icon: undefined,
    description: undefined,
  },
  home: {
    title: "Home",
    icon: "home",
    description: "Seu resumo no Ministério Contábil.",
  },
  caixas: {
    title: "Caixas",
    icon: "box",
    description: "Organize os caixas por finalidade.",
  },
  caixa: { title: "Caixa", icon: "box", description: "Detalhes do caixa" },
  doacoes: {
    title: "Doações",
    icon: "donation",
    description: "Recebimentos destinados aos caixas.",
  },
  movimentacoes: {
    title: "Movimentações",
    icon: "movements",
    description: "Entradas e saídas dos caixas",
  },
  planilhas: {
    title: "Planilhas",
    icon: "sheet",
    description: "Confira e baixe planilhas de pedidos por evento ou produto.",
  },
  eventos: {
    title: "Eventos",
    icon: "calendar",
    description: "Pedidos, produtos e insumos de cada evento.",
  },
  evento: {
    title: "Evento",
    icon: "calendar",
    description: "Detalhes do evento",
  },
  comandasTemporarias: {
    title: "Comandas",
    icon: "calendar",
    description: undefined,
  },
  apiDocs: {
    title: "Documentação da API",
    icon: undefined,
    description: undefined,
  },
  comandas: { title: "Comandas", icon: "calendar", description: undefined },
  pedidos: { title: "Pedidos", icon: undefined, description: undefined },
  insumos: { title: "Insumos", icon: undefined, description: undefined },
} as const;
export type LoadingArea = keyof typeof areas;

export function loadingAreaForPath(pathname: string): LoadingArea {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] === "deliveries") return "entregasTemporarias";
  if (segments[0] === "events" && segments[2] === "deliveries")
    return "entregas";
  if (segments[0] === "cash-boxes") return segments[1] ? "caixa" : "caixas";
  if (segments[0] === "commands") return "comandasTemporarias";
  if (segments[0] === "api-docs") return "apiDocs";
  if (segments[2] === "commands") return "comandas";
  if (segments[0] === "products") {
    if (segments[2] === "orders") return "pedidosProdutos";
    if (segments[2] === "supplies") return "insumosProdutos";
    if (segments[2] === "stock") return "estoqueProdutos";
    return segments[1] ? "grupoProdutos" : "produtos";
  }
  if (segments[0] === "events") {
    if (segments[2] === "orders") return "pedidos";
    if (segments[2] === "supplies") return "insumos";
    return segments[1] ? "evento" : "eventos";
  }
  if (segments[0] === "donations") return "doacoes";
  if (segments[0] === "movements") return "movimentacoes";
  if (segments[0] === "sheets") return "planilhas";
  return "home";
}

const creation = {
  caixas: "Novo caixa",
  doacoes: "Nova doação",
  movimentacoes: "Nova movimentação",
  eventos: "Novo evento",
  pedidos: "Adicionar pedido",
  insumos: "Adicionar insumo",
} as const;

function LoadingActions({ area }: { area: LoadingArea }) {
  if (
    area === "entregas" ||
    area === "entregasTemporarias" ||
    area === "produtos" ||
    area === "grupoProdutos" ||
    area === "pedidosProdutos" ||
    area === "insumosProdutos" ||
    area === "estoqueProdutos" ||
    area === "home" ||
    area === "comandas" ||
    area === "comandasTemporarias" ||
    area === "apiDocs" ||
    area === "planilhas"
  )
    return null;
  if (area === "caixa" || area === "evento")
    return (
      <>
        <Button
          disabled
          variant="neutral"
          mobileIcon={<Icon name="edit" />}
          iconBreakpoint="tablet"
        >
          {area === "caixa" ? "Editar caixa" : "Editar evento"}
        </Button>
        <Button
          disabled
          variant="danger"
          mobileIcon={<Icon name="trash" />}
          iconBreakpoint="tablet"
        >
          <Icon name="trash" />
          {area === "caixa" ? "Excluir caixa" : "Excluir evento"}
        </Button>
      </>
    );
  return (
    <>
      {area === "movimentacoes" && (
        <Button
          disabled
          variant="neutral"
          aria-label="Filtros"
          mobileIcon={<Icon name="filter" />}
        >
          <Icon name="filter" />
          Filtros
        </Button>
      )}
      <Button
        disabled
        mobileIcon={area === "doacoes" ? undefined : <Icon name="plus" />}
      >
        {creation[area]}
      </Button>
    </>
  );
}

function BalancePlaceholder() {
  return (
    <div className={balanceStyles.root}>
      <div className="stack-small">
        <p className="muted record-meta">Real</p>
        <Skeleton shape="total" />
      </div>
      <div className="stack-small">
        <p className="muted record-meta">Pendente</p>
        <Skeleton shape="amount" />
      </div>
    </div>
  );
}

export function RouteLoading({ area }: { area: LoadingArea }) {
  if (area === "entregas") return <DeliveryLoading />;
  if (area === "entregasTemporarias") return <DeliveryLoading restricted />;
  if (area === "produtos") return <ProductsLoading section="list" />;
  if (area === "grupoProdutos") return <ProductsLoading section="detail" />;
  if (area === "pedidosProdutos") return <ProductsLoading section="orders" />;
  if (area === "insumosProdutos") return <ProductsLoading section="supplies" />;
  if (area === "estoqueProdutos") return <ProductsLoading section="stock" />;
  if (area === "comandas") return <CommandLoading />;
  if (area === "comandasTemporarias")
    return (
      <main className={commandStyles.shell}>
        <CommandLoading restricted />
      </main>
    );
  if (area === "apiDocs") return <ApiDocumentationLoading />;
  if (area === "planilhas") return <SheetsLoading />;
  const { title, icon, description } = areas[area];
  const detail = area === "caixa" || area === "evento";
  const nested = detail || area === "pedidos" || area === "insumos";
  const search =
    area === "caixas" ||
    area === "doacoes" ||
    area === "eventos" ||
    area === "pedidos";
  return (
    <section
      className={
        area === "home"
          ? homePageStyles.page
          : area === "evento"
            ? eventStyles.page
            : "stack"
      }
      aria-label={title}
      aria-busy="true"
    >
      <span className="sr-only" role="status">
        Carregando {title.toLocaleLowerCase("pt-BR")}…
      </span>
      {nested && (
        <Breadcrumbs
          loading
          items={[
            { label: "Home", href: "/" },
            {
              label: area === "caixa" ? "Caixas" : "Eventos",
              href: area === "caixa" ? "/cash-boxes" : "/events",
            },
            ...(!detail ? [{ label: "Evento" }] : []),
            { label: title },
          ]}
        />
      )}
      <PageHeader
        title={area === "home" || detail ? <Skeleton shape="title" /> : title}
        icon={icon}
        description={
          area === "pedidos" || area === "insumos" ? (
            <span>
              Evento: <Skeleton shape="amount" />
            </span>
          ) : area === "evento" ? (
            <>
              <span className={eventStyles.desktopOnly}>{description}</span>
              <span className={eventStyles.mobileOnly}>
                <Skeleton shape="amount" />
              </span>
            </>
          ) : (
            description
          )
        }
        hideDescriptionOnMobile={!nested || area === "pedidos"}
        compactActionsOnMobile={area !== "home" && area !== "doacoes"}
        actions={
          <>
            {(area === "caixas" || area === "caixa") && (
              <BalanceVisibilityToggle disabled />
            )}
            {area !== "home" && <LoadingActions area={area} />}
          </>
        }
      />
      {area === "home" ? (
        <HomeOverview />
      ) : detail ? (
        <>
          {area === "evento" ? (
            <section className={eventStyles.financial}>
              <h2 className={eventStyles.desktopOnly}>Situação financeira</h2>
              <div className={eventStyles.summary}>
                <BalancePlaceholder />
                <div className={`muted record-meta ${eventStyles.payments}`}>
                  {["Dinheiro", "Pix"].map((label) => (
                    <p key={label}>
                      <span>{label}:</span> <Skeleton shape="amount" />
                    </p>
                  ))}
                </div>
                <div className={eventStyles.statistics}>
                  <div className={eventStyles.metric}>
                    <p className="muted record-meta">Produtos vendidos</p>
                    <Skeleton shape="amount" />
                  </div>
                  <div className={eventStyles.metric}>
                    <p className="muted record-meta">Data</p>
                    <Skeleton shape="amount" />
                  </div>
                </div>
              </div>
              <dl className="details">
                <div>
                  <dt>Caixa</dt>
                  <dd>
                    <Skeleton />
                  </dd>
                </div>
              </dl>
              <div className={eventStyles.actions}>
                {["Pedidos", "Insumos", "Histórico"].map((label, index) => (
                  <Button
                    key={label}
                    disabled
                    variant={index === 0 ? "primary" : "neutral"}
                    size="large"
                    compactOnMobile
                    className="wide-action"
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </section>
          ) : (
            <BalancePlaceholder />
          )}
          {area !== "evento" && (
            <section className="stack">
              <dl className="details">
                {["Descrição", "Criado por"].map((label) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <Skeleton />
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {area === "caixa" && (
            <div className="centered-actions">
              <Button disabled variant="neutral">
                Histórico
              </Button>
            </div>
          )}
        </>
      ) : (
        <>
          {area === "insumos" && (
            <p className="muted record-meta">
              Total em compras: <Skeleton shape="amount" />
            </p>
          )}
          {search && (
            <SearchForm
              compactActionsOnMobile={area === "pedidos" || area === "eventos"}
              action={
                (
                  {
                    caixas: "/cash-boxes",
                    doacoes: "/donations",
                    eventos: "/events",
                    pedidos: "/events",
                  } as Partial<Record<LoadingArea, string>>
                )[area] ?? "/"
              }
              query=""
              label={
                area === "doacoes" ? "Buscar por doador" : "Buscar pelo nome"
              }
              disabled
              actions={
                area === "doacoes" || area === "pedidos" ? (
                  <Button
                    disabled
                    variant="neutral"
                    aria-label="Filtros"
                    mobileIcon={
                      area === "pedidos" ? <Icon name="filter" /> : undefined
                    }
                  >
                    <Icon name="filter" />
                    Filtros
                  </Button>
                ) : undefined
              }
            />
          )}
          {area === "pedidos" ? (
            <OrderListLoading />
          ) : (
            <div
              aria-hidden="true"
              className={area === "insumos" ? supplyStyles.list : "record-list"}
            >
              {[0, 1, 2].map((item) => (
                <LoadingRow key={item} area={area} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function LoadingRow({ area }: { area: LoadingArea }) {
  if (area === "insumos")
    return (
      <div className={supplyStyles.card}>
        <div className={supplyStyles.details}>
          <div className={styles.name}>
            <Skeleton shape="control" />
            <Skeleton />
          </div>
          <Skeleton shape="amount" />
          <Skeleton shape="short" />
        </div>
        <Skeleton shape="control" />
      </div>
    );
  if (area === "doacoes")
    return (
      <div className={`record-row ${donationStyles.row}`}>
        <div className={`stack-small ${donationStyles.content}`}>
          <Skeleton />
          <div className={donationStyles.amount}>
            <Skeleton shape="amount" />
          </div>
          <div className={donationStyles.metadata}>
            <Skeleton shape="short" />
          </div>
        </div>
        <Skeleton shape="control" />
      </div>
    );
  return (
    <div className="record-row record-row-centered">
      <div className={`stack-small ${styles.content}`}>
        <Skeleton />
        {area === "movimentacoes" && <Skeleton shape="amount" />}
        <Skeleton shape="short" />
        {area === "pedidos" && <Skeleton />}
      </div>
      {area === "caixas" || area === "eventos" ? (
        <div className={balanceStyles.root}>
          <div className="stack-small">
            <p className="muted record-meta">Real</p>
            <Skeleton shape="amount" />
          </div>
          <div className="stack-small">
            <p className="muted record-meta">Pendente</p>
            <Skeleton shape="amount" />
          </div>
        </div>
      ) : (
        <div className="action-group">
          <Skeleton shape="control" />
          {area === "pedidos" && <Skeleton shape="control" />}
        </div>
      )}
    </div>
  );
}
