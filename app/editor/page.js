import { redirect } from "next/navigation";
import Newsroom from "@/components/Newsroom";
import { ROLES, readSessionFromCookies } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Newsroom",
  robots: { index: false, follow: false }
};

export default async function EditorPage() {
  const session = await readSessionFromCookies(ROLES);

  // Readers are bounced to the site; everyone else gets the console shell,
  // which shows the sign-in gate when there is no session yet.
  if (session.role === "user") redirect("/?access=staff-only");

  return <Newsroom />;
}
