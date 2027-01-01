// BAGET Search — Cloudflare Worker proxy for DuckDuckGo HTML results
// Deploy with: npx wrangler deploy
const ALLOWED_ORIGIN = "https://search.bagetproject.space";
function cors(origin){return {"Access-Control-Allow-Origin":origin===ALLOWED_ORIGIN?ALLOWED_ORIGIN:ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};}
function decodeUrl(raw){try{const u=new URL(raw,"https://duckduckgo.com");return u.searchParams.get("uddg")?decodeURIComponent(u.searchParams.get("uddg")):u.href;}catch{return raw;}}
function clean(s){return (s||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim();}
export default {
 async fetch(request){
  const origin=request.headers.get("Origin")||"";
  if(request.method==="OPTIONS")return new Response(null,{headers:cors(origin)});
  const url=new URL(request.url);
  if(url.pathname!=="/api/search")return new Response("Not found",{status:404});
  const q=(url.searchParams.get("q")||"").trim().slice(0,240);
  if(!q)return Response.json({results:[]},{headers:cors(origin)});
  try{
   const upstream=await fetch("https://html.duckduckgo.com/html/",{
    method:"POST",
    headers:{"Content-Type":"application/x-www-form-urlencoded","User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36","Accept":"text/html,application/xhtml+xml","Referer":"https://html.duckduckgo.com/"},
    body:new URLSearchParams({q,kl:"ru-ru",kp:"1"})
   });
   if(!upstream.ok)throw new Error("DuckDuckGo returned "+upstream.status);
   const html=await upstream.text();
   if(/anomaly-modal|bots use duckduckgo|select all squares/i.test(html))throw new Error("DuckDuckGo challenge");
   const results=[];
   const blocks=html.match(/<div[^>]*class="[^"]*result[^"]*"[^>]*>[\s\S]*?<\/div>\s*<\/div>/gi)||[];
   for(const block of blocks){
    const a=block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    if(!a)continue;
    const sn=block.match(/<a[^>]*class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>|<td[^>]*class="[^"]*result-snippet[^"]*"[^>]*>([\s\S]*?)<\/td>/i);
    const target=decodeUrl(a[1]);if(!/^https?:\/\//i.test(target))continue;
    let domain="";try{domain=new URL(target).hostname.replace(/^www\./,"");}catch{}
    results.push({title:clean(a[2]),url:target,domain,snippet:clean(sn?.[1]||sn?.[2]||"")});
    if(results.length>=20)break;
   }
   return Response.json({query:q,results},{headers:{...cors(origin),"Cache-Control":"public, max-age=60"}});
  }catch(e){return Response.json({error:"DuckDuckGo temporarily unavailable",details:String(e.message||e),results:[]},{status:502,headers:cors(origin)});}
 }
};