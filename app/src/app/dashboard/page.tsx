import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Dashboard Pengelola",
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  const session = getAdminSession();
  if (!session.authenticated) {
    redirect("/login");
  }
  return <AdminDashboard initialUsername={session.username} />;
}
