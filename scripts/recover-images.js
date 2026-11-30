import { createClient } from "@supabase/supabase-js";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, basename, dirname } from "node:path";
import { pipeline } from "node:stream/promises";

/*
 * Recover cover images from a restricted / over-quota Supabase bucket.
 *
 * Reads credentials from your LOCAL environment (never committed, never pasted
 * in chat). Run from the project root:
 *
 *   RECOVERY_SOURCE_URL=https://qwwmncievsjmstathmel.supabase.co \
 *   RECOVERY_SOURCE_KEY=<old-project-service-role-key> \
 *   RECOVERY_SOURCE_BUCKET=covers \
 *   RECOVERY_DEST_BUCKET=article-images \
 *   RECOVERY_UPDATE_DB=1 \
 *   node scripts/recover-images.js
 *
 * Without RECOVERY_UPDATE_DB it only lists/downloads and prints a mapping.
 * Set RECOVERY_DRY_RUN=1 to list only (no downloads/uploads/updates).
 */

const SOURCE_URL = process.env.RECOVERY_SOURCE_URL;
const SOURCE_KEY = process.env.RECOVERY_SOURCE_KEY;
const SOURCE_BUCKET = process.env.RECOVERY_SOURCE_BUCKET || "covers";
const DEST_URL = process.env.SUPABASE_URL;
const DEST_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const DEST_BUCKET = process.env.RECOVERY_DEST_BUCKET || "article-images";
const TEMP_DIR = process.env.RECOVERY_TEMP_DIR || ".recover-tmp";
const DRY_RUN = process.env.RECOVERY_DRY_RUN === "1";
const UPDATE_DB = process.env.RECOVERY_UPDATE_DB === "1";

const oldHost = SOURCE_URL ? new URL(SOURCE_URL).hostname : null;

function log(...args) {
  console.log(new Date().toISOString(), ...args);
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry(fn, label, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i += 1) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      log(`retry ${i + 1}/${retries} for ${label}: ${err.message}`);
      await sleep(1000 * (i + 1));
    }
  }
  throw lastErr;
}

function extractOldPath(imageUrl) {
  // https://<ref>.supabase.co/storage/v1/object/public/<bucket>/<path>
  if (!imageUrl || !oldHost) return null;
  try {
    const url = new URL(imageUrl);
    if (url.hostname !== oldHost) return null;
    const parts = url.pathname.split("/");
    // .../storage/v1/object/public/<bucket>/<path...>
    const pubIndex = parts.indexOf("public");
    if (pubIndex === -1) return null;
    return parts.slice(pubIndex + 2).join("/"); // skip "public" + bucket name
  } catch (e) {
    return null;
  }
}

