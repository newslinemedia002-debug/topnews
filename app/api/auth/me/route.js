import { NextResponse } from "next/server";
import { publicAccount, requireSignedIn } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireSignedIn(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { role, account } = auth.session;
  return NextResponse.json({ role, account: publicAccount(account, role) });
}
