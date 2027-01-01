"use strict";
(()=>{
const $=s=>document.querySelector(s),form=$("#search-form"),resultForm=$("#results-form"),input=$("#query"),resultInput=$("#results-query"),engineSelect=$("#engine");
let mode="search";
const providers={
 yandex:{search:"https://yandex.com/search/?text=",images:"https://yandex.com/images/search?text=",videos:"https://yandex.com/video/search?text=",maps:"https://yandex.com/maps/?text=",products:"https://yandex.com/search/?text="},
 google:{search:"https://www.google.com/search?q=",images:"https://www.google.com/search?tbm=isch&q=",videos:"https://www.google.com/search?tbm=vid&q=",maps:"https://www.google.com/maps/search/?api=1&query=",products:"https://www.google.com/search?tbm=shop&q="},
 bing:{search:"https://www.bing.com/search?q=",images:"https://www.bing.com/images/search?q=",videos:"https://www.bing.com/videos/search?q=",maps:"https://www.bing.com/maps?q=",products:"https://www.bing.com/shop?q="},
 brave:{search:"https://search.brave.com/search?q=",images:"https://search.brave.com/images?q=",videos:"https://search.brave.com/videos?q=",maps:"https://search.brave.com/search?q=",products:"https://search.brave.com/search?q="}
};
function search(q){q=q.trim();if(!q)return;const base=providers[engineSelect.value]?.[mode]||providers.yandex.search;const url=base+encodeURIComponent(q);window.open(url,"_blank","noopener,noreferrer");}
form.addEventListener("submit",e=>{e.preventDefault();search(input.value)});
resultForm.addEventListener("submit",e=>{e.preventDefault();search(resultInput.value)});
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>{mode=b.dataset.mode;document.querySelectorAll("[data-mode]").forEach(x=>x.classList.toggle("active",x.dataset.mode===mode));const q=input.value||resultInput.value;if(q.trim())search(q)}));
const saved=localStorage.getItem("baget-search-engine");if(saved&&providers[saved])engineSelect.value=saved;
engineSelect.addEventListener("change",()=>localStorage.setItem("baget-search-engine",engineSelect.value));
const q=new URLSearchParams(location.search).get("q");if(q){input.value=q;search(q)}
})();