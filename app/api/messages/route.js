import { NextResponse } from "next/server";
import { createMessage, validateMessage } from "@/lib/messages";

export const dynamic = "force-dynamic";

const recent = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 5;

function isThrottled(key) {
  const now = Date.now();
  const stamps = (recent.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (stamps.length >= MAX_PER_WINDOW) {
    recent.set(key, stamps);
    return true;
  }
  stamps.push(now);
  recent.set(key, stamps);
  return false;
}

export async function POST(request) {
  const forwarded = request.headers.get("x-forwarded-for") || "";
  const ip = forwarded.split(",")[0].trim() || "local";
  if (isThrottled(ip)) {
    return NextResponse.json(
      { error: "You have sent several messages already. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const kind = String(body.kind || "");
  const { errors, data } = validateMessage(kind, body);
  if (errors.length) return NextResponse.json({ error: errors.join(". ") }, { status: 400 });

  const record = await createMessage(kind, data);
  return NextResponse.json(
    { received: true, reference: record.id.slice(0, 14), received_at: record.created_at },
    { status: 201 }
  );
}
