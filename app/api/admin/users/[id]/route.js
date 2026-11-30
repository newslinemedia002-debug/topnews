import { NextResponse } from "next/server";
import { validateAccountPayload, findEmailConflict } from "@/lib/accounts";
import {
  ACCOUNT_TABLES,
  READER_AUTH_COLUMNS,
  READER_COLUMNS,
  ROLES,
  STAFF_AUTH_COLUMNS,
  STAFF_COLUMNS,
  hashPassword,
  publicAccount,
  requireAdministrator
} from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function readId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

function isSelf(req, role, id) {
  return role !== "user" && id === req.account.id;
}

export async function PUT(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const id = readId((await params).id);
  const currentRole = String(request.nextUrl.searchParams.get("role") || "");
  if (id === null) return NextResponse.json({ error: "Invalid account id" }, { status: 400 });
  if (!ROLES.includes(currentRole)) {
    return NextResponse.json({ error: "The account's current role is required" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateAccountPayload(body, { partial: true });
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });

  const nextRole = data.role || currentRole;
  if (isSelf(auth.session, currentRole, id) && nextRole !== "administrator") {
    return NextResponse.json(
      { error: "You cannot remove your own administrator access" },
      { status: 400 }
    );
  }

  const table = ACCOUNT_TABLES[currentRole];
  const { data: existing, error: lookupError } = await supabase
    .from(table)
    .select(currentRole === "user" ? READER_AUTH_COLUMNS : STAFF_AUTH_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Account not found" }, { status: 404 });

  if (data.email && data.email !== existing.email) {
    const { conflict, error: conflictError } = await findEmailConflict(data.email);
    if (conflictError) return NextResponse.json({ error: conflictError }, { status: 500 });
    if (conflict) {
      return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
    }
  }

  const changes = {};
  if (data.name !== undefined) changes.name = data.name;
  if (data.email !== undefined) changes.email = data.email;
  if (data.password !== undefined) changes.password_hash = await hashPassword(data.password);

  const nextTable = ACCOUNT_TABLES[nextRole];
  const columns = nextRole === "user" ? READER_COLUMNS : STAFF_COLUMNS;

  if (nextTable === table) {
    if (nextRole !== "user") changes.role = nextRole;
    if (Object.keys(changes).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    const { data: account, error } = await supabase
      .from(table)
      .update(changes)
      .eq("id", id)
      .select(columns)
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(publicAccount(account, nextRole));
  }

  // A role change moves the account between the readers and staff tables.
  const { data: created, error } = await supabase
    .from(nextTable)
    .insert({
      email: changes.email ?? existing.email,
      name: changes.name ?? existing.name,
      password_hash: changes.password_hash ?? existing.password_hash,
      ...(nextRole === "user" ? {} : { role: nextRole })
    })
    .select(columns)
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { error: removeError } = await supabase.from(table).delete().eq("id", id);
  if (removeError) {
    await supabase.from(nextTable).delete().eq("id", created.id);
    return NextResponse.json({ error: removeError.message }, { status: 500 });
  }

  return NextResponse.json(publicAccount(created, nextRole));
}

export async function DELETE(request, { params }) {
  const auth = await requireAdministrator(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = readId((await params).id);
  const role = String(request.nextUrl.searchParams.get("role") || "");
  if (id === null) return NextResponse.json({ error: "Invalid account id" }, { status: 400 });
  if (!ROLES.includes(role)) {
    return NextResponse.json({ error: "The account's current role is required" }, { status: 400 });
  }
  if (isSelf(auth.session, role, id)) {
    return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data, error } = await supabase
    .from(ACCOUNT_TABLES[role])
    .delete()
    .eq("id", id)
    .select("id");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data?.length) return NextResponse.json({ error: "Account not found" }, { status: 404 });
  return NextResponse.json({ ok: true, id, role });
}
