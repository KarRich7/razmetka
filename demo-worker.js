import {adminRoute,decodeFile,json,hydrate,raw,repo,branch,decode} from './shared.js?v=3342bc4cc5bc';
import {failure} from './demo-validation.js';
const base = new URL(self.registration.scope);
const stamp = () => new Date().toISOString();
const str = (value, limit = 4000) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const pick = (source, keys) => Object.fromEntries(keys.map(key => [key, str(source[key])]));
const active = items => items.filter(item => item.enabled !== false)
  .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
const scopes = new Map([
  ['new', 'Нанесение впервые'], ['refresh', 'Обновление разметки'], ['relayout', 'Изменение схемы']
]);
const pages = { '': 'home', 'index.html': 'home', 'services.html': 'services', 'projects.html': 'projects',
  'calculator.html': 'calculator', 'contacts.html': 'contacts', 'articles.html': 'articles', 'service.html': 'service' };

let latest, checking, checkedAt=0, retryAt=0;
async function readPublished(){
  // Raw branch URLs can stay cached for five minutes after a commit.
  const read=url=>fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(3500)});
  if(Date.now()>retryAt){
    try{
      const response=await read(repo+'/contents/site.json?ref='+branch+'&t='+Math.floor(Date.now()/10000));
      const remaining=response.headers.get('x-ratelimit-remaining');
      if(response.status===403 || response.status===429 || (remaining!==null && Number(remaining)<12)){
        retryAt=Math.max(Date.now()+60000,Number(response.headers.get('x-ratelimit-reset') || 0)*1000);
      }
      if(response.ok){
        const body=await response.json();
        return body.content?decode(body.content):body;
      }
    }catch{retryAt=Date.now()+60000;}
  }
  const fallback=await read(raw+'site.json');
  if(!fallback.ok)throw Error('Нет связи с GitHub');
  return fallback.json();
}
async function sync(){
  if(Date.now()-checkedAt<5000)return;
  if(checking)return checking;
  checking=(async()=>{
    try{
      const record=await readPublished();
      if(!Number.isSafeInteger(record.version) || latest?.version>=record.version)return;
      await transact(true,state=>{if(!state.published || state.published.version<record.version)state.published=record;});
      latest=record;
    }catch{}finally{checkedAt=Date.now();checking=null;}
  })();
  return checking;
}
let connection;
let defaults;
function openDatabase() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('razmetka59-demo:' + base.pathname, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('state');
      request.result.createObjectStore('blobs');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}

async function transact(write, action) {
  defaults ??= fetch(new URL('demo-defaults.json', base), { cache: 'no-cache' })
    .then(response => {
      if (!response.ok) throw Error('Не удалось загрузить данные демо.');
      return response.json();
    }).catch(error => {
      defaults = undefined;
      throw error;
    });
  const [db, initial] = await Promise.all([openDatabase(), defaults]);
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['state', 'blobs'], write ? 'readwrite' : 'readonly');
    const store = tx.objectStore('state');
    const blobs = tx.objectStore('blobs');
    const request = store.get('site');
    let response, cause;
    request.onsuccess = () => {
      try {
        const state = request.result || {
          ...structuredClone(initial), revision: 1, history: [], media: [], leads: [], session: 0
        };
        if(!state.siteSchema){
          state.session=0;
          state.siteSchema=2;
          const calc=state.cms.calculator;
          calc.underground??=structuredClone(initial.cms.calculator.underground);
          calc.objects=calc.objects.map(s=>s==='Закрытый паркинг'?'Подземный паркинг':s);
          const old=state.cms.pages.home.elements;
          state.cms.pages.home.elements=initial.cms.pages.home.elements.map(item=>{
            const saved=old.find(s=>s.id===item.id);
            return !saved || (saved.original!==item.original && saved.text===saved.original)?item:saved;
          });
        }
        const published=state.published || {version:1,revision:1};
        const shared=()=>hydrate(initial,published);
        response = action(state, blobs, shared);
        if (write) store.put(state, 'site');
      } catch (error) {
        cause = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve(response);
    tx.onabort = () => reject(cause || tx.error);
  });
}

