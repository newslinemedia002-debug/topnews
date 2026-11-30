import { NextResponse } from "next/server";
import { EMAIL_RE, hashPassword, publicAccount, signSession } from "@/lib/auth";
import { findEmailConflict } from "@/lib/accounts";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const name = String(body?.name || "").trim();
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  if (name.length < 2) {
    return NextResponse.json({ error: "Please enter your full name" }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database is not configured" }, { status: 500 });
  }

  const { conflict, error: conflictError } = await findEmailConflict(email);
  if (conflictError) return NextResponse.json({ error: conflictError }, { status: 500 });
  if (conflict) {
    return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
  }

  const password_hash = await hashPassword(password);
  const { data: account, error } = await supabase
    .from("top_nk_users")
    .insert({ email, name, password_hash })
    .select("id, email, name, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const response = NextResponse.json(
    { role: "user", account: publicAccount(account, "user") },
    { status: 201 }
  );
  signSession(response, account, "user");
  return response;
}
