export const clone = value => JSON.parse(JSON.stringify(value));
export const object = value => value && typeof value === 'object' && !Array.isArray(value);
export const failure = (message, status = 400) => { const error = new Error(message); error.status = status; throw error; };
const styleNames = new Set(['color','backgroundColor','fontSize','fontWeight','fontStyle','fontFamily','lineHeight','letterSpacing','textAlign','textTransform','textDecoration','borderRadius','borderColor','borderWidth','borderStyle','padding','paddingTop','paddingRight','paddingBottom','paddingLeft','margin','marginTop','marginRight','marginBottom','marginLeft','width','maxWidth','minWidth','height','minHeight','maxHeight','gap','rowGap','columnGap','opacity','objectFit','objectPosition','display','alignItems','justifyContent','gridTemplateColumns','aspectRatio']);
const attributeNames = new Set(['href','src','alt','title','placeholder','aria-label','aria-description','min','max','step','minlength','maxlength','rows','cols','required','disabled','readonly','type','accept','multiple','autocomplete','inputmode','pattern','value','target','rel','loading','width','height','name','download']);
const controlTypes = new Set(['text','number','tel','email','url','search','date','datetime-local','time','checkbox','radio','file','hidden','button','submit','reset','password','color','range']);
export const imageTypes = {'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp'};

