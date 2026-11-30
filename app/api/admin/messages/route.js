import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { listMessages } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const data = await listMessages();
  return NextResponse.json(data);
}
