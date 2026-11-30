import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { deleteInquiry, updateInquiryStatus } from "@/lib/inquiries";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { data, error } = await updateInquiryStatus(id, body?.status);
  if (error) return NextResponse.json({ error }, { status: error === "Enquiry not found" ? 404 : 400 });
  return NextResponse.json(data);
}

export async function DELETE(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const { error } = await deleteInquiry(id);
  if (error) return NextResponse.json({ error }, { status: error === "Enquiry not found" ? 404 : 400 });
  return NextResponse.json({ deleted: true });
}
