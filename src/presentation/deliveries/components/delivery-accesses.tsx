"use client";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import type { DeliveryAccess } from "@/server/deliveries/models/delivery-access.model";
import { validateDeliveryAccess } from "@/server/deliveries/inputs/delivery.input";
import { createDeliveryAccessAction } from "@/server/deliveries/actions/create-delivery-access.action";
import { revokeDeliveryAccessAction } from "@/server/deliveries/actions/revoke-delivery-access.action";
import { presentBusinessFailure } from "@/presentation/errors/present-business-failure";
import { createRequestId } from "@/shared/identifiers/request-id";
import { useServerAction } from "@/shared/hooks/use-server-action";
import { useUnsavedChanges } from "@/shared/hooks/use-unsaved-changes";
import { formatDateTime } from "@/shared/formatting/date-time";
import { Modal } from "@/components/modals/modal";
import { ConfirmationModal } from "@/components/modals/confirmation-modal";
import { ErrorModal } from "@/components/modals/error-modal";
import { Button, buttonClassName } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Field } from "@/components/ui/field";
import { DateField } from "@/components/ui/date-field";
import { SelectField } from "@/components/ui/select-field";
import { useToast } from "@/components/ui/toast-provider";
import fieldStyles from "@/components/ui/field.module.css";
import { deliveryAccessWhatsAppUrl } from "../delivery-share";
import styles from "./deliveries.module.css";
function suggested() {
  const date = new Date(Date.now() + 7200000);
  return {
    date: new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date),
    time: new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(date),
  };
}
export function DeliveryAccesses({
  eventId,
  eventName,
  drivers,
  accesses,
}: {
  eventId: string;
  eventName: string;
  drivers: { id: string; name: string; phone: string }[];
  accesses: DeliveryAccess[];
}) {
  const createTrigger = useRef<HTMLButtonElement>(null),
    closeTarget = useRef<"form" | "manager">("form");
  const id = useId(),
    router = useRouter(),
    toast = useToast(),
    [managing, setManaging] = useState(false),
    [creating, setCreating] = useState(false),
    [driverId, setDriverId] = useState(""),
    [initial, setInitial] = useState(suggested),
    [date, setDate] = useState(initial.date),
    [time, setTime] = useState(initial.time),
    [requestId, setRequestId] = useState(createRequestId),
    [created, setCreated] = useState<{
      link: string;
      driverName: string;
      driverPhone: string;
    } | null>(null),
    [copied, setCopied] = useState(false),
    [discard, setDiscard] = useState(false),
    [revoking, setRevoking] = useState<DeliveryAccess | null>(null);
  const selectedDriver = drivers.find((d) => d.id === driverId);
  const input = {
    requestId,
    driverId,
    name: selectedDriver?.name ?? "",
    expiresAt: Math.floor(
      new Date(`${date}T${time}:00-03:00`).getTime() / 1000,
    ),
  };
  const create = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a criação. Confira os acessos antes de repetir.",
    fieldIds: {
      driverId: `${id}-driver`,
      expiresAt: date && !time ? `${id}-time` : `${id}-date`,
    },
    validationKey: JSON.stringify({ creating, driverId, date, time }),
    validate: () => {
      if (!creating) return null;
      const r = validateDeliveryAccess(input);
      return r.ok ? null : presentBusinessFailure(r.error);
    },
  });
  const revoke = useServerAction({
    connectionMessage:
      "Não foi possível confirmar a revogação. Confira os acessos antes de repetir.",
  });
  const dirty =
      !created &&
      creating &&
      (!!driverId || date !== initial.date || time !== initial.time),
    busy = create.pending || revoke.pending;
  useUnsavedChanges(dirty);
  function finishClose() {
    setCreating(false);
    setDriverId("");
    setCopied(false);
    setDiscard(false);
    create.resetValidation();
    if (closeTarget.current === "manager") setManaging(false);
    else createTrigger.current?.focus();
  }
  function close(target: "form" | "manager") {
    closeTarget.current = target;
    if (create.isPending() || revoke.isPending()) return;
    if (creating && dirty) setDiscard(true);
    else finishClose();
  }
  function closeResult() {
    setCreated(null);
    setCopied(false);
    requestAnimationFrame(() => createTrigger.current?.focus());
  }
  function openCreate() {
    const value = suggested();
    setInitial(value);
    setDate(value.date);
    setTime(value.time);
    setDriverId("");
    setRequestId(createRequestId());
    create.resetValidation();
    setCreating(true);
  }
  return (
    <>
      <Button variant="neutral" onClick={() => setManaging(true)}>
        Gerenciar acessos
      </Button>
      {managing && (
        <Modal
          open
          title="Acessos dos entregadores"
          size="formCompact"
          onClose={() => {
            if (!revoke.pending) close("manager");
          }}
          footer={
            <Button
              variant="neutral"
              disabled={busy}
              onClick={() => close("manager")}
            >
              Fechar
            </Button>
          }
        >
          <div className="stack">
            <div>
              <div className={styles.accessHeading}>
                <h3>Acessos individuais</h3>
                <Button
                  variant="neutral"
                  ref={createTrigger}
                  mobileIcon={<Icon name={creating ? "minus" : "plus"} />}
                  aria-label={creating ? "Recolher criação" : "Criar acesso"}
                  title={creating ? "Recolher criação" : "Criar acesso"}
                  aria-expanded={creating}
                  aria-controls={`${id}-creation`}
                  disabled={busy || !drivers.length}
                  onClick={() => {
                    if (creating) close("form");
                    else openCreate();
                  }}
                >
                  <span
                    className={`${styles.arrow}${creating ? ` ${styles.expanded}` : ""}`}
                  >
                    <Icon name="chevronDown" />
                  </span>
                  <span>{creating ? "Recolher criação" : "Criar acesso"}</span>
                </Button>
              </div>
              {!drivers.length && (
                <p className="muted record-meta">
                  Selecione entregadores em Equipe para criar acessos.
                </p>
              )}
              <section
                id={`${id}-creation`}
                className={`${styles.disclosure}${creating ? ` ${styles.open}` : ""}`}
                aria-label="Criar acesso"
                aria-hidden={!creating}
                inert={!creating}
              >
                <div className={styles.clip}>
                  <div className={`stack ${styles.formContent}`}>
                    <form
                      id={`${id}-form`}
                      className="form-grid"
                      noValidate
                      onSubmit={(e) => {
                        e.preventDefault();
                        const targetDriver = selectedDriver;
                        create.execute(
                          () => createDeliveryAccessAction(eventId, input),
                          (v) => {
                            setCreating(false);
                            setDriverId("");
                            setCopied(false);
                            setCreated({
                              link: `${location.origin}/delivery-access#chave=${v.secret}`,
                              driverName:
                                targetDriver?.name ?? v.access.name ?? "",
                              driverPhone: targetDriver?.phone ?? "",
                            });
                            router.refresh();
                          },
                        );
                      }}
                    >
                      <div className="form-full">
                        <SelectField
                          id={`${id}-driver`}
                          label="Entregador do evento"
                          value={driverId}
                          onValueChange={setDriverId}
                          disabled={busy}
                          error={create.fields?.driverId}
                          options={[
                            { value: "", label: "Selecione" },
                            ...drivers.map((d) => ({
                              value: d.id,
                              label: d.name,
                            })),
                          ]}
                        />
                      </div>
                      <DateField
                        id={`${id}-date`}
                        label="Data de vencimento"
                        name="expiresOn"
                        value={date}
                        onValueChange={setDate}
                        disabled={busy}
                        error={create.fields?.expiresAt}
                      />
                      <Field
                        id={`${id}-time`}
                        type="time"
                        label="Horário de vencimento (Brasília)"
                        aria-invalid={!!create.fields?.expiresAt}
                        aria-describedby={
                          create.fields?.expiresAt
                            ? `${id}-date-error`
                            : undefined
                        }
                        value={time}
                        required
                        onChange={(e) => setTime(e.target.value)}
                        disabled={busy}
                      />
                    </form>
                    <div className="action-group">
                      <Button
                        type="submit"
                        form={`${id}-form`}
                        busy={create.pending}
                      >
                        Criar acesso
                      </Button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
            {accesses.length ? (
              <ul className="record-list">
                {accesses.map((a) => (
                  <li key={a.id} className="record-row">
                    <div>
                      <p className="record-title">{a.name}</p>
                      <p className="muted record-meta">
                        {a.revokedAt
                          ? "Revogado"
                          : a.expiresAt <= Math.floor(Date.now() / 1000)
                            ? "Encerrado"
                            : a.activatedAt
                              ? "Ativado"
                              : "Aguardando ativação"}{" "}
                        ·{" "}
                        {formatDateTime(
                          new Date(a.expiresAt * 1000).toISOString(),
                        )}
                      </p>
                    </div>
                    {!a.revokedAt &&
                      a.expiresAt > Math.floor(Date.now() / 1000) && (
                        <Button
                          variant="danger"
                          disabled={busy}
                          onClick={() => setRevoking(a)}
                        >
                          Revogar
                        </Button>
                      )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nenhum acesso criado.</p>
            )}
          </div>
        </Modal>
      )}
      {created && (
        <Modal
          open
          title="Acesso criado"
          onClose={closeResult}
          footer={
            <Button variant="neutral" onClick={closeResult}>
              Fechar
            </Button>
          }
        >
          <div className="stack">
            <p className="muted record-meta">
              Envie agora: aparece só uma vez e vale para um navegador.
            </p>
            <div className={styles.qrCode}>
              <QRCodeSVG
                value={created.link}
                size={256}
                marginSize={4}
                title="QR code do acesso do entregador"
              />
            </div>
            <div className={styles.linkShareRow}>
              <Field
                id={`${id}-link`}
                label="Link de acesso"
                type="text"
                readOnly
                autoComplete="off"
                value={created.link}
                trailing={
                  <Button
                    type="button"
                    variant="ghost"
                    iconOnly
                    className={fieldStyles.trailing}
                    aria-label={copied ? "Link copiado" : "Copiar link"}
                    title={copied ? "Link copiado" : "Copiar link"}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(created.link);
                        setCopied(true);
                      } catch {
                        setCopied(false);
                        create.showError({
                          code: "CLIPBOARD_FAILED",
                          category: "unexpected",
                          message:
                            "Não foi possível copiar. Selecione o link e copie manualmente.",
                        });
                      }
                    }}
                  >
                    <Icon name={copied ? "check" : "copy"} />
                  </Button>
                }
              />
              {created.driverPhone ? (
                <a
                  href={deliveryAccessWhatsAppUrl({
                    phone: created.driverPhone,
                    driverName: created.driverName,
                    eventName,
                    link: created.link,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({
                    variant: "primary",
                    iconOnly: true,
                  })}
                  aria-label="Enviar pelo WhatsApp"
                  title="Enviar pelo WhatsApp"
                >
                  <Icon name="share" />
                </a>
              ) : (
                <Button
                  type="button"
                  variant="neutral"
                  iconOnly
                  disabled
                  aria-label="Sem telefone cadastrado para compartilhar"
                  title="Sem telefone cadastrado"
                >
                  <Icon name="share" />
                </Button>
              )}
            </div>
            <span className="sr-only" role="status">
              {copied ? "Link copiado." : ""}
            </span>
          </div>
        </Modal>
      )}
      <ErrorModal error={create.error} onClose={create.closeError} />
      <ErrorModal error={revoke.error} onClose={revoke.closeError} />
      {discard && (
        <ConfirmationModal
          title="Descartar alterações?"
          message="Os dados do acesso ainda não foram salvos."
          confirmLabel="Descartar"
          onCancel={() => setDiscard(false)}
          onConfirm={finishClose}
        />
      )}
      {revoking && (
        <ConfirmationModal
          title="Revogar acesso?"
          message={`O acesso de ${revoking.name} será encerrado neste navegador.`}
          confirmLabel="Revogar"
          busy={revoke.pending}
          onCancel={() => setRevoking(null)}
          onConfirm={() =>
            revoke.execute(
              () => revokeDeliveryAccessAction(eventId, revoking.id),
              () => {
                setRevoking(null);
                toast("Acesso revogado.");
                router.refresh();
              },
            )
          }
        />
      )}
    </>
  );
}
