# BAGET Search API (DuckDuckGo)

This Worker proxies DuckDuckGo's HTML search endpoint and returns a small JSON result list. The static GitHub Pages site calls `/api/search?q=...`, so the results render on BAGET Search and only result links open external websites.

## Deploy

1. In Cloudflare, create a Worker named `baget-search-api`.
2. Deploy this `worker.js` file (or run `npx wrangler deploy` from this folder after `wrangler login`).
3. Add a Worker route `search.bagetproject.space/api/*` to the zone for `bagetproject.space`. The domain must be proxied through Cloudflare for a route to work.
4. Keep GitHub Pages serving the rest of `search.bagetproject.space`.

The Worker is not hosted by GitHub Pages. Until the Worker route is deployed, the website will show a clear API-not-connected message.

## Notes

DuckDuckGo does not offer a public full-web-results JSON API. This Worker reads its HTML endpoint, which is unofficial and may be rate-limited or changed by DuckDuckGo. This is not a guaranteed production API.
