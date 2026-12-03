"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import styles from "./error-modal.module.css";

import type { ApplicationError } from "@/shared/errors/application-error";
import { Modal } from "./modal";
import { Button } from "../ui/button";
import { CopyButton } from "../ui/copy-button";

export function ErrorModal({
  error,
  onClose,
  busy = false,
  onConfirmStock,
}: {
  error: ApplicationError | null;
  onClose: () => void;
  busy?: boolean;
  onConfirmStock?: () => void;
}) {
  const router = useRouter();
  const expired =
    error?.code === "SESSION_EXPIRED" && error.category === "unauthenticated";
  useEffect(() => {
    if (expired) router.replace("/login");
  }, [expired, router]);
  return (
    <Modal
      open={!!error && !expired}
      title={
        onConfirmStock
          ? "Estoque insuficiente"
          : error?.category === "forbidden"
            ? "Acesso não permitido"
            : "Não foi possível continuar"
      }
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <>
          {error && !onConfirmStock && (
            <CopyButton
              key={`${error.code}:${error.reference ?? ""}`}
              text={[
                error.message,
                ...(error.stockShortages ?? []).map(
                  (item) =>
                    `${item.productName}: solicitado ${item.requested}, disponível ${item.available}, falta ${item.missing}`,
                ),
                error.reference ? `Referência: ${error.reference}` : "",
              ]
                .filter(Boolean)
                .join("\n\n")}
            />
          )}
          {onConfirmStock ? (
            <>
              <Button variant="neutral" disabled={busy} onClick={onClose}>
                Cancelar
              </Button>
              <Button busy={busy} onClick={onConfirmStock}>
                Adicionar tudo e salvar
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={onClose}>
              Entendi
            </Button>
          )}
        </>
      }
    >
      {onConfirmStock ? (
        <p>
          Confirme se as quantidades em falta já existem fisicamente para
          adicionar ao estoque e salvar.
        </p>
      ) : (
        <p>{error?.message}</p>
      )}
      {!!error?.stockShortages?.length && (
        <ul
          className={styles.shortages}
          aria-label="Produtos com estoque insuficiente"
        >
          {error.stockShortages.map((item) => (
            <li key={item.productId} className={styles.shortage}>
              <div className={styles.shortageHeading}>
                <strong>{item.productName}</strong>
              </div>
              <dl className={styles.quantities}>
                <div>
                  <dt>Solicitado</dt>
                  <dd>{item.requested}</dd>
                </div>
                <div>
                  <dt>Disponível</dt>
                  <dd>{item.available}</dd>
                </div>
                <div>
                  <dt>Falta</dt>
                  <dd>{item.missing}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
      {error?.reference && (
        <p className={styles.reference}>Referência: {error.reference}</p>
      )}
    </Modal>
  );
}
