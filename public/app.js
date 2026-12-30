"use strict";
(function(){
  const form=document.querySelector("#search-form");
  const input=document.querySelector("#query");
  const status=document.querySelector("#status");
  const results=document.querySelector("#results");
  const tabs=document.querySelector("#search-tabs");
  let currentQuery="",index=[],activeMode="search";
  const $=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el};
  function safeUrl(value){try{const u=new URL(value);return ["http:","https:"].includes(u.protocol)?u.href:null}catch(e){return null}}
  function getMapProvider(){try{return localStorage.getItem("baget-map-provider")||"osm"}catch(e){return "osm"}}
  function searchLocal(q){
    const terms=q.toLocaleLowerCase("ru").split(/\s+/).filter(Boolean);
    if(!terms.length)return [];
    return index.map(item=>{
      const title=(item.title||"").toLocaleLowerCase("ru"),url=(item.url||"").toLocaleLowerCase("ru"),desc=(item.description||"").toLocaleLowerCase("ru"),hay=title+" "+url+" "+desc;
      let score=0;for(const term of terms){if(title.includes(term))score+=8;if(url.includes(term))score+=4;if(desc.includes(term))score+=2}
      return {item,score,matched:terms.every(t=>hay.includes(t))};
    }).filter(x=>x.matched&&x.score>0).sort((a,b)=>b.score-a.score).slice(0,30).map(x=>x.item);
  }
  function render(items,label){
    results.replaceChildren();
    if(!items.length){results.append($("div","empty","По запросу пока нет страниц в индексе BAGET. Попробуйте другое слово или повторите поиск позже — база пополняется автоматически."));return}
    items.forEach(item=>{
      const url=safeUrl(item.url);if(!url)return;
      const article=$("article","result"),source=$("div","result-source",label||"BAGET Web");
      const heading=$("h2"),link=$("a","",item.title||url);link.href=url;link.target="_blank";link.rel="noopener noreferrer";heading.append(link);
      const address=$("div","result-url",url),snippet=$("p","",item.description||"");
      article.append(source,heading,address,snippet);results.append(article);
    });
  }
  function setActive(mode){activeMode=mode;tabs.querySelectorAll("button").forEach(b=>b.classList.toggle("active",b.dataset.mode===mode));}
  function showHome(){
    status.textContent=index.length?"В собственной базе BAGET Web сейчас "+index.length+" страниц.":"Загружаем индекс BAGET Web…";
    results.replaceChildren();
    if(index.length){
      const heading=$("h2","home-section-title","Популярные страницы в индексе");
      const list=$("div","home-results");
      index.slice(0,5).forEach(item=>{const url=safeUrl(item.url);if(!url)return;const a=$("a","home-result",item.title||url);a.href=url;a.target="_blank";a.rel="noopener noreferrer";const small=$("small","",url);a.append(small);list.append(a)});
      results.append(heading,list);
    }
  }
  function runSearch(mode){
    setActive(mode);
    if(!currentQuery){status.textContent="Введите запрос, чтобы начать поиск.";results.replaceChildren();input.focus();return}
    if(mode==="maps"){
      const q=encodeURIComponent(currentQuery),provider=getMapProvider();
      let url="https://www.openstreetmap.org/search?query="+q,name="OpenStreetMap";
      if(provider==="google"){url="https://www.google.com/maps/search/?api=1&query="+q;name="Google Maps"}
      if(provider==="yandex"){url="https://yandex.ru/maps/?text="+q;name="Яндекс Карты"}
      results.replaceChildren();const a=$("a","external-search-link","Открыть "+name+" ↗");a.href=url;a.target="_blank";a.rel="noopener noreferrer";results.append(a);
      status.textContent="Запрос будет открыт в выбранном картографическом сервисе.";return;
    }
    if(mode==="images"){
      loadImages(currentQuery);return;
    }
    const found=searchLocal(currentQuery);
    const labels={search:"BAGET Web",videos:"Видео · страницы BAGET Web",products:"Товары · страницы BAGET Web"};
    render(found,labels[mode]||"BAGET Web");
    status.textContent="Найдено в собственной базе BAGET: "+found.length+" · раздел: "+({search:"Поиск",videos:"Видео",products:"Товары"}[mode]||"Поиск");
  }
  async function loadImages(q){
    results.replaceChildren();status.textContent="Ищем изображения в Wikimedia Commons…";
    try{
      const api="https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch="+encodeURIComponent(q)+"&gsrnamespace=6&gsrlimit=18&prop=imageinfo&iiprop=url&iiurlwidth=640&format=json&origin=*";
      const response=await fetch(api);if(!response.ok)throw new Error("network");
      const data=await response.json(),items=Object.values(data.query?.pages||{}).filter(p=>p.imageinfo&&p.imageinfo[0]);
      if(!items.length){status.textContent="Изображения не найдены.";return}
      const grid=$("div","image-grid");
      items.forEach(p=>{const info=p.imageinfo[0],a=$("a","image-card");a.href="https://commons.wikimedia.org/wiki/"+encodeURIComponent(p.title.replace(/ /g,"_"));a.target="_blank";a.rel="noopener noreferrer";const img=$("img");img.src=info.thumburl||info.url;img.alt=p.title;img.loading="lazy";const caption=$("span","",p.title.replace(/^File:/,"").replace(/_/g," "));a.append(img,caption);grid.append(a)});
      results.append(grid);status.textContent="Изображения · Wikimedia Commons";
    }catch(e){status.textContent="Не удалось загрузить изображения. Проверьте подключение и попробуйте ещё раз."}
  }
  tabs.addEventListener("click",event=>{const b=event.target.closest("button[data-mode]");if(b)runSearch(b.dataset.mode)});
  form.addEventListener("submit",event=>{event.preventDefault();currentQuery=input.value.trim();runSearch("search")});
  fetch("./search-index.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw new Error("index");return r.json()}).then(data=>{index=Array.isArray(data)?data.filter(x=>x&&safeUrl(x.url)):[];if(!currentQuery)showHome()}).catch(()=>{status.textContent="Не удалось загрузить индекс BAGET. Обновите страницу позже."});
  const customizeButton=document.querySelector("#logo-customize"),styleName=document.querySelector("#logo-style-name");
  if(customizeButton&&styleName){
    const styles=[["classic","классика"],["gradient","градиент"],["sunset","закат"],["mono","монохром"],["neon","неон"],["retro","ретро"],["ocean","океан"],["candy","конфетти"],["forest","лес"]];
    function apply(style){document.body.classList.remove(...styles.slice(1).map(x=>"logo-"+x[0]));if(style!=="classic")document.body.classList.add("logo-"+style);styleName.textContent="Оформление: "+(styles.find(x=>x[0]===style)||styles[0])[1];try{localStorage.setItem("baget-logo-style",style)}catch(e){}}
    let saved="classic";try{saved=localStorage.getItem("baget-logo-style")||"classic"}catch(e){}apply(saved);
    customizeButton.addEventListener("click",()=>{const options=styles.filter(x=>x[0]!==saved);saved=options[Math.floor(Math.random()*options.length)][0];apply(saved);customizeButton.textContent="✦ Ещё вариант"});
  }
  showHome();
})();