function getMapProvider(){try{return localStorage.getItem("baget-map-provider")||"osm"}catch{return "osm"}}
const form=document.querySelector("#search-form"),input=document.querySelector("#query"),status=document.querySelector("#status"),results=document.querySelector("#results"),tabs=document.querySelector("#search-tabs");
let currentQuery="",lastResults=[];
function safeUrl(value){try{const u=new URL(value);return ["http:","https:"].includes(u.protocol)?u.href:null}catch{return null}}
function render(items){results.replaceChildren();if(!items.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="Ничего не найдено. Попробуйте изменить запрос.";results.append(empty);return}for(const item of items){const url=safeUrl(item.url);if(!url)continue;const article=document.createElement("article");article.className="result";const source=document.createElement("div");source.className="result-source"+(item.source==="DuckDuckGo"?" duck":"");source.textContent=item.source;const heading=document.createElement("h2"),link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=item.title;heading.append(link);const address=document.createElement("div");address.className="result-url";address.textContent=url;const snippet=document.createElement("p");snippet.textContent=item.snippet||"";article.append(source,heading,address,snippet);results.append(article)}}
async function showMode(mode){
 tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));results.replaceChildren();
 if(!currentQuery){status.textContent="Введите запрос, чтобы начать поиск.";return}
 if(mode==="search"){render(lastResults);return}
 if(mode==="videos"||mode==="products"){
  status.textContent=mode==="videos"?"Ищем видео…":"Ищем товары…";
  try{const suffix=mode==="videos"?" videos":" products";const response=await fetch("/api/search?q="+encodeURIComponent(currentQuery+suffix)),data=await response.json();if(!response.ok)throw new Error(data.error||"Ошибка поиска");render(data.results||[]);status.textContent=(mode==="videos"?"Видео":"Товары")+" · результаты веб-поиска";}catch(error){status.textContent=error.message||"Ошибка поиска"}return;
 }
 if(mode==="maps"){
  let provider="osm";try{provider=localStorage.getItem("baget-map-provider")||"osm"}catch(error){}
  if(provider==="google"||provider==="yandex"){
   const card=document.createElement("div");card.className="map-card";const caption=document.createElement("div");caption.className="map-caption";
   const name=provider==="google"?"Google Картах":"Яндекс Картах";caption.textContent="Открыть запрос «"+currentQuery+"» в ";
   const link=document.createElement("a");link.href=provider==="google"?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(currentQuery):"https://yandex.ru/maps/?text="+encodeURIComponent(currentQuery);link.target="_blank";link.rel="noopener noreferrer";link.textContent=name;caption.append(link);card.append(caption);results.append(card);status.textContent="Поиск откроется на сайте "+name;return;
  }
 }
 status.textContent=mode==="images"?"Ищем изображения…":"Ищем место на карте…";
 try{
  const response=await fetch("/api/"+mode+"?q="+encodeURIComponent(currentQuery)),data=await response.json();
  if(!response.ok)throw new Error(data.error||"Сервис временно недоступен");
  if(mode==="images"){
   if(!data.results.length){status.textContent="Изображения не найдены.";return}
   const grid=document.createElement("div");grid.className="image-grid";
   data.results.forEach(item=>{const a=document.createElement("a");a.className="image-card";a.href=item.page;a.target="_blank";a.rel="noopener noreferrer";const img=document.createElement("img");img.src=item.thumb;img.alt=item.title;img.loading="lazy";const label=document.createElement("span");label.textContent=item.title;a.append(img,label);grid.append(a)});
   results.append(grid);status.textContent="Картинки · Wikimedia Commons";
  }else{
   const p=data.result;if(!p){status.textContent="Место не найдено. Попробуйте уточнить запрос.";return}
   const lat=Number(p.lat),lon=Number(p.lon),d=.025,bbox=[lon-d,lat-d,lon+d,lat+d].join("%2C"),card=document.createElement("div");card.className="map-card";
   const provider=getMapProvider(),query=encodeURIComponent(p.name);let frameUrl="",openUrl="",providerName="";
   if(provider==="yandex"){providerName="Яндекс Карты";frameUrl="https://yandex.ru/map-widget/v1/?mode=search&text="+query+"&z=12";openUrl="https://yandex.ru/maps/?text="+query}
   else if(provider==="google"){providerName="Google Maps";frameUrl="https://maps.google.com/maps?q="+query+"&output=embed";openUrl="https://www.google.com/maps/search/?api=1&query="+query}
   else{providerName="OpenStreetMap";frameUrl="https://www.openstreetmap.org/export/embed.html?bbox="+bbox+"&layer=mapnik&marker="+encodeURIComponent(lat+","+lon);openUrl="https://www.openstreetmap.org/?mlat="+lat+"&mlon="+lon+"#map=15/"+lat+"/"+lon}
   const frame=document.createElement("iframe");frame.title=providerName+": "+p.name;frame.loading="lazy";frame.referrerPolicy="no-referrer";frame.src=frameUrl;
   const caption=document.createElement("div");caption.className="map-caption";caption.textContent=p.name+" · "+providerName+" · ";const link=document.createElement("a");link.href=openUrl;link.target="_blank";link.rel="noopener noreferrer";link.textContent="Открыть большую карту";caption.append(link);card.append(frame,caption);results.append(card);status.textContent="Карта · "+providerName;
  }
 }catch(error){status.textContent=error.message||"Ошибка поиска"}
}
tabs.addEventListener("click",event=>{const b=event.target.closest("button[data-mode]");if(b)showMode(b.dataset.mode)});
form.addEventListener("submit",async event=>{event.preventDefault();const q=input.value.trim();if(!q)return;currentQuery=q;showMode("search");status.textContent="Ищем в BAGET Web и DuckDuckGo…";try{const response=await fetch("/api/search?q="+encodeURIComponent(q),{headers:{"Accept":"application/json"}}),data=await response.json();if(!response.ok)throw new Error(data.error||"Ошибка поиска");lastResults=data.results||[];render(lastResults);const c=data.counts||{baget:0,duckduckgo:0};status.textContent="Результаты: "+(c.baget+c.duckduckgo)+" · BAGET Web: "+c.baget+" · DuckDuckGo: "+c.duckduckgo;if(data.providerError)status.textContent+=" · "+data.providerError}catch(error){status.textContent=error.message||"Не удалось выполнить поиск."}});

