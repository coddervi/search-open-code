const ALLOWED_ORIGIN = "https://search.bagetproject.space";
function cors(){return {"Access-Control-Allow-Origin":ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};}
function clean(s){return (s||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim();}
function decode(raw){try{const u=new URL(raw,"https://duckduckgo.com");const v=u.searchParams.get("uddg");return v?decodeURIComponent(v):u.href;}catch{return raw;}}
export default { async fetch(request) {
 const u=new URL(request.url);
 if(request.method==="OPTIONS")return new Response(null,{headers:cors()});
 if(u.pathname!=="/api/search")return new Response("Not found",{status:404});
 const q=(u.searchParams.get("q")||"").trim().slice(0,240);
 if(!q)return Response.json({results:[]},{headers:cors()});
 try {
  const upstream=await fetch("https://html.duckduckgo.com/html/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded","User-Agent":"Mozilla/5.0 (compatible; BAGETSearch/1.0)","Accept":"text/html"},body:new URLSearchParams({q,kl:"ru-ru"})});
  if(!upstream.ok)throw new Error("DuckDuckGo HTTP "+upstream.status);
  const html=await upstream.text();
  if(/anomaly-modal|select all squares/i.test(html))throw new Error("DuckDuckGo rate limit or bot challenge");
  const starts=[...html.matchAll(/<div[^>]+class="[^"]*\bresult\b[^"]*"[^>]*>/gi)];
  const results=[];
  for(let i=0;i<starts.length;i++){
   const block=html.slice(starts[i].index,starts[i+1]?.index??html.length);
   const a=block.match(/<a[^>]*class="[^"]*result__a[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
   if(!a)continue;
   const sn=block.match(/class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
   const target=decode(a[1]);if(!/^https?:\/\//i.test(target))continue;
   let domain="";try{domain=new URL(target).hostname.replace(/^www\./,"");}catch{}
   results.push({title:clean(a[2]),url:target,domain,snippet:clean(sn?.[1]||"")});
   if(results.length>=20)break;
  }
  return Response.json({query:q,results},{headers:{...cors(),"Cache-Control":"public, max-age=60"}});
 } catch(e) { return Response.json({error:"DuckDuckGo unavailable",details:String(e.message||e),results:[]},{status:502,headers:cors()}); }
}};