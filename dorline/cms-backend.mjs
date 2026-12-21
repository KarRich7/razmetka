import {readFileSync, mkdirSync, writeFileSync, unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

import {clone, object, failure, imageTypes, validateCMS} from './cms-validation.mjs';
export {validateCMS, safeCMSURL} from './cms-validation.mjs';

function readJSON(path) { try {return JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,''));} catch {return {};} }
function mergeMissing(stored,defaults) {
  if(!object(stored)||!object(defaults))return stored===undefined?clone(defaults):stored;
  for(const [key,value] of Object.entries(defaults)){
    if(stored[key]===undefined)stored[key]=clone(value);
    else if(object(stored[key])&&object(value))mergeMissing(stored[key],value);
  }
  return stored;
}

function updateDefaultFields(saved,previous,next) {
  for(const [key,value] of Object.entries(previous)){
    if(next[key]!==undefined && JSON.stringify(saved[key])===JSON.stringify(value)) saved[key]=clone(next[key]);
  }
}

const previousGalleryItems = [
  {image:'/gallery/parking-aerial.jpg',title:'Парковочные места',description:'Линии машиномест, проезды и трафаретные обозначения.',credit:'Robert Ruggiero / Unsplash',source:'https://unsplash.com/photos/KYo5NoCDnN4',enabled:true},
  {image:'/gallery/indoor-parking.jpg',title:'Закрытые паркинги',description:'Линии на покрытии внутри помещений.',credit:'David Underland / Unsplash',source:'https://unsplash.com/photos/ZYvo9IAWtbQ',enabled:true},
  {image:'/gallery/painted-lines.jpg',title:'Открытые площадки',description:'Разделение парковочных мест на асфальте.',credit:'Claudio Schwarz / Unsplash',source:'https://unsplash.com/photos/60t5lnCxZNs',enabled:true}
];

export function createCMSDefaults({get,root}) {
  const settings=get('settings')||{};
  const seed=readJSON(join(root,'public','cms-seed.json'));
  const collections=readJSON(join(root,'public','collections-defaults.json'));
  const calculator=readJSON(join(root,'public','calculator-defaults.json'));
  const pageInfo={home:['Главная','/'],services:['Услуги','/services.html'],projects:['Наши работы','/projects.html'],calculator:['Калькулятор','/calculator.html'],contacts:['Контакты','/contacts.html'],articles:['Статьи','/articles.html'],service:['Услуга','/service.html']};
  const pages=Object.fromEntries(Object.entries(pageInfo).map(([id,[title,url]])=>[id,{enabled:true,title:`${title} — ${settings.company||'Разметка 59'}`,description:'',url,elements:[]}]));
  const result={schemaVersion:1,
    brand:{company:settings.company||'Разметка 59',logo:'/logo-hd.png',logoAlt:'Разметка 59',logoWidth:234,footerText:'',footerNote:'',ctaText:'Оставить заявку',ctaUrl:'/contacts.html'},
    theme:{ink:'#202722',muted:'#555d55',accent:'#304337',background:'#f5f3ed',fontFamily:'Manrope, Arial, sans-serif',baseFontSize:16,containerWidth:1280,radius:14,headerHeight:76},
    navigation:Object.entries(pageInfo).filter(([id])=>id!=='service').map(([id,[label,url]],order)=>({id,label,url,visible:true,footer:['services','calculator','contacts'].includes(id),order})),
    pages,
    services:(get('services')||[]).map((service,order)=>{
      const {price, ...detail}=collections.serviceDetails?.[service.id]||{};
      const entry={...service,enabled:true,order,intro:service.description||'',uses:detail.uses||'',materials:detail.materials||'',priceId:price||'paint'};
      updateDefaultFields(entry,collections.previousCopy?.services?.[service.id]||{},detail);
      return entry;
    }),
    articles:collections.articles||[],faq:(get('faq')||[]).map((item,index)=>{
      const entry={id:`faq-${index+1}`,enabled:true,order:index,...item};
      updateDefaultFields(entry,collections.previousCopy?.faq?.[item.question]||{},{answer:collections.faqAnswers?.[item.question]});
      return entry;
    }),
    gallery:{enabled:true,mode:'auto',limit:3,items:[]},
    socials:[{id:'avito',label:'Мы на Авито',url:'',icon:'/social/avito.svg',enabled:true,home:true,contacts:true,footer:true},{id:'vk',label:'Мы ВКонтакте',url:'',icon:'/social/vk.svg',enabled:true,home:true,contacts:true,footer:true}],
    calculator:Object.keys(calculator).length?calculator:{enabled:true,materialPriceId:'paint',formula:'max((base + extras) * surface * region * night + departure, minimum) * (1 + vat / 100)'},
    forms:{enabled:true,maxFiles:3,maxFileMB:5,allowedTypes:['image/jpeg','image/png','image/webp','application/pdf'],nameRequired:true,phoneRequired:true,emailRequired:false,consentRequired:true,successMessage:'Заявка №{id} сохранена. Спасибо за обращение!'},labels:{},customPages:[]
  };
  // Source content provides the same DOM identifiers used by the public renderer.
  const seedValue=seed.cms||seed;
  for(const [key,value] of Object.entries(seedValue))if(value!==undefined){if(object(value)&&object(result[key]))result[key]=mergeMissing(clone(value),result[key]);else result[key]=clone(value);}
  // Collection files are canonical initial copies, and are not changed on subsequent saves.
  const prices=get('prices') || [];
  const underground=result.calculator.underground;
  for(const [field,id] of Object.entries({rate:result.calculator.ratePriceId,minimum:'minimum',departure:'departure',areaPerPlace:'place_area'})){
    const row=prices.find(p=>p.id===id);
    if(row && underground) underground[field]=Number(row.price);
  }
  return validateCMS(result);
}

