# Top News Kenya (TNK)

![Top News Kenya homepage](https://github.com/martin-m-kinoti/rss-website/blob/main/graphics/homepage.png)

Kenyan news portal built with the Next.js App Router. Articles live in Supabase;
the site renders stories server-side, staff work in the Newsroom and Administrator
consoles, and an automated wire feed (RSS ingest) pulls partner headlines.

## Project structure

```
app/                 Next.js routes
  layout.js          root layout, fonts and site metadata
  page.js            homepage (server data + client feed)
  article/[id]/[[...slug]]/page.js    server-rendered story page
  wire/[id]/[[...slug]]/page.js       syndicated wire excerpt page
  editor/page.js     /editor — gated newsroom
  administrator/page.js  /administrator — gated console
  api/               route handlers (auth, articles, admin, rss)
  sitemap.js         /sitemap.xml
  robots.js          /robots.txt
  feed.xml/route.js  /feed.xml
  news-sitemap.xml/route.js  /news-sitemap.xml
components/          React UI (homepage, article tools, newsroom, admin console)
lib/                 Supabase client, data queries, auth, RSS ingest, SEO helpers
public/              static assets served from /
scripts/             standalone RSS worker and admin bootstrap
supabase/            schema.sql — idempotent DDL for all tables
graphics/            README images
```

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in Supabase + JWT values
npm run dev                  # http://localhost:3000
```

The RSS worker is a separate process (Next.js does not keep a cron loop):

```bash
npm run rss:worker   # ingest every RSS_FETCH_CRON minutes (nothing is ever purged)
npm run rss:once     # one manual refresh
```

Production:

```bash
npm run build
npm start
```

## Roles

| Role | Can do |
| --- | --- |
| `user` | Read the site, sign up and sign in |
| `editor` | Everything a reader can, plus write, publish/unpublish and delete their own articles |
| `administrator` | Full user management, wire feeds, and edit/delete of any article |

Editors work at `/editor`, administrators at `/administrator`. Both sign in through the same
form as readers; the server resolves the role and the consoles guard themselves.

Create the first administrator:

```bash
npm run create-admin -- owner@topnewskenya.co.ke "YourStrongPass123" "Owner Name"
```

## Story pages & SEO

Stories are read on their own URLs. Each page is rendered server-side with its
title, description, canonical, Open Graph tags and `NewsArticle` structured data:

| URL | What it is | Indexed |
| --- | --- | --- |
| `/article/:id/:slug` | TNK's own article | yes |
| `/wire/:id/:slug` | Partner headline and excerpt, attributed and linking out | yes |

A wrong or missing slug answers a permanent redirect to the canonical URL. Crawler files:

- `/sitemap.xml` — homepage, sections, the standing pages, every published article and the whole stored wire archive
- `/news-sitemap.xml` — articles from the last 48 hours
- `/feed.xml` — the site's own RSS feed
- `/robots.txt` — keeps the consoles and `/api/` out of the index, and names the AI crawlers that are welcome
- `/llms.txt` — a plain-text map of the newsroom for AI answer engines

On-beat wire pages (stories about Kenya or East Africa, or carried by a regional
publisher) are indexable and submitted to `sitemap.xml` with TNK's own articles.
Off-beat foreign reprints stay live, permanent and crawlable but `noindex`: an
index swollen with BBC and Al Jazeera copies is what gets a young news site
classified as a syndication farm and dropped. `/news-sitemap.xml` stays limited
to TNK's own reporting, because Google News expects original work from the
publisher it credits.
The canonical host is `https://www.topnewskenya.co.ke`, the host that actually serves the site
(the apex `topnewskenya.co.ke` answers a 308 redirect to it). `SITE_URL` can point at either
host — both are treated as the same site — or at a different host entirely.

## Configuration

`.env.local` (git-ignored; never commit real values):

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key, bypasses RLS |
| `SUPABASE_ANON_KEY` | Public key (reserved for per-user clients) |
| `JWT_SECRET` | Signs the `mln_session` cookie |
| `SITE_URL` | Canonical host used in canonicals, sitemaps and the feed |
| `RSS_FETCH_CRON` | Ingest schedule, default `*/20 * * * *` |
| `RSS_MAX_ITEMS_PER_SOURCE` | Newest items stored per feed per poll, default `25` |
| `RSS_MAX_ITEM_AGE_DAYS` | How far back a poll may reach, default `14` |

## Database

Run `supabase/schema.sql` in the Supabase SQL Editor. It creates `articles`, `admins`, `users`,
`rss_sources` and `rss_articles`, and upgrades older databases in place (`admins.role`,
`articles.created_by`, `articles.published`). Wire headlines are deduped per feed on
`(source_id, guid)`.

## Wire feed

`lib/ingest.js` polls every active `rss_sources` row on a schedule (and on demand from
the Administrator Console) and stores short excerpts. The homepage renders them under
**From the Wire**; clicking a headline opens it on the site with the feed image, title, author,
date and excerpt, then the attribution line links readers to the publishing site. Add only feeds
whose publisher you are licensed to carry.

Stored headlines are permanent. Nothing deletes them when they leave the publisher's feed or
grow old, and removing a feed only pauses it: its headlines stay in the database and their
`/wire/:id/:slug` pages keep answering, so a URL that a search engine has already crawled never
turns into a 404. The trade-off is that the wire table only grows — budget for that in Supabase,
and prune deliberately (with redirects or 410s) if you ever must.
