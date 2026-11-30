import { createClient } from "@supabase/supabase-js";

// Admin client: bypasses Row Level Security. Server only.
// Created lazily so the app can build and start before credentials are set.
let adminClient = null;

export function getSupabaseAdmin() {
  if (adminClient) return adminClient;

  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  adminClient = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  return adminClient;
}

// Per-request client that acts as the signed-in user (respects RLS).
export function supabaseForUser(accessToken) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) return null;

  return createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false }
  });
}
