import { NextResponse } from "next/server";
import {
  clearFailures,
  isLockedOut,
  publicAccount,
  recordFailure,
  signSession,
  verifyPassword
} from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body?.email || "").trim().toLowerCase();
  const password = String(body?.password || "");

  if (!email || !password) {
    return NextResponse.json({ error: "Email and password are required" }, { status: 400 });
  }

  const forwarded = request.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0].trim() || "local";
  const throttleKey = `${ip}:${email}`;
  if (isLockedOut(throttleKey)) {
    return NextResponse.json(
      { error: "Too many failed attempts. Try again in 15 minutes." },
      { status: 429 }
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: "Database is not configured" }, { status: 500 });
  }

  const { data: staff, error: staffError } = await supabase
    .from("top_nk_admins")
    .select("id, email, name, password_hash, role")
    .eq("email", email)
    .maybeSingle();

  if (staffError) return NextResponse.json({ error: staffError.message }, { status: 500 });

  let account = staff;
  let role = staff?.role;

  if (!account) {
    const { data: reader, error: readerError } = await supabase
      .from("top_nk_users")
      .select("id, email, name, password_hash")
      .eq("email", email)
      .maybeSingle();

    if (readerError) return NextResponse.json({ error: readerError.message }, { status: 500 });
    account = reader;
    role = "user";
  }

  const valid = !!account && (await verifyPassword(password, account.password_hash));

  if (!valid) {
    recordFailure(throttleKey);
    return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
  }

  clearFailures(throttleKey);
  const response = NextResponse.json({ role, account: publicAccount(account, role) });
  signSession(response, account, role);
  return response;
}
