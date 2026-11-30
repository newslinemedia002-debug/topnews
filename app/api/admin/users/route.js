import { NextResponse } from "next/server";
import { validateAccountPayload, findEmailConflict } from "@/lib/accounts";
import {
  ACCOUNT_TABLES,
  READER_COLUMNS,
  STAFF_COLUMNS,
  hashPassword,
  publicAccount,
  requireAdministrator
} from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const [{ data: staff, error: staffError }, { data: readers, error: readerError }] =
    await Promise.all([
      supabase.from("top_nk_admins").select(STAFF_COLUMNS).order("created_at", { ascending: false }),
      supabase.from("top_nk_users").select(READER_COLUMNS).order("created_at", { ascending: false })
    ]);

  if (staffError || readerError) {
    return NextResponse.json({ error: staffError?.message || readerError?.message }, { status: 500 });
  }

  const accounts = [...(staff || []), ...(readers || []).map((r) => ({ ...r, role: "user" }))];
  accounts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return NextResponse.json(accounts);
}

export async function POST(request) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateAccountPayload(body);
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });

  const { conflict, error: conflictError } = await findEmailConflict(data.email);
  if (conflictError) return NextResponse.json({ error: conflictError }, { status: 500 });
  if (conflict) {
    return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
  }

  const row = {
    email: data.email,
    name: data.name,
    password_hash: await hashPassword(data.password)
  };
  if (data.role !== "user") row.role = data.role;

  const { data: account, error } = await supabase
    .from(ACCOUNT_TABLES[data.role])
    .insert(row)
    .select(data.role === "user" ? READER_COLUMNS : STAFF_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(publicAccount(account, data.role), { status: 201 });
}