export function safeCMSURL(value, {image=false, empty=true}={}) {
  if (typeof value !== 'string') return false;
  if (!value) return empty;
  if (value.length > 3000 || /[\u0000-\u0020\u007f\\]/u.test(value)) return false;
  if (value.startsWith('/') && !value.startsWith('//')) return !value.split(/[?#]/)[0].split('/').some(part => part === '..' || part === '.');
  if (!image && value.startsWith('#')) return true;
  try {
    const parsed = new URL(value);
    if (parsed.username || parsed.password) return false;
    return ['http:','https:'].includes(parsed.protocol) || (!image && ['tel:','mailto:'].includes(parsed.protocol));
  } catch { return false; }
}

function validateStyle(style, path) {
  if (!object(style)) failure(`${path}: ожидается набор свойств оформления`);
  for (const [name,value] of Object.entries(style)) {
    if (!styleNames.has(name)) failure(`${path}: свойство ${name} не разрешено`);
    if (typeof value !== 'string' && typeof value !== 'number') failure(`${path}.${name}: неверное значение`);
    if (String(value).length > 200 || /[;{}<>]|url\s*\(|expression\s*\(|@import|javascript:|behavior\s*:/i.test(String(value))) failure(`${path}.${name}: небезопасное оформление`);
  }
}

function inspectJSON(value, path='cms', depth=0, budget={nodes:0}) {
  if (++budget.nodes > 70000 || depth > 24) failure('Слишком сложная конфигурация сайта');
  if (typeof value === 'string') { if(value.length > 50000) failure(`${path}: текст слишком длинный`); return; }
  if (typeof value === 'number') { if(!Number.isFinite(value)) failure(`${path}: требуется конечное число`); return; }
  if (typeof value === 'boolean' || value === null) return;
  if (Array.isArray(value)) { if(value.length>5000) failure(`${path}: слишком много элементов`); value.forEach((item,index)=>inspectJSON(item,`${path}.${index}`,depth+1,budget)); return; }
  if (!object(value)) failure(`${path}: недопустимое значение`);
  for (const [key,item] of Object.entries(value)) {
    if (['__proto__','prototype','constructor'].includes(key) || /^on[a-z]+$/i.test(key) || /^(?:script|javascript|html|css|customHTML|customCSS|customJS)$/i.test(key)) failure(`${path}: поле ${key} не разрешено`);
    if(key.length>160) failure(`${path}: имя поля слишком длинное`);
    inspectJSON(item,`${path}.${key}`,depth+1,budget);
  }
}

export function validateCMS(input) {
  if (!object(input)) failure('Некорректная конфигурация сайта');
  if (new TextEncoder().encode(JSON.stringify(input)).byteLength > 4*1024*1024) failure('Конфигурация превышает 4 МБ',413);
  inspectJSON(input);
  if (!object(input.brand) || !object(input.theme) || !object(input.pages)) failure('В конфигурации нужны brand, theme и pages');
  for (const name of ['navigation','services','articles','faq','socials']) if (!Array.isArray(input[name])) failure(`Поле ${name} должно быть списком`);
  for (const name of ['gallery','calculator','forms','labels']) if (!object(input[name])) failure(`Поле ${name} должно быть объектом`);
  const checkURL = (value,path,image=false) => { if(value !== undefined && !safeCMSURL(value,{image})) failure(`${path}: разрешены адреса http(s) или локальные пути сайта`); };
  checkURL(input.brand.logo,'brand.logo',true); checkURL(input.brand.ctaUrl,'brand.ctaUrl');
  if(input.brand.logoWidth!==undefined && (!Number.isFinite(Number(input.brand.logoWidth)) || Number(input.brand.logoWidth)<40 || Number(input.brand.logoWidth)>1000)) failure('Ширина логотипа должна быть от 40 до 1000 px');
  const seenNav=new Set();
  input.navigation.forEach((item,i)=>{if(!object(item)||typeof item.id!=='string'||seenNav.has(item.id))failure('Пункты меню должны иметь уникальный id');seenNav.add(item.id);checkURL(item.url,`navigation.${i}.url`);});
  for (const [id,page] of Object.entries(input.pages)) {
    if(!/^[a-z][a-z0-9_-]{0,79}$/i.test(id) || !object(page)) failure('Некорректная страница');
    if(page.url!==undefined)checkURL(page.url,`pages.${id}.url`);
    if(page.elements!==undefined && !Array.isArray(page.elements))failure(`pages.${id}.elements должен быть списком`);
    const ids=new Set();
    (page.elements||[]).forEach((element,i)=>{
      if(!object(element)||typeof element.id!=='string'||!/^[\w:.-]{1,160}$/.test(element.id)||ids.has(element.id))failure(`Страница ${id}: некорректный или повторяющийся id элемента`);
      ids.add(element.id);
      if(element.style!==undefined)validateStyle(element.style,`pages.${id}.elements.${i}.style`);
      if(element.order!==undefined && element.order!==null && !Number.isFinite(Number(element.order)))failure('Порядок элемента должен быть числом');
      if(element.attrs!==undefined){
        if(!object(element.attrs))failure('Атрибуты элемента должны быть объектом');
        for(const [key,value] of Object.entries(element.attrs)){
          if(!attributeNames.has(key))failure(`Атрибут ${key} не разрешён`);
          if(!['string','number','boolean'].includes(typeof value)&&value!==null)failure(`Атрибут ${key}: неверное значение`);
          if(['href','src'].includes(key)&&value!==null)checkURL(value,`${id}.${element.id}.${key}`,key==='src');
          if(key==='type'&&value&&!controlTypes.has(value))failure('Недопустимый тип поля');
          if(key==='target'&&value&&!['_self','_blank'].includes(value))failure('Недопустимый target');
          if(key==='pattern'&&value){try{new RegExp(String(value));}catch{failure('Некорректный pattern поля');}}
        }
      }
    });
  }
  for (const collection of ['services','articles','faq','socials']) {
    const ids=new Set();
    input[collection].forEach((item,i)=>{
      if(!object(item))failure(`${collection}: ожидаются объекты`);
      if(item.id!==undefined){if(typeof item.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(item.id)||ids.has(item.id))failure(`${collection}: id должны быть уникальны`);ids.add(item.id);}
      for(const key of ['url','source','href'])checkURL(item[key],`${collection}.${i}.${key}`);
      for(const key of ['image','cover'])checkURL(item[key],`${collection}.${i}.${key}`,true);
      if(item.icon!==undefined && !(collection==='services'&&/^[a-z0-9_-]{0,60}$/i.test(item.icon)))checkURL(item.icon,`${collection}.${i}.icon`,true);
      if(item.paragraphs!==undefined&&(!Array.isArray(item.paragraphs)||item.paragraphs.some(p=>typeof p!=='string')))failure('Абзацы статьи должны быть списком текстов');
    });
  }
  if(input.gallery.items!==undefined){if(!Array.isArray(input.gallery.items))failure('Галерея должна содержать список items');input.gallery.items.forEach((item,i)=>{if(!object(item))failure('Некорректная фотография');checkURL(item.image,`gallery.items.${i}.image`,true);checkURL(item.source,`gallery.items.${i}.source`);});}
  const groupIds=new Set(), groupNames=new Set();
  const groups=input.gallery.groups ?? [];
  if(!Array.isArray(groups))failure('Некорректный список групп фотографий');
  for(const group of groups){
    if(!object(group) || typeof group.id!=='string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(group.id) || groupIds.has(group.id))failure('Некорректный идентификатор группы');
    if(typeof group.title!=='string' || !group.title.trim() || group.title.length>80)failure('Укажите название группы до 80 символов');
    if(typeof group.album!=='boolean' || typeof group.parent!=='string' || (group.parent && !Object.hasOwn(input.categories || {},group.parent)))failure('Проверьте раздел и вид группы');
    const name=group.parent+'|'+group.title.trim().toLowerCase();
    if(groupNames.has(name))failure('Группа с таким названием уже есть в этом разделе');
    groupNames.add(name);
    groupIds.add(group.id);
  }
  for(const photo of input.gallery.items || []){
    const ids=photo.groupIds;
    if(ids!==undefined && (!Array.isArray(ids) || ids.some(id=>!groupIds.has(id)) || new Set(ids).size!==ids.length))failure('Проверьте группы фотографии');
  }
  if(input.gallery.limit!==undefined&&(!Number.isFinite(Number(input.gallery.limit))||Number(input.gallery.limit)<1||Number(input.gallery.limit)>100))failure('На главной можно показывать от 1 до 100 фотографий');
  if(input.customPages!==undefined){
    if(!Array.isArray(input.customPages)||input.customPages.length>100)failure('Пользовательские страницы должны быть списком до 100 элементов');
    const slugs=new Set();
    input.customPages.forEach((page,index)=>{
      if(!object(page)||typeof page.slug!=='string'||!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(page.slug)||slugs.has(page.slug))failure('Пользовательским страницам нужны уникальные slug из латинских букв, цифр, _ и -');
      slugs.add(page.slug);
      if(!Array.isArray(page.blocks)||page.blocks.length>300)failure('Блоки страницы должны быть списком');
      page.blocks.forEach((block,i)=>{if(!object(block)||!['text','image','cta'].includes(block.type))failure('Неизвестный тип блока');checkURL(block.image,`customPages.${index}.blocks.${i}.image`,true);checkURL(block.url,`customPages.${index}.blocks.${i}.url`);if(block.style!==undefined)validateStyle(block.style,`customPages.${index}.blocks.${i}.style`);});
    });
  }
  const tariff=input.calculator.underground;
  if(tariff!==undefined && (!object(tariff) || ['rate','minimum','departure','areaPerPlace'].some(k=>!Number.isFinite(tariff[k]) || tariff[k]<0 || (['rate','areaPerPlace'].includes(k) && !tariff[k]))))failure('Проверьте тариф подземного паркинга.');
  const forms=input.forms;
  if(forms.maxFiles!==undefined&&(!Number.isInteger(Number(forms.maxFiles))||Number(forms.maxFiles)<0||Number(forms.maxFiles)>10))failure('Количество файлов: от 0 до 10');
  if(forms.maxFileMB!==undefined&&(!Number.isFinite(Number(forms.maxFileMB))||Number(forms.maxFileMB)<0.1||Number(forms.maxFileMB)>10))failure('Размер файла: от 0,1 до 10 МБ');
  if(forms.allowedTypes!==undefined&&(!Array.isArray(forms.allowedTypes)||forms.allowedTypes.some(t=>!['image/jpeg','image/png','image/webp','application/pdf'].includes(t))))failure('Недопустимые типы вложений');
  for(const [key,value] of Object.entries(input.theme)){
    if(typeof value==='string'&&(/[;{}<>]|url\s*\(|expression\s*\(|@import|javascript:/i.test(value)||value.length>200))failure(`theme.${key}: небезопасное значение`);
  }
  return clone(input);
}

