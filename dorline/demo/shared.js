import { validateCMS, safeCMSURL, failure, imageTypes } from './demo-validation.js';

const base=new URL('.',import.meta.url);
const stamp = () => new Date().toISOString();
const json = (value, status = 200, headers = {}) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store', ...headers }
});
const str = (value, limit = 4000) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const pick = (source, keys) => Object.fromEntries(keys.map(key => [key, str(source[key])]));
const statuses = new Set(['new','contacted','estimate','proposal','negotiation','in_progress','done','rejected']);
const projectFields = ['title', 'category', 'location', 'year', 'area', 'description', 'image', 'surface', 'duration', 'result'];
const settingsFields = ['company', 'phone', 'email', 'address', 'hours', 'serviceRegion', 'heroTitle', 'heroText', 'aboutText'];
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


export {adminRoute, decodeFile, json, imageTypes};
export const branch='site-data';
export const repo='https://api.github.com/repos/KarRich7/razmetka';
export function decode(content){
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content),c=>c.charCodeAt(0))));
}
export const raw='https://raw.githubusercontent.com/KarRich7/razmetka/'+branch+'/';
const different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);

// Only site content crosses devices. Never include a browser session, leads or attachments.
export function snapshot(initial,site){
  const output={version:site.version,revision:site.revision,fields:{},cms:{},pages:{}};
  for(const key of ['settings','prices','projects','media']){
    if(different(site[key],initial[key]))output.fields[key]=site[key];
  }
  for(const [key,value] of Object.entries(site.cms)){
    if(key!=='pages' && different(value,initial.cms[key]))output.cms[key]=value;
  }
  for(const [id,page] of Object.entries(site.cms.pages)){
    const base=initial.cms.pages[id];
    if(!base)continue;
    const elements=new Map(base.elements.map(item=>[item.id,item]));
    const changes={};
    for(const [key,value] of Object.entries(page)){
      if(key!=='elements' && different(value,base[key]))changes[key]=value;
    }
    const edited={};
    for(const item of page.elements){
      const original=elements.get(item.id);
      if(!original || !different(item,original))continue;
      const fields={};
      for(const field of ['visible','text','attrs','style','order']){
        if(different(item[field],original[field]))fields[field]=item[field];
      }
      if(Object.keys(fields).length)edited[item.id]=fields;
    }
    if(Object.keys(edited).length||Object.keys(changes).length)output.pages[id]={changes,edited};
  }
  return output;
}
export function hydrate(initial,record){
  const data=structuredClone(initial);
  for(const key of ['settings','prices','projects','media']){
    if(record.fields?.[key])data[key]=record.fields[key];
  }
  for(const key of Object.keys(data.cms)){
    if(key!=='pages' && record.cms?.[key]!==undefined)data.cms[key]=record.cms[key];
  }
  for(const [id,page] of Object.entries(data.cms.pages)){
    const patch=record.pages?.[id];
    if(!patch)continue;
    Object.assign(page,patch.changes);
    for(const item of page.elements)Object.assign(item,patch.edited[item.id]);
  }
  data.version=record.version;
  data.revision=record.revision;
  data.media??=[];
  return data;
}
