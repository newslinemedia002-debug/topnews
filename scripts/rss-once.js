// One-off wire refresh: npm run rss:once
import "./load-env.js";
import { ingestAll } from "../lib/ingest.js";

try {
  const summary = await ingestAll();
  console.log(
    `[rss] ${summary.items} item(s) from ${summary.sources} feed(s), ${summary.failed} failed`
  );
  process.exit(summary.failed ? 1 : 0);
} catch (err) {
  console.error("[rss] ingest error:", err.message);
  process.exit(1);
}
