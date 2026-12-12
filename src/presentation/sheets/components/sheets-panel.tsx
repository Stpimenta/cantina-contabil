"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Button, buttonClassName } from "@/components/ui/button";
import { DateField } from "@/components/ui/date-field";
import { Icon } from "@/components/ui/icon";
import { PageFailure } from "@/components/ui/page-failure";
import { SectionFeedback } from "@/components/ui/section-feedback";
import { SelectField } from "@/components/ui/select-field";
import type { ApplicationError } from "@/shared/errors/application-error";
import { formatCurrency } from "@/shared/formatting/currency";
import { formatDateOnly } from "@/shared/formatting/date-time";
import type {
  OrderFulfillmentFilter,
  OrderStatus,
} from "@/server/events/inputs/event-query.input";
import type { SheetPeriod } from "@/server/sheets/inputs/order-sheet.input";
import type {
  OrderSheet,
  OrderSheetRow,
  SheetSource,
} from "@/server/sheets/models/order-sheet.model";
import {
  sheetDateLabel,
  sheetFulfillmentColumnLabel,
  sheetFulfillmentOptions,
  sheetFulfillmentValueLabel,
  sheetPaidLabel,
  sheetPeriodOptions,
  sheetSourceLabel,
  sheetStatusLabel,
  sheetStatusOptions,
} from "../sheet-labels";
import styles from "./sheets-panel.module.css";

interface FilterState {
  source: string;
  status: OrderStatus;
  fulfillment: OrderFulfillmentFilter;
  period: SheetPeriod;
  from: string;
  to: string;
}

type SortKey =
  | "name"
  | "date"
  | "paid"
  | "completed"
  | "total"
  | `product:${number}`;

function buildQuery(params: FilterState) {
  const search = new URLSearchParams();
  if (params.source) search.set("source", params.source);
  if (params.status !== "all") search.set("status", params.status);
  if (params.fulfillment !== "all")
    search.set("fulfillment", params.fulfillment);
  if (params.period !== "all") search.set("period", params.period);
  if (params.period === "custom" && params.from) search.set("from", params.from);
  if (params.period === "custom" && params.to) search.set("to", params.to);
  return search.toString();
}

function compareRows(a: OrderSheetRow, b: OrderSheetRow, key: SortKey) {
  if (key === "name")
    return a.customerName.localeCompare(b.customerName, "pt-BR", {
      sensitivity: "base",
    });
  if (key === "date") return a.date.localeCompare(b.date);
  if (key === "paid") return Number(a.paid) - Number(b.paid);
  if (key === "completed") return Number(a.completed) - Number(b.completed);
  if (key === "total") return a.totalCents - b.totalCents;
  const idx = Number(key.slice("product:".length));
  return (a.quantities[idx] ?? 0) - (b.quantities[idx] ?? 0);
}

