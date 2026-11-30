import { redirect } from "next/navigation";
import AdminConsole from "@/components/AdminConsole";
import { ROLES, readSessionFromCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Administrator Console",
  robots: { index: false, follow: false }
};

export default async function AdministratorPage() {
  const session = await readSessionFromCookies(ROLES);

  if (session.role === "user") redirect("/?access=staff-only");
  if (session.role === "editor") redirect("/editor?access=administrators-only");
  if (session.role !== "administrator") redirect("/editor");

  return <AdminConsole />;
}
