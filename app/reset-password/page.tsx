import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/reset-password-form";

export const metadata: Metadata = {
  title: "Nueva contraseña · Arcade Vault",
  description: "Elige una contraseña nueva para tu cuenta de Arcade Vault.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