export function SheetsPanel({
  sources,
  initialSource,
  initialStatus,
  initialFulfillment,
  initialPeriod,
  initialFrom,
  initialTo,
  sheet,
  sheetError,
}: {
  sources: SheetSource[];
  initialSource: string;
  initialStatus: OrderStatus;
  initialFulfillment: OrderFulfillmentFilter;
  initialPeriod: SheetPeriod;
  initialFrom: string;
  initialTo: string;
  sheet: OrderSheet | null;
  sheetError: ApplicationError | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [source, setSource] = useState(initialSource);
  const [status, setStatus] = useState<OrderStatus>(initialStatus);
  const [fulfillment, setFulfillment] =
    useState<OrderFulfillmentFilter>(initialFulfillment);
  const [period, setPeriod] = useState<SheetPeriod>(initialPeriod);
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(initialTo);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [filtersOpen, setFiltersOpen] = useState(
    initialPeriod === "custom" && (!initialFrom || !initialTo),
  );
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" } | null>(
    null,
  );

  useEffect(() => {
    setSource(initialSource);
    setStatus(initialStatus);
    setFulfillment(initialFulfillment);
    setPeriod(initialPeriod);
    setFrom(initialFrom);
    setTo(initialTo);
    setDateError(undefined);
    setSort(null);
  }, [
    initialSource,
    initialStatus,
    initialFulfillment,
    initialPeriod,
    initialFrom,
    initialTo,
  ]);

  function navigate(next: FilterState) {
    if (pending) return;
    const qs = buildQuery(next);
    startTransition(() =>
      router.push(`/sheets${qs ? `?${qs}` : ""}`, { scroll: false }),
    );
  }

  function handleDateChange(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    if (nextFrom && nextTo) {
      if (nextFrom > nextTo) {
        setDateError("Data inicial maior que a final.");
        return;
      }
      setDateError(undefined);
      navigate({
        source,
        status,
        fulfillment,
        period: "custom",
        from: nextFrom,
        to: nextTo,
      });
    } else {
      setDateError(undefined);
    }
  }

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current?.key === key
        ? current.dir === "asc"
          ? { key, dir: "desc" }
          : null
        : { key, dir: "asc" },
    );
  }

  const sortedRows = useMemo(() => {
    if (!sheet) return [];
    if (!sort) return sheet.rows;
    const factor = sort.dir === "asc" ? 1 : -1;
    return [...sheet.rows].sort(
      (a, b) => compareRows(a, b, sort.key) * factor,
    );
  }, [sheet, sort]);

  const selectedSource = sources.find((item) => item.id === source);
  const deliveryEnabled = selectedSource?.deliveryEnabled ?? false;

  const sourceOptions = [
    { value: "", label: "Selecione um evento ou produto" },
    ...sources.map((item) => ({
      value: item.id,
      label: sheetSourceLabel(item),
    })),
  ];

  const exportQuery =
    sheet && sheet.rows.length > 0
      ? buildQuery({
          source: sheet.source.id,
          status: sheet.status,
          fulfillment: sheet.fulfillment,
          period: sheet.period,
          from: sheet.period === "custom" ? sheet.from : "",
          to: sheet.period === "custom" ? sheet.to : "",
        })
      : "";

  const activeFilterCount =
    Number(status !== "all") +
    Number(fulfillment !== "all") +
    Number(period !== "all");
  const canReset = activeFilterCount > 0 || Boolean(from || to);

  const activeTags: string[] = [];
  if (sheet) {
    if (sheet.status !== "all") activeTags.push(sheetStatusLabel(sheet.status));
    if (sheet.fulfillment !== "all")
      activeTags.push(
        sheetFulfillmentOptions(sheet.source.deliveryEnabled).find(
          (option) => option.value === sheet.fulfillment,
        )?.label ?? "",
      );
    if (sheet.from && sheet.to)
      activeTags.push(
        `${formatDateOnly(sheet.from)} a ${formatDateOnly(sheet.to)}`,
      );
  }

  function renderSortHeader(
    key: SortKey,
    label: string,
    right = false,
  ) {
    const active = sort?.key === key;
    return (
      <button
        type="button"
        className={`${styles.sortButton}${right ? ` ${styles.sortRight}` : ""}`}
        onClick={() => toggleSort(key)}
      >
        <span>{label}</span>
        {active && (
          <span className={styles.sortMark} aria-hidden="true">
            {sort.dir === "asc" ? "↑" : "↓"}
          </span>
        )}
      </button>
    );
  }

  function ariaSort(key: SortKey) {
    if (sort?.key !== key) return "none" as const;
    return sort.dir === "asc"
      ? ("ascending" as const)
      : ("descending" as const);
  }

  return (
    <div className="stack">
      <PageHeader
        hideDescriptionOnMobile
        compactActionsOnMobile
        title="Planilhas"
        icon="sheet"
        description="Confira e baixe planilhas de pedidos por evento ou produto."
        actions={
          exportQuery ? (
            <a
              href={`/sheets/export?${exportQuery}`}
              download
              className={buttonClassName({
                variant: "primary",
                compactOnMobile: true,
              })}
              title="Baixar Excel"
              aria-label="Baixar planilha em Excel"
            >
              <Icon name="download" />
              <span>Baixar Excel</span>
            </a>
          ) : undefined
        }
      />

      {sources.length === 0 ? (
        <SectionFeedback area="planilhas">
          Nenhuma origem disponível.
        </SectionFeedback>
      ) : (
        <>
          <form
            className="stack-small"
            noValidate
            onSubmit={(event) => event.preventDefault()}
          >
            <fieldset
              className={styles.toolbar}
              disabled={pending}
              aria-label="Seleção da planilha"
            >
              <div className={styles.sourceField}>
                <SelectField
                  id="sheet-source"
                  label="Origem"
                  name="source"
                  value={source}
                  disabled={pending}
                  options={sourceOptions}
                  onValueChange={(nextSource) => {
                    setSource(nextSource);
                    if (period !== "custom" || (from && to && from <= to)) {
                      setDateError(undefined);
                      navigate({
                        source: nextSource,
                        status,
                        fulfillment,
                        period,
                        from,
                        to,
                      });
                    }
                  }}
                />
              </div>

              <div className={styles.toolbarActions}>
                <Button
                  type="button"
                  variant="neutral"
                  className={styles.filterTrigger}
                  data-active={activeFilterCount > 0 || undefined}
                  aria-expanded={filtersOpen}
                  aria-controls="sheet-filters-panel"
                  aria-label={
                    activeFilterCount
                      ? `Filtros: ${activeFilterCount} ${activeFilterCount === 1 ? "ativo" : "ativos"}`
                      : "Filtros"
                  }
                  onClick={() => setFiltersOpen((open) => !open)}
                >
                  <Icon name="filter" />
                  <span>
                    Filtros{activeFilterCount ? ` (${activeFilterCount})` : ""}
                  </span>
                  <Icon name={filtersOpen ? "chevronUp" : "chevronDown"} />
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  iconOnly
                  busy={pending}
                  disabled={!canReset}
                  aria-label="Limpar filtros"
                  title="Limpar filtros"
                  onClick={() => {
                    setStatus("all");
                    setFulfillment("all");
                    setPeriod("all");
                    setFrom("");
                    setTo("");
                    setDateError(undefined);
                    navigate({
                      source,
                      status: "all",
                      fulfillment: "all",
                      period: "all",
                      from: "",
                      to: "",
                    });
                  }}
                >
                  <Icon name="reset" />
                </Button>
              </div>
            </fieldset>

            {filtersOpen && (
              <div id="sheet-filters-panel" className={styles.drawer}>
                <fieldset
                  className={styles.drawerRow}
                  disabled={pending}
                  aria-label="Filtros da planilha"
                >
                  <SelectField
                    id="sheet-status"
                    label="Pagamento"
                    name="status"
                    value={status}
                    disabled={pending}
                    options={sheetStatusOptions}
                    onValueChange={(nextStatus) => {
                      const typed = nextStatus as OrderStatus;
                      setStatus(typed);
                      if (period !== "custom" || (from && to && from <= to)) {
                        setDateError(undefined);
                        navigate({
                          source,
                          status: typed,
                          fulfillment,
                          period,
                          from,
                          to,
                        });
                      }
                    }}
                  />

                  <SelectField
                    id="sheet-fulfillment"
                    label={sheetFulfillmentColumnLabel(deliveryEnabled)}
                    name="fulfillment"
                    value={fulfillment}
                    disabled={pending}
                    options={sheetFulfillmentOptions(deliveryEnabled)}
                    onValueChange={(nextFulfillment) => {
                      const typed = nextFulfillment as OrderFulfillmentFilter;
                      setFulfillment(typed);
                      if (period !== "custom" || (from && to && from <= to)) {
                        setDateError(undefined);
                        navigate({
                          source,
                          status,
                          fulfillment: typed,
                          period,
                          from,
                          to,
                        });
                      }
                    }}
                  />

                  <SelectField
                    id="sheet-period"
                    label="Período"
                    name="period"
                    value={period}
                    disabled={pending}
                    options={sheetPeriodOptions}
                    onValueChange={(nextPeriod) => {
                      const typed = nextPeriod as SheetPeriod;
                      setPeriod(typed);
                      setDateError(undefined);
                      if (typed !== "custom") {
                        setFrom("");
                        setTo("");
                        navigate({
                          source,
                          status,
                          fulfillment,
                          period: typed,
                          from: "",
                          to: "",
                        });
                      }
                    }}
                  />
                </fieldset>

                {period === "custom" && (
                  <div className={styles.customDates}>
                    <DateField
                      id="sheet-from"
                      name="from"
                      label="De"
                      value={from}
                      disabled={pending}
                      error={dateError}
                      onValueChange={(value) => handleDateChange(value, to)}
                    />
                    <DateField
                      id="sheet-to"
                      name="to"
                      label="Até"
                      value={to}
                      disabled={pending}
                      onValueChange={(value) => handleDateChange(from, value)}
                    />
                  </div>
                )}
              </div>
            )}

            <span className="sr-only" role="status">
              {pending ? "Atualizando planilha" : ""}
            </span>
          </form>

          {sheetError ? (
            <PageFailure error={sheetError} />
          ) : !sheet ? (
            <SectionFeedback area="planilhas">
              Selecione uma origem para ver a planilha.
            </SectionFeedback>
          ) : sheet.rows.length === 0 ? (
            <SectionFeedback area="planilhas">
              Nenhum pedido encontrado para os filtros.
            </SectionFeedback>
          ) : (
            <div className="stack-small">
              <div className={styles.summaryBar}>
                <div className={`muted record-meta ${styles.summary}`}>
                  <span>
                    {sheet.rows.length}{" "}
                    {sheet.rows.length === 1 ? "pedido" : "pedidos"}
                  </span>
                  <span className={styles.summaryTotal}>
                    Total: {formatCurrency(sheet.totalCents)}
                  </span>
                </div>
                {activeTags.length > 0 && (
                  <div className={styles.activeTags} aria-label="Filtros ativos">
                    {activeTags.filter(Boolean).map((tag) => (
                      <span key={tag} className={styles.tag}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption className="sr-only">
                    Prévia da planilha de pedidos — {sheet.source.name}
                  </caption>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        className={styles.stickyCol}
                        aria-sort={ariaSort("name")}
                      >
                        {renderSortHeader("name", "Nome")}
                      </th>
                      <th scope="col" aria-sort={ariaSort("date")}>
                        {renderSortHeader(
                          "date",
                          sheetDateLabel(sheet.source.kind),
                        )}
                      </th>
                      <th scope="col" aria-sort={ariaSort("paid")}>
                        {renderSortHeader("paid", "Pagamento")}
                      </th>
                      <th scope="col" aria-sort={ariaSort("completed")}>
                        {renderSortHeader(
                          "completed",
                          sheetFulfillmentColumnLabel(
                            sheet.source.deliveryEnabled,
                          ),
                        )}
                      </th>
                      <th
                        scope="col"
                        className={styles.numberCell}
                        aria-sort={ariaSort("total")}
                      >
                        {renderSortHeader("total", "Valor", true)}
                      </th>
                      {sheet.products.map((product, productIndex) => (
                        <th
                          key={product.id}
                          scope="col"
                          className={styles.numberCell}
                          aria-sort={ariaSort(`product:${productIndex}`)}
                        >
                          {renderSortHeader(
                            `product:${productIndex}`,
                            product.name,
                            true,
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRows.map((row, index) => (
                      <tr key={`${row.customerName}-${row.date}-${index}`}>
                        <td className={`${styles.stickyCol} ${styles.nameCell}`}>
                          <Link
                            href={`/${sheet.source.kind === "product_category" ? "products" : "events"}/${sheet.source.id}/orders?q=${encodeURIComponent(row.customerName)}`}
                            className="text-link"
                          >
                            {row.customerName}
                          </Link>
                        </td>
                        <td className={styles.dateCell}>
                          {row.date ? formatDateOnly(row.date) : "—"}
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${row.paid ? styles.paid : styles.pending}`}
                          >
                            {sheetPaidLabel(row.paid, sheet.status)}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`${styles.badge} ${row.completed ? styles.completed : styles.notCompleted}`}
                          >
                            {sheetFulfillmentValueLabel(
                              row.completed,
                              sheet.source.deliveryEnabled,
                            )}
                          </span>
                        </td>
                        <td className={styles.numberCell}>
                          {formatCurrency(row.totalCents)}
                        </td>
                        {row.quantities.map((quantity, productIndex) => (
                          <td
                            key={sheet.products[productIndex].id}
                            className={`${styles.numberCell} ${quantity > 0 ? styles.qtyActive : styles.qtyZero}`}
                          >
                            {quantity}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" className={styles.stickyCol}>
                        Total
                      </th>
                      <td />
                      <td />
                      <td />
                      <td className={styles.numberCell}>
                        {formatCurrency(sheet.totalCents)}
                      </td>
                      {sheet.totalQuantities.map((total, productIndex) => (
                        <td
                          key={sheet.products[productIndex].id}
                          className={styles.numberCell}
                        >
                          {total}
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
