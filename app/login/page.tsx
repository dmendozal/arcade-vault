import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = {
  title: "Acceso · Arcade Vault",
  description: "Inicia sesión o crea tu cuenta para competir en Arcade Vault.",
};

export default function AccesoPage() {
  // AuthForm lee useSearchParams (?error=…): requiere Suspense con cacheComponents.
  return (
    <Suspense>
      <AuthForm />
    </Suspense>
  );
}
