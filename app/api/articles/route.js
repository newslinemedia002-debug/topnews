import { NextResponse } from "next/server";
import { ARTICLE_COLUMNS, STAFF_ARTICLE_COLUMNS, validateArticlePayload } from "@/lib/articles";
import { requireStaff } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const category = request.nextUrl.searchParams.get("category");

  let query = supabase
    .from("top_nk_articles")
    .select(ARTICLE_COLUMNS)
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (category && category !== "Home") query = query.eq("category", category);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}

export async function POST(request) {
  const auth = await requireStaff(request);
  if (auth.errorResponse) return auth.errorResponse;

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateArticlePayload(body);
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });

  const { data: article, error } = await supabase
    .from("top_nk_articles")
    .insert({ ...data, created_by: auth.session.account.id })
    .select(STAFF_ARTICLE_COLUMNS)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(article, { status: 201 });
}
