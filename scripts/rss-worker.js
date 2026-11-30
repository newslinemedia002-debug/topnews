// Standalone wire-feed worker, kept outside the Next.js server.
// Usage: npm run rss:worker
import "./load-env.js";
import cron from "node-cron";
import { ingestAll } from "../lib/ingest.js";

const FETCH_CRON = process.env.RSS_FETCH_CRON || "*/20 * * * *";

async function runIngest() {
  try {
    const summary = await ingestAll();
    console.log(
      `[rss] ${summary.items} item(s) from ${summary.sources} feed(s), ${summary.failed} failed`
    );
  } catch (err) {
    console.error("[rss] ingest error:", err.message);
  }
}

if (!cron.validate(FETCH_CRON)) {
  console.error(`[rss] invalid RSS_FETCH_CRON: ${FETCH_CRON}`);
  process.exit(1);
}

console.log(`[rss] worker started, schedule "${FETCH_CRON}"`);
// Stored headlines are never purged: an indexed or shared wire URL has to keep
// working after the publisher drops the story from its feed.
runIngest();

cron.schedule(FETCH_CRON, runIngest);
