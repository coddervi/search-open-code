import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(ROOT, "public");
const INDEX_FILE = path.join(ROOT, "data", "index.json");
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";
const MAX_QUERY = 240;
const REQUEST_TIMEOUT = 8000;
const MIME = { ".html":"text/html; charset=utf-8", ".css":"text/css; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".svg":"image/svg+xml", ".json":"application/json; charset=utf-8", ".ico":"image/x-icon" };

const send = (res, status, data, type = "application/json; charset=utf-8") => {
  res.writeHead(status, { "Content-Type": type, "X-Content-Type-Options":"nosniff", "Referrer-Policy":"strict-origin-when-cross-origin", "X-Frame-Options":"DENY", "Cache-Control":"no-store" });
  res.end(type.startsWith("application/json") ? JSON.stringify(data) : data);
};

function normalizeText(value = "") {
  return String(value).toLocaleLowerCase("ru").replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

async function searchBaget(query) {
  let pages = [];
  try { pages = JSON.parse(await fs.readFile(INDEX_FILE, "utf8")); } catch { return []; }
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  return pages.map(page => {
    const title = normalizeText(page.title);
    const description = normalizeText(page.description);
    const url = normalizeText(page.url);
    const haystack = title + " " + description + " " + url;
    const score = terms.reduce((n, term) => n + (title.includes(term) ? 5 : 0) + (description.includes(term) ? 2 : 0) + (url.includes(term) ? 1 : 0), 0);
    return { title: page.title, url: page.url, snippet: page.description, source: "BAGET Web", score };
  }).filter(x => x.score > 0).sort((a,b) => b.score - a.score).slice(0, 10);
}

function decodeDuckLink(raw) {
  try {
    const u = new URL(raw, "https://duckduckgo.com");
    const redirected = u.searchParams.get("uddg");
    const target = redirected ? decodeURIComponent(redirected) : u.href;
    const parsed = new URL(target);
    return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : null;
  } catch { return null; }
}

function extractDuckResults(html) {
  const results = [];
  const blocks = html.split(/<div[^>]+class="[^"]*result[^"]*"[^>]*>/i).slice(1);
  for (const block of blocks) {
    const linkMatch = block.match(/<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const url = decodeDuckLink(linkMatch[1]);
    if (!url) continue;
    const title = linkMatch[2].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
    const snippetMatch = block.match(/<a[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i) || block.match(/<div[^>]+class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    const snippet = (snippetMatch?.[1] || "").replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim();
    if (title) results.push({ title, url, snippet, source: "DuckDuckGo" });
    if (results.length >= 10) break;
  }
  return results;
}

async function searchDuckDuckGo(query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  try {
    const url = "https://html.duckduckgo.com/html/?q=" + encodeURIComponent(query);
    const response = await fetch(url, { signal: controller.signal, headers: { "User-Agent":"BAGETSearch/0.1 (+https://search.bagetproject.space)", "Accept":"text/html" } });
    if (!response.ok) throw new Error("DuckDuckGo returned " + response.status);
    return extractDuckResults(await response.text());
  } finally { clearTimeout(timer); }
}

const server = http.createServer(async (req, res) => {
  try {
    const parsed = new URL(req.url, "http://" + (req.headers.host || "localhost"));
    if (parsed.pathname === "/api/health") return send(res, 200, { ok:true, service:"BAGET Search", version:"0.1.0" });
    if (parsed.pathname === "/api/search") {
      const q = (parsed.searchParams.get("q") || "").trim();
      if (!q) return send(res, 400, { error:"Введите поисковый запрос." });
      if (q.length > MAX_QUERY) return send(res, 400, { error:"Запрос слишком длинный." });
      const local = await searchBaget(q);
      let external = [];
      let providerError = null;
      try { external = await searchDuckDuckGo(q); } catch (error) { providerError = "DuckDuckGo временно недоступен."; }
      const results = [...local, ...external];
      return send(res, 200, { query:q, results, counts:{ baget:local.length, duckduckgo:external.length }, providerError, note:"BAGET Web и DuckDuckGo — независимые источники. Внешние результаты предоставляются DuckDuckGo." });
    }
    if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error:"Method not allowed" });
    let requested = decodeURIComponent(parsed.pathname === "/" ? "/index.html" : parsed.pathname);
    const file = path.resolve(PUBLIC, "." + requested);
    if (!file.startsWith(PUBLIC + path.sep) && file !== path.join(PUBLIC, "index.html")) return send(res, 403, "Forbidden", "text/plain; charset=utf-8");
    const body = await fs.readFile(file);
    const type = MIME[path.extname(file)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type":type, "X-Content-Type-Options":"nosniff", "Referrer-Policy":"strict-origin-when-cross-origin", "X-Frame-Options":"DENY" });
    return req.method === "HEAD" ? res.end() : res.end(body);
  } catch (error) {
    if (error.code === "ENOENT") return send(res, 404, "Not found", "text/plain; charset=utf-8");
    return send(res, 500, { error:"Внутренняя ошибка сервера." });
  }
});
server.listen(PORT, HOST, () => console.log("BAGET Search listening on " + HOST + ":" + PORT));
