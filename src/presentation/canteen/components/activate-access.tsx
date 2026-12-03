"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Brand } from "@/components/layout/brand";
import { Button } from "@/components/ui/button";
import { Icon, type IconName } from "@/components/ui/icon";
import { useServerAction } from "@/shared/hooks/use-server-action";
import { ErrorModal } from "@/components/modals/error-modal";
import type { Result } from "@/shared/errors/application-error";
import styles from "./activate-access.module.css";
export function ActivateAccess({
  title = "Acesso às comandas",
  description = "Acesso vinculado a este navegador até vencer ou ser revogado.",
  icon = "calendar",
  activationPath = "/command-access/activate",
  destinationPath = "/commands",
}: {
  title?: string;
  description?: string;
  icon?: IconName;
  activationPath?: string;
  destinationPath?: string;
}) {
  const titleId = useId();
  const [secret, setSecret] = useState<string | null>(null),
    router = useRouter();
  const captured = useRef(false);
  useEffect(() => {
    // Development may replay effect setup after the URL was already cleaned.
    if (captured.current) return;
    captured.current = true;
    setSecret(new URLSearchParams(location.hash.slice(1)).get("chave"));
    history.replaceState(history.state, "", location.pathname);
  }, []);
  const { execute, pending, error, closeError } = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a ativação. Tente novamente neste navegador.",
  });
  return (
    <section className={styles.panel} aria-labelledby={titleId}>
      <Brand variant="login" />
      <div className={styles.card}>
        <div className="stack-small">
          <div className={styles.heading}>
            <Icon name={icon} />
            <h1 id={titleId}>{title}</h1>
          </div>
          <p className={`muted ${styles.note}`}>{description}</p>
        </div>
        <Button
          size="large"
          className="full-width"
          disabled={!secret}
          busy={pending}
          onClick={() =>
            execute(
              async () => {
                const r = await fetch(activationPath, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ secret }),
                });
                return r.json() as Promise<Result<{ eventId: string }>>;
              },
              (v) => router.replace(`${destinationPath}/${v.eventId}`),
            )
          }
        >
          Ativar acesso
        </Button>
        {secret === null && (
          <p className={`muted ${styles.note}`}>
            Abra o link fornecido pelo responsável.
          </p>
        )}
      </div>
      <ErrorModal error={error} onClose={closeError} />
    </section>
  );
}
