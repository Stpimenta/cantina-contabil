import { ActivateAccess } from "@/presentation/canteen/components/activate-access";
export const metadata = {
  title: "Acesso às comandas",
  referrer: "no-referrer" as const,
};
export default function AccessPage() {
  return (
    <main className="centered-page">
      <ActivateAccess title="Acesso às comandas" icon="calendar" />
    </main>
  );
}
