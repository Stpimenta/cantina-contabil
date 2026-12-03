"use client";
import { useId, useState } from "react";
import type { Driver } from "@/server/deliveries/models/driver.model";
import type { DeliverySettings } from "@/server/deliveries/models/delivery-settings.model";
import {
  emptyOrderAddress,
  brazilianStates,
} from "@/server/events/inputs/order-delivery.input";
import { validateSettings } from "@/server/deliveries/inputs/delivery.input";
import { saveSettingsAction } from "@/server/deliveries/actions/save-settings.action";
import { createRequestId } from "@/shared/identifiers/request-id";
import { maskBrazilianPhone } from "@/shared/masks/input-masks";
import { PostalCodeField } from "@/presentation/addresses/components/postal-code-field";
import { mergePostalAddress } from "@/presentation/addresses/merge-postal-address";
import { Field } from "@/components/ui/field";
import { FieldError } from "@/components/ui/field-error";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { DeliveryForm } from "./delivery-form";
import { DriverForm } from "./driver-form";
import styles from "./deliveries.module.css";
export function DeliverySettingsForm({
  eventId,
  settings: initialValue,
  drivers: propDrivers,
  onClose,
}: {
  eventId: string;
  settings: DeliverySettings | null;
  drivers: Driver[];
  onClose: () => void;
}) {
  const [settings] = useState(initialValue);
  const id = useId(),
    [requestId] = useState(createRequestId),
    [origin, setOrigin] = useState(settings?.origin ?? emptyOrderAddress),
    [driverIds, setDriverIds] = useState(settings?.driverIds ?? []),
    [localDrivers, setLocalDrivers] = useState<Driver[]>([]),
    [editingDriver, setEditingDriver] = useState<"new" | Driver | null>(null);
  const drivers = [
    ...propDrivers.map(
      (d) => localDrivers.find((local) => local.id === d.id) ?? d,
    ),
    ...localDrivers.filter((d) => !propDrivers.some((p) => p.id === d.id)),
  ];
  const input = {
    requestId,
    version: settings?.version ?? 0,
    origin,
    driverIds,
  };
  return (
    <>
      <DeliveryForm
        title="Ponto de saída e equipe"
        submitLabel="Salvar configuração"
        successMessage="Configuração salva."
        input={input}
        dirty={
          JSON.stringify({ origin, driverIds }) !==
          JSON.stringify({
            origin: settings?.origin ?? emptyOrderAddress,
            driverIds: settings?.driverIds ?? [],
          })
        }
        validate={validateSettings}
        fieldIds={{
          "origin.postalCode": `${id}-cep`,
          "origin.state": `${id}-state`,
          "origin.street": `${id}-street`,
          "origin.number": `${id}-number`,
          "origin.complement": `${id}-complement`,
          "origin.neighborhood": `${id}-neighborhood`,
          "origin.city": `${id}-city`,
          "origin.reference": `${id}-reference`,
          origin: `${id}-street`,
          driverIds: `${id}-drivers`,
        }}
        save={() => saveSettingsAction(eventId, input)}
        onClose={onClose}
      >
        {(fields, pending) => (
          <>
            <h3>Ponto de saída</h3>
            <div className="form-grid">
              <PostalCodeField
                active={!pending}
                onAddressFound={(found) => {
                  const before = origin;
                  setOrigin((current) =>
                    mergePostalAddress(current, before, found),
                  );
                }}
                id={`${id}-cep`}
                label="CEP (opcional)"
                autoComplete="postal-code"
                value={origin.postalCode}
                onValueChange={(postalCode) =>
                  setOrigin((o) => ({ ...o, postalCode }))
                }
                disabled={pending}
                error={fields?.["origin.postalCode"]}
              />
              <SelectField
                id={`${id}-state`}
                label="UF"
                value={origin.state}
                options={[
                  { value: "", label: "Selecione" },
                  ...brazilianStates.map((value) => ({ value, label: value })),
                ]}
                onValueChange={(state) => setOrigin((o) => ({ ...o, state }))}
                disabled={pending}
                error={fields?.["origin.state"]}
              />
              <div className="form-full">
                <Field
                  id={`${id}-street`}
                  label="Rua / avenida"
                  autoComplete="address-line1"
                  maxLength={100}
                  value={origin.street}
                  disabled={pending}
                  error={fields?.["origin.street"]}
                  onChange={(e) =>
                    setOrigin((o) => ({ ...o, street: e.target.value }))
                  }
                />
              </div>
              <Field
                id={`${id}-number`}
                label="Número"
                maxLength={20}
                value={origin.number}
                disabled={pending || origin.noNumber}
                error={fields?.["origin.number"]}
                onChange={(e) =>
                  setOrigin((o) => ({ ...o, number: e.target.value }))
                }
              />
              <SelectField
                id={`${id}-noNumber`}
                label="Sem número"
                value={origin.noNumber ? "yes" : "no"}
                disabled={pending}
                onValueChange={(value) =>
                  setOrigin((o) => ({
                    ...o,
                    noNumber: value === "yes",
                    number: value === "yes" ? "" : o.number,
                  }))
                }
                options={[
                  { value: "no", label: "Não" },
                  { value: "yes", label: "Sim" },
                ]}
              />
              <div className="form-full">
                <Field
                  id={`${id}-complement`}
                  label="Complemento (opcional)"
                  maxLength={100}
                  value={origin.complement}
                  disabled={pending}
                  error={fields?.["origin.complement"]}
                  onChange={(e) =>
                    setOrigin((o) => ({ ...o, complement: e.target.value }))
                  }
                />
              </div>
              <Field
                id={`${id}-neighborhood`}
                label="Bairro"
                maxLength={100}
                value={origin.neighborhood}
                disabled={pending}
                error={fields?.["origin.neighborhood"]}
                onChange={(e) =>
                  setOrigin((o) => ({ ...o, neighborhood: e.target.value }))
                }
              />
              <Field
                id={`${id}-city`}
                label="Cidade"
                maxLength={100}
                value={origin.city}
                disabled={pending}
                error={fields?.["origin.city"]}
                onChange={(e) =>
                  setOrigin((o) => ({ ...o, city: e.target.value }))
                }
              />
              <div className="form-full">
                <Field
                  id={`${id}-reference`}
                  label="Referência (opcional)"
                  maxLength={500}
                  value={origin.reference}
                  disabled={pending}
                  error={fields?.["origin.reference"]}
                  onChange={(e) =>
                    setOrigin((o) => ({ ...o, reference: e.target.value }))
                  }
                />
              </div>
            </div>
            <FieldError id={`${id}-origin-error`} error={fields?.origin} />
            <div className={styles.sectionHeader}>
              <h3 id={`${id}-drivers`} tabIndex={-1}>
                Entregadores deste evento
              </h3>
              <Button
                type="button"
                variant="neutral"
                mobileIcon={<Icon name="plus" />}
                aria-label="Novo entregador"
                title="Novo entregador"
                disabled={pending}
                onClick={() => setEditingDriver("new")}
              >
                Novo entregador
              </Button>
            </div>
            {drivers.length ? (
              <ul className="record-list">
                {drivers.map((d) => (
                  <li key={d.id} className="record-row record-row-centered">
                    <label className={styles.choice}>
                      <input
                        type="checkbox"
                        checked={driverIds.includes(d.id)}
                        disabled={pending}
                        onChange={(e) =>
                          setDriverIds((ids) =>
                            e.target.checked
                              ? ids.includes(d.id)
                                ? ids
                                : [...ids, d.id]
                              : ids.filter((v) => v !== d.id),
                          )
                        }
                      />
                      <span className={styles.driverInfo}>
                        <span className="record-title">{d.name}</span>
                        {d.phone && (
                          <span className="muted record-meta">
                            {maskBrazilianPhone(d.phone)}
                          </span>
                        )}
                      </span>
                    </label>
                    <Button
                      type="button"
                      variant="neutral"
                      mobileIcon={<Icon name="edit" />}
                      iconBreakpoint="tablet"
                      aria-label={`Editar ${d.name}`}
                      title={`Editar ${d.name}`}
                      disabled={pending}
                      onClick={() => setEditingDriver(d)}
                    >
                      Editar
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">
                Nenhum entregador cadastrado. Cadastre o primeiro para montar a
                equipe.
              </p>
            )}
            <FieldError id={`${id}-drivers-error`} error={fields?.driverIds} />
          </>
        )}
      </DeliveryForm>
      {editingDriver && (
        <DriverForm
          eventId={eventId}
          driver={editingDriver === "new" ? undefined : editingDriver}
          onSaved={(saved) => {
            setLocalDrivers((current) => [
              ...current.filter((d) => d.id !== saved.id),
              saved,
            ]);
            if (editingDriver === "new")
              setDriverIds((ids) =>
                ids.includes(saved.id) ? ids : [...ids, saved.id],
              );
          }}
          onClose={() => setEditingDriver(null)}
        />
      )}
    </>
  );
}
