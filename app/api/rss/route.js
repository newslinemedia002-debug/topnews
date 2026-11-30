import { NextResponse } from "next/server";
import { getWirePage } from "@/lib/data";

export const dynamic = "force-dynamic";

// GET /api/rss?source=1&category=World&q=election&page=1&limit=12
export async function GET(request) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(Number.parseInt(params.get("page"), 10) || 1, 1);
  const limit = Math.min(Math.max(Number.parseInt(params.get("limit"), 10) || 12, 1), 50);

  const result = await getWirePage({
    page,
    limit,
    source: params.get("source") || undefined,
    category: params.get("category") || undefined,
    q: params.get("q") || undefined
  });

  if (result.error) return NextResponse.json({ error: result.error }, { status: 500 });
  return NextResponse.json({
    page: result.page,
    limit: result.limit,
    total: result.total,
    articles: result.articles
  });
}
