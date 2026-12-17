'use strict';
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const state = {leads: [], prices: [], projects: [], settings: {}, editingProject: null};
const statusLabels = {new:'Новая', contacted:'Связались с клиентом', estimate:'Требуется расчёт', proposal:'Отправлено предложение', negotiation:'Согласование', in_progress:'В работе', done:'Завершена', rejected:'Отменена'};
const views = {dashboard:'Обзор', leads:'Заявки', prices:'Цены и тарифы', projects:'Проекты', settings:'Контактные данные',cms:'Редактор сайта'};
const settingLabels = {phone:'Телефон', email:'Электронная почта', address:'Адрес', hours:'Часы работы', serviceRegion:'География выезда'};
const categoryLabels = {parking:'Парковки',roads:'Дороги',warehouse:'Склады',underground:'Подземные паркинги',other:'Другое'};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(url, options = {}) {
  const response = await fetch(url, {credentials:'same-origin', ...options, headers:{...(options.body ? {'Content-Type':'application/json'} : {}), ...options.headers}});
  let data = {}; try { data = await response.json(); } catch {}
  if (!response.ok) { if (response.status === 401 && url !== '/razmetka/api/admin/login') showLogin(); throw new Error(data.error || data.message || `Ошибка сервера (${response.status})`); }
  return data;
}
function notify(message, error = false) { const n = $('#notice'); n.textContent = message; n.classList.toggle('is-error',error); n.hidden = false; clearTimeout(notify.timer); notify.timer = setTimeout(() => n.hidden = true, 4500); }
function showLogin(){ $('#app').hidden = true; $('#login').hidden = false; }
function showApp(){ $('#login').hidden = true; $('#app').hidden = false; }
function closeNavigation() {
  $('#app').classList.remove('menu-open');
  $('#menu-toggle').setAttribute('aria-expanded','false');
}
function showView(name) {
  if (!views[name]) return;
  for (const section of $$('.view')) section.hidden = section.id !== 'view-' + name;
  for (const button of $$('.nav-item')) {
    const active = button.dataset.view === name;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  $('#top-title').textContent = views[name];
  closeNavigation();
  window.scrollTo(0,0);
}
const date = value => {
  const d = new Date(value);
  if (!value || Number.isNaN(d.valueOf())) return '—';
  return new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'short',year:'numeric'}).format(d);
};
const status = value => `<span class="badge ${esc(value)}">${esc(statusLabels[value] || value || 'Новая')}</span>`;
const isCallback = lead => lead.message?.startsWith('Запрос обратного звонка');
const serviceLabel = lead => isCallback(lead) ? 'Обратный звонок' : lead.service || 'Консультация';

