"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/modals/modal";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { SelectField } from "@/components/ui/select-field";
import type { MovementDirectionFilter } from "@/server/movements/inputs/movement.input";
import styles from "./movement-filters.module.css";

export function MovementFilters({
  cashBoxes,
  cashBoxId,
  direction,
  disabled = false,
}: {
  cashBoxes: { id: string; name: string }[];
  cashBoxId: string;
  direction: MovementDirectionFilter;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const count = Number(Boolean(cashBoxId)) + Number(direction !== "all");
  return (
    <>
      <Button
        variant="neutral"
        className={styles.trigger}
        mobileIcon={<Icon name="filter" />}
        data-active={count > 0 || undefined}
        disabled={disabled}
        title="Filtros"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={
          count
            ? `Filtros: ${count} ${count === 1 ? "ativo" : "ativos"}`
            : "Filtros"
        }
        onClick={() => setOpen(true)}
      >
        <Icon name="filter" />
        Filtros{count ? ` (${count})` : ""}
      </Button>
      {open && (
        <MovementFiltersModal
          cashBoxes={cashBoxes}
          cashBoxId={cashBoxId}
          direction={direction}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function MovementFiltersModal({
  cashBoxes,
  cashBoxId,
  direction,
  onClose,
}: {
  cashBoxes: { id: string; name: string }[];
  cashBoxId: string;
  direction: MovementDirectionFilter;
  onClose: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const [selectedBox, setSelectedBox] = useState(cashBoxId);
  const [selectedDirection, setSelectedDirection] =
    useState<MovementDirectionFilter>(direction);
  const [pending, startTransition] = useTransition();
  const wasPending = useRef(false);
  useEffect(() => {
    if (pending) wasPending.current = true;
    else if (wasPending.current) onClose();
  }, [pending, onClose]);

  return (
    <Modal
      open
      title="Filtros de movimentações"
      onClose={() => {
        if (!pending) onClose();
      }}
      footer={
        <>
          <Button variant="neutral" disabled={pending} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form={id} busy={pending}>
            Aplicar filtros
          </Button>
        </>
      }
    >
      <form
        id={id}
        className="stack"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (pending) return;
          if (selectedBox === cashBoxId && selectedDirection === direction) {
            onClose();
            return;
          }
          const params = new URLSearchParams();
          if (selectedBox) params.set("cashBoxId", selectedBox);
          if (selectedDirection !== "all")
            params.set("direction", selectedDirection);
          startTransition(() =>
            router.push(`/movements${params.size ? `?${params}` : ""}`, {
              scroll: false,
            }),
          );
        }}
      >
        <SelectField
          id={`${id}-box`}
          label="Caixa"
          name="cashBoxId"
          value={selectedBox}
          disabled={pending}
          onValueChange={setSelectedBox}
          options={[
            { value: "", label: "Todos os caixas" },
            ...cashBoxes.map((box) => ({ value: box.id, label: box.name })),
          ]}
        />
        <SelectField
          id={`${id}-direction`}
          label="Tipo"
          name="direction"
          value={selectedDirection}
          disabled={pending}
          onValueChange={(value) =>
            setSelectedDirection(value as MovementDirectionFilter)
          }
          options={[
            { value: "all", label: "Entradas e saídas" },
            { value: "incoming", label: "Entrada" },
            { value: "outgoing", label: "Saída" },
          ]}
        />
        <span className="sr-only" role="status">
          {pending ? "Atualizando filtros" : ""}
        </span>
      </form>
    </Modal>
  );
}