export function createCMSStore({db,get,set,root}) {
  db.exec(`CREATE TABLE IF NOT EXISTS cms_revisions(id INTEGER PRIMARY KEY AUTOINCREMENT,revision INTEGER NOT NULL,createdAt TEXT NOT NULL,reason TEXT NOT NULL,content TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cms_media(id TEXT PRIMARY KEY,name TEXT NOT NULL,type TEXT NOT NULL,size INTEGER NOT NULL,url TEXT NOT NULL,createdAt TEXT NOT NULL);`);
  const initial=createCMSDefaults({get,root});
  const collections=readJSON(join(root,'public','collections-defaults.json'));
  const currentArticles=new Map(initial.articles.map(item=>[item.id,item]));
  const previousTheme={ink:'#202521',muted:'#666d66',accent:'#f2d32a',background:'#f6f7f4',baseFontSize:15,radius:8,headerHeight:92,mobileHeaderHeight:74,tabletHeaderHeight:78,heroHeight:570,heroRadius:18};
  const refreshDefaults=cms=>{
    const migrateGallery = !Object.hasOwn(cms.categories || {},'playground');
    mergeMissing(cms,initial);
    updateDefaultFields(cms.brand,{footerText:'Разметка краской: парковки, склады, предприятия.',footerNote:'Стоимость и условия уточняем по объекту.'},initial.brand);
    updateDefaultFields(cms.theme,previousTheme,initial.theme);
    updateDefaultFields(cms.theme,{
      ink:'#202722',muted:'#555d55',accent:'#304337',background:'#f5f3ed',
      fontFamily:'Manrope, Arial, sans-serif',radius:14,heroRadius:22,
      heroHeight:520,containerWidth:1280,headerHeight:76
    },initial.theme);
    updateDefaultFields(cms.gallery,{
      items:previousGalleryItems,
      note:'Иллюстративные фотографии примеров разметки.',
      projectsNote:'Фотографии выполненных объектов.'
    },initial.gallery);
    updateDefaultFields(cms.gallery,{note:'Иллюстративные фото.'},initial.gallery);
    const categories = new Map(initial.gallery.items.map(item => [item.image, item.category]));
    for (const photo of cms.gallery.items || []) {
      if (photo.category === undefined && categories.get(photo.image)) photo.category = categories.get(photo.image);
    }
    if(migrateGallery){
      const oldGallery = initial.gallery.items.filter(item=>!item.image.startsWith('/gallery/work-'));
      updateDefaultFields(cms.gallery,{items:oldGallery},initial.gallery);
    }
    if(Array.isArray(cms.calculator.objects))cms.calculator.objects=cms.calculator.objects.map(name=>name==='Закрытый паркинг'?'Подземный паркинг':name);
    const savedPlaces = cms.calculator.units?.find(unit=>unit.id==='places');
    const defaultPlaces = initial.calculator.units?.find(unit=>unit.id==='places');
    if(savedPlaces && defaultPlaces) updateDefaultFields(savedPlaces,{min:0.01,step:'any'},defaultPlaces);
    updateDefaultFields(cms.labels,{
      contactAside:'Что указать в заявке',serviceMore:'Подробнее об услуге',
      projectsEmpty:'Фотографии работ готовим к публикации.',
      projectsEmptyText:'Нужен пример для вашего типа объекта? Расскажите о задаче — обсудим подходящее решение.'
    },initial.labels);
    const previous=collections.previousCopy||{};
    for(const entry of cms.services)updateDefaultFields(entry,previous.services?.[entry.id]||{},collections.serviceDetails?.[entry.id]||{});
    for(const entry of cms.articles)updateDefaultFields(entry,previous.articles?.[entry.id]||{},currentArticles.get(entry.id)||{});
    for(const entry of cms.faq)updateDefaultFields(entry,previous.faq?.[entry.question]||{},{answer:collections.faqAnswers?.[entry.question]});

    // Keep template defaults up to date while retaining each edited value.
    for(const [id,page] of Object.entries(initial.pages)){
      const target=cms.pages[id];if(!target)continue;
      // Retired cover controls and the merged parking card.
      if(id==='home' && Array.isArray(target.elements)) {
        target.elements=target.elements.filter(element=>!/^home-e(5[6-9]|6[0-6]|17[1-46])$/.test(element.id));
      }
      const known=new Map((target.elements||[]).map(element=>[element.id,element]));
      for(const element of page.elements||[]){
        const saved=known.get(element.id);
        if(!saved){target.elements.push(clone(element));continue;}
        if (saved.id==='contacts-e29') saved.tag=element.tag;
        if(typeof saved.original==='string' && typeof element.original==='string'){
          if(saved.text===saved.original)saved.text=element.original;
          saved.original=element.original;
        }
        if(saved.originalAttrs && element.originalAttrs){
          const edits=Object.entries(saved.attrs||{}).filter(([key,value])=>value!==saved.originalAttrs[key]);
          saved.attrs={...element.originalAttrs,...Object.fromEntries(edits)};
          saved.originalAttrs={...element.originalAttrs};
        }
        if(typeof element.label==='string')saved.label=element.label;
      }
    }
    return cms;
  };
  if(get('cms')===null){set('cms',initial);set('cmsRevision',1);}
  else {
    set('cms',validateCMS(refreshDefaults(get('cms'))));
    if(!Number.isInteger(get('cmsRevision')))set('cmsRevision',1);
  }
  const read = () => ({cms:get('cms'),revision:get('cmsRevision')});
  const save=(input,revision,reason='save')=>{
    const next=validateCMS(input);
    if(!Number.isInteger(revision)||revision!==get('cmsRevision'))failure('Настройки уже изменены. Обновите данные перед сохранением.',409);
    db.exec('BEGIN IMMEDIATE');
    try{
      // Re-check inside the write transaction to avoid lost updates from another process.
      if(revision!==get('cmsRevision'))failure('Конфликт версий настроек',409);
      db.prepare('INSERT INTO cms_revisions(revision,createdAt,reason,content) VALUES (?,?,?,?)').run(revision,new Date().toISOString(),reason,JSON.stringify(get('cms')));
      set('cms',next);set('cmsRevision',revision+1);
      db.exec('DELETE FROM cms_revisions WHERE id NOT IN (SELECT id FROM cms_revisions ORDER BY id DESC LIMIT 30)');
      db.exec('COMMIT');return read();
    }catch(error){db.exec('ROLLBACK');throw error;}
  };
  const history=()=>db.prepare('SELECT id,revision,createdAt,reason FROM cms_revisions ORDER BY id DESC').all();
  const restore=(id,revision)=>{const row=db.prepare('SELECT content FROM cms_revisions WHERE id=?').get(id);if(!row)failure('Версия не найдена',404);return save(refreshDefaults(JSON.parse(row.content)),revision,`restore:${id}`);};
  const listMedia=()=>db.prepare('SELECT id,name,type,size,url,createdAt FROM cms_media ORDER BY createdAt DESC LIMIT 1000').all();
  const uploadMedia=input=>{
    if(!object(input)||typeof input.data!=='string'||!imageTypes[input.type]||!isBase64(input.data))failure('Загрузите JPEG, PNG или WebP');
    const bytes=Buffer.from(input.data,'base64');
    if(!bytes.length||bytes.length>10*1024*1024)failure('Изображение должно быть не более 10 МБ');
    if(!validImageSignature(bytes,input.type))failure('Содержимое файла не соответствует типу изображения');
    const id=randomUUID(),name=String(input.name||'Изображение').replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(0,200),url=`/uploads/${id}${imageTypes[input.type]}`;
    const filePath=join(root,'public','uploads',`${id}${imageTypes[input.type]}`);
    mkdirSync(join(root,'public','uploads'),{recursive:true});writeFileSync(filePath,bytes,{flag:'wx'});
    const createdAt=new Date().toISOString();
    try { db.prepare('INSERT INTO cms_media VALUES (?,?,?,?,?,?)').run(id,name,input.type,bytes.length,url,createdAt); }
    catch(error) { try { unlinkSync(filePath); } catch {} throw error; }
    return {id,name,type:input.type,size:bytes.length,url,createdAt};
  };
  const publicData=()=>{
    const {cms}=read();
    const active=items=>(items||[]).filter(item=>item.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    return {cms,services:active(cms.services),faq:active(cms.faq)};
  };
  return {read,save,history,restore,listMedia,uploadMedia,publicData};
}

export function isBase64(value){return typeof value==='string'&&/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value);}
export function validImageSignature(bytes,type){return (type==='image/jpeg'&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)||(type==='image/png'&&bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))||(type==='image/webp'&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP');}
