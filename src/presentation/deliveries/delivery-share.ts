export function deliveryAccessWhatsAppUrl({
  phone,
  driverName,
  eventName,
  link,
}: {
  phone?: string;
  driverName: string;
  eventName: string;
  link: string;
}): string {
  const message = `Olá ${driverName}, segue seu link de acesso às entregas de ${eventName}:\n${link}`;
  const digits = (phone ?? "").replace(/\D/g, "");
  const recipient =
    digits.length === 10 || digits.length === 11 ? `55${digits}` : "";
  return `https://wa.me/${recipient}?text=${encodeURIComponent(message)}`;
}
