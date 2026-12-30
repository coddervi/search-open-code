import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const INDEX = path.join(ROOT, "data", "index.json");
const SEEDS = path.join(ROOT, "data", "seeds.json");
const USER_AGENT = "BAGETSearchBot/0.2 (+https://search.bagetproject.space/about.html)";
const MAX_PAGES = Math.min(12000, Math.max(10, Number(process.env.CRAWL_MAX_PAGES || 12000)));
const MAX_PER_HOST = Math.max(5, Number(process.env.CRAWL_MAX_PER_HOST || 35));
const DELAY = Math.max(1000, Number(process.env.CRAWL_DELAY_MS || 1200));
const TIMEOUT = 10000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clean = s => String(s || "")
  .replace(/<script[\s\S]*?<\/script>/gi, " ")
  .replace(/<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
  .replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, " ").trim();

function normalizeUrl(raw, base) {
  try {
    const u = new URL(raw, base);
    if (!["http:", "https:"].includes(u.protocol) || u.username || u.password) return null;
    const host = u.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".localhost") ||
        /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return null;
    if (/\.(pdf|zip|rar|7z|jpg|jpeg|png|gif|webp|svg|mp4|mp3|exe|dmg|iso|css|js|xml|json)(?:$|\?)/i.test(u.pathname)) return null;
    u.hash = "";
    u.hostname = host;
    if (u.pathname.length > 180) return null;
    if (u.search.length > 120) u.search = "";
    return u.href;
  } catch { return null; }
}

async function getRobots(origin) {
  try {
    const r = await fetch(new URL("/robots.txt", origin), {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (r.status === 404) return "";
    if (!r.ok) return "DISALLOW_ALL";
    return (await r.text()).slice(0, 100000);
  } catch { return "DISALLOW_ALL"; }
}

function allowedByRobots(robots, url) {
  if (robots === "DISALLOW_ALL") return false;
  const pathName = new URL(url).pathname;
  let applies = false, rules = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (applies && rules.length) break;
      applies = value === "*" || value.toLowerCase() === "bagetsearchbot";
      rules = [];
    } else if (applies && (key === "allow" || key === "disallow") && value) {
      rules.push({ allow: key === "allow", value });
    }
  }
  let best = null;
  for (const rule of rules) {
    if (pathName.startsWith(rule.value) && (!best || rule.value.length > best.value.length ||
        (rule.value.length === best.value.length && rule.allow))) best = rule;
  }
  return !best || best.allow;
}

function extract(html, url) {
  const title = clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);
  const descriptionTag = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i) ||
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i);
  const description = clean(descriptionTag?.[1] || html).slice(0, 500);
  const links = [];
  for (const m of html.matchAll(/<a\b[^>]+href=["']([^"'<>]+)["'][^>]*>/gi)) {
    const next = normalizeUrl(m[1], url);
    if (next) links.push(next);
  }
  return { title: title || new URL(url).hostname, description, url, links };
}

const seeds = JSON.parse(await fs.readFile(SEEDS, "utf8"));
const queue = seeds.map(s => normalizeUrl(s)).filter(Boolean);
const queued = new Set(queue), visited = new Set(), pages = new Map();
const hostCounts = new Map(), robotsCache = new Map();

while (queue.length && visited.size < MAX_PAGES) {
  const url = queue.shift();
  if (visited.has(url)) continue;
  const parsed = new URL(url), host = parsed.hostname;
  if ((hostCounts.get(host) || 0) >= MAX_PER_HOST) continue;
  visited.add(url);
  let robots = robotsCache.get(parsed.origin);
  if (robots === undefined) {
    robots = await getRobots(parsed.origin);
    robotsCache.set(parsed.origin, robots);
  }
  if (!allowedByRobots(robots, url)) continue;

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml" },
      redirect: "follow",
      signal: AbortSignal.timeout(TIMEOUT)
    });
    if (!response.ok || !/text\/html|application\/xhtml\+xml/i.test(response.headers.get("content-type") || "")) continue;
    const finalUrl = normalizeUrl(response.url);
    if (!finalUrl) continue;
    const html = (await response.text()).slice(0, 1200000);
    const page = extract(html, finalUrl);
    if (!page.title) continue;
    pages.set(finalUrl, { title: page.title, url: finalUrl, description: page.description, indexedAt: new Date().toISOString() });
    hostCounts.set(host, (hostCounts.get(host) || 0) + 1);

    for (const link of page.links) {
      if (!queued.has(link) && !visited.has(link) && queue.length < MAX_PAGES * 8) {
        queued.add(link);
        queue.push(link);
      }
    }
    console.log("Indexed:", finalUrl);
  } catch (error) {
    console.log("Skipped:", url, error.message);
  }
  await sleep(DELAY);
}

let old = [];
try { old = JSON.parse(await fs.readFile(INDEX, "utf8")); } catch {}
const merged = new Map(old.map(p => [p.url, p]));
for (const page of pages.values()) merged.set(page.url, page);
const output = [...merged.values()];
await fs.mkdir(path.dirname(INDEX), { recursive: true });
await fs.writeFile(INDEX, JSON.stringify(output, null, 2) + "\n");
await fs.mkdir(path.join(ROOT, "public"), { recursive: true });
await fs.writeFile(path.join(ROOT, "public", "search-index.json"), JSON.stringify(output) + "\n");
console.log("Crawl complete. Visited:", visited.size, "indexed:", pages.size, "total:", output.length);
