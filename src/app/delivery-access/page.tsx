import { ActivateAccess } from "@/presentation/canteen/components/activate-access";
export const metadata = {
  title: "Acesso às entregas",
  referrer: "no-referrer" as const,
};
export default function DeliveryAccessPage() {
  return (
    <main className="centered-page">
      <ActivateAccess
        title="Acesso às entregas"
        icon="route"
        activationPath="/delivery-access/activate"
        destinationPath="/deliveries"
      />
    </main>
  );
}
