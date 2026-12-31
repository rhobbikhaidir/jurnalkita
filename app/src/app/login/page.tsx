import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Masuk Pengelola",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  const session = getAdminSession();
  if (session.authenticated) {
    redirect("/dashboard");
  }
  return <LoginForm />;
}
