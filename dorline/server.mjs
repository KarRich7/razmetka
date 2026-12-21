import http from 'node:http';
import { createGzip } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCMSStore } from './cms-backend.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DORLINE_DATA_DIR ? resolve(process.env.DORLINE_DATA_DIR) : join(root, 'data');
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(join(dataDir, 'dorline.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT NOT NULL, service TEXT NOT NULL, message TEXT NOT NULL, createdAt TEXT NOT NULL, status TEXT NOT NULL, note TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, leadId TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE, name TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, data BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, at TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL);`);
try { db.exec("ALTER TABLE leads ADD COLUMN calculation TEXT NOT NULL DEFAULT 'null'"); } catch(e) { if (!String(e.message).includes('duplicate column')) throw e; }
const get = key => { const row = db.prepare('SELECT value FROM config WHERE key=?').get(key); return row ? JSON.parse(row.value) : null; };
const set = (key, value) => db.prepare('INSERT INTO config(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, JSON.stringify(value));
const defaults = {
 settings: {company:'Разметка 59', phone:'', email:'', address:'', hours:'Пн–Пт, 9:00–18:00', heroTitle:'Разметка парковок и территорий краской', heroText:'Наносим линии разметочным аппаратом, а номера, стрелки и обозначения — по трафаретам. Работаем на парковках, складах и территориях предприятий.', aboutText:'Выполняем разметку краской с помощью специального аппарата и трафаретов. Размечаем парковочные места, проезды, проходы и зоны предприятий.'},
 prices: [
  {id:'paint',category:'material',name:'Краска',unit:'м²',price:150,note:''},
  {id:'numbering',category:'extra',name:'Нумерация',unit:'шт.',price:100,note:''},
  {id:'arrows',category:'extra',name:'Стрелки',unit:'шт.',price:500,note:''},
  {id:'icons',category:'extra',name:'Пиктограммы',unit:'шт.',price:500,note:''},
  {id:'accessible',category:'extra',name:'Места для маломобильных групп',unit:'шт.',price:700,note:''},
  {id:'night',category:'extra',name:'Ночные работы',unit:'%',price:20,note:''},
  {id:'departure',category:'config',name:'Выезд',unit:'₽',price:3000,note:''},
  {id:'minimum',category:'config',name:'Минимальная стоимость заказа',unit:'₽',price:10000,note:''},
  {id:'vat',category:'config',name:'НДС',unit:'%',price:20,note:''},
  {id:'place_area',category:'config',name:'Площадь линий на одно место',unit:'м²',price:0.5,note:''},
  {id:'region',category:'config',name:'Региональный коэффициент',unit:'коэфф.',price:1.2,note:''},
  {id:'concrete',category:'config',name:'Коэффициент бетонного покрытия',unit:'коэфф.',price:1.2,note:''}],
 services: [
  {id:'parking',title:'Разметка парковочных мест',description:'Линии машиномест, нумерация и обозначения краской.',icon:'parking'},
  {id:'underground',title:'Разметка паркингов',description:'Парковочные места и направления движения в закрытых паркингах.',icon:'parking'},
  {id:'warehouse',title:'Разметка складов',description:'Проходы, проезды и рабочие зоны на складах и производствах.',icon:'factory'},
  {id:'road',title:'Разметка проездов',description:'Линии и направляющие обозначения на подъездных путях и внутренних проездах.',icon:'road'},
  {id:'stencils',title:'Нанесение по трафаретам',description:'Номера, стрелки, пиктограммы и надписи краской по трафаретам.',icon:'sign'},
  {id:'territory',title:'Территории предприятий',description:'Разметка площадок, зон движения и мест стоянки на территории предприятия.',icon:'factory'}],
 projects: [],
 faq: [
  {question:'Как рассчитывается стоимость работ?',answer:'Стоимость разметки краской зависит от объёма линий, количества трафаретных обозначений, состояния покрытия и условий работы. Для расчёта отправьте план или фотографии объекта.'},
  {question:'Как вы наносите разметку?',answer:'Работаем краской: линии наносим специальным разметочным аппаратом, а номера, стрелки и пиктограммы — по трафаретам.'},
  {question:'Можно ли нанести разметку на действующей территории?',answer:'Да, график и организацию работ согласуем с учётом работы объекта.'}]
};
for (const [key, value] of Object.entries(defaults)) if (get(key) === null) set(key, value);
// One-time, repeatable transition from the starter catalogue to the confirmed paint-only work.
// Customer contacts, projects, leads, files, prices and credentials are not reset.
if (get('paintOnlyCatalogueVersion') !== 1) {
 db.exec('BEGIN IMMEDIATE');
 try {
  const settings = get('settings') || {};
  const legacyText = {
   heroTitle:'Дорожная разметка и разметка парковок под ключ',
   heroText:'Нанесение дорожной разметки, разметка парковочных мест, паркингов, складов и территорий предприятий. Рассчитаем стоимость по вашему проекту.',
   aboutText:'Помогаем организовать безопасное движение на дорогах и территориях. Подбираем материалы и технологию под условия объекта.'
  };
  for (const [key, value] of Object.entries(legacyText)) if (!settings[key] || settings[key] === value) settings[key] = defaults.settings[key];
  set('settings', settings);
  set('services', defaults.services);
  const extraIds = new Set(['numbering','arrows','icons','accessible','night']);
  const prices = (get('prices') || []).filter(item => item.category === 'config' || (item.category === 'material' && item.id === 'paint') || (item.category === 'extra' && extraIds.has(item.id)));
  if (!prices.some(item => item.id === 'paint')) prices.unshift(defaults.prices.find(item => item.id === 'paint'));
  set('prices', prices);
  const faq = (get('faq') || []).filter(item => !['Как рассчитывается стоимость работ?','Какие материалы вы используете?','Как вы наносите разметку?'].includes(item.question));
  set('faq', [...defaults.faq.slice(0,2), ...faq]);
  set('paintOnlyCatalogueVersion', 1);
  db.exec('COMMIT');
 } catch (error) { db.exec('ROLLBACK'); throw error; }
}
if (!get('adminPassword')) {
 const password = process.env.ADMIN_PASSWORD;
 if (!password || password.length < 12) { console.error('Для первого запуска задайте ADMIN_PASSWORD длиной не менее 12 символов.'); process.exit(1); }
 const salt = randomBytes(16).toString('hex');
 set('adminPassword', {salt, hash:scryptSync(password, salt, 64).toString('hex')});
 console.log('Пароль администратора сохранён.');
}
let siteVersion=randomUUID();
const audit = (action, detail='') => {
 if(/^(cms_updated|cms_restored|settings_updated|prices_updated|project_)/.test(action))siteVersion=randomUUID();
 return db.prepare('INSERT INTO audit(at,action,detail) VALUES (?,?,?)').run(new Date().toISOString(), action, String(detail).slice(0,500));
};
const cmsStore = createCMSStore({db,get,set,root});
const rates = new Map();
function limited(key, max, period) {
 const now = Date.now(); let v = rates.get(key);
 if (!v || now - v.start >= period) v = {start:now,count:0};
 v.count++; rates.set(key, v);
 if (rates.size > 10000) for (const [k, x] of rates) if (now - x.start > 3600000) rates.delete(k);
 return v.count > max;
}
const hashToken = token => createHash('sha256').update(token).digest('hex');
function auth(req) {
 const token = (req.headers.cookie || '').split(';').map(s=>s.trim()).find(s=>s.startsWith('dorline_session='))?.slice('dorline_session='.length);
 if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
 const session = db.prepare('SELECT expires FROM sessions WHERE token=?').get(hashToken(token));
 return !!session && session.expires > Date.now();
}
function reply(res, status, value, headers={}) {
 res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});
 res.end(JSON.stringify(value));
}
function sendPublic(req, res, status, contentType, data, headers={}) {
  const compressible = /^(text\/|application\/(json|javascript)|image\/svg)/.test(contentType);
  const gzip = req.headers['accept-encoding']?.split(',').some(entry => {
    const [encoding, q] = entry.trim().split(/\s*;\s*q=/i);
    return encoding.toLowerCase() === 'gzip' && (q === undefined || Number(q) > 0);
  });
  if (compressible) res.setHeader('Vary', 'Accept-Encoding');
  const compress = compressible && gzip && data.length >= 1024;
  if (compress) res.setHeader('Content-Encoding', 'gzip');
  res.writeHead(status, {'Content-Type':contentType, 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', ...headers});
  if (req.method === 'HEAD') return res.end();
  if (!compress) return res.end(data);
  const stream = createGzip({level: 4});
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  stream.end(data);
}
function fail(status,message) { const e = new Error(message); e.status = status; throw e; }
async function body(req, max=21*1024*1024) {
 let n=0, chunks=[];
 for await (const chunk of req) { n+=chunk.length; if(n>max) fail(413,'Слишком большой запрос'); chunks.push(chunk); }
 try { const data = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error(); return data; } catch { fail(400,'Некорректный JSON'); }
}
const str = (v, max=1000) => typeof v === 'string' ? v.trim().slice(0,max) : '';
const fields = (obj, keys, max=1000) => Object.fromEntries(keys.map(k=>[k,str(obj?.[k],max)]));
const projectFields = ['title','category','location','year','area','description','image','surface','duration','result'];
const settingsFields = ['company','phone','email','address','hours','serviceRegion','heroTitle','heroText','aboutText'];
const leadScopes = new Map([
 ['new','Нанесение впервые'],
 ['refresh','Обновление разметки'],
 ['relayout','Изменение схемы'],
]);
const priceFields = ['id','category','name','unit','price','note'];
const allowedStatus = new Set(['new','contacted','estimate','proposal','negotiation','in_progress','done','rejected']);
function safeImageUrl(url) { return !url || /^https?:\/\//i.test(url) || (url.startsWith('/') && !url.startsWith('//')); }
function projectInput(input, previous={}) {
 if(input.enabled!==undefined && typeof input.enabled!=='boolean') fail(400,'Показ проекта должен быть логическим значением');
 const order=Number(input.order??previous.order??0);
 if(!Number.isFinite(order))fail(400,'Порядок проекта должен быть числом');
 return {...fields({...previous,...input},projectFields,4000),enabled:input.enabled??previous.enabled??true,order};
}
function validFiles(input, limits={}) {
 if (input == null) return [];
 const maxFiles=Number(limits.maxFiles ?? 3), maxFileMB=Number(limits.maxFileMB ?? 5);
 const allowedTypes=limits.allowedTypes || ['application/pdf','image/jpeg','image/png','image/webp'];
 if (!Array.isArray(input) || input.length>maxFiles) fail(400,`Допустимо не более ${maxFiles} файлов`);
 return input.map(f => {
  const name = str(f?.name,150).replace(/[\\/\x00-\x1f\x7f]/g,'_');
  const type = str(f?.type,100).toLowerCase();
  if (!name || typeof f?.data !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(f.data)) fail(400,'Некорректный файл');
  const data=Buffer.from(f.data,'base64');
  if (!data.length || data.length>maxFileMB*1024*1024) fail(400,`Размер файла должен быть не более ${maxFileMB} МБ`);
  if(!allowedTypes.includes(type)) fail(400,'Этот тип файла отключён в настройках формы');
  const ok = (type==='application/pdf' && data.subarray(0,5).toString()==='%PDF-') || (type==='image/jpeg' && data[0]===0xff && data[1]===0xd8 && data[2]===0xff) || (type==='image/png' && data.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) || (type==='image/webp' && data.subarray(0,4).toString()==='RIFF' && data.subarray(8,12).toString()==='WEBP');
  if (!ok) fail(400,'Поддерживаются только PDF, JPEG, PNG и WebP');
  return {id:randomUUID(),name,type,size:data.length,data};
 });
}
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.ico':'image/x-icon','.woff2':'font/woff2'};
const publicRoot = resolve(root,'public');
const server = http.createServer(async (req,res)=>{
 try {
  const url = new URL(req.url, 'http://localhost'); const path = url.pathname; const method=req.method;
  res.setHeader('X-Frame-Options',path === '/motion.html' || (url.searchParams.get('preview')==='live' && /^\/(?:index\.html|services\.html|projects\.html|calculator\.html|contacts\.html|articles\.html|service\.html|page\.html)?$/.test(path)) ? 'SAMEORIGIN' : 'DENY'); res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  if (path.startsWith('/api/')) {
   const ip=req.socket.remoteAddress || 'unknown';
   if (limited('all:'+ip,300,60000)) return reply(res,429,{error:'Слишком много запросов'});
   if (['POST','PUT','PATCH','DELETE'].includes(method) && req.headers.origin) {
    let origin; try { origin = new URL(req.headers.origin); } catch { return reply(res,403,{error:'Недопустимый источник'}); }
    if (origin.host !== req.headers.host || !['http:','https:'].includes(origin.protocol)) return reply(res,403,{error:'Недопустимый источник'});
   }
   if (method==='GET' && path==='/api/version') return reply(res,200,{version:siteVersion});
   if (method==='GET' && path==='/api/public') {
     const data={version:siteVersion,...Object.fromEntries(['settings','prices'].map(k=>[k,get(k)])),projects:(get('projects')||[]).filter(p=>p.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0)),...cmsStore.publicData()};
     return sendPublic(req,res,200,mime['.json'],JSON.stringify(data));
   }
   if (method==='POST' && path==='/api/leads') {
    if(limited('lead:'+ip,8,3600000)) return reply(res,429,{error:'Слишком много заявок, попробуйте позже'});
    const formConfig=cmsStore.read().cms.forms;
    if(formConfig.enabled===false) return reply(res,403,{error:'Приём заявок временно отключён'});
    const b=await body(req,Math.min(140*1024*1024,Math.ceil(Number(formConfig.maxFiles||0)*Number(formConfig.maxFileMB||0)*1024*1024*4/3)+1024*1024)); const lead=fields(b,['name','phone','email','service','message'],4000);
    if ((formConfig.nameEnabled!==false&&formConfig.nameRequired!==false&&!lead.name) || (formConfig.phoneEnabled!==false&&formConfig.phoneRequired!==false&&!lead.phone) || (formConfig.emailEnabled!==false&&formConfig.emailRequired===true&&!lead.email) || (formConfig.consentEnabled!==false&&formConfig.consentRequired!==false&&b.consent!==true)) return reply(res,400,{error:'Заполните обязательные поля и согласие на обработку данных'});
    if(lead.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email)) return reply(res,400,{error:'Укажите корректный email'});
    const location = str(b.location,180);
    const scope = leadScopes.get(b.scope);
    const callback = b.request === 'callback';
    if (callback && (!lead.phone || formConfig.phoneEnabled === false)) return reply(res,400,{error:'Укажите номер телефона для звонка'});
    const object = callback ? str(b.object,150) : '';
    const leadMessage = [callback && 'Запрос обратного звонка', object && `Тип объекта: ${object}`, location && `Объект: ${location}`, scope && `Задача: ${scope}`, lead.message].filter(Boolean).join('\n');
    const files=validFiles(b.files,formConfig); const id=randomUUID();
    db.exec('BEGIN'); try {
     const calculation = b.calculation && typeof b.calculation === 'object' && !Array.isArray(b.calculation) ? JSON.stringify(b.calculation) : 'null'; if(calculation.length>12000) fail(400,'Слишком много данных расчёта');
     db.prepare('INSERT INTO leads(id,name,phone,email,service,message,createdAt,status,note,calculation) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id,lead.name.slice(0,150),lead.phone.slice(0,80),lead.email.slice(0,200),lead.service.slice(0,200),leadMessage,new Date().toISOString(),'new','',calculation);
     const insert=db.prepare('INSERT INTO files VALUES (?,?,?,?,?,?)'); for (const f of files) insert.run(f.id,id,f.name,f.type,f.size,f.data);
     audit('lead_created',id); db.exec('COMMIT');
    } catch(e) { db.exec('ROLLBACK'); throw e; }
    return reply(res,201,{ok:true,id});
   }
   if (method==='POST' && path==='/api/admin/login') {
    if(limited('login:'+ip,10,15*60000)) return reply(res,429,{error:'Слишком много попыток входа'});
    const b=await body(req,4096); const stored=get('adminPassword'); const attempt=scryptSync(typeof b.password==='string' ? b.password.slice(0,1024) : '',stored.salt,64); const expected=Buffer.from(stored.hash,'hex');
    if(!timingSafeEqual(attempt,expected)) { audit('login_failed'); return reply(res,401,{error:'Неверный пароль'}); }
    const token=randomBytes(32).toString('hex'); db.prepare('DELETE FROM sessions WHERE expires<?').run(Date.now()); db.prepare('INSERT INTO sessions VALUES (?,?)').run(hashToken(token),Date.now()+8*3600000); audit('login');
    return reply(res,200,{ok:true,role:'admin'},{'Set-Cookie':`dorline_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${process.env.COOKIE_SECURE==='true' ? '; Secure' : ''}`});
   }
   if (path.startsWith('/api/admin/')) {
    if (!auth(req)) return reply(res,401,{error:'Требуется вход'});
    if(path==='/api/admin/cms' && method==='GET') return reply(res,200,cmsStore.read());
    if(path==='/api/admin/cms' && method==='PUT') {const b=await body(req,5*1024*1024);const result=cmsStore.save(b.cms,b.revision);audit('cms_updated',result.revision);return reply(res,200,{ok:true,...result});}
    if(path==='/api/admin/cms/history' && method==='GET') return reply(res,200,{history:cmsStore.history()});
    if(path==='/api/admin/cms/restore' && method==='POST') {const b=await body(req,4096);if(!Number.isInteger(Number(b.id)))return reply(res,400,{error:'Некорректный номер версии'});const result=cmsStore.restore(Number(b.id),b.revision);audit('cms_restored',b.id);return reply(res,200,{ok:true,...result});}
    if(path==='/api/admin/cms/export' && method==='GET') return reply(res,200,cmsStore.read(),{'Content-Disposition':'attachment; filename="razmetka59-cms.json"'});
    if(path==='/api/admin/media' && method==='GET') return reply(res,200,{media:cmsStore.listMedia()});
    if(path==='/api/admin/media' && method==='POST') {const b=await body(req,15*1024*1024);const media=cmsStore.uploadMedia(b);audit('media_uploaded',media.id);return reply(res,201,{ok:true,media});}
    if(method==='GET' && path==='/api/admin/me') return reply(res,200,{authenticated:true,role:'admin'});
    if(method==='POST' && path==='/api/admin/logout') { const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('dorline_session='))?.split('=')[1]; if(token) db.prepare('DELETE FROM sessions WHERE token=?').run(hashToken(token)); audit('logout'); return reply(res,200,{ok:true},{'Set-Cookie':'dorline_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'}); }
    if(method==='GET' && path==='/api/admin/leads') { const leads=db.prepare('SELECT * FROM leads ORDER BY createdAt DESC LIMIT 1000').all(); const q=db.prepare('SELECT id,name,type,size FROM files WHERE leadId=?'); for(const lead of leads) { lead.files=q.all(lead.id).map(f=>({...f,url:'/api/admin/files/'+f.id})); try { lead.calculation=JSON.parse(lead.calculation); } catch { lead.calculation=null; } } return reply(res,200,{leads}); }
    const leadMatch=path.match(/^\/api\/admin\/leads\/([a-f0-9-]+)$/);
    if(method==='PATCH' && leadMatch) { const b=await body(req,16000); const existing=db.prepare('SELECT * FROM leads WHERE id=?').get(leadMatch[1]); if(!existing) return reply(res,404,{error:'Заявка не найдена'}); const status=b.status===undefined?existing.status:b.status; if(!allowedStatus.has(status)) return reply(res,400,{error:'Недопустимый статус'}); const note=b.note===undefined?existing.note:str(b.note,4000); db.prepare('UPDATE leads SET status=?,note=? WHERE id=?').run(status,note,leadMatch[1]); audit('lead_updated',leadMatch[1]); return reply(res,200,{ok:true}); }
    const fileMatch=path.match(/^\/api\/admin\/files\/([a-f0-9-]+)$/);
    if(method==='GET' && fileMatch) { const f=db.prepare('SELECT * FROM files WHERE id=?').get(fileMatch[1]); if(!f) return reply(res,404,{error:'Файл не найден'}); audit('file_downloaded',f.id); res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':f.size,'Content-Disposition':`attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(f.name)}`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}); return res.end(f.data); }
    for(const key of ['settings','prices']) if(path==='/api/admin/'+key) {
      if(method==='GET') return reply(res,200,{[key]:get(key)});
      if(method==='PUT') { const b=await body(req,300000); if(key==='settings') { if(!b.settings || typeof b.settings!=='object' || Array.isArray(b.settings)) return reply(res,400,{error:'Некорректные настройки'}); set(key,fields(b.settings,settingsFields,4000)); } else { if(!Array.isArray(b.prices) || b.prices.length>200) return reply(res,400,{error:'Некорректные цены'}); if(b.prices.some(p=>!Number.isFinite(Number(p?.price)) || Number(p.price)<0)) return reply(res,400,{error:'Цена должна быть неотрицательным числом'}); set(key,b.prices.map(p=>({...fields(p,priceFields,500),id:str(p?.id,100)||randomUUID(),price:Number(p.price)}))); } audit(key+'_updated'); return reply(res,200,{ok:true,[key]:get(key)}); }
    }
    if(path==='/api/admin/projects' && method==='GET') return reply(res,200,{projects:get('projects')});
    if(path==='/api/admin/projects' && method==='POST') { const b=await body(req,30000); const p={id:randomUUID(),...projectInput(b)}; if(!p.title || !safeImageUrl(p.image)) return reply(res,400,{error:'Укажите название и допустимый адрес изображения'}); const projects=get('projects'); if(projects.length>=200) return reply(res,400,{error:'Слишком много проектов'}); projects.unshift(p); set('projects',projects); audit('project_created',p.id); return reply(res,201,{ok:true,project:p}); }
    const projectMatch=path.match(/^\/api\/admin\/projects\/([a-f0-9-]+)$/);
    if(projectMatch && ['PUT','DELETE'].includes(method)) { const projects=get('projects'); const i=projects.findIndex(p=>p.id===projectMatch[1]); if(i<0) return reply(res,404,{error:'Проект не найден'}); if(method==='DELETE') projects.splice(i,1); else { const b=await body(req,30000); const p={id:projectMatch[1],...projectInput(b,projects[i])}; if(!p.title || !safeImageUrl(p.image)) return reply(res,400,{error:'Укажите название и допустимый адрес изображения'}); projects[i]=p; } set('projects',projects); audit(method==='DELETE'?'project_deleted':'project_updated',projectMatch[1]); return reply(res,200,{ok:true,project:projects[i]||null}); }
   }
   return reply(res,404,{error:'Маршрут не найден'});
  }
  if(method!=='GET' && method!=='HEAD') return reply(res,405,{error:'Метод не поддерживается'});
  let pathname; try { pathname=decodeURIComponent(path); } catch { return reply(res,400,{error:'Некорректный путь'}); }
  if(pathname.includes('\0') || pathname.split('/').some(x=>x.startsWith('.'))) return reply(res,404,{error:'Не найдено'});
  if(pathname==='/') pathname='/index.html'; if(pathname==='/admin') pathname='/admin.html';
  const cmsPageIds={'/index.html':'home','/services.html':'services','/projects.html':'projects','/calculator.html':'calculator','/contacts.html':'contacts','/articles.html':'articles','/service.html':'service'};
  const missing = error => req.headers.accept?.includes('text/html')
    ? sendPublic(req,res,404,mime['.html'],readFileSync(join(publicRoot,'404.html')))
    : reply(res,404,{error});
  if(cmsPageIds[pathname] || pathname==='/page.html') {
    const content=cmsStore.read().cms;
    if(cmsPageIds[pathname] && content.pages[cmsPageIds[pathname]]?.enabled===false) return missing('Страница отключена');
    if(pathname==='/page.html' && !(content.customPages||[]).some(page=>page.enabled!==false&&page.slug===url.searchParams.get('slug'))) return missing('Страница не найдена');
  }
  const filename=resolve(publicRoot,'.'+pathname);
  if(!filename.startsWith(publicRoot+sep) || !existsSync(filename)) return missing('Не найдено');
  const info=statSync(filename);
  if(!info.isFile()) return missing('Не найдено');
  const etag=`W/"${info.size}-${info.mtimeMs}"`;
  const headers={'Cache-Control':'no-cache',ETag:etag};
  if(req.headers['if-none-match']===etag) {
    res.writeHead(304,headers);
    return res.end();
  }
  return sendPublic(req,res,200,mime[extname(filename).toLowerCase()] || 'application/octet-stream',readFileSync(filename),headers);
 } catch(e) { console.error(e); if(!res.headersSent) reply(res,e.status||500,{error:e.status?e.message:'Ошибка сервера'}); else res.end(); }
});
const port=Number(process.env.PORT||3000); server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log(`Разметка 59: http://${process.env.HOST||'127.0.0.1'}:${server.address().port}`));

