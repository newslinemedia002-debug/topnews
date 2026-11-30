// Inbox for enquiries sent from the public pages: advertising briefs, news
// tips, corrections, job applications and privacy requests. Records are small
// JSON files in data/inbox, written and read only by the server, so nothing is
// exposed publicly and no database table is needed.

import crypto from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";

const DIR = path.join(process.cwd(), "data", "inbox");
const ID_PATTERN = /^\d{14}-[0-9a-f]{24}$/;

function fileFor(id) {
  return path.join(DIR, `${id}.json`);
}

export function isValidEntryId(id) {
  return ID_PATTERN.test(String(id || ""));
}

async function ensureDir() {
  await fs.mkdir(DIR, { recursive: true });
}

export async function createEntry(kind, data) {
  await ensureDir();
  const created = new Date();
  const stamp = created.toISOString().replace(/[-:.TZ]/g, "").slice(0, 14);
  const id = `${stamp}-${crypto.randomBytes(12).toString("hex")}`;
  const record = { id, kind, status: "new", created_at: created.toISOString(), ...data };

  await fs.writeFile(fileFor(id), JSON.stringify(record, null, 2), "utf8");
  return record;
}

export async function getEntry(id) {
  if (!isValidEntryId(id)) return null;
  try {
    return { ...JSON.parse(await fs.readFile(fileFor(id), "utf8")), id };
  } catch {
    return null;
  }
}

export async function listEntries(kind) {
  await ensureDir();

  let names;
  try {
    names = await fs.readdir(DIR);
  } catch {
    return [];
  }

  const rows = [];
  for (const name of names) {
    if (!name.endsWith(".json")) continue;
    const id = name.slice(0, -5);
    if (!isValidEntryId(id)) continue;
    try {
      const row = JSON.parse(await fs.readFile(path.join(DIR, name), "utf8"));
      rows.push({ ...row, id });
    } catch {
      // A half-written file is skipped rather than breaking the whole list.
    }
  }

  rows.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  return kind ? rows.filter((row) => row.kind === kind) : rows;
}

export async function updateEntryStatus(id, status, allowedStatuses) {
  if (!isValidEntryId(id)) return { error: "Not found" };
  if (!allowedStatuses.includes(status)) return { error: "Unknown status" };

  let record;
  try {
    record = JSON.parse(await fs.readFile(fileFor(id), "utf8"));
  } catch {
    return { error: "Not found" };
  }

  record.status = status;
  record.updated_at = new Date().toISOString();
  await fs.writeFile(fileFor(id), JSON.stringify(record, null, 2), "utf8");
  return { data: { ...record, id } };
}

export async function deleteEntry(id) {
  if (!isValidEntryId(id)) return { error: "Not found" };
  try {
    await fs.unlink(fileFor(id));
    return { data: true };
  } catch {
    return { error: "Not found" };
  }
}