const customizeButton=document.querySelector("#logo-customize"),styleName=document.querySelector("#logo-style-name");
if(customizeButton&&styleName){
  const logoStyles=[["classic","классика"],["gradient","градиент"],["sunset","закат"],["mono","монохром"],["neon","неон"],["retro","ретро"],["ocean","океан"],["candy","конфетти"],["forest","лес"]];
  function applyLogoStyle(style,announce){
    document.body.classList.remove(...logoStyles.slice(1).map(item=>"logo-"+item[0]));
    if(style!=="classic")document.body.classList.add("logo-"+style);
    const selected=logoStyles.find(item=>item[0]===style)||logoStyles[0];
    styleName.textContent="Оформление: "+selected[1];
    try{localStorage.setItem("baget-logo-style",selected[0])}catch(error){}
    if(announce)customizeButton.textContent="✦ Ещё вариант";
  }
  let saved="classic";try{saved=localStorage.getItem("baget-logo-style")||"classic"}catch(error){}
  applyLogoStyle(saved,false);
  customizeButton.addEventListener("click",()=>{
    const choices=logoStyles.filter(item=>item[0]!==document.body.classList.value.split(" ").find(name=>name.startsWith("logo-"))?.slice(5));
    const next=choices[Math.floor(Math.random()*choices.length)]||logoStyles[0];
    applyLogoStyle(next[0],true);
  });
}
