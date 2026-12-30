const form=document.querySelector("#search-form"),input=document.querySelector("#query"),status=document.querySelector("#status"),results=document.querySelector("#results");
function safeUrl(value){try{const u=new URL(value);return ["http:","https:"].includes(u.protocol)?u.href:null}catch{return null}}
function render(items){results.replaceChildren();if(!items.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="Ничего не найдено. Попробуйте изменить запрос.";results.append(empty);return}for(const item of items){const url=safeUrl(item.url);if(!url)continue;const article=document.createElement("article");article.className="result";const source=document.createElement("div");source.className="result-source"+(item.source==="DuckDuckGo"?" duck":"");source.textContent=item.source;const heading=document.createElement("h2"),link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=item.title;heading.append(link);const address=document.createElement("div");address.className="result-url";address.textContent=url;const snippet=document.createElement("p");snippet.textContent=item.snippet||"";article.append(source,heading,address,snippet);results.append(article)}}
form.addEventListener("submit",async event=>{event.preventDefault();const q=input.value.trim();if(!q)return;status.textContent="Ищем в BAGET Web и DuckDuckGo…";results.replaceChildren();try{const response=await fetch("/api/search?q="+encodeURIComponent(q),{headers:{"Accept":"application/json"}}),data=await response.json();if(!response.ok)throw new Error(data.error||"Ошибка поиска");render(data.results||[]);const c=data.counts||{baget:0,duckduckgo:0};status.textContent="Результаты: "+(c.baget+c.duckduckgo)+" · BAGET Web: "+c.baget+" · DuckDuckGo: "+c.duckduckgo;if(data.providerError)status.textContent+=" · "+data.providerError}catch(error){status.textContent=error.message||"Не удалось выполнить поиск."}});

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
