const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let data = {settings:{}, prices:[], services:[], projects:[], faq:[]};
let selectedFiles = [], currentCalculation = null;
const rub = n => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0}).format(n) + ' ₽';
// Keep the next step and the result clear without interrupting the form.
const calcHeading = document.querySelector('.calc-top h3');
calcHeading.insertAdjacentHTML('afterend', '<p class="calc-helper">Выберите параметры и укажите объём работ.</p>');
$('#calc-result').setAttribute('role', 'status');
$('#calc-result').setAttribute('aria-live', 'polite');
$('#print-estimate').innerHTML = 'Печать или PDF <span>↓</span>';
const price = id => Number(data.prices.find(x => x.id === id)?.price ?? 0);
const get = (o,k,f='') => o?.[k] || f;
function render(){
 const s=data.settings;
 $$('.company').forEach(e=>e.textContent=get(s,'company','Разметка 59'));
 $('#hero-title').textContent=get(s,'heroTitle','Дорожная разметка и разметка парковок под ключ');
 $('#hero-subtitle').textContent=get(s,'heroText','Нанесение дорожной разметки, разметка парковочных мест, паркингов, складов и территорий предприятий. Рассчитаем стоимость по вашему проекту.');
 if(s.company) document.title=`${s.company} — дорожная разметка и парковки`;
 if(s.phone){$('.contact-phone').textContent=s.phone;$('.contact-phone').href='tel:'+s.phone.replace(/[^+\d]/g,'');$('.phone-link').textContent=s.phone;$('.phone-link').href='tel:'+s.phone.replace(/[^+\d]/g,'')}
 if(s.email){$('.contact-email').textContent=s.email;$('.contact-email').href='mailto:'+s.email}
 $('.contact-address').textContent=s.address||'';$('.contact-hours').textContent=s.hours||'';
 const symbols=['╱','▥','↗','▦','◩','▰','⌁','⌗','⊕'];
 $('#service-grid').innerHTML=data.services.map((x,i)=>`<article class="service-card"><span class="num">${String(i+1).padStart(2,'0')} / УСЛУГА</span><span class="arrow">↗</span><div class="service-symbol">${symbols[i%symbols.length]}</div><h3>${escapeHTML(x.title)}</h3><p>${escapeHTML(x.description)}</p><a class="service-link" aria-label="Подробнее: ${escapeHTML(x.title)}" href="/razmetka/service.html?id=${encodeURIComponent(x.id)}"></a></article>`).join('');
 $('#lead-service').innerHTML='<option>Общая консультация</option>'+data.services.map(x=>`<option>${escapeHTML(x.title)}</option>`).join('');
 $('#material').innerHTML=data.prices.filter(x=>x.category==='material').map(x=>`<option value="${escapeHTML(x.id)}">${escapeHTML(x.name)}</option>`).join('');
 $('#extras').innerHTML=data.prices.filter(x=>x.category==='extra').map(x=>`<label><input type="checkbox" name="extra" value="${escapeHTML(x.id)}"> ${escapeHTML(x.name)}</label>`).join('');
 $('#faq-list').innerHTML=data.faq.map(x=>`<details><summary>${escapeHTML(x.question)}</summary><p>${escapeHTML(x.answer)}</p></details>`).join('');
 renderProjects('Все');
}
function imageStyle(value){try {const u=new URL(value,location.origin);if(!['http:','https:'].includes(u.protocol))return '';return `style="background-image:linear-gradient(0deg,#1112,#1112),url('${escapeHTML(u.href.replace(/'/g,'%27'))}')"`}catch{return ''}}
function renderProjects(filter){const categories={'Парковки':'parking','Дороги':'roads','Склады':'warehouse','Подземные паркинги':'underground','Другое':'other'};let list=data.projects.filter(x=>filter==='Все'||x.category===categories[filter]||x.category===filter);$('#project-grid').innerHTML=list.length?list.map((x,i)=>`<article class="project-card"><div class="project-photo" ${imageStyle(x.image)}></div><div class="project-body"><small>${escapeHTML(({parking:'Парковки',roads:'Дороги',warehouse:'Склады',underground:'Подземные паркинги',other:'Другое'})[x.category]||x.category||'ПРОЕКТ')}</small><h3>${escapeHTML(x.title)}</h3><p>${escapeHTML(x.description||'Информация об объекте.')}</p><div class="project-meta">${escapeHTML([x.location,x.area,x.year].filter(Boolean).join(' · '))}</div></div></article>`).join(''):'<p>В этой категории пока нет проектов.</p>';}
function calculate(){
 const f=$('#calc-form'); const amount=Number(f.amount.value); if(!Number.isFinite(amount)||amount<=0){$('#calc-result').innerHTML='<span>Укажите объём для расчёта</span><strong>— ₽</strong>';currentCalculation=null;return null}
 const unit=f.unit.value; const area=unit==='places'?amount*price('place_area'):unit==='length'?amount*Number(f.width.value||0)/100:amount;
 if(!area||!price(f.material.value)){currentCalculation=null;return null}
 const material=data.prices.find(x=>x.id===f.material.value); const base=area*Number(material.price);
 const extras=[...f.querySelectorAll('[name=extra]:checked')].map(el=>data.prices.find(x=>x.id===el.value)).filter(Boolean);
 let extraTotal=0; const details=extras.map(x=>{let n=x.id==='removal'?x.price*area:x.id==='numbering'&&unit==='places'?x.price*amount:x.id==='night'?0:x.price;extraTotal+=n;return {name:x.name,amount:n}});
 const surface=f.surface.value==='1'?1:(price('concrete')||Number(f.surface.value));const region=f.region.value==='1'?1:(price('region')||Number(f.region.value));const night=extras.some(x=>x.id==='night')?1+price('night')/100:1;
 const work=(base+extraTotal)*surface*region*night;const subtotal=work+price('departure');const min=Math.max(subtotal,price('minimum'));const vat=price('vat');const total=min*(1+vat/100);
 currentCalculation={object:f.object.value,material:material.name,unit,amount,area:Math.round(area*100)/100,base,extras:details,surface,region,night,departure:price('departure'),minimum:price('minimum'),vat,total:Math.round(total)};
 $('#calc-result').innerHTML=`<span>Ориентировочная стоимость<br><small>Площадь линий: ${currentCalculation.area} м² · с НДС ${vat}%</small></span><strong>${rub(total)}</strong>`;
 return currentCalculation;
}
async function refreshPrices(){const r=await fetch('/razmetka/api/public',{cache:'no-store'});if(!r.ok)throw Error('Не удалось обновить тарифы');const latest=await r.json();data.prices=latest.prices;}
$('#calc-form').addEventListener('submit',async e=>{e.preventDefault();try{await refreshPrices();if(!calculate()){$('#calc-result').textContent='Укажите корректный объём и ширину линии.'}}catch{$('#calc-result').textContent='Не удалось получить актуальные тарифы. Повторите попытку.'}});
$('#calc-form').addEventListener('change',e=>{if(e.target.name==='unit'){$('#width-field').hidden=e.target.value!=='length';$('#amount-label').textContent={places:'Количество машиномест',length:'Длина линий, м',area:'Площадь нанесения, м²'}[e.target.value]} if(currentCalculation)calculate()});
$('#calc-form').addEventListener('input',()=>{if(currentCalculation)calculate()});
$('#print-estimate').addEventListener('click',()=>{const c=calculate();if(!c){$('#calc-form').reportValidity();return}const w=window.open('','_blank');if(!w){alert('Разрешите всплывающее окно для печати расчёта.');return}w.document.write(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>Предварительный расчёт</title><style>body{font:16px Arial;max-width:760px;margin:50px auto;line-height:1.6;color:#151a20}h1{border-bottom:5px solid #ffc928;padding-bottom:20px}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:10px}td:last-child{text-align:right}.note{font-size:13px;color:#666}</style><h1>${escapeHTML(data.settings.company||'Разметка 59')}</h1><h2>Предварительный расчёт</h2><p>${new Date().toLocaleDateString('ru-RU')} · ${escapeHTML(c.object)}</p><table><tr><td>Материал: ${escapeHTML(c.material)}, площадь линий ${c.area} м²</td><td>${rub(c.base)}</td></tr>${c.extras.map(x=>`<tr><td>${escapeHTML(x.name)}</td><td>${x.amount?rub(x.amount):'коэффициент'}</td></tr>`).join('')}<tr><td>Выезд</td><td>${rub(c.departure)}</td></tr><tr><td>Коэффициент поверхности / региона / ночных работ</td><td>${c.surface} / ${c.region} / ${c.night}</td></tr><tr><td>Минимальный заказ</td><td>${rub(c.minimum)}</td></tr><tr><td>НДС</td><td>${c.vat}%</td></tr><tr><td><b>Итого ориентировочно</b></td><td><b>${rub(c.total)}</b></td></tr></table><p class="note">Демонстрационные тарифы. Расчёт не является офертой. Итоговая стоимость подтверждается после проверки объекта. При расчёте по машиноместам площадь линий принята как ${price('place_area')} м² на место.</p><p>${escapeHTML(data.settings.phone||'')} ${escapeHTML(data.settings.email||'')}</p><script>window.onload=()=>window.print()<\/script></html>`);w.document.close()});
$('#project-filters').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;$$('#project-filters button').forEach(x=>x.classList.toggle('active',x===b));renderProjects(b.dataset.filter)});

$('.dialog-close').addEventListener('click',()=>$('#service-dialog').close());$('.dialog-action').addEventListener('click',()=>$('#service-dialog').close());$('#service-dialog').addEventListener('click',e=>{if(e.target===$('#service-dialog'))$('#service-dialog').close()});
$('.menu-button').addEventListener('click',e=>{const b=e.currentTarget,open=$('#nav').classList.toggle('open');b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'Закрыть меню':'Открыть меню')});$$('#nav a').forEach(a=>a.addEventListener('click',()=>{$('#nav').classList.remove('open');$('.menu-button').setAttribute('aria-expanded','false')}));
function renderFiles(){$('#file-list').innerHTML=selectedFiles.map((f,i)=>`<div>${escapeHTML(f.name)} (${Math.ceil(f.size/1024)} КБ) <button type="button" data-remove="${i}" aria-label="Удалить файл ${escapeHTML(f.name)}">×</button></div>`).join('')}
$('#files').addEventListener('change',e=>{selectedFiles.push(...e.target.files);e.target.value='';renderFiles()});$('#file-list').addEventListener('click',e=>{if(e.target.dataset.remove!==undefined){selectedFiles.splice(Number(e.target.dataset.remove),1);renderFiles()}});
function readFile(f){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve({name:f.name,type:f.type,data:String(r.result).split(',')[1]});r.onerror=reject;r.readAsDataURL(f)})}
$('#lead-form').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget, msg=$('#form-message'),button=f.querySelector('[type=submit]');if(selectedFiles.length>3||selectedFiles.some(x=>x.size>5*1024*1024)){msg.textContent='Можно прикрепить до 3 файлов, не более 5 МБ каждый.';return}button.disabled=true;msg.textContent='Отправляем заявку…';try{const body=Object.fromEntries(new FormData(f));body.consent=f.consent.checked;body.files=await Promise.all(selectedFiles.map(readFile));body.calculation=currentCalculation;const response=await fetch('/razmetka/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw new Error(result.error||'Не удалось отправить заявку.');msg.textContent=`Заявка №${result.id} сохранена. Спасибо за обращение!`;f.reset();selectedFiles=[];renderFiles()}catch(err){msg.textContent=err.message||'Ошибка соединения. Попробуйте позже.'}finally{button.disabled=false}});
$('#year').textContent=new Date().getFullYear();
fetch('/razmetka/api/public').then(r=>{if(!r.ok)throw Error('Сервер недоступен');return r.json()}).then(result=>{data=result;render()}).catch(()=>{$('#service-grid').innerHTML='<p>Не удалось загрузить данные. Проверьте соединение с сервером.</p>';$('#form-message').textContent='Сервер недоступен: отправка заявки временно невозможна.'});

if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if(entry.isIntersecting){ entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), {threshold:0.08});
  document.querySelectorAll('.section-head, .service-grid, .calculator, .project-grid, .material-grid, .steps, .faq-list, .lead-form').forEach(el => { el.classList.add('reveal'); observer.observe(el); });
}
