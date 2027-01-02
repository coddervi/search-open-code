"use strict";
(()=>{
const $=s=>document.querySelector(s),form=$("#search-form"),resultForm=$("#results-form"),input=$("#query"),resultInput=$("#results-query");
let mode="search",activeQuery="";
const api="https://baget-search-api.bagetproject.workers.dev/api/search";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function showResults(q){
 activeQuery=q.trim();if(!activeQuery)return;
 $("#home").hidden=true;$("#search-page").hidden=false;
 resultInput.value=activeQuery;history.replaceState(null,"","?q="+encodeURIComponent(activeQuery));
 runSearch(activeQuery);
}
async function runSearch(q){
 const status=$("#status"),out=$("#results");status.textContent="Ищем в Яндексе…";out.innerHTML="";
 try{
  const response=await fetch(api+"?q="+encodeURIComponent(q),{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error(response.status===404?"Сервер поиска ещё не подключён.":"Яндекс временно недоступен.");
  const data=await response.json();
  if(!Array.isArray(data.results))throw new Error(data.error||"Некорректный ответ поискового сервера.");
  if(!data.results.length){status.textContent="По запросу ничего не найдено.";return;}
  status.textContent=(data.source==="BAGET + Yandex"?"BAGET + Яндекс":data.source==="BAGET"?"BAGET Web":"Результаты Яндекса")+" · "+data.results.length;
  out.innerHTML=data.results.map(r=>'<article class="result-card"><div class="breadcrumb">'+esc(r.domain||"")+'</div><h2><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.title)+'</a></h2><a class="result-url" href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+esc(r.url)+'</a><p class="snippet">'+esc(r.snippet||"")+'</p></article>').join("");
 }catch(e){status.textContent="Не удалось выполнить поиск";out.innerHTML='<div class="empty"><strong>'+esc(e.message)+'</strong><p>Проверь подключение поискового API. Запрос не будет перенаправлен на чужой сайт.</p></div>';}
}
form.addEventListener("submit",e=>{e.preventDefault();showResults(input.value)});
resultForm.addEventListener("submit",e=>{e.preventDefault();showResults(resultInput.value)});
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x.dataset.mode===mode));if(mode!=="search"){$("#status").textContent="Пока доступен веб-поиск Яндекса.";return;}if(activeQuery)runSearch(activeQuery)}));
const q=new URLSearchParams(location.search).get("q");if(q){input.value=q;showResults(q)}
})();