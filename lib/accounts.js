// Account payload validation and cross-table email checks.

import { EMAIL_RE, ROLES } from "./auth.js";
import { getSupabaseAdmin } from "./supabase.js";

export function validateAccountPayload(body, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (body?.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 2 || name.length > 120) errors.push("'name' must be 2-120 characters");
    else data.name = name;
  } else if (!partial) {
    errors.push("'name' is required");
  }

  if (body?.email !== undefined) {
    const email = String(body.email).trim().toLowerCase();
    if (!EMAIL_RE.test(email)) errors.push("'email' must be a valid address");
    else data.email = email;
  } else if (!partial) {
    errors.push("'email' is required");
  }

  if (body?.password !== undefined && body.password !== "") {
    const password = String(body.password);
    if (password.length < 8) errors.push("'password' must be at least 8 characters");
    else data.password = password;
  } else if (!partial) {
    errors.push("'password' is required");
  }

  if (body?.role !== undefined) {
    if (!ROLES.includes(body.role)) errors.push(`'role' must be one of: ${ROLES.join(", ")}`);
    else data.role = body.role;
  } else if (!partial) {
    errors.push("'role' is required");
  }

  return { errors, data };
}

export async function findEmailConflict(email) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return { error: "Database is not configured" };

  const [{ data: staff, error: staffError }, { data: reader, error: readerError }] =
    await Promise.all([
      supabase.from("top_nk_admins").select("id").eq("email", email).maybeSingle(),
      supabase.from("top_nk_users").select("id").eq("email", email).maybeSingle()
    ]);

  if (staffError || readerError) {
    return { error: staffError?.message || readerError?.message };
  }
  return { conflict: staff || reader || null };
}