async function main() {
  const missing = [];
  if (!SOURCE_URL) missing.push("RECOVERY_SOURCE_URL");
  if (!SOURCE_KEY) missing.push("RECOVERY_SOURCE_KEY");
  if (!DEST_URL) missing.push("SUPABASE_URL");
  if (!DEST_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (missing.length) {
    console.error("Missing required env vars:", missing.join(", "));
    console.error("Set them locally (they are gitignored) and re-run.");
    process.exit(1);
  }

  log("Source project:", SOURCE_URL);
  log("Source bucket:", SOURCE_BUCKET);
  log("Dest project:", DEST_URL);
  log("Dest bucket:", DEST_BUCKET);
  log("Temp dir:", TEMP_DIR);
  log("Dry run:", DRY_RUN, "| Update DB:", UPDATE_DB);

  const source = createClient(SOURCE_URL, SOURCE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const dest = createClient(DEST_URL, DEST_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  mkdirSync(TEMP_DIR, { recursive: true });

  // 1. List source buckets (discover the bucket if name is uncertain).
  let buckets;
  try {
    const res = await withRetry(
      () => source.storage.listBuckets(),
      "listBuckets"
    );
    if (res.error) throw new Error(res.error.message);
    buckets = res.data || [];
  } catch (err) {
    console.error("Failed to list source buckets:", err.message);
    console.error(
      "Tip: over-quota projects sometimes still allow service_role reads; if this 403s, the bucket may be fully locked and you'll need to top up billing via the Supabase dashboard first."
    );
    process.exit(1);
  }

  log("Source buckets:", buckets.map((b) => b.name).join(", ") || "(none)");
  const bucketExists = buckets.some((b) => b.name === SOURCE_BUCKET);
  if (!bucketExists) {
    console.error(
      `Source bucket "${SOURCE_BUCKET}" not found. Available: ${buckets.map((b) => b.name).join(", ")}`
    );
    process.exit(1);
  }

  // 2. List all objects in the source bucket (pagination).
  const allObjects = [];
  let offset = 0;
  const pageSize = 1000;
  for (;;) {
    const res = await withRetry(
      () =>
        source.storage.from(SOURCE_BUCKET).list(null, {
          limit: pageSize,
          offset,
          sortBy: { column: "name", order: "asc" },
        }),
      `list objects offset=${offset}`
    );
    if (res.error) throw new Error(res.error.message);
    const page = res.data || [];
    allObjects.push(...page);
    if (page.length < pageSize) break;
    offset += pageSize;
  }

  log(`Found ${allObjects.length} object(s) in source bucket "${SOURCE_BUCKET}".`);

  if (DRY_RUN) {
    for (const obj of allObjects) {
      log(`[dry-run] ${obj.name} (${(obj.metadata?.size / 1024).toFixed(1)} KB, ${obj.metadata?.mimetype})`);
    }
    console.log("\nDry run complete. No files were downloaded or uploaded.");
    return;
  }

  // 3. Download each object, re-upload to dest bucket, build mapping.
  const mapping = []; // { oldUrl, oldPath, newUrl, newPath, size, ok, error }
  for (const obj of allObjects) {
    const oldPath = obj.name; // e.g. "covers/filename.jpg" or "filename.jpg"
    const oldUrl = `https://${oldHost}/storage/v1/object/public/${SOURCE_BUCKET}/${oldPath}`;
    const localFile = join(TEMP_DIR, oldPath.replace(/\//g, "__"));

    let result = {
      oldUrl,
      oldPath,
      newUrl: null,
      newPath: null,
      size: Number(obj.metadata?.size || 0),
      ok: false,
      error: null,
    };

    try {
      // Download from source.
      const down = await withRetry(
        () => source.storage.from(SOURCE_BUCKET).download(oldPath),
        `download ${oldPath}`
      );
      if (down.error) throw new Error(down.error.message);
      const body = down.data;
      const arrayBuffer = await (typeof body.arrayBuffer === "function"
        ? body.arrayBuffer()
        : body.buffer);
      const bytes = Buffer.from(arrayBuffer);

      // Ensure local backup.
      mkdirSync(dirname(localFile), { recursive: true });
      require("node:fs").writeFileSync(localFile, bytes);

      // Build destination path: preserve original filename under article-images.
      const destPath = oldPath; // keep same logical path in dest bucket

      // Upload to destination bucket.
      const up = await withRetry(
        () =>
          dest.storage.from(DEST_BUCKET).upload(destPath, bytes, {
            contentType: obj.metadata?.mimetype || undefined,
            cacheControl: "31536000",
            upsert: true,
          }),
        `upload ${destPath}`
      );
      if (up.error) throw new Error(up.error.message);

      const pub = dest.storage.from(DEST_BUCKET).getPublicUrl(destPath);
      result.newUrl = pub.data.publicUrl;
      result.newPath = destPath;
      result.ok = true;

      log(`RECOVERED ${oldPath} -> ${result.newUrl}`);
    } catch (err) {
      result.error = err.message;
      log(`FAILED ${oldPath}: ${err.message}`);
    }

    mapping.push(result);
  }

  // 4. Optionally update DB image_url references.
  if (UPDATE_DB) {
    const okByOldPath = {};
    for (const m of mapping) {
      if (m.ok && m.newPath) okByOldPath[m.oldPath] = m.newUrl;
    }

    // Fetch articles referencing the old host, tracking the source table.
    const like = oldHost ? `%${oldHost}%` : null;
    const rows = []; // { id, title, image_url, table }
    if (like) {
      let res = await dest.from("top_nk_articles").select("id, title, image_url").like("image_url", like);
      if (res.error) throw new Error(res.error.message);
      for (const r of res.data || []) rows.push({ ...r, table: "top_nk_articles" });

      res = await dest.from("top_nk_rss_articles").select("id, title, image_url").like("image_url", like);
      if (res.error) throw new Error(res.error.message);
      for (const r of res.data || []) rows.push({ ...r, table: "top_nk_rss_articles" });
    }

    let updated = 0;
    let skipped = 0;
    for (const row of rows) {
      const oldPath = extractOldPath(row.image_url);
      const newUrl = oldPath && okByOldPath[oldPath];
      if (!newUrl) {
        skipped += 1;
        log(`SKIP DB UPDATE id=${row.id} (${row.table}) no recovered replacement for ${row.image_url}`);
        continue;
      }
      const res = await dest.from(row.table).update({ image_url: newUrl }).eq("id", row.id);
      if (res.error) {
        log(`DB UPDATE FAILED id=${row.id} (${row.table}): ${res.error.message}`);
      } else {
        updated += 1;
        log(`DB UPDATED id=${row.id} (${row.table}): ${row.image_url} -> ${newUrl}`);
      }
    }
    log(`DB updates: ${updated} updated, ${skipped} skipped (no replacement).`);
  }

  // 5. Write mapping CSV.
  const csvPath = join(TEMP_DIR, "recovery-mapping.csv");
  const lines = ["old_url,old_path,new_url,new_path,size_bytes,ok,error"];
  for (const m of mapping) {
    lines.push(
      [
        JSON.stringify(m.oldUrl),
        JSON.stringify(m.oldPath),
        JSON.stringify(m.newUrl),
        JSON.stringify(m.newPath),
        m.size,
        m.ok,
        JSON.stringify(m.error || ""),
      ].join(",")
    );
  }
  require("node:fs").writeFileSync(csvPath, lines.join("\n") + "\n");
  log(`Mapping written to ${csvPath}`);

  const recovered = mapping.filter((m) => m.ok).length;
  const failed = mapping.filter((m) => !m.ok).length;
  log(
    `Recovery complete: ${recovered} recovered, ${failed} failed, ${allObjects.length} total.`
  );
}

main().catch((err) => {
  console.error("FATAL:", err.message);
  process.exit(1);
});
