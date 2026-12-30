(function(){
const root=document.getElementById("tool-content"),tabs=document.querySelectorAll(".tool-tab");
const templates={
json:["JSON Formatter","Вставьте JSON, чтобы проверить, красиво отформатировать или сжать его.",'<textarea id="src" placeholder="{ &quot;hello&quot;: &quot;world&quot; }"></textarea><div class="actions"><button class="action" data-action="format">Форматировать</button><button class="action secondary" data-action="minify">Сжать</button></div><div class="output" id="out">Результат появится здесь</div>'],
text:["Текстовый счётчик","Количество символов, слов и строк.",'<textarea id="src" placeholder="Введите или вставьте текст..."></textarea><div class="stats" id="out"></div>'],
codec:["Base64 и URL","Кодирование и декодирование выполняются локально.",'<textarea id="src" placeholder="Текст для преобразования"></textarea><div class="actions"><button class="action" data-action="b64e">В Base64</button><button class="action secondary" data-action="b64d">Из Base64</button><button class="action secondary" data-action="urle">URL Encode</button><button class="action secondary" data-action="urld">URL Decode</button></div><div class="output" id="out"></div>'],
password:["Генератор паролей","Создайте случайный пароль прямо на устройстве.",'<label>Длина пароля <input id="len" type="number" min="8" max="128" value="20"></label><div class="actions"><button class="action" data-action="generate">Сгенерировать</button></div><div class="output" id="out"></div>'],
uuid:["UUID Generator","Генерация UUID v4 с помощью криптографического генератора браузера.",'<div class="actions"><button class="action" data-action="uuid">Создать UUID</button><button class="action secondary" data-action="copy">Копировать</button></div><div class="output" id="out"></div>'],
color:["Конвертер цветов","Введите HEX-цвет, чтобы получить RGB.",'<input id="src" value="#2878ed" placeholder="#2878ed"><div class="actions"><button class="action" data-action="color">Конвертировать</button></div><div class="output" id="out"></div>'],
units:["Конвертер единиц","Быстро переводите длину, массу и температуру.",'<input id="src" type="number" value="1"><select id="kind"><option value="km">Километры → мили</option><option value="mi">Мили → километры</option><option value="kg">Килограммы → фунты</option><option value="lb">Фунты → килограммы</option><option value="c">°C → °F</option><option value="f">°F → °C</option></select><div class="actions"><button class="action" data-action="convert">Конвертировать</button></div><div class="output" id="out"></div>'],
hash:["SHA-256","Получите SHA-256 хеш текста с помощью Web Crypto API.",'<textarea id="src" placeholder="Текст для хеширования"></textarea><div class="actions"><button class="action" data-action="hash">Вычислить SHA-256</button></div><div class="output" id="out"></div>'],
timer:["Таймер и секундомер","Локальный таймер. Не закрывайте вкладку во время отсчёта.",'<input id="seconds" type="number" min="1" value="60" aria-label="Секунды"><div class="actions"><button class="action" data-action="start">Старт таймера</button><button class="action secondary" data-action="stop">Сброс</button></div><div class="output" id="out">00:60</div>'],
notes:["Заметки","Заметки сохраняются только в localStorage этого браузера на этом устройстве.",'<textarea id="src" placeholder="Ваша заметка..."></textarea><div class="actions"><button class="action" data-action="save">Сохранить</button><button class="action secondary" data-action="clear">Очистить</button></div><div class="output" id="out">Автосохранение выключено — нажмите «Сохранить».</div>']
};
let timer=null,remaining=0;
function show(name){if(timer){clearInterval(timer);timer=null}const t=templates[name];root.innerHTML='<h3>'+t[0]+'</h3><p class="desc">'+t[1]+'</p>'+t[2];tabs.forEach(b=>b.classList.toggle("active",b.dataset.tool===name));if(name==="notes"){const saved=localStorage.getItem("baget-notes")||"";root.querySelector("#src").value=saved;}}
tabs.forEach(b=>b.addEventListener("click",()=>show(b.dataset.tool)));
root.addEventListener("click",async e=>{const action=e.target.dataset.action;if(!action)return;const src=root.querySelector("#src"),out=root.querySelector("#out");try{switch(action){
case"format":case"minify":{const value=JSON.parse(src.value);out.textContent=action==="format"?JSON.stringify(value,null,2):JSON.stringify(value);break}
case"b64e":out.textContent=btoa(unescape(encodeURIComponent(src.value)));break;
case"b64d":out.textContent=decodeURIComponent(escape(atob(src.value.trim())));break;
case"urle":out.textContent=encodeURIComponent(src.value);break;
case"urld":out.textContent=decodeURIComponent(src.value);break;
case"generate":{const chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*_-";const len=Math.max(8,Math.min(128,Number(root.querySelector("#len").value)||20));const bytes=crypto.getRandomValues(new Uint8Array(len));out.textContent=Array.from(bytes,x=>chars[x%chars.length]).join("");break}
case"uuid":out.textContent=crypto.randomUUID?crypto.randomUUID():"UUID v4 не поддерживается этим браузером.";break;
case"copy":await navigator.clipboard.writeText(out.textContent);out.textContent+="\nСкопировано.";break;
case"color":{const m=src.value.trim().match(/^#?([0-9a-f]{6})$/i);if(!m)throw Error("Введите HEX в формате #RRGGBB");const n=parseInt(m[1],16);out.textContent="RGB("+((n>>16)&255)+", "+((n>>8)&255)+", "+(n&255)+")";break}
case"convert":{const v=Number(src.value),k=root.querySelector("#kind").value;const f={km:x=>x*.621371,mi:x=>x/0.621371,kg:x=>x*2.20462,lb:x=>x/2.20462,c:x=>x*9/5+32,f:x=>(x-32)*5/9};out.textContent=String(f[k](v));break}
case"hash":{const data=new TextEncoder().encode(src.value);const digest=await crypto.subtle.digest("SHA-256",data);out.textContent=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");break}
case"start":{if(timer)clearInterval(timer);remaining=Math.max(1,Number(root.querySelector("#seconds").value)||1);const tick=()=>{out.textContent=Math.floor(remaining/60).toString().padStart(2,"0")+":"+Math.floor(remaining%60).toString().padStart(2,"0");if(remaining<=0){clearInterval(timer);timer=null;out.textContent="Время вышло!";return}remaining--};tick();timer=setInterval(tick,1000);break}
case"stop":if(timer)clearInterval(timer);timer=null;out.textContent="Таймер сброшен.";break;
case"save":localStorage.setItem("baget-notes",src.value);out.textContent="Сохранено на этом устройстве.";break;
case"clear":src.value="";localStorage.removeItem("baget-notes");out.textContent="Заметка удалена из этого браузера.";break;
}}catch(err){out.textContent="Ошибка: "+(err.message||"не удалось выполнить операцию")}}
});
show("json");
})();