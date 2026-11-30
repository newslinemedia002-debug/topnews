import { NextResponse } from "next/server";
import { ARTICLE_COLUMNS, STAFF_ARTICLE_COLUMNS, validateArticlePayload } from "@/lib/articles";
import { requireStaff } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

function readId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) ? id : null;
}

export async function GET(request, { params }) {
  const id = readId((await params).id);
  if (id === null) return NextResponse.json({ error: "Invalid article id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data, error } = await supabase
    .from("top_nk_articles")
    .select(ARTICLE_COLUMNS)
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  return NextResponse.json(data);
}

export async function PUT(request, { params }) {
  const auth = await requireStaff(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = readId((await params).id);
  if (id === null) return NextResponse.json({ error: "Invalid article id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const body = await request.json().catch(() => ({}));
  const { errors, data } = validateArticlePayload(body, { partial: true });
  if (errors.length) return NextResponse.json({ error: errors.join("; ") }, { status: 400 });
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await supabase
    .from("top_nk_articles")
    .select("id, created_by")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Article not found" }, { status: 404 });

  const { role, account } = auth.session;
  if (role === "editor" && existing.created_by !== account.id) {
    return NextResponse.json({ error: "Editors can only change their own articles" }, { status: 403 });
  }

  const { data: article, error } = await supabase
    .from("top_nk_articles")
    .update(data)
    .eq("id", id)
    .select(STAFF_ARTICLE_COLUMNS)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!article) return NextResponse.json({ error: "Article not found" }, { status: 404 });
  return NextResponse.json(article);
}

export async function DELETE(request, { params }) {
  const auth = await requireStaff(request);
  if (auth.errorResponse) return auth.errorResponse;

  const id = readId((await params).id);
  if (id === null) return NextResponse.json({ error: "Invalid article id" }, { status: 400 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database is not configured" }, { status: 500 });

  const { data: existing, error: lookupError } = await supabase
    .from("top_nk_articles")
    .select("id, created_by")
    .eq("id", id)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: lookupError.message }, { status: 500 });
  if (!existing) return NextResponse.json({ error: "Article not found" }, { status: 404 });

  const { role, account } = auth.session;
  if (role === "editor" && existing.created_by !== account.id) {
    return NextResponse.json({ error: "Editors can only delete their own articles" }, { status: 403 });
  }

  const { error } = await supabase.from("top_nk_articles").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, id });
}