function addLead(state, blobs, data) {
  const form = state.cms.forms;
  if (form.enabled === false) failure('Приём заявок временно отключён.', 403);
  const lead = pick(data, ['name','phone','email','service','message']);
  const callback = data.request === 'callback';
  if ((form.nameEnabled !== false && form.nameRequired !== false && !lead.name) ||
      (form.phoneEnabled !== false && form.phoneRequired !== false && !lead.phone) ||
      (form.emailEnabled !== false && form.emailRequired === true && !lead.email) ||
      (form.consentEnabled !== false && form.consentRequired !== false && data.consent !== true)) {
    failure('Заполните обязательные поля.');
  }
  if (callback && (!lead.phone || form.phoneEnabled === false)) failure('Укажите телефон для звонка.');
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) failure('Укажите корректный email.');
  const incoming = data.files ?? [];
  if (!Array.isArray(incoming) || incoming.length > form.maxFiles) failure('Слишком много вложений.');
  const id = crypto.randomUUID();
  const files = incoming.map(file => {
    const { bytes, ...info } = decodeFile(file, form.allowedTypes, form.maxFileMB);
    blobs.put(new Blob([bytes]), info.id);
    return { ...info, url: base.pathname + 'api/admin/files/' + info.id };
  });
  const message = [
    callback && 'Запрос обратного звонка', callback && data.object && 'Тип объекта: ' + str(data.object, 150),
    data.location && 'Объект: ' + str(data.location, 180), scopes.has(data.scope) && 'Задача: ' + scopes.get(data.scope),
    lead.message
  ].filter(Boolean).join('\n');
  state.leads.unshift({ ...lead, id, message, files, createdAt: stamp(), status: 'new', note: '', calculation: data.calculation ?? null });
  return json({ ok: true, id }, 201);
}

function readBlob(blobs, key, headers) {
  return new Promise(resolve => {
    const request = blobs.get(key);
    request.onsuccess = () => resolve(request.result ? new Response(request.result, { headers }) :
      json({ error: 'Файл не найден.' }, 404));
    request.onerror = () => resolve(json({ error: 'Не удалось прочитать файл.' }, 500));
  });
}

async function respond(request, url, path) {
  const method = request.method;
  try {
    if (path.startsWith('uploads/') && method === 'GET') {
      return await transact(false, (_, blobs) => readBlob(blobs, path.slice(8), { 'X-Content-Type-Options': 'nosniff' }));
    }
    if(path==='api/public'||path==='api/version'||path==='page.html')await sync();
    if (!path.startsWith('api/')) {
      const available = await transact(false, (state,_,shared) => {
        if(!(state.local && state.session>Date.now()))state=shared();
        return path==='page.html'?state.cms.customPages?.some(page=>page.enabled!==false && page.slug===url.searchParams.get('slug')):state.cms.pages[pages[path]]?.enabled!==false;
      });
      if (available) return fetch(request);
      return Response.redirect(new URL('404.html', base), 302);
    }
    const data = ['POST','PUT','PATCH'].includes(method) && request.body ? await request.json() : {};
    return await transact(method !== 'GET', (state, blobs, shared) => {
      const local=state.local && state.session>Date.now();
      if(path==='api/admin/login' && !state.local){
        const site=shared();
        if(state.revision===1 && !state.media.length && !state.projects.length)Object.assign(state,site);
        state.local=true;
      }
      if(path==='api/admin/logout')state.local=false;
      if(path==='api/version')return json({version:local?'local-'+state.revision:state.published?.version || 1});
      if(!local && path==='api/public')state=shared();
      if (path === 'api/public' && method === 'GET') return json({
        demo: true, version: local?'local-'+state.revision:state.version, settings: state.settings, prices: state.prices, projects: active(state.projects),
        cms: state.cms, services: active(state.cms.services), faq: active(state.cms.faq)
      });
      if (path === 'api/leads' && method === 'POST') return addLead(local?state:{...state,cms:shared().cms}, blobs, data);
      if (path.startsWith('api/admin/files/') && method === 'GET') {
        if (state.session <= Date.now()) failure('Войдите в демо-админку.', 401);
        const id = path.slice('api/admin/files/'.length);
        const file = state.leads.flatMap(lead => lead.files).find(item => item.id === id);
        if (!file) failure('Файл не найден.', 404);
        return readBlob(blobs, id, {
          'Content-Type': 'application/octet-stream',
          'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
          'X-Content-Type-Options': 'nosniff'
        });
      }
      if (path.startsWith('api/admin/')) return adminRoute(state, blobs, method, path.slice(10), data);
      return json({ error: 'Маршрут не найден.' }, 404);
    });
  } catch (error) {
    const message = error.name === 'QuotaExceededError'
      ? 'Хранилище браузера заполнено. Освободите место и повторите попытку.'
      : error.status ? error.message : 'Демо временно недоступно. Проверьте настройки хранения данных в браузере.';
    return json({ error: message }, error.status || 500);
  }
}

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const path = url.pathname.slice(base.pathname.length);
  if (path.startsWith('api/') || path.startsWith('uploads/') ||
      (event.request.mode === 'navigate' && (Object.hasOwn(pages, path) || path === 'page.html'))) {
    event.respondWith(respond(event.request, url, path));
  }
});