function table(leads, empty) {
  if (!leads.length) return `<div class="empty">${window.siteIcon('leads')}<p>${esc(empty)}</p></div>`;
  return `<div class="lead-table" role="table" aria-label="Список заявок">
    <div role="row" class="lead-columns">${['Клиент','Контакт','Услуга','Статус'].map(text=>`<span role="columnheader">${text}</span>`).join('')}</div>
    ${leads.map(lead=>`<div role="row" class="lead-row">
      <span role="cell"><button class="open-lead" data-lead="${esc(lead.id)}">${esc(lead.name || 'Без имени')}</button><small>${esc(date(lead.createdAt))}</small></span>
      <span role="cell">${esc(lead.phone || lead.email || '—')}</span>
      <span role="cell">${esc(serviceLabel(lead))}</span>
      <span role="cell">${status(lead.status)}</span>
      <span class="road-mark" aria-hidden="true"></span>
    </div>`).join('')}
  </div>`;
}
function periodLeads(selector) {
  const days = Number($(selector).value);
  if (!days) return state.leads;
  const start = new Date();
  start.setHours(0,0,0,0);
  start.setDate(start.getDate() - days + 1);
  return state.leads.filter(lead=>new Date(lead.createdAt) >= start);
}
function matchingLeads() {
  const query = $('#lead-search').value.trim().toLowerCase();
  const digits = query.replace(/\D/g,'');
  const filter = $('#lead-filter').value;
  return periodLeads('#lead-period').filter(lead => {
    if (filter && lead.status !== filter) return false;
    const fields = [lead.name,lead.phone,lead.email,lead.service,lead.message,lead.id,lead.calculation?.object,serviceLabel(lead)];
    return fields.some(field=>String(field || '').toLowerCase().includes(query)) ||
      (digits.length >= 3 && /^[+\d\s()-]+$/.test(query) && String(lead.phone).replace(/\D/g,'').includes(digits));
  });
}
function renderLeadList() {
  const rows = matchingLeads();
  const filtered = Boolean($('#lead-search').value || $('#lead-filter').value || Number($('#lead-period').value));
  $('#lead-total').textContent = filtered ? `Найдено ${rows.length} из ${state.leads.length}` : `Всего заявок — ${rows.length}`;
  $('#clear-filters').hidden = !filtered;
  $('#leads-list').innerHTML = table(rows, filtered ? 'По вашим условиям заявок нет' : 'Новые обращения появятся здесь');
  $('#export-leads').disabled = !rows.length;
}
function renderDashboard() {
  const leads = periodLeads('#stats-period');
  const totals = new Map();
  for (const lead of leads) totals.set(lead.status, (totals.get(lead.status) || 0) + 1);
  const items = [['','Всего заявок'],['new','Новые'],['estimate','Нужен расчёт'],['in_progress','В работе'],['done','Завершены']];
  $('#stats').innerHTML = items.map(([key,label]) =>
    `<button type="button" class="stat" data-status="${key}"><span>${label}</span>
      <strong>${key ? totals.get(key) || 0 : leads.length}</strong><i aria-hidden="true" class="road-mark"></i></button>`
  ).join('');
  $('#recent-leads').innerHTML = table(leads.slice(0,5),state.leads.length ? 'За этот период заявок нет' : 'Новые обращения появятся здесь');
  $('#new-count').textContent = state.leads.filter(lead=>lead.status==='new').length || '';
}
function renderLeads() {
  renderLeadList();
  renderDashboard();
}
function filterByStatus(status, period) {
  $('#lead-filter').value = status;
  $('#lead-search').value = '';
  $('#lead-period').value = period;
  renderLeadList();
}
$('#lead-period').innerHTML = $('#stats-period').innerHTML;
$('#stats-period').addEventListener('change', renderDashboard);
$('#lead-period').addEventListener('change', renderLeadList);
$('#clear-filters').addEventListener('click',()=>filterByStatus('', '0'));
$('#stats').addEventListener('click',event=>{
  const button = event.target.closest('[data-status]');
  if (!button) return;
  filterByStatus(button.dataset.status, $('#stats-period').value);
  showView('leads');
});
$('.menu-scrim').addEventListener('click',closeNavigation);
document.addEventListener('keydown',event=>{
  if (event.key === 'Escape' && $('#app').classList.contains('menu-open')) {
    closeNavigation();
    $('#menu-toggle').focus();
  }
});
function calculationDetails(value) {
  if (!value) return '';
  if (typeof value !== 'object' || !Number.isFinite(value.total)) {
    return `<div class="wide"><small>Расчёт</small><p>${esc(typeof value === 'string'?value:JSON.stringify(value))}</p></div>`;
  }
  const places = {one:'машиноместо',few:'машиноместа',many:'машиномест'};
  const units = {places:places[new Intl.PluralRules('ru').select(value.amount)] || 'машиномест',length:'м',area:'м²'};
  const description = [value.object, value.material, value.amount && `${value.amount} ${units[value.unit] || value.unit || ''}`].filter(Boolean).join(' · ');
  const total = new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4}).format(value.total);
  const labels = {object:'Объект',material:'Материал',unit:'Единица',amount:'Количество',width:'Ширина, см',area:'Площадь, м²',base:'Работы',extras:'Дополнительно',surface:'Коэффициент покрытия',region:'Коэффициент региона',night:'Коэффициент смены',departure:'Выезд',minimum:'Минимальный заказ',vat:'НДС, %',total:'Сумма',currency:'Валюта',formula:'Формула',variables:'Параметры формулы'};
  function display(field, amount) {
    if(field==='extras' && Array.isArray(amount))return amount.map(extra=>{
      const name=extra?.name || extra?.id || '';
      return Number.isFinite(extra?.amount) ? `${name} · ${display('total', extra.amount)}` : name;
    }).filter(Boolean).join(', ') || 'Нет';
    if(field==='variables' && amount && typeof amount==='object'){
      const variableLabels={...labels,rate:'Тариф',factor:'Множитель'};
      return Object.entries(amount).map(([key,v])=>`${variableLabels[key]||key} — ${display('number',v)}`).join('\n');
    }
    if(field==='unit')return units[amount] || amount;
    if(typeof amount==='number')return new Intl.NumberFormat('ru-RU',{maximumFractionDigits:4}).format(amount);
    if(typeof amount==='object')return JSON.stringify(amount);
    return amount;
  }
  const rows = Object.entries(value).map(([field, amount]) => `<div><dt>${esc(labels[field] || field)}</dt><dd>${esc(display(field,amount))}</dd></div>`).join('');
  return `<div class="wide lead-estimate"><small>Предварительный расчёт</small><h3>${esc(total)} ${esc(value.currency==='RUB'||!value.currency?'₽':value.currency)}</h3>
    <p>${esc(description)}</p><details><summary>Все параметры</summary><dl>${rows}</dl></details></div>`;
}
function renderLeadDetail(id){ const l = state.leads.find(x => String(x.id) === String(id)); if (!l) return;
  const files = Array.isArray(l.files) ? l.files : [];
  const calc = calculationDetails(l.calculation);
  $('#lead-detail').innerHTML = `<h2>${esc(l.name || 'Заявка')} <small title="${esc(l.id)}">№ ${esc(l.id.slice(0,8))}</small></h2><div class="detail-meta">${status(l.status)} <span>${esc(date(l.createdAt))}</span></div><div class="detail-grid"><div><small>Телефон</small><p>${l.phone?`<a href="tel:${esc(l.phone.replace(/[^+\d]/g,''))}">${esc(l.phone)}</a>`:'Не указан'}</p></div><div><small>Почта</small><p>${l.email?`<a href="mailto:${esc(l.email)}">${esc(l.email)}</a>`:'Не указана'}</p></div><div class="wide"><small>Услуга</small><p>${esc(serviceLabel(l))}</p></div><div class="wide"><small>Описание задачи</small><p>${esc(l.message || 'Без описания')}</p></div>${calc}<div class="wide"><small>Файлы</small><div class="files">${files.length ? files.map(f => `<a href="/razmetka/api/admin/files/${encodeURIComponent(f.id)}" target="_blank" rel="noopener">${esc(f.name || 'Файл')}</a>`).join('') : 'Нет вложений'}</div></div></div><form id="lead-form"><div class="form-grid"><label>Статус<select name="status">${Object.entries(statusLabels).map(([v,label]) => `<option value="${v}" ${l.status === v ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="wide">Комментарий менеджера<textarea name="note" rows="3">${esc(l.note || '')}</textarea></label></div><div class="dialog-actions"><button class="button primary">Сохранить заявку</button></div></form>`;
  $('#lead-form').addEventListener('submit', async e => { e.preventDefault(); const form = new FormData(e.currentTarget); try { await api(`/razmetka/api/admin/leads/${encodeURIComponent(id)}`,{method:'PATCH',body:JSON.stringify({status:form.get('status'),note:form.get('note')})}); await loadLeads(); $('#lead-dialog').close(); notify('Заявка сохранена'); } catch(err){ notify(err.message,true); } });
  if (!$('#lead-dialog').open) $('#lead-dialog').showModal();
}
function readPriceDraft(validate=false){
  const updated=state.prices.map((price,index)=>{
    const row=$(`[data-price-index="${index}"]`);if(!row)return price;
    const read=field=>row.querySelector(`[data-field="${field}"]`).value;
    if(validate){for(const input of row.querySelectorAll('input'))if(!input.checkValidity()){
      if(row.hidden){$('#price-search').value='';searchPrices();}
      const details=input.closest?.('details');if(details)details.open=true;
      input.reportValidity();throw Error('Проверьте поля тарифов. Идентификатор — латинские буквы, цифры, дефис или _. Значение должно быть неотрицательным.');}}
    return {...price,id:price._isNew?read('id').trim():price.id,category:price._isNew?read('category'):price.category,name:read('name'),unit:read('unit'),price:Number(read('price')),note:read('note')};
  });
  if(validate){const ids=new Set();for(const row of updated){if(!row.id||ids.has(row.id))throw Error('Идентификаторы тарифов должны быть заполнены и не повторяться.');ids.add(row.id);if(!Number.isFinite(row.price)||row.price<0)throw Error('Тариф должен быть неотрицательным числом.');}}
  return updated;
}
function renderPrices(){
  const cats={material:'Материалы',extra:'Дополнительные услуги',config:'Условия расчёта'};
  const categories=[...new Set([...Object.keys(cats),...state.prices.map(price=>price.category)])];
  const grouped=categories.map(category=>{
    const rows=state.prices.map((price,index)=>({price,index})).filter(({price})=>price.category===category);if(!rows.length)return '';
    return `<h3>${esc(cats[category] || category || 'Без категории')}</h3>${rows.map(({price:p,index})=>`<div class="price-row" data-price-index="${index}"><label>Наименование<input data-field="name" value="${esc(p.name)}" required maxlength="500"></label><label>Значение<input data-field="price" type="number" min="0" step="any" required value="${esc(p.price)}"></label><label>Единица<input data-field="unit" value="${esc(p.unit)}" maxlength="100"></label><label>Примечание<input data-field="note" value="${esc(p.note)}" maxlength="500"></label><details class="price-row-meta"${p._isNew?' open':''}><summary>Параметры тарифа</summary><div><label>Идентификатор тарифа<input data-field="id" value="${esc(p.id)}" required pattern="[A-Za-z0-9_\\-]+" maxlength="100"${p._isNew?'':' readonly'}></label><label>Категория<select data-field="category"${p._isNew?'':' disabled'}>${Object.entries(cats).map(([value,text])=>`<option value="${value}"${p.category===value?' selected':''}>${text}</option>`).join('')}${p.category&&!cats[p.category]?`<option value="${esc(p.category)}" selected>${esc(p.category)}</option>`:''}</select></label><button type="button" class="text-button price-delete" data-delete-price="${index}">Удалить тариф</button>${p._isNew?'<small>Новый тариф. После сохранения его идентификатор можно использовать в правилах калькулятора.</small>':''}</div></details></div>`).join('')}`;
  }).join('');
  $('#price-search').value = '';
  $('#no-price-results').hidden = true;
  $('#prices-list').innerHTML=grouped || '<div class="empty">Тарифов пока нет. Добавьте первый тариф.</div>';
}
function searchPrices(){
  const query = $('#price-search').value.toLowerCase().trim();
  const prices = $('#prices-list');
  for (const row of $$('[data-price-index]',prices)) {
    const matches = $$('input',row).some(input=>input.value.toLowerCase().includes(query));
    row.hidden = !matches;
  }
  for (const heading of $$('h3',prices)) {
    let row=heading.nextElementSibling;
    while (row?.hidden && row.matches('.price-row')) row=row.nextElementSibling;
    heading.hidden = !row?.matches('.price-row');
  }
  $('#no-price-results').hidden = !query || Boolean(prices.querySelector('.price-row:not([hidden])'));
}
$('#price-search').addEventListener('input', searchPrices);
function renderSettings(){
  $('#settings-form').innerHTML = Object.entries(settingLabels).map(([key,label]) =>
    `<label>${label}<input name="${key}" value="${esc(state.settings[key] ?? '')}"></label>`
  ).join('');
}
function imageStyle(value){ try { const u = new URL(value, location.origin); if (!['http:','https:'].includes(u.protocol)) return ''; return ` style="background-image:url('${esc(u.href.replace(/'/g,'%27'))}')"`; } catch { return ''; } }
$('#project-search').addEventListener('input',renderProjects);
function renderProjects(){
  $('#project-search-holder').hidden=!state.projects.length;
  const query=$('#project-search').value.toLowerCase().trim();
  const projects=state.projects.filter(p=>[p.title,p.location,p.year,categoryLabels[p.category]].join(' ').toLowerCase().includes(query));
  $('#projects-list').innerHTML = projects.length ? projects.map(p => `<article class="project-card${p.enabled===false?' project-is-hidden':''}"><div class="project-image"${p.image ? imageStyle(p.image) : ''}></div><div class="project-body"><span class="eyebrow">${esc(categoryLabels[p.category] || p.category || 'ПРОЕКТ')}</span>${p.enabled===false?'<span class="badge project-hidden-badge">Скрыт на сайте</span>':''}<h2>${esc(p.title)}</h2><p>${esc([p.location,p.year,p.area].filter(Boolean).join(' · ') || 'Данные не указаны')}</p><div class="project-actions"><button data-edit-project="${esc(p.id)}">Редактировать</button><button class="delete" data-delete-project="${esc(p.id)}">Удалить</button></div></div></article>`).join('') : state.projects.length ? '<div class="empty">Проекты не найдены</div>' : '<div class="empty">Добавьте первую работу или откройте галерею в редакторе сайта.</div>'; }
let projectPreviewUrl = '', projectImageBusy = false;
function clearProjectPreviewUrl(){if(projectPreviewUrl){URL.revokeObjectURL(projectPreviewUrl);projectPreviewUrl='';}}
function showProjectImage(value){
  const preview=$('#project-image-preview'),img=preview.querySelector('img');
  if(!value){preview.hidden=true;img.removeAttribute('src');return;}
  try {const url=new URL(value,location.origin);if(!['http:','https:','blob:'].includes(url.protocol))throw Error();img.src=url.href;preview.hidden=false;}catch{preview.hidden=true;img.removeAttribute('src');}
}
function openProject(id){ const p = state.projects.find(x => String(x.id) === String(id)); state.editingProject = p ? p.id : null; const form = $('#project-form'); clearProjectPreviewUrl();form.reset(); $('#project-error').textContent = ''; $('#project-title').textContent = p ? 'Редактировать проект' : 'Новый проект'; if(p) Object.entries(p).forEach(([key,value]) => { const field = form.elements.namedItem(key); if(field && typeof value !== 'object'){if(field.type==='checkbox')field.checked=value!==false;else field.value = value ?? '';} }); showProjectImage(form.elements.namedItem('image').value);$('#project-dialog').showModal(); }
async function loadLeads(){ const result = await api('/razmetka/api/admin/leads'); state.leads = result.leads || []; renderLeads(); }
async function loadAll(){
  const loading=$('#loading-admin');
  loading.hidden=false;
  try {
    const [l,p,s,pr] = await Promise.all([api('/razmetka/api/admin/leads'),api('/razmetka/api/admin/prices'),api('/razmetka/api/admin/settings'),api('/razmetka/api/admin/projects')]); state.leads = l.leads || []; state.prices = p.prices || []; state.settings = s.settings || {}; state.projects = pr.projects || []; renderLeads(); renderPrices(); renderSettings(); renderProjects(); window.dispatchEvent(new Event('admin-authenticated'));
  } finally { loading.hidden=true; }
}
$('#login-form').addEventListener('submit',async e => {e.preventDefault(); const btn = e.currentTarget.querySelector('button'); btn.disabled = true; btn.setAttribute('aria-busy','true'); $('#login-error').textContent=''; try { await api('/razmetka/api/admin/login',{method:'POST',body:JSON.stringify({password:$('#password').value})}); $('#password').value=''; showApp(); await loadAll(); } catch(err){ $('#login-error').textContent=err.message; if(!$('#app').hidden) notify(err.message,true); } finally {btn.disabled=false;btn.removeAttribute('aria-busy');} });
$('#logout').addEventListener('click',async () => { try { await api('/razmetka/api/admin/logout',{method:'POST'}); showLogin(); } catch(err){notify(err.message,true);} });
$$('[data-view]').forEach(b => b.addEventListener('click',() => showView(b.dataset.view))); $$('[data-go]').forEach(b => b.addEventListener('click',() => {
  if(b.dataset.go==='leads')filterByStatus('', $('#stats-period').value);
  showView(b.dataset.go);
  if(b.id==='quick-project')openProject();
}));
$('#menu-toggle').addEventListener('click',event => {
  const open=$('#app').classList.toggle('menu-open');
  $('#menu-toggle').setAttribute('aria-expanded',String(open));
  if (open && !event.detail) $('.nav-item.active')?.focus();
});
// Excel and other spreadsheet programs may treat leading =, +, -, @, tabs or newlines as formulas.
function csvCell(value){ let text = String(value ?? ''); if (/^[\s\u0000-\u001f]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text)) text = "'" + text; return '"' + text.replace(/"/g, '""') + '"'; }
function exportLeads(){
  const selection=matchingLeads();
  if (!selection.length) { notify('Нет загруженных заявок для экспорта'); return; }
  const rows = [['Номер','Статус','Дата','Имя','Телефон','Email','Услуга','Описание'], ...selection.map(l => [l.id,statusLabels[l.status] || l.status,l.createdAt,l.name,l.phone,l.email,l.service,l.message])];
  const csv = '\uFEFF' + rows.map(row => row.map(csvCell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href = url; link.download = 'zayavki.csv'; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url),1000);
}
$('#export-leads').addEventListener('click',exportLeads);
$('#lead-search').addEventListener('input',renderLeadList); $('#lead-filter').addEventListener('change',renderLeadList); $('#refresh-leads').addEventListener('click',() => loadLeads().then(() => notify('Заявки обновлены')).catch(e => notify(e.message,true)));
document.addEventListener('click', e => { const lead = e.target.closest('[data-lead]'); if(lead) renderLeadDetail(lead.dataset.lead); const edit = e.target.closest('[data-edit-project]'); if(edit) openProject(edit.dataset.editProject); const close = e.target.closest('[data-close]'); if(close) document.getElementById(close.dataset.close).close(); const del = e.target.closest('[data-delete-project]'); if(del && confirm('Удалить этот проект?')) api(`/razmetka/api/admin/projects/${encodeURIComponent(del.dataset.deleteProject)}`,{method:'DELETE'}).then(async () => { const r = await api('/razmetka/api/admin/projects'); state.projects=r.projects || []; renderProjects(); notify('Проект удалён'); }).catch(err => notify(err.message,true)); });
$('#save-prices').addEventListener('click',async () => { try { const updated=readPriceDraft(true).map(({_isNew,...price})=>price); await api('/razmetka/api/admin/prices',{method:'PUT',body:JSON.stringify({prices:updated})}); const r = await api('/razmetka/api/admin/prices'); state.prices=r.prices || []; renderPrices(); notify('Тарифы сохранены'); } catch(err){notify(err.message,true);} });
$('#new-price').addEventListener('click',()=>{state.prices=readPriceDraft();let id='price-'+Date.now();while(state.prices.some(price=>price.id===id))id+='-new';state.prices.push({id,category:'extra',name:'Новый тариф',unit:'₽',price:0,note:'',_isNew:true});renderPrices();const row=$(`[data-price-index="${state.prices.length-1}"]`);row?.scrollIntoView({block:'center'});row?.querySelector('[data-field="name"]').focus();});
$('#prices-list').addEventListener('click',event=>{const button=event.target.closest('[data-delete-price]');if(!button)return;const index=Number(button.dataset.deletePrice);if(!confirm('Удалить тариф из списка? Он может использоваться в правилах калькулятора. Удаление применится после сохранения.'))return;state.prices=readPriceDraft();state.prices.splice(index,1);renderPrices();notify('Тариф убран из черновика. Сохраните изменения.');});
$('#prices-list').addEventListener('change',event=>{if(event.target.dataset.field!=='category')return;state.prices=readPriceDraft();renderPrices();});
$('#save-settings').addEventListener('click',async () => { try { const settings={...state.settings,...Object.fromEntries(new FormData($('#settings-form')))}; await api('/razmetka/api/admin/settings',{method:'PUT',body:JSON.stringify({settings})}); const r=await api('/razmetka/api/admin/settings'); state.settings=r.settings || {}; renderSettings(); notify('Настройки сохранены'); } catch(err){notify(err.message,true);} });
$('#new-project').addEventListener('click',() => openProject());
$('#project-image-file').addEventListener('change',event=>{
  clearProjectPreviewUrl();const file=event.target.files[0];$('#project-error').textContent='';
  if(!file){showProjectImage($('#project-image-url').value);return;}
  if(!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>10*1024*1024 || !file.size){event.target.value='';showProjectImage($('#project-image-url').value);$('#project-error').textContent='Выберите изображение JPG, PNG или WebP размером до 10 МБ.';return;}
  projectPreviewUrl=URL.createObjectURL(file);showProjectImage(projectPreviewUrl);
});
$('#project-image-url').addEventListener('input',event=>{clearProjectPreviewUrl();$('#project-image-file').value='';showProjectImage(event.target.value.trim());});
$('#project-image-clear').addEventListener('click',()=>{clearProjectPreviewUrl();$('#project-image-file').value='';$('#project-image-url').value='';$('#project-error').textContent='';showProjectImage('');});
$('#project-dialog').addEventListener('close',clearProjectPreviewUrl);
$('#project-dialog').addEventListener('cancel',event=>{if(projectImageBusy)event.preventDefault();});
$('#project-form').addEventListener('submit',async e => {
  e.preventDefault();if(projectImageBusy)return;const form=e.currentTarget,button=form.querySelector('[type=submit]'),file=$('#project-image-file').files[0],locked=[...form.querySelectorAll('[data-close],#project-image-file,#project-image-url,#project-image-clear')];$('#project-error').textContent='';projectImageBusy=true;button.disabled=true;locked.forEach(node=>node.disabled=true);const buttonText=button.textContent;
  try {
    if(file){
      if(!['image/jpeg','image/png','image/webp'].includes(file.type)||!file.size||file.size>10*1024*1024)throw Error('Выберите изображение JPG, PNG или WebP размером до 10 МБ.');
      button.textContent='Загружаем изображение…';
      const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Не удалось прочитать изображение.'));reader.readAsDataURL(file);});
      const result=await api('/razmetka/api/admin/media',{method:'POST',body:JSON.stringify({name:file.name,type:file.type,data:encoded})});
      if(!result.media?.url)throw Error('Сервер не вернул адрес изображения.');
      $('#project-image-url').value=result.media.url;$('#project-image-file').value='';clearProjectPreviewUrl();showProjectImage(result.media.url);
    }
    button.textContent='Сохраняем проект…';$('#project-image-url').disabled=false;const project=Object.fromEntries(new FormData(form));$('#project-image-url').disabled=true;project.enabled=form.elements.namedItem('enabled').checked;project.order=Number(form.elements.namedItem('order').value || 0);
    const id=state.editingProject;await api(id ? `/razmetka/api/admin/projects/${encodeURIComponent(id)}` : '/razmetka/api/admin/projects',{method:id ? 'PUT' : 'POST',body:JSON.stringify(project)});
    const r=await api('/razmetka/api/admin/projects');state.projects=r.projects || [];$('#project-search').value='';renderProjects();$('#project-dialog').close();notify('Проект сохранён');
  } catch(err){$('#project-error').textContent=err.message || 'Не удалось сохранить проект.';} finally {projectImageBusy=false;button.disabled=false;button.textContent=buttonText;locked.forEach(node=>node.disabled=false);}
});
(async () => { try { await api('/razmetka/api/admin/me'); showApp(); await loadAll(); } catch(err){ if (!$('#app').hidden) notify(err.message,true); } })();
