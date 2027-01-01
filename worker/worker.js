const ALLOWED_ORIGIN = "https://search.bagetproject.space";
function cors(){return {"Access-Control-Allow-Origin":ALLOWED_ORIGIN,"Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Vary":"Origin"};}
function clean(s){return (s||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\\s+/g," ").trim();}
function decodeUrl(raw){try{return new URL(raw,"https://yandex.com").href;}catch{return raw;}}
export default { async fetch(request) {
 const u=new URL(request.url);
 if(request.method==="OPTIONS")return new Response(null,{headers:cors()});
 if(u.pathname!=="/api/search")return new Response("Not found",{status:404,headers:cors()});
 const q=(u.searchParams.get("q")||"").trim().slice(0,240);
 if(!q)return Response.json({query:"",results:[]},{headers:cors()});
 try {
  const upstream=await fetch("https://yandex.com/search/?text="+encodeURIComponent(q),{headers:{"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36","Accept":"text/html,application/xhtml+xml","Accept-Language":"ru,en;q=0.8"}});
  if(!upstream.ok)throw new Error("Yandex HTTP "+upstream.status);
  const html=await upstream.text();
  if(/captcha|showcaptcha|smartcaptcha/i.test(html))throw new Error("Yandex CAPTCHA or bot protection");
  const blocks=[...html.matchAll(/<li[^>]*class="[^"]*serp-item[^"]*"[^>]*>[\s\S]*?<\/li>/gi)];
  const results=[];
  for(const m of blocks){
   const b=m[0];
   if(/data-fast-name="ad"|class="[^"]*Adv|Реклама|Рекламное объявление/i.test(b))continue;
   const a=b.match(/<a[^>]*href="(https?:[^"]+)"[^>]*class="[^"]*(?:OrganicTitle|Link_theme_outer)[^"]*"[^>]*>([\s\S]*?)<\/a>/i)||b.match(/<a[^>]*class="[^"]*(?:OrganicTitle|Link_theme_outer)[^"]*"[^>]*href="(https?:[^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
   if(!a)continue;
   const target=decodeUrl(a[1]);let domain="";
   try{domain=new URL(target).hostname.replace(/^www\./,"");}catch{}
   const snippetMatch=b.match(/class="[^"]*(?:OrganicTextContent|TextContainer|extended-text)[^"]*"[^>]*>([\s\S]*?)<\/(?:div|span)>/i);
   const title=clean(a[2]);if(!title||!/^https?:\/\//i.test(target))continue;
   results.push({title,url:target,domain,snippet:clean(snippetMatch?.[1]||"")});
   if(results.length>=20)break;
  }
  return Response.json({query:q,results},{headers:{...cors(),"Cache-Control":"public, max-age=60"}});
 }catch(e){return Response.json({error:"Yandex unavailable",details:String(e.message||e),results:[]},{status:502,headers:cors()});}
}};