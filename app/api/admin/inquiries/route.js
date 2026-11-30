import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { listInquiries } from "@/lib/inquiries";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { data, error } = await listInquiries();
  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json(data || []);
}
