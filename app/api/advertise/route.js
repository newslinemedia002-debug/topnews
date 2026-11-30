import { NextResponse } from "next/server";
import { createInquiry, validateInquiry } from "@/lib/inquiries";

export const dynamic = "force-dynamic";

// Small in-memory throttle: the advertise form is public, so one address
// cannot flood the enquiry bucket.
const recent = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_WINDOW = 4;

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
      { error: "You have sent several enquiries already. Please try again later." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { errors, data } = validateInquiry(body);
  if (errors.length) return NextResponse.json({ error: errors.join(". ") }, { status: 400 });

  const { data: inquiry, error } = await createInquiry(data);
  if (error) return NextResponse.json({ error }, { status: 500 });

  return NextResponse.json(
    { received: true, reference: inquiry.id.slice(0, 14), received_at: inquiry.created_at },
    { status: 201 }
  );
}
