import { validateCMS, safeCMSURL, failure, imageTypes } from './demo-validation.js';

const base = new URL(self.registration.scope);
const stamp = () => new Date().toISOString();
const json = (value, status = 200, headers = {}) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store', ...headers }
});
const str = (value, limit = 4000) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const pick = (source, keys) => Object.fromEntries(keys.map(key => [key, str(source[key])]));
const active = items => items.filter(item => item.enabled !== false)
  .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));
const scopes = new Map([
  ['new', 'Нанесение впервые'], ['refresh', 'Обновление разметки'], ['relayout', 'Изменение схемы']
]);
const statuses = new Set(['new','contacted','estimate','proposal','negotiation','in_progress','done','rejected']);
const projectFields = ['title', 'category', 'location', 'year', 'area', 'description', 'image', 'surface', 'duration', 'result'];
const settingsFields = ['company', 'phone', 'email', 'address', 'hours', 'serviceRegion', 'heroTitle', 'heroText', 'aboutText'];
const pages = { '': 'home', 'index.html': 'home', 'services.html': 'services', 'projects.html': 'projects',
  'calculator.html': 'calculator', 'contacts.html': 'contacts', 'articles.html': 'articles', 'service.html': 'service' };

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
        response = action(state, blobs);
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

function decodeFile(file, allowed, maxMB) {
  if (!allowed.includes(file?.type)) failure('Этот формат файла не поддерживается.');
  if (typeof file.data !== 'string' || file.data.length > Math.ceil(maxMB * 1024 * 1024 / 3) * 4) {
    failure('Размер файла превышает лимит.');
  }
  let bytes;
  try { bytes = Uint8Array.from(atob(file.data), char => char.charCodeAt(0)); }
  catch { failure('Некорректный файл.'); }
  if (!bytes.length || bytes.length > maxMB * 1024 * 1024) failure('Размер файла превышает лимит.');
  const signatures = {
    'image/jpeg': [255, 216, 255],
    'image/png': [137, 80, 78, 71, 13, 10, 26, 10],
    'image/webp': [82, 73, 70, 70],
    'application/pdf': [37, 80, 68, 70, 45]
  };
  if (!signatures[file.type]?.every((byte, i) => byte === bytes[i]) ||
      (file.type === 'image/webp' && String.fromCharCode(...bytes.slice(8, 12)) !== 'WEBP')) {
    failure('Содержимое файла не соответствует формату.');
  }
  const name = str(file.name, 150).replace(/[\\/\x00-\x1f\x7f]/g, '_') || 'Файл';
  return { id: crypto.randomUUID(), name, type: file.type, size: bytes.length, bytes };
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

function saveCMS(state, input, revision, reason = 'save') {
  if (state.revision !== revision) failure('Настройки уже изменены. Обновите страницу.', 409);
  const cms = validateCMS(input);
  state.history.unshift({ id: state.revision, revision: state.revision, createdAt: stamp(), reason, cms: state.cms });
  state.history = state.history.slice(0, 30);
  state.cms = cms;
  state.revision++;
  return json({ ok: true, cms, revision: state.revision });
}

function editProject(state, method, data, id) {
  const index = id ? state.projects.findIndex(project => project.id === id) : -1;
  if (id && index < 0) failure('Проект не найден.', 404);
  if (method === 'DELETE') {
    state.projects.splice(index, 1);
    return json({ ok: true });
  }
  const previous = state.projects[index];
  const project = {
    ...pick({ ...previous, ...data }, projectFields),
    id: id || crypto.randomUUID(), enabled: data.enabled ?? previous?.enabled ?? true,
    order: Number(data.order ?? previous?.order ?? 0)
  };
  if (!project.title || !safeCMSURL(project.image, { image: true })) failure('Проверьте название и адрес изображения.');
  if (!Number.isFinite(project.order)) failure('Укажите порядок числом.');
  if (id) state.projects[index] = project;
  else state.projects.unshift(project);
  return json({ ok: true, project }, id ? 200 : 201);
}

function adminRoute(state, blobs, method, route, data) {
  if (route === 'login' && method === 'POST') {
    state.session = Date.now() + 8 * 60 * 60 * 1000;
    return json({ ok: true, role: 'admin' });
  }
  if (state.session <= Date.now()) failure('Войдите в демо-админку.', 401);
  if (route === 'logout' && method === 'POST') {
    state.session = 0;
    return json({ ok: true });
  }
  if (route === 'me' && method === 'GET') return json({ authenticated: true, role: 'admin' });
  if (route === 'cms' && method === 'PUT') return saveCMS(state, data.cms, data.revision);
  if (method === 'GET' && ['cms','cms/export'].includes(route)) {
    return json({ cms: state.cms, revision: state.revision }, 200, route.endsWith('/export')
      ? { 'Content-Disposition': 'attachment; filename="razmetka59-cms.json"' } : {});
  }
  if (route === 'cms/history' && method === 'GET') {
    return json({ history: state.history.map(({ cms, ...metadata }) => metadata) });
  }
  if (route === 'cms/restore' && method === 'POST') {
    const version = state.history.find(entry => entry.id === Number(data.id));
    if (!version) failure('Версия не найдена.', 404);
    return saveCMS(state, version.cms, data.revision, 'restore');
  }
  if (route === 'media' && method === 'POST') {
    const { bytes, ...info } = decodeFile(data, Object.keys(imageTypes), 10);
    const filename = info.id + imageTypes[info.type];
    const media = { ...info, url: base.pathname + 'uploads/' + filename, createdAt: stamp() };
    blobs.put(new Blob([bytes], { type: info.type }), filename);
    state.media.unshift(media);
    return json({ ok: true, media }, 201);
  }
  if (method === 'GET' && ['leads','media','prices','settings','projects'].includes(route)) {
    return json({ [route]: state[route] });
  }
  if (route.startsWith('leads/') && method === 'PATCH') {
    const lead = state.leads.find(item => item.id === route.slice(6));
    if (!lead) failure('Заявка не найдена.', 404);
    if (!statuses.has(data.status)) failure('Недопустимый статус.');
    Object.assign(lead, { status: data.status, note: str(data.note) });
    return json({ ok: true });
  }
  if (route === 'settings' && method === 'PUT') {
    state.settings = pick(data.settings || {}, settingsFields);
    return json({ ok: true, settings: state.settings });
  }
  if (route === 'prices' && method === 'PUT') {
    if (!Array.isArray(data.prices) || data.prices.length > 200 ||
        data.prices.some(item => !item?.id || !Number.isFinite(Number(item.price)) || Number(item.price) < 0)) {
      failure('Проверьте идентификаторы и значения тарифов.');
    }
    state.prices = data.prices.map(item => ({
      ...pick(item, ['id','category','name','unit','note']), price: Number(item.price)
    }));
    return json({ ok: true, prices: state.prices });
  }
  if (route === 'projects' && method === 'POST') return editProject(state, method, data);
  if (route.startsWith('projects/') && ['PUT','DELETE'].includes(method)) {
    return editProject(state, method, data, route.slice(9));
  }
  failure('Маршрут не найден.', 404);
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
    if (!path.startsWith('api/')) {
      const available = await transact(false, state => path === 'page.html'
        ? state.cms.customPages?.some(page => page.enabled !== false && page.slug === url.searchParams.get('slug'))
        : state.cms.pages[pages[path]]?.enabled !== false);
      if (available) return fetch(request);
      return Response.redirect(new URL('404.html', base), 302);
    }
    const data = ['POST','PUT','PATCH'].includes(method) ? await request.json() : {};
    return await transact(method !== 'GET', (state, blobs) => {
      if (path === 'api/public' && method === 'GET') return json({
        demo: true, settings: state.settings, prices: state.prices, projects: active(state.projects),
        cms: state.cms, services: active(state.cms.services), faq: active(state.cms.faq)
      });
      if (path === 'api/leads' && method === 'POST') return addLead(state, blobs, data);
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
