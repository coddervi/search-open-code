const form = document.querySelector("#search-form");
const input = document.querySelector("#query");
const status = document.querySelector("#status");
const results = document.querySelector("#results");

function safeUrl(value) {
  try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? url.href : null; }
  catch { return null; }
}
function render(items) {
  results.replaceChildren();
  if (!items.length) { results.innerHTML = '<div class="empty">Ничего не найдено. Попробуй изменить запрос.</div>'; return; }
  for (const item of items) {
    const url = safeUrl(item.url);
    if (!url) continue;
    const article = document.createElement("article");
    article.className = "result";
    const source = document.createElement("div");
    source.className = "result-source" + (item.source === "DuckDuckGo" ? " duck" : "");
    source.textContent = item.source;
    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.textContent = item.title;
    heading.append(link);
    const address = document.createElement("div"); address.className = "result-url"; address.textContent = url;
    const snippet = document.createElement("p"); snippet.textContent = item.snippet || "";
    article.append(source, heading, address, snippet); results.append(article);
  }
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  const q = input.value.trim();
  if (!q) return;
  status.textContent = "Ищем в BAGET Web и DuckDuckGo…";
  results.replaceChildren();
  try {
    const response = await fetch("/api/search?q=" + encodeURIComponent(q), { headers:{ "Accept":"application/json" } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Ошибка поиска");
    render(data.results || []);
    const counts = data.counts || {baget:0,duckduckgo:0};
    status.textContent = "Найдено: BAGET Web — " + counts.baget + ", DuckDuckGo — " + counts.duckduckgo + ".";
    if (data.providerError) status.textContent += " " + data.providerError;
  } catch (error) { status.textContent = error.message || "Не удалось выполнить поиск."; }
});
