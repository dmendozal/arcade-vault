import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Recuperar contraseña · Arcade Vault",
  description: "Recibe un enlace por correo para elegir una contraseña nueva.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
