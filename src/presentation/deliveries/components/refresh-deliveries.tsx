"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
export function RefreshDeliveries() {
  const router = useRouter(),
    [pending, start] = useTransition();
  return (
    <Button
      variant="neutral"
      busy={pending}
      mobileIcon={<Icon name="reset" />}
      aria-label="Atualizar rotas"
      title="Atualizar rotas"
      onClick={() => start(() => router.refresh())}
    >
      <Icon name="reset" />
      Atualizar rotas
    </Button>
  );
}
