import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/auth";
import { getStaffArticles } from "@/lib/data";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireStaff(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { role, account } = auth.session;
  const { data, error } = await getStaffArticles(role === "editor" ? account.id : null);

  if (error) return NextResponse.json({ error }, { status: 500 });
  return NextResponse.json(data);
}
