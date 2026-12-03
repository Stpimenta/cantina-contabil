import type { OrderAddress } from "@/server/events/models/order-address.model";
import { orderMapsUrl } from "@/shared/formatting/order-address";
import { maskBrazilianPostalCode } from "@/shared/masks/input-masks";
import { buttonClassName } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import styles from "./deliveries.module.css";
export function addressText(a: OrderAddress | null) {
  return a
    ? [
        a.street,
        a.noNumber ? "s/n" : a.number,
        a.neighborhood,
        `${a.city}/${a.state}`,
        a.postalCode ? maskBrazilianPostalCode(a.postalCode) : "",
      ]
        .filter(Boolean)
        .join(", ")
    : "Endereço não informado";
}
export function DeliveryAddress({
  address,
  navigation = false,
  compact = false,
}: {
  address: OrderAddress | null;
  navigation?: boolean;
  compact?: boolean;
}) {
  if (compact) {
    const summary = address
      ? [addressText(address), address.complement].filter(Boolean).join(" · ")
      : "Endereço não informado";
    return <p className={`muted record-meta ${styles.address}`}>{summary}</p>;
  }
  const mapsUrl = navigation ? orderMapsUrl(address) : null;
  return (
    <div className={mapsUrl ? styles.addressRow : "stack-small"}>
      <div className={`stack-small ${styles.content}`}>
        <p className={styles.address}>{addressText(address)}</p>
        {address?.complement && (
          <p className="record-meta">{address.complement}</p>
        )}
        {address?.reference && (
          <p className="muted record-meta">{address.reference}</p>
        )}
      </div>
      {mapsUrl && (
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClassName({ variant: "neutral", iconOnly: true })}
          aria-label="Abrir rota no mapa"
          title="Abrir rota no mapa"
        >
          <Icon name="navigation" />
        </a>
      )}
    </div>
  );
}
