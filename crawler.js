import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT=path.dirname(fileURLToPath(import.meta.url));
const INDEX=path.join(ROOT,"data","index.json");
const SEEDS=path.join(ROOT,"data","seeds.json");
const USER_AGENT="BAGETSearchBot/0.1 (+https://search.bagetproject.space/about.html)";
const MAX_PAGES=Math.min(100,Math.max(1,Number(process.env.CRAWL_MAX_PAGES||30)));
const DELAY=Math.max(1000,Number(process.env.CRAWL_DELAY_MS||1200));
const TIMEOUT=9000;
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const clean=s=>String(s||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&#x27;/g,"'").replace(/\s+/g," ").trim();
function validPublicUrl(raw,base){try{const u=new URL(raw,base);if(!["http:","https:"].includes(u.protocol)||u.username||u.password)return null;if(/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/i.test(u.hostname))return null;u.hash="";return u.href}catch{return null}}
async function getRobots(origin){try{const r=await fetch(new URL("/robots.txt",origin),{headers:{"User-Agent":USER_AGENT},signal:AbortSignal.timeout(TIMEOUT)});if(!r.ok)return "";return (await r.text()).slice(0,100000)}catch{return ""}}
function allowedByRobots(robots,url){let active=false;for(const line of robots.split(/\r?\n/)){const [key,...rest]=line.split(":");if(!key)continue;const k=key.trim().toLowerCase(),v=rest.join(":").trim();if(k==="user-agent")active=v==="*"||v.toLowerCase().includes("bagetsearchbot");if(active&&k==="disallow"&&v&&new URL(url).pathname.startsWith(v))return false}return true}
function extract(html,url){const title=clean((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]);const descTag=html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["'][^>]*>/i)||html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["'][^>]*>/i);const description=clean(descTag?.[1]||html).slice(0,420);const links=[];for(const m of html.matchAll(/<a[^>]+href=["']([^"'#]+)["'][^>]*>/gi)){const next=validPublicUrl(m[1],url);if(next)links.push(next)}return{title:title||new URL(url).hostname,description,url,links}}
const seeds=JSON.parse(await fs.readFile(SEEDS,"utf8"));
const allowedHosts=new Set(seeds.map(s=>new URL(s).hostname));
const queue=[...seeds],visited=new Set(),pages=new Map();
const robotsCache=new Map();
while(queue.length&&visited.size<MAX_PAGES){const url=queue.shift();if(visited.has(url))continue;visited.add(url);const u=new URL(url);if(!allowedHosts.has(u.hostname))continue;
 let robots=robotsCache.get(u.origin);if(robots===undefined){robots=await getRobots(u.origin);robotsCache.set(u.origin,robots)}
 if(!allowedByRobots(robots,url)){console.log("robots disallow:",url);continue}
 try{const response=await fetch(url,{headers:{"User-Agent":USER_AGENT,"Accept":"text/html"},redirect:"error",signal:AbortSignal.timeout(TIMEOUT)});if(!response.ok||!response.headers.get("content-type")?.includes("text/html"))continue;const html=(await response.text()).slice(0,1500000);const page=extract(html,response.url);if(page.title)pages.set(response.url,{title:page.title,url:response.url,description:page.description});for(const link of page.links){const next=new URL(link);if(allowedHosts.has(next.hostname)&&!visited.has(link)&&queue.length<MAX_PAGES*4)queue.push(link)}console.log("indexed",response.url)}catch(error){console.log("skip",url,error.message)}await sleep(DELAY)}
let old=[];try{old=JSON.parse(await fs.readFile(INDEX,"utf8"))}catch{}
const merged=new Map(old.map(p=>[p.url,p]));for(const p of pages.values())merged.set(p.url,p);
await fs.writeFile(INDEX,JSON.stringify([...merged.values()],null,2)+"\n");\nawait fs.mkdir(path.join(ROOT,"public"),{recursive:true});\nawait fs.writeFile(path.join(ROOT,"public","search-index.json"),JSON.stringify([...merged.values()])+"\\n");
console.log("Crawl complete. Visited:",visited.size,"new/updated:",pages.size,"total:",merged.size);
