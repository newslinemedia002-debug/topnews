import { absoluteUrl } from "@/lib/site";

// Answer engines are welcome to read and cite the newsroom: being crawlable is
// what lets ChatGPT, Gemini, Copilot and Perplexity quote a story with a link.
// Only the consoles and the API stay off-limits.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "CCBot"
];

const DISALLOW = ["/api/", "/admin", "/editor", "/administrator"];

export default function robots() {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      ...AI_CRAWLERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: DISALLOW
      }))
    ],
    sitemap: [absoluteUrl("/sitemap.xml"), absoluteUrl("/news-sitemap.xml")],
    host: absoluteUrl("/")
  };
}
