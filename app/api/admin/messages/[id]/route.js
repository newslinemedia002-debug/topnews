import { NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/auth";
import { deleteMessage, updateMessageStatus } from "@/lib/messages";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const { data, error } = await updateMessageStatus(id, body?.status);
  if (error) return NextResponse.json({ error }, { status: error === "Message not found" ? 404 : 400 });
  return NextResponse.json(data);
}

export async function DELETE(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await params;
  const { error } = await deleteMessage(id);
  if (error) return NextResponse.json({ error }, { status: error === "Message not found" ? 404 : 400 });
  return NextResponse.json({ deleted: true });
}
