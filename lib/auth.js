import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "./supabase.js";

export const SESSION_COOKIE = "mln_session";
export const ROLES = ["user", "editor", "administrator"];
export const SESSION_HOURS = { user: 24 * 7, editor: 8, administrator: 8 };

export const ACCOUNT_TABLES = { user: "top_nk_users", editor: "top_nk_admins", administrator: "top_nk_admins" };
export const READER_COLUMNS = "id, email, name, created_at";
export const STAFF_COLUMNS = "id, email, name, created_at, role";
export const READER_AUTH_COLUMNS = "id, email, name, password_hash";
export const STAFF_AUTH_COLUMNS = "id, email, name, password_hash, role";

export const BCRYPT_ROUNDS = 12;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIMING_HASH = bcrypt.hashSync("mln-placeholder", BCRYPT_ROUNDS);

const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map();

export function isLockedOut(key) {
  const rec = loginAttempts.get(key);
  if (!rec) return false;
  if (Date.now() > rec.resetAt) {
    loginAttempts.delete(key);
    return false;
  }
  return rec.count >= MAX_ATTEMPTS;
}

export function recordFailure(key) {
  const rec = loginAttempts.get(key);
  if (!rec || Date.now() > rec.resetAt) {
    loginAttempts.set(key, { count: 1, resetAt: Date.now() + ATTEMPT_WINDOW_MS });
  } else {
    rec.count++;
  }
}

export function clearFailures(key) {
  loginAttempts.delete(key);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash || TIMING_HASH);
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export function publicAccount(account, role) {
  return { id: account.id, email: account.email, name: account.name, role };
}

function signToken(account, role) {
  return jwt.sign(
    { sub: String(account.id), email: account.email, role },
    process.env.JWT_SECRET,
    { expiresIn: `${SESSION_HOURS[role]}h` }
  );
}

// Sets the httpOnly session cookie on an outgoing response (route handlers).
export function signSession(response, account, role) {
  const hours = SESSION_HOURS[role];
  response.cookies.set({
    name: SESSION_COOKIE,
    value: signToken(account, role),
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: hours * 60 * 60,
    path: "/"
  });
}

export function clearSession(response) {
  response.cookies.set({ name: SESSION_COOKIE, value: "", maxAge: 0, path: "/" });
}

async function resolveSession(token, allowedRoles) {
  if (!token) return { status: 401, error: "Not signed in" };

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { status: 401, error: "Session expired", clear: true };
  }

  const table = ACCOUNT_TABLES[payload.role];
  if (!table) return { status: 401, error: "Session is not valid", clear: true };

  const id = Number(payload.sub);
  if (!Number.isInteger(id)) {
    return { status: 401, error: "Session is not valid", clear: true };
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return { status: 500, error: "Database is not configured" };

  const { data: account, error } = await supabase
    .from(table)
    .select(table === "top_nk_admins" ? STAFF_COLUMNS : READER_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) return { status: 500, error: error.message };
  if (!account) {
    return { status: 401, error: "Account no longer has access", clear: true };
  }

  const role = table === "top_nk_admins" ? account.role : "user";
  if (!ROLES.includes(role)) {
    return { status: 401, error: "Session is not valid", clear: true };
  }
  if (!allowedRoles.includes(role)) {
    return { status: 403, error: "Your account cannot access this area" };
  }

  return { role, account };
}

// For route handlers: reads the request cookie and returns an error response
// when the caller is not allowed in.
export function requireRole(...allowedRoles) {
  return async (request) => {
    const session = await resolveSession(request.cookies.get(SESSION_COOKIE)?.value, allowedRoles);
    if (session.status) {
      const response = NextResponse.json({ error: session.error }, { status: session.status });
      if (session.clear) clearSession(response);
      return { errorResponse: response };
    }
    return { session };
  };
}

export const requireAdministrator = requireRole("administrator");
export const requireStaff = requireRole("editor", "administrator");
export const requireSignedIn = requireRole(...ROLES);

// For server components: page-level guards. Uses the same session cookie.
export async function readSessionFromCookies(allowedRoles = ROLES) {
  const store = await cookies();
  return resolveSession(store.get(SESSION_COOKIE)?.value, allowedRoles);
}

export function isSameAccount(req, role, id) {
  return role !== "user" && id === req.account.id;
}
