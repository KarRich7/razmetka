(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const labels = {
    brand:'Компания и логотип',company:'Название компании',logo:'Логотип — адрес изображения',logoAlt:'Описание логотипа',logoWidth:'Ширина логотипа, px',footerText:'Текст в подвале',footerNote:'Примечание в подвале',ctaText:'Текст главной кнопки',ctaUrl:'Куда ведёт главная кнопка',
    theme:'Оформление',ink:'Основной цвет текста',muted:'Второстепенный цвет текста',accent:'Акцентный цвет',background:'Фон сайта',fontFamily:'Шрифт',baseFontSize:'Основной размер текста, px',containerWidth:'Максимальная ширина сайта, px',radius:'Скругление элементов, px',headerHeight:'Высота шапки, px',
    id:'Идентификатор',label:'Название',title:'Заголовок',description:'Описание',enabled:'Показывать / включить',visible:'Показывать',footer:'Показывать в подвале',url:'Адрес перехода',href:'Адрес ссылки',src:'Адрес изображения',alt:'Описание изображения',order:'Порядок',image:'Изображение — адрес',intro:'Вводный текст',uses:'Где применяется',materials:'Материал и технология',priceId:'Тариф для услуги',kicker:'Надзаголовок',summary:'Краткое описание',paragraphs:'Текст — абзацы',question:'Вопрос',answer:'Ответ',items:'Элементы',mode:'Режим',limit:'Количество снимков на главной',credit:'Автор / подпись источника',source:'Ссылка на источник',icon:'Значок — адрес изображения',home:'На главной',contacts:'В контактах',text:'Текст',attrs:'Ссылки и свойства',style:'Размеры и оформление',tag:'Тип элемента',placeholder:'Подсказка в поле',min:'Минимум',max:'Максимум',step:'Шаг',required:'Обязательно заполнить',type:'Тип поля',value:'Значение',name:'Название',unit:'Единица измерения',price:'Тариф',note:'Примечание',options:'Варианты выбора',fields:'Поля',labels:'Подписи и сообщения',
    calculator:'Правила калькулятора',formula:'Формула расчёта',materialPriceId:'Идентификатор тарифа краски',materialLabel:'Подпись материала',units:'Способы указания объёма',unitDefinitions:'Способы указания объёма',surfaceOptions:'Поверхности и коэффициенты',regionOptions:'Регионы и коэффициенты',extraRules:'Правила дополнительных работ',multiplier:'Коэффициент',areaPerUnit:'Площадь разметки на единицу, м²',areaMode:'Способ расчёта площади',requiresWidth:'Запрашивать ширину линии',minAmount:'Минимальный объём',maxAmount:'Максимальный объём',percentTarget:'База для процента',priceKeys:'Идентификаторы тарифов',paint:'Краска',numbering:'Нумерация',arrows:'Стрелки',icons:'Пиктограммы',accessible:'Специальные места',night:'Ночные работы',departure:'Выезд',minimum:'Минимальный заказ',vat:'НДС',place_area:'Площадь линий на место',concrete:'Бетонное покрытие',region:'Регион',rounding:'Округление',currency:'Валюта',decimals:'Число знаков после запятой',material:'Материал',surface:'Поверхность',amount:'Объём',width:'Ширина линии',extra:'Дополнительные работы',fixed:'Фиксированная сумма',perArea:'За м²',perPlace:'За машиноместо',percent:'Процент',objects:'Типы объектов',objectOptions:'Типы объектов',printEnabled:'Разрешить печать / PDF',allowPrint:'Разрешить печать / PDF',
    forms:'Форма заявки',maxFiles:'Максимум файлов',maxFileMB:'Максимальный размер файла, МБ',allowedTypes:'Допустимые типы файлов',successMessage:'Сообщение после отправки',errorMessage:'Сообщение при ошибке',loadingMessage:'Сообщение при загрузке',sendingMessage:'Сообщение при отправке',consentText:'Текст согласия',consentRequired:'Требовать согласие',submitText:'Текст кнопки отправки',generalServiceLabel:'Общая консультация — подпись',phone:'Телефон',email:'Электронная почта',address:'Адрес',hours:'Часы работы',
    color:'Цвет текста',backgroundColor:'Цвет фона',borderColor:'Цвет границы',fontSize:'Размер шрифта',fontWeight:'Насыщенность шрифта',lineHeight:'Высота строки',letterSpacing:'Межбуквенное расстояние',textAlign:'Выравнивание текста',padding:'Внутренние отступы',margin:'Внешние отступы',borderRadius:'Скругление',maxWidth:'Максимальная ширина',minHeight:'Минимальная высота',height:'Высота',gap:'Расстояние между элементами',opacity:'Непрозрачность',objectPosition:'Кадрирование изображения',objectFit:'Заполнение изображения',aspectRatio:'Пропорции',columns:'Число колонок',imagePosition:'Положение изображения',
    'aria-label':'Название для экранного диктора',target:'Открытие ссылки',accept:'Типы файлов',rows:'Строки поля',maxlength:'Максимум символов',multiple:'Разрешить несколько файлов',autocomplete:'Автозаполнение',download:'Имя скачиваемого файла',rel:'Атрибут ссылки',category:'Категория',customPages:'Дополнительные страницы',slug:'Адрес страницы',blocks:'Блоки',heading:'Заголовок',body:'Содержание',buttonText:'Текст кнопки',buttonUrl:'Адрес кнопки',textColor:'Цвет текста',section:'Раздел',illustrative:'Иллюстративные фотографии',auto:'Автоматически',custom:'Собственная галерея',projects:'Из проектов',examples:'Примеры',unitsLabel:'Подпись единиц',defaultUnit:'Выбранный способ объёма',widthDefault:'Ширина линии по умолчанию',baseRate:'Базовый тариф',defaultValue:'Значение по умолчанию',rate:'Ставка',priceKey:'Ключ тарифа',calculationMode:'Способ расчёта',quantity:'Количество',coefficient:'Коэффициент',total:'Итог',extraMode:'Способ расчёта допработы',help:'Подсказка',extraLabel:'Дополнительные работы — подпись',loading:'Загрузка',empty:'Пустое состояние',button:'Кнопка',close:'Закрыть',next:'Следующее',previous:'Предыдущее',count:'Счётчик',
    printTitle:'Заголовок печатного расчёта',resultLabel:'Подпись результата',disclaimer:'Примечание к расчёту',calcError:'Ошибка расчёта',filesError:'Ошибка файлов',enabledTypes:'Доступные типы',default:'Значение по умолчанию',show:'Показывать',navLabel:'Название в меню',seoTitle:'Заголовок для поисковиков',seoDescription:'Описание для поисковиков',ratePriceId:'Тариф базовой ставки',locale:'Формат чисел и языка',precision:'Знаков после запятой',departurePriceId:'Тариф выезда',minimumPriceId:'Тариф минимального заказа',vatPriceId:'Тариф НДС',widthMin:'Минимальная ширина линии, см',widthMax:'Максимальная ширина линии, см',requestEnabled:'Переход из расчёта в заявку',factorPriceId:'Тариф коэффициента',factor:'Коэффициент площади',surfaces:'Варианты покрытий',regions:'Варианты регионов',extras:'Дополнительные работы',messages:'Сообщения',disabled:'Сообщение при отключении',result:'Подпись результата',area:'Площадь линий',areaUnit:'Обозначение площади',invalid:'Ошибка проверки параметров',loadingError:'Ошибка загрузки тарифов',popup:'Подсказка для печати',printDisclaimer:'Примечание печатного расчёта',variables:'Переменные формулы',functions:'Функции формулы'
  };
  Object.assign(labels,{serviceMore:'Подробнее об услуге',serviceRate:'Подпись тарифа услуги',serviceRateNote:'Примечание к тарифу',serviceNotFound:'Заголовок, если услуга не найдена',serviceNotFoundText:'Текст, если услуга не найдена',readArticle:'Текст ссылки на статью',articlesEmpty:'Сообщение, если нет статей',projectsEmpty:'Заголовок, если нет проектов',projectsEmptyText:'Текст, если нет проектов',discussObject:'Кнопка обсуждения объекта',allProjects:'Все проекты — подпись',nameRequired:'Имя обязательно',phoneRequired:'Телефон обязателен',emailRequired:'Электронная почта обязательна',perUnit:'За единицу объёма',categories:'Названия категорий',filtersEnabled:'Показывать фильтры по категориям'});
  const pageNames = {home:'Главная',services:'Услуги',projects:'Наши работы',calculator:'Калькулятор',contacts:'Контакты',articles:'Статьи',service:'Страница услуги'};
  Object.assign(labels,{headerEnabled:'Показывать шапку',footerEnabled:'Показывать подвал',ctaEnabled:'Показывать главную кнопку',employeeLinkVisible:'Показывать вход для сотрудников',logoHeight:'Высота логотипа, px',logoFit:'Заполнение рамки логотипа: contain или cover',favicon:'Иконка вкладки — адрес изображения',mobileHeaderHeight:'Высота шапки на телефоне, px',tabletHeaderHeight:'Высота шапки на планшете, px',heroHeight:'Высота первого экрана, px',heroRadius:'Скругление первого экрана, px',heroOverlayOpacity:'Затемнение фотографии: от 0 до 1',nameEnabled:'Показывать имя',phoneEnabled:'Показывать телефон',emailEnabled:'Показывать email',consentEnabled:'Показывать согласие',messageEnabled:'Показывать описание задачи',serviceEnabled:'Показывать выбор услуги',disabledMessage:'Текст при отключении формы',filesHint:'Подсказка к вложениям ({maxFiles}, {maxFileMB})',filesError:'Ошибка вложений ({maxFiles}, {maxFileMB})',attachedLabel:'Подпись приложенного расчёта',removeEstimateLabel:'Кнопка удаления расчёта',removeFileLabel:'Кнопка удаления файла',readFileError:'Ошибка чтения файла',projectsTitle:'Заголовок галереи проектов',projectsNote:'Примечание к проектам',openLabel:'Подпись открытия фото',gridTemplateColumns:'Колонки сетки',navigation:'Название основного меню',footerNavigation:'Название меню в подвале',employees:'Подпись входа сотрудников',openMenu:'Открыть меню — подпись',closeMenu:'Закрыть меню — подпись',menu:'Текст кнопки меню',contactAside:'Заголовок рядом с формой',closeGallery:'Закрыть галерею — подпись',previousPhoto:'Предыдущее фото — подпись',nextPhoto:'Следующее фото — подпись'});
  const tabs = [ ['pages','Страницы и меню'],['elements','Тексты и кнопки'],['services','Услуги'],['articles','Статьи'],['faq','Вопросы и ответы'],['gallery','Галерея'],['projects','Показ проектов'],['categories','Названия категорий'],['calculator','Правила калькулятора'],['brand','Компания и логотип'],['theme','Оформление'],['socials','Авито и ВКонтакте'],['forms','Форма заявки'],['labels','Подписи и сообщения'],['media','Изображения'],['history','История и резервная копия'] ];
  let cms = null, revision = null, currentTab = 'pages', page = 'home', search = '', dirty = false, busy = false, loaded = false;
  const opened = new Set();
  const socialLinkLabels = { avito: 'Ссылка на Авито', vk: 'Ссылка на ВКонтакте' };
  const editor = $('#cms-editor'), toolbar = $('#cms-toolbar');
  const pathAttr = path => esc(JSON.stringify(path));
  const tabNames = Object.fromEntries(tabs);
  const label = key => labels[key] || pageNames[key] || tabNames[key] || String(key).replace(/([a-zа-я])([A-ZА-Я])/g,'$1 $2').replace(/[_-]+/g,' ');
  Object.assign(labels,{underground:'Подземный паркинг',areaPerPlace:'Площадь на место',rate:'Цена за м²',ratePriceId:'Тариф за м²',factorPriceId:'Тариф за единицу',minimumPriceId:'Тариф минимального заказа',departurePriceId:'Тариф выезда',vatPriceId:'Ставка НДС',priceId:'Тариф',logoFit:'Размещение логотипа',logo:'Логотип',image:'Фото',favicon:'Значок вкладки',href:'Куда ведёт',src:'Изображение',alt:'Описание фото',objects:'Объекты',visible:'Показывать',text:'Текст',label:'Подпись',messages:'Сообщения',loadingError:'Ошибка загрузки',disabled:'Отключено',invalid:'Неверные данные',popup:'Печать',printTitle:'Заголовок при печати',printDisclaimer:'Примечание при печати',result:'Результат',roads:'Проезды',other:'Другие объекты',warehouse:'Склады',parking:'Парковки',service:'Услуга'});
  const addNames={services:'услугу',articles:'статью',faq:'вопрос',navigation:'пункт меню',socials:'ссылку',items:'фото',blocks:'блок',paragraphs:'абзац',customPages:'страницу',objects:'объект',regions:'регион',surfaces:'покрытие',extras:'работу',units:'единицу',allowedTypes:'формат'};
  const pageLinks={home:'/razmetka/',services:'/razmetka/services.html',projects:'/razmetka/projects.html',calculator:'/razmetka/calculator.html',contacts:'/razmetka/contacts.html',articles:'/razmetka/articles.html',service:'/razmetka/service.html?id=parking'};
  function linkTargets(){
    return {...Object.fromEntries(Object.entries(pageLinks).map(([id,path])=>[path,pageNames[id] || label(id)])),
      ...Object.fromEntries((cms.services||[]).map(s=>['/razmetka/service.html?id='+s.id,s.title])),
      ...Object.fromEntries((cms.customPages||[]).map(s=>['/razmetka/page.html?slug='+s.slug,s.title])),
      '/razmetka/calculator.html?example=parking#calc-result':'Пример расчёта','/razmetka/calculator.html?object=underground':'Подземный паркинг'};
  }
  Object.assign(labels,{sport:'Спортплощадки',playground:'Детские площадки',stencils:'Трафареты'});
  Object.assign(labels,{groups:'Группы фотографий',groupIds:'Группы фотографии',album:'Альбом',parent:'Раздел'});
  const photoGroups=window.createPhotoGroups?.({
    draft:()=>cms,esc,previewURL,
    async upload(file){
      const encoded=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result).split(',')[1]);
        reader.onerror=()=>reject(Error('Не удалось прочитать файл.'));
        reader.readAsDataURL(file);
      });
      const result=await request('/razmetka/api/admin/media',{method:'POST',body:JSON.stringify({name:file.name,type:file.type,data:encoded})});
      const url=result.media?.url || result.url;
      if(!url)throw Error('Сервер не вернул адрес изображения.');
      return url;
    },
    changed(group){
      currentTab='gallery';
      setDirty();
      render();
      $('.cms-workspace').scrollTop=0;
      live?.showGroup(group);
    }
  });
  const live=window.createLiveEditor?.({
    pageLinks,pageNames,
    openGroup:id=>{if(!busy)photoGroups.open(id);},
    draft:()=>cms,
    select(target,path){
      page=target;
      search='';
      currentTab=path?.[0]==='navigation'?'pages':path?.[0]==='pages' || !path?'elements':path[0];
      if(path)for(let i=1;i<path.length;i++)opened.add(JSON.stringify(path.slice(0,i)));
      render();
      if(!path)return;
      const field=editor.querySelector('[data-cms-path="'+CSS.escape(JSON.stringify(path))+'"]');
      if(!field)return;
      $('#cms-tabs [aria-selected=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
      field.focus({preventScroll:true});
      field.scrollIntoView({block:'nearest',inline:'nearest'});
      if(field.matches('textarea,input[type=text]'))field.select();
    }
  });
  const hiddenCopy=new Set(['home-e3','home-e8','home-e37','home-e47','home-e69','home-e134','home-e82','home-e95']);
  function pageEditor(elements){
    const groups=new Map();
    let heading=pageNames[page]||'Страница';
    const q=search.trim().toLowerCase();
    elements.forEach((item,index)=>{
      const parent=elements[index-1], text=item.text?.trim();
      if(hiddenCopy.has(item.id)||item.tag==='option'||item.attrs?.href==='#main'||text==='К содержимому'||text==='Перейти к содержимому')return;
      if(text && ['h1','h2'].includes(parent?.tag))heading=text;
      const attrs=item.attrs || {};
      const kind=attrs.src?'Фото':attrs.href?'Ссылка':attrs.placeholder?'Поле':({h1:'Заголовок',h2:'Заголовок',h3:'Подзаголовок',a:'Кнопка',button:'Кнопка',label:'Поле'})[parent?.tag]||'Текст';
      if(!text && !item.original && !attrs.src && !attrs.href && !attrs.placeholder)return;
      const name=text || attrs.alt || attrs.placeholder || linkTargets()[attrs.href] || (item.label||'').replace(/^[\w-]+:\s*/,'').slice(0,55) || 'Без названия';
      if(q && ![name,kind,heading,attrs.href].join(' ').toLowerCase().includes(q))return;
      if(!groups.has(heading))groups.set(heading,[]);
      const path=['pages',page,'elements',index];
      groups.get(heading).push(detailsHTML(item,path,kind+' · '+name,true,index));
    });
    return [...groups].map(([title,rows])=>'<section class="cms-group"><h2>'+esc(title)+'</h2>'+rows.join('')+'</section>').join('') || '<p class="cms-empty">Ничего не найдено</p>';
  }
  let saved=null;
  function checkpoint(){
    saved=structuredClone(cms);
    live?.invalidate();
    dirty=false;
    $('#cms-review').hidden=true;
  }
  function review(){
    const box=$('#cms-review'),rows=[];
    const links=linkTargets();
    const display=(v,key)=>{
      if(v==null || v==='')return '—';
      if(key==='groups' && Array.isArray(v))return esc(v.map(g=>g.title).join(', '));
      if(key==='groupIds' && Array.isArray(v))return esc(v.map(id=>[...(cms.gallery.groups||[]),...(saved.gallery.groups||[])].find(g=>g.id===id)?.title).join(', '));
      if(typeof v==='boolean')return v?'Да':'Нет';
      if(typeof v==='object')return esc(v.label || v.title || v.name || v.question || v.text || 'Элемент');
      if(['src','image','logo','icon','favicon'].includes(key) && previewURL(v))return '<img class="cms-thumb" alt="Фото" src="'+esc(previewURL(v))+'">';
      if(/priceId$/i.test(key))return esc((typeof state!=='undefined' && state.prices.find(p=>p.id===v)?.name)||'Свой тариф');
      return esc(links[v] || (typeof v==='string' && /^[a-zA-Z]+$/.test(v) && labels[v]) || v);
    };
    function compare(a,b,path,where){
      if(a===b)return;
      if(a && b && typeof a==='object' && typeof b==='object'){
        if(Array.isArray(a) && Array.isArray(b) && a.concat(b).every(x=>x?.id)){
          const previous=new Map(a.map(x=>[x.id,x]));
          const ids=new Set(b.map(x=>x.id));
          for(const row of a)if(!ids.has(row.id))compare(row,undefined,path,where);
          if(a.length===b.length && b.every(x=>previous.has(x.id)) && a.some((x,i)=>x.id!==b[i].id))
            rows.push('<li><b>'+esc(where)+'</b>Изменён порядок</li>');
          for(const row of b)compare(previous.get(row.id),row,path,row.tag?where:where+' · '+(row.title||row.label||row.question||''));
          return;
        }
        for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
          if(['order','original','originalAttrs','style','id'].includes(key))continue;
          const name=['attrs','elements'].includes(key)?where:[where,pageNames[key]||label(key)].filter(Boolean).join(' · ');
          compare(a[key],b[key],[...path,key],name);
        }
        return;
      }
      const key=path.at(-1),action=a===undefined?'Добавлено · '+where:b===undefined?'Удалено · '+where:where;
      rows.push('<li><b>'+esc(action)+'</b><del>'+display(a,key)+'</del> → <strong>'+display(b,key)+'</strong></li>');
    }
    compare(saved,cms,[],'');
    box.hidden=!rows.length;
    if(box.querySelector('summary')){
      box.querySelector('summary').textContent='Изменения · '+rows.length;
      box.querySelector('div').innerHTML='<ul>'+rows.join('')+'</ul>';
    }
    return !!rows.length;
  }
  $('#cms-preview').addEventListener('click',()=>{
    if(!cms)return;
    const target=live?.target() || (currentTab==='elements'?page:({services:'services',calculator:'calculator',gallery:'projects',articles:'articles',forms:'contacts',projects:'projects'})[currentTab] || 'home');
    const key='preview-'+crypto.randomUUID();
    try{
      sessionStorage.setItem(key,JSON.stringify(cms));
      const url=new URL(live?.href() || pageLinks[target],location.origin);
      if(target==='calculator' && saved && JSON.stringify(cms.calculator.underground)!==JSON.stringify(saved.calculator.underground))url.searchParams.set('object','underground');
      url.searchParams.set('preview',key);
      const child=window.open(url.href,'_blank');
      if(child)child.opener=null;
      else setStatus('Разрешите открытие новой вкладки.','error');
    }catch{setStatus('Не удалось открыть предпросмотр.','error');}
    finally{sessionStorage.removeItem(key);}
  });
  function valueAt(path) { return path.reduce((object,key) => object?.[key], cms); }
  function assign(path, value) { if(path.some(k=>['__proto__','constructor','prototype'].includes(String(k))))throw Error('Недопустимое имя поля');const parent=valueAt(path.slice(0,-1));parent[path.at(-1)]=value; }
  function setStatus(message, kind='') { const node=$('#cms-status');node.textContent=message;node.className='cms-status'+(kind?' is-'+kind:''); }
  function setDirty(path) { dirty=review();$('#cms-save').disabled=busy || !dirty;setStatus(dirty?'Черновик':'Изменений нет',dirty?'dirty':'');live?.update(path); }
  async function request(url, options={}) {
    const response=await (window.adminFetch || fetch)(url,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
    let result={};try{result=await response.json();}catch{}
    if(!response.ok){const error=Error(result.error || `Ошибка сервера (${response.status})`);error.status=response.status;if(response.status===401){if(typeof showLogin==='function')showLogin();loaded=false;}throw error;}return result;
  }
  async function load(force=false) {
    if(busy || (!force && dirty))return;
    busy=true;$('#cms-save').disabled=true;
    try{const result=await request('/razmetka/api/admin/cms');cms=result.cms;revision=result.revision;loaded=true;checkpoint();setStatus('Все изменения сохранены');renderTabs();render();}
    catch(error){setStatus(error.message,'error');}
    finally{busy=false;$('#cms-save').disabled=!loaded || !dirty;}
  }
  async function save() {
    if(!cms || busy)return;
    if(!editor.reportValidity?.() && editor.querySelector(':invalid')){editor.querySelector(':invalid').reportValidity();return;}
    busy=true;editor.inert=true;$('#cms-save').disabled=true;setStatus('Сохраняем сайт…');
    try{const result=await request('/razmetka/api/admin/cms',{method:'PUT',body:JSON.stringify({cms,revision})});cms=result.cms || cms;revision=result.revision;checkpoint();setStatus(window.localOnly?'Сохранено в этом браузере':'Изменения опубликованы');render();}
    catch(error){setStatus(error.status===409?'Сайт обновлён в другой вкладке или на другом устройстве. Черновик сохранён здесь.':error.message,'error');}
    finally{busy=false;editor.inert=false;$('#cms-save').disabled=!dirty;}
  }
  function renderTabs() {
    $('#cms-tabs').innerHTML=tabs.map(([id,name])=>`<button type="button" data-cms-tab="${id}" role="tab" aria-selected="${id===currentTab}" tabindex="${id===currentTab ? 0 : -1}">${name}</button>`).join('');
  }
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest?.('[data-cms-tab]');
    if(!tab)return;
    const index=tabs.findIndex(([id])=>id===tab.dataset.cmsTab);
    const jump={ArrowRight:index+1,ArrowDown:index+1,ArrowLeft:index-1,ArrowUp:index-1,Home:0,End:tabs.length-1};
    if(!Object.hasOwn(jump,event.key))return;
    event.preventDefault();
    const id=tabs[(jump[event.key]+tabs.length)%tabs.length][0];
    $(`[data-cms-tab="${id}"]`).click();
  });
  function previewURL(value) {
    if(!value)return '';
    try{const url=new URL(value,location.origin);return ['http:','https:'].includes(url.protocol)?url.href:'';}catch{return '';}
  }
  function fieldHTML(value,path,key) {
    const scalar = value === null || typeof value !== 'object';
    if(!scalar)return branchHTML(value,path,key);
    const title=path[1]==='objects'?'Объект':path[1]==='underground'?({rate:'Цена за м², ₽',minimum:'Минимальный заказ, ₽',departure:'Выезд, ₽',areaPerPlace:'Линии на одно место, м²'}[key] || label(key)):label(key), boolean=typeof value==='boolean', number=typeof value==='number', nullable=value===null;
    const common=`data-cms-path="${pathAttr(path)}" data-kind="${boolean?'boolean':number?'number':nullable?'nullable':'string'}"`;
    if(path[1]==='underground' && number){
      const positive=['areaPerPlace','rate'].includes(key);
      return `<label class="cms-field"><span>${esc(title)}</span><input type="number" ${common} required step="any" min="${positive?'0.0001':'0'}" value="${esc(value)}"></label>`;
    }
    if(path[1]==='objects' && ['Парковка','Подземный паркинг'].includes(value))return '<strong>'+esc(value)+'</strong>';
    if(boolean)return `<label class="cms-field is-checkbox"><input type="checkbox" ${common}${value?' checked':''}><span>${esc(title)}</span></label>`;
    if(typeof value==='string' && ['logo','favicon','image','src','icon'].includes(key)){
      const imageUrl=previewURL(value);
      return `<div class="cms-image-field"><label class="cms-field"><span>${esc(title)}</span><input ${common} type="text" value="${esc(value)}"></label><div class="cms-image-tools"><label class="cms-small-button cms-image-picker">Выбрать изображение<input type="file" accept="image/jpeg,image/png,image/webp" data-cms-image-path="${pathAttr(path)}" aria-label="Выбрать изображение с компьютера"></label><small>JPG, PNG или WebP, до 10 МБ</small></div><img class="cms-image-preview" alt="Предпросмотр изображения"${imageUrl?` src="${esc(imageUrl)}"`:' hidden'}><span class="cms-image-message" role="status" aria-live="polite"></span></div>`;
    }
    const isLong = typeof value==='string' && (value.length>110 || /\n/.test(value) || ['text','description','intro','uses','materials','summary','answer','formula','footerText','footerNote','successMessage','disclaimer','body','help','paragraphs'].includes(key));
    const color=typeof value==='string' && /^#[\da-f]{6}$/i.test(value) && /color|background|ink|muted|accent/i.test(key);
    let control;
    if(isLong)control=`<textarea ${common} rows="${key==='formula'?3:Math.min(8,Math.max(3,String(value).split('\n').length))}">${esc(value)}</textarea>`;
    else {
      let choices=null;
      if(/priceId$/i.test(key)){
        choices={'':'Своё значение',...Object.fromEntries((typeof state!=='undefined'?state.prices:[]).map(p=>[p.id,p.name+' · '+p.price+' '+p.unit]))};
        if(!Object.hasOwn(choices,value))choices[value]='Тариф недоступен';
      }
      if(key==='fontFamily')choices={'Onest, Arial, sans-serif':'Onest','Arial, sans-serif':'Arial','Georgia, serif':'Georgia',[value]:value.split(',')[0]};
      if(key==='logoFit')choices={contain:'Целиком',cover:'Заполнить'};
      if(path.includes('allowedTypes'))choices={'image/jpeg':'JPG','image/png':'PNG','image/webp':'WebP','application/pdf':'PDF'};
      if(['href','ctaUrl','url'].includes(key) && path[0]!=='socials'){
        const targets=linkTargets();
        if(Object.hasOwn(targets,value))choices={...targets,'__other':'Другая ссылка…'};
      }
      if(key==='mode' && path[0]==='gallery')choices={auto:'Автоматически',projects:'Реальные проекты',custom:'Своя галерея',examples:'Иллюстративные примеры'};
      if(key==='category' && path[0]==='gallery'){
        choices={sport:'Спортплощадки',...cms.categories,other:cms.categories?.other || 'Другие объекты'};
        if(!Object.hasOwn(choices,value))choices[value]=value || 'Без категории';
      }
      if(key==='mode' && path[0]==='calculator')choices={fixed:'Фиксированная сумма',perArea:'За м²',perPlace:'За машиноместо',perUnit:'За единицу объёма',percent:'Процент',multiplier:'Множитель'};
      if(key==='rounding')choices={round:'До ближайшего',ceil:'В большую сторону',floor:'В меньшую сторону',none:'Без округления'};
      if(key==='type' && path[0]==='customPages')choices={text:'Текст',image:'Изображение',cta:'Кнопка действия'};
      control=choices?`<select ${common}>${Object.entries(choices).map(([v,l])=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(l)}</option>`).join('')}</select>`:`<input ${common} type="${number || nullable?'number':color?'color':'text'}"${number || nullable?' step="any"':''} value="${esc(value ?? '')}"${nullable?' placeholder="Не задано"':''}>`;
    }
    return `<label class="cms-field${color?' is-color':''}"><span>${esc(title)}</span>${control}</label>`;
  }
  function itemTitle(item,index,key) { if(item && typeof item==='object')return item.label || item.title || item.question || item.name || item.text?.slice(0,55) || `${label(key)} ${index+1}`;return String(item || `${label(key)} ${index+1}`).slice(0,100); }
  function detailsHTML(value,path,title,item=false,index=0) {
    const pathString=JSON.stringify(path), isOpen=opened.has(pathString);
    const muted = value && typeof value==='object' && (value.enabled===false || value.visible===false);
    return `<details class="${item?'cms-item':'cms-object'}" data-cms-details="${esc(pathString)}"${isOpen?' open':''}><summary>${value?.image && previewURL(value.image)?'<img class="cms-thumb" loading="lazy" alt="" src="'+esc(previewURL(value.image).replace(/(\/gallery\/work-[a-z-]+)\.webp$/,'$1-720.webp'))+'">':''}<span data-cms-heading>${esc(title)}</span>${muted?'<small>скрыто</small>':''}</summary><div class="${item?'cms-item-body':'cms-object-body'}" data-cms-lazy="${esc(pathString)}">${isOpen?contentsHTML(value,path,item,index):''}</div></details>`;
  }
  function branchHTML(value,path,key,heading=true) {
    if(Array.isArray(value)){
      const staticElements=path.at(-1)==='elements';
      return `<div class="cms-tree">${heading?`<h3>${esc(label(key))} <small class="cms-key-hint">${value.length}</small></h3>`:''}${value.length?value.map((item,i)=> typeof item==='object' && item!==null ? detailsHTML(item,[...path,i],itemTitle(item,i,key),true,i) : `<div class="cms-item"><div class="cms-item-body">${fieldHTML(item,[...path,i],String(i+1))}${actionsHTML(path,i,value.length)}</div></div>`).join(''):'<div class="cms-empty">Пока нет элементов</div>'}${staticElements?'':`<button type="button" class="cms-add" data-cms-add="${pathAttr(path)}">＋ Добавить ${esc(addNames[key] || "пункт")}</button>`}</div>`;
    }
    return detailsHTML(value,path,label(key));
  }
  function actionsHTML(parentPath,index,length) {
    if(parentPath[1]==='objects' && ['Парковка','Подземный паркинг'].includes(valueAt(parentPath)[index]))return '';
    return `<div class="cms-row-actions"><button type="button" class="cms-small-button" data-cms-move="${pathAttr([...parentPath,index])}" data-direction="-1"${index===0?' disabled':''} aria-label="Переместить выше">↑ Выше</button><button type="button" class="cms-small-button" data-cms-move="${pathAttr([...parentPath,index])}" data-direction="1"${index===length-1?' disabled':''} aria-label="Переместить ниже">↓ Ниже</button>${parentPath.at(-1)==='elements'?'':`<button type="button" class="cms-small-button is-danger" data-cms-delete="${pathAttr([...parentPath,index])}">Удалить</button>`}</div>`; }
  function contentsHTML(value,path,isItem=false,index=0) {
    let html='';
    if(Array.isArray(value))return branchHTML(value,path,path.at(-1));
    if(path.includes('elements')){
      const attrs=value.attrs || {};
      return (typeof value.text==='string'?fieldHTML(value.text,[...path,'text'],'text'):'')+
        ['src','alt','href','placeholder'].filter(k=>k in attrs).map(k=>fieldHTML(attrs[k],[...path,'attrs',k],k)).join('')+
        fieldHTML(value.visible!==false,[...path,'visible'],'visible');
    }
    if(path[0]==='services' && path.length===2 && !('image' in value))html+=fieldHTML('',[...path,'image'],'image');
    if(path[0]==='calculator' && path.length===1 && value.underground)
      html+='<fieldset class="cms-tariff"><legend>Подземный паркинг</legend>'+contentsHTML(value.underground,['calculator','underground'])+'</fieldset>';
    for (const [key, item] of Object.entries(value || {})) {
      if (['original','originalAttrs','id','tag','style','order','slug','formula','step','currency','locale','schemaVersion','pattern'].includes(key)) continue;
      if(path[0]==='gallery' && (key==='groups'||key==='groupIds'))continue;
      if (key==='icon' && path[0]==='services')continue;
      if (path[0]==='calculator' && path[1]!=='underground'){
        const source={value:'priceId',factor:'factorPriceId',rate:'ratePriceId',minimum:'minimumPriceId',departure:'departurePriceId',vat:'vatPriceId'}[key];
        if(source && value[source] && typeof state!=='undefined' && state.prices.some(row=>row.id===value[source]))continue;
      }
      if (path[0]==='calculator' && path.length===1 && key==='underground')continue;
      if (path.includes('blocks') && ((key==='image' && value.type!=='image') || (['url','label'].includes(key) && value.type!=='cta')))continue;
      if (typeof item==='string' && /\{\w+\}/.test(item))continue;
      if (path[0] === 'socials' && key === 'url' && Object.hasOwn(socialLinkLabels, value?.id)) continue;
      html += fieldHTML(item, [...path, key], key);
    }
    if(isItem){const parent=path.slice(0,-1);html+=actionsHTML(parent,index,valueAt(parent)?.length || 0);}
    return html;
  }
  function group(key,title=label(key)) { if(!(key in cms))return `<div class="cms-empty">Настройки этого раздела пока не заданы.</div>`;const value=cms[key];return `<section class="cms-group"><h2>${esc(title)}</h2>${Array.isArray(value)?branchHTML(value,[key],key,false):contentsHTML(value,[key])}</section>`; }
  function renderSocials() {
    const fields = Object.entries(socialLinkLabels).map(([id, title]) => {
      const index = (cms.socials || []).findIndex(item => item.id === id);
      if (index < 0) return '';
      const url = cms.socials[index].url || '';
      return `<label class="cms-field"><span>${title}</span><input type="text" inputmode="url"
        data-cms-path="${pathAttr(['socials', index, 'url'])}" data-kind="string" value="${esc(url)}"
        maxlength="3000" spellcheck="false"></label>`;
    }).join('');
    if (fields) editor.innerHTML += `<section class="cms-group"><h2>Ссылки на профили</h2>${fields}</section>`;
    editor.innerHTML += group('socials', 'Подписи и настройки показа');
  }
  function render() {
    if(!cms)return;
    live?.show(currentTab,page);
    renderTabs();toolbar.innerHTML='';editor.innerHTML='';
    if(currentTab==='pages'){
      editor.innerHTML+=group('navigation','Меню и ссылки');
      editor.innerHTML+=`<section class="cms-group"><h2>Страницы в поиске</h2>${Object.entries(cms.pages || {}).map(([id,value])=>`<details class="cms-object"${opened.has('page:'+id)?' open':''}><summary>${esc(pageNames[id] || id)}</summary><div class="cms-object-body">${Object.entries(value).filter(([key])=>['enabled','title','description'].includes(key)).map(([key,item])=>fieldHTML(item,['pages',id,key],key)).join('')}</div></details>`).join('')}</section>`;
      if(cms.customPages)editor.innerHTML+=group('customPages','Дополнительные страницы');
    }else if(currentTab==='elements'){
      if(!(page in (cms.pages||{})))page=Object.keys(cms.pages||{})[0];
      toolbar.innerHTML=`<select id="cms-page" aria-label="Страница">${Object.keys(cms.pages||{}).map(id=>`<option value="${esc(id)}"${id===page?' selected':''}>${esc(pageNames[id]||id)}</option>`).join('')}</select><input id="cms-search" type="search" placeholder="Поиск" value="${esc(search)}" aria-label="Поиск элементов">`;
      const elements=cms.pages?.[page]?.elements || [];
      editor.innerHTML=pageEditor(elements);
    }else if(currentTab==='gallery' && photoGroups)editor.innerHTML=photoGroups.panel()+group('gallery');
    else if(currentTab==='media')renderMedia();
    else if(currentTab==='history')renderHistory();
    else if(currentTab==='socials')renderSocials();
    else {editor.innerHTML+=group(currentTab,currentTab==='projects'?'Показ проектов':label(currentTab));if(currentTab==='calculator')editor.innerHTML+=calculatorTestHTML();}
  }
  const templates = {
    navigation:()=>({id:'page-'+Date.now(),label:'Новый пункт',url:'/razmetka/',visible:true,footer:false}),
    services:()=>({id:'service-'+Date.now(),title:'Новая услуга',description:'',intro:'',uses:'',materials:'',priceId:'paint',enabled:true,order:0}),
    articles:()=>({id:'article-'+Date.now(),title:'Новая статья',kicker:'',summary:'',paragraphs:[''],enabled:true,order:0}),
    faq:()=>({question:'Новый вопрос',answer:'',enabled:true,order:0}),
    socials:()=>({id:'social-'+Date.now(),label:'Новая ссылка',url:'',icon:'',enabled:true,home:true,contacts:true,footer:true}),
    items:()=>({image:'',title:'Новое фото',category:'other',description:'',credit:'',source:'',enabled:true}),
    paragraphs:()=>'',allowedTypes:()=> 'image/jpeg',
    customPages:()=>({id:'page-'+Date.now(),slug:'new-page-'+Date.now(),title:'Новая страница',description:'',enabled:true,blocks:[{type:'text',title:'',text:'',enabled:true}]}),
    blocks:()=>({type:'text',title:'',text:'',image:'',url:'',label:'',enabled:true}),
    units:()=>({id:'unit-'+Date.now(),label:'Новый способ',formula:'amount',factorPriceId:'',factor:1,requiresWidth:false,min:0.01,max:1000000,step:'any',enabled:true}),
    surfaces:()=>({id:'surface-'+Date.now(),label:'Новое покрытие',priceId:'',value:1,enabled:true}),
    regions:()=>({id:'region-'+Date.now(),label:'Новый регион',priceId:'',value:1,enabled:true}),
    extras:()=>({id:'extra-'+Date.now(),label:'Дополнительная работа',priceId:'',value:0,mode:'fixed',enabled:true})
  };
  function newItem(path) {
    const key=path.at(-1);if(templates[key])return templates[key]();
    const array=valueAt(path), first=array?.[0];
    if(first && typeof first==='object'){
      const item=structuredClone(first);for(const k of Object.keys(item)){if(k==='id')item[k]='item-'+Date.now();else if(typeof item[k]==='string')item[k]='';else if(k==='enabled' || k==='visible')item[k]=true;}return item;
    }
    return typeof first==='number'?0:typeof first==='boolean'?true:'';
  }
  async function renderMedia(){
    editor.innerHTML=`<section class="cms-group"><h2>Загрузить изображение</h2><form id="cms-media-form" class="cms-media-form"><input type="file" id="cms-media-file" accept="image/jpeg,image/png,image/webp" required aria-label="Изображение"><button class="button primary" type="submit">Загрузить</button></form><div id="cms-media-list"></div></section>`;
    try{const result=await request('/razmetka/api/admin/media');if(currentTab!=='media')return;const media=result.media || [];$('#cms-media-list').innerHTML=media.length?`<div class="cms-media-grid">${media.map(file=>`<article class="cms-media-card"><img src="${esc(file.url)}" alt="${esc(file.name||'Изображение')}" loading="lazy"><div><p>${esc(file.name||file.url)}</p><input readonly value="${esc(file.url)}" aria-label="Адрес изображения"><button type="button" class="cms-small-button" data-cms-copy="${esc(file.url)}">Скопировать адрес</button></div></article>`).join('')}</div>`:'<p class="cms-editor-heading">Пока нет фото.</p>';}
    catch(error){if(currentTab==='media')$('#cms-media-list').textContent=error.message;}
  }
  async function renderHistory(){
    editor.innerHTML='<div class="cms-history-tools"><button type="button" class="button secondary" id="cms-export">Экспорт настроек ↓</button><label class="button secondary cms-file-label">Импорт настроек ↑<input type="file" id="cms-import" accept="application/json,.json"></label><button type="button" class="button secondary" id="cms-reload">Перезагрузить с сервера</button></div><div id="cms-history-list"></div>';
    try{const result=await request('/razmetka/api/admin/cms/history');if(currentTab!=='history')return;const history=result.history || [];$('#cms-history-list').innerHTML=history.length?history.map(item=>`<div class="cms-history-row"><div><strong>Версия ${esc(item.revision || item.id)}</strong><small>${esc(new Date(item.createdAt || item.at || item.created_at || Date.now()).toLocaleString('ru-RU'))}</small></div><button type="button" class="cms-small-button" data-cms-restore="${esc(item.id ?? item.revision)}">Восстановить</button></div>`).join(''):'<div class="cms-empty">История появится после первого сохранения.</div>';}
    catch(error){if(currentTab==='history')$('#cms-history-list').textContent=error.message;}
  }
  function downloadConfig(){const blob=new Blob([JSON.stringify({cms},null,2)],{type:'application/json'});const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download='razmetka59-site-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  function calculatorTestHTML(){const c=cms.calculator || {},options=list=>(list || []).filter(item=>item.enabled!==false).map(item=>`<option value="${esc(item.id)}">${esc(item.label || item.id)}</option>`).join('');return `<section class="cms-group"><h2>Проверить расчёт до публикации</h2><form id="cms-calc-test" class="form-grid"><label class="cms-field">Объект<select name="object">${(c.objects||[]).map(name=>`<option>${esc(name)}</option>`).join("")}</select></label><label class="cms-field">Объём<input type="number" name="amount" min="0.01" step="any" value="50" required></label><label class="cms-field">Ширина линии, см<input type="number" name="width" min="0.01" step="any" value="${esc(c.widthDefault ?? 10)}"></label><label class="cms-field">Способ указания объёма<select name="unit">${options(c.units)}</select></label><label class="cms-field">Поверхность<select name="surface">${options(c.surfaces)}</select></label><label class="cms-field">Регион<select name="region">${options(c.regions)}</select></label><fieldset class="cms-field"><legend>Дополнительные работы</legend>${(c.extras || []).filter(item=>item.enabled!==false).map(item=>`<label class="cms-field is-checkbox"><input type="checkbox" name="extra" value="${esc(item.id)}"><span>${esc(item.label || item.id)}</span></label>`).join('')}</fieldset><button class="button secondary" type="submit">Проверить расчёт</button><div id="cms-calc-result" class="cms-help wide" role="status"></div></form></section>`;}
  function updateImagePreview(container,value){
    const img=container?.querySelector('.cms-image-preview');if(!img)return;const url=previewURL(value);
    if(url){img.src=url;img.hidden=false;}else{img.removeAttribute('src');img.hidden=true;}
  }
  async function uploadForField(input){
    const file=input.files?.[0],container=input.closest('.cms-image-field'),message=container?.querySelector('.cms-image-message');if(!file || !container)return;
    const fail=text=>{message.textContent=text;setStatus(text,'error');input.value='';};
    if(!['image/jpeg','image/png','image/webp'].includes(file.type))return fail('Выберите изображение JPG, PNG или WebP.');
    if(file.size>10*1024*1024)return fail('Размер изображения должен быть не больше 10 МБ.');
    if(busy)return fail('Дождитесь завершения текущей операции.');
    const path=JSON.parse(input.dataset.cmsImagePath), parent=valueAt(path.slice(0,-1)), draft=cms, previous=valueAt(path);
    busy=true;$('#cms-save').disabled=true;input.disabled=true;message.textContent='Загружаем изображение…';
    try{
      const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=()=>reject(Error('Не удалось прочитать файл.'));reader.readAsDataURL(file);});
      const result=await request('/razmetka/api/admin/media',{method:'POST',body:JSON.stringify({name:file.name,type:file.type,data:encoded})});
      const url=result.media?.url || result.url;if(!url)throw Error('Сервер не вернул адрес изображения.');
      if(cms!==draft || valueAt(path.slice(0,-1))!==parent || valueAt(path)!==previous)throw Error('Поле изменилось во время загрузки. Выберите файл ещё раз.');
      assign(path,url);const field=container.querySelector('[data-cms-path]');if(field)field.value=url;updateImagePreview(container,url);
      message.textContent='Фото добавлено в черновик.';setDirty(path);
    }catch(error){message.textContent=error.message || 'Не удалось загрузить изображение.';setStatus(message.textContent,'error');}
    finally{input.value='';input.disabled=false;busy=false;$('#cms-save').disabled=!loaded || !dirty;}
  }
  document.addEventListener('input', event=>{
    const field=event.target.closest('[data-cms-path]');if(!field)return;
    try{const path=JSON.parse(field.dataset.cmsPath);let value=field.type==='checkbox'?field.checked:field.dataset.kind==='number'?Number(field.value):field.dataset.kind==='nullable'?(field.value===''?null:Number(field.value)):field.value;if(typeof value==='number' && !Number.isFinite(value))return;
      if(value==='__other'){
        const url=prompt('Адрес ссылки',valueAt(path));
        if(!url){field.value=valueAt(path);return;}
        value=url.trim();
      }
      assign(path,value);setDirty(path);
      const heading=field.closest?.('details')?.querySelector('[data-cms-heading]');
      if(heading && ['text','label','title','question'].includes(path.at(-1)))heading.textContent=value || 'Без названия';
      field.closest?.('.cms-field')?.classList.toggle('is-changed',path.reduce((v,k)=>v?.[k],saved)!==value);
      updateImagePreview(field.closest?.('.cms-image-field'),value);
      if(path.at(-1)==='type'||/priceId$/i.test(path.at(-1))||field.value==='__other')render();}catch(error){setStatus(error.message,'error');}
  });
  document.addEventListener('change', event=>{
    if(event.target.matches('[data-cms-image-path]'))uploadForField(event.target);
    if(event.target.form?.id==='cms-calc-test' && event.target.name==='object'){
      const form=event.target.form,concrete=cms.calculator.surfaces.find(s=>s.enabled!==false && s.priceId==='concrete');
      if(concrete && event.target.value==='Подземный паркинг')form.surface.value=concrete.id;
      else form.surface.selectedIndex=0;
    }
    if(event.target.id==='cms-page'){page=event.target.value;search='';render();}
    if(event.target.id==='cms-import'){
      const file=event.target.files[0];if(!file)return;if(file.size>4*1024*1024){setStatus('Файл настроек слишком большой.','error');return;}
      file.text().then(text=>{const parsed=JSON.parse(text), next=parsed.cms || parsed;if(!next || typeof next!=='object' || Array.isArray(next) || !next.pages)throw Error('Это не файл настроек сайта.');if(!confirm('Заменить текущий черновик настройками из файла?'))return;cms=next;setDirty();render();}).catch(error=>setStatus(error.message,'error'));
    }
  });
  document.addEventListener('input', event=>{if(event.target.id==='cms-search'){const input=event.target,position=input.selectionStart;search=input.value;render();const next=$('#cms-search');next.focus();next.setSelectionRange(position,position);}});
  document.addEventListener('toggle',event=>{const details=event.target;if(!details.matches?.('[data-cms-details]'))return;const key=details.dataset.cmsDetails;if(details.open){opened.add(key);const body=details.querySelector(':scope > [data-cms-lazy]');if(body && !body.innerHTML){const path=JSON.parse(key),value=valueAt(path),item=Array.isArray(valueAt(path.slice(0,-1)));body.innerHTML=contentsHTML(value,path,item,Number(path.at(-1)));}}else opened.delete(key);},true);
  document.addEventListener('click',async event=>{
    const groupButton=event.target.closest('[data-edit-group]');
    if(groupButton && !busy){photoGroups.open(groupButton.dataset.editGroup);return;}
    const tab=event.target.closest('[data-cms-tab]');if(tab){
      currentTab=tab.dataset.cmsTab;
      render();
      const selected=$('#cms-tabs [aria-selected=true]');
      const workspace=$('.cms-workspace');if(workspace)workspace.scrollTop=0;
      selected?.focus?.({preventScroll:true});
      selected?.scrollIntoView?.({block:'nearest',inline:'nearest'});
      return;
    }
    if(event.target.closest('[data-view="cms"]') && !loaded){load();return;}
    const add=event.target.closest('[data-cms-add]');if(add){const path=JSON.parse(add.dataset.cmsAdd);const list=valueAt(path),item=newItem(path);
      if(item && typeof item==='object' && 'order' in item)item.order=list.length;
      list.push(item);
      const key=JSON.stringify([...path,list.length-1]);
      opened.add(key);setDirty();render();
      const row=[...(editor.querySelectorAll?.('[data-cms-details],[data-cms-path]')||[])].find(el=>(el.dataset.cmsDetails||el.dataset.cmsPath)===key);
      row?.scrollIntoView({block:'center'});
      (row?.matches('input,textarea')?row:row?.querySelector('input[type=text],textarea'))?.focus({preventScroll:true});return;}
    const del=event.target.closest('[data-cms-delete]');if(del){if(!confirm('Удалить этот элемент из черновика?'))return;const path=JSON.parse(del.dataset.cmsDelete);valueAt(path.slice(0,-1)).splice(Number(path.at(-1)),1);setDirty();render();return;}
    const move=event.target.closest('[data-cms-move]');if(move){const path=JSON.parse(move.dataset.cmsMove),array=valueAt(path.slice(0,-1)),index=Number(path.at(-1)),to=index+Number(move.dataset.direction);if(to<0 || to>=array.length)return;[array[index],array[to]]=[array[to],array[index]];if(array.every(item=>item && typeof item==='object' && 'order' in item))array.forEach((item,i)=>{item.order=i;});setDirty();render();return;}
    const copy=event.target.closest('[data-cms-copy]');if(copy){try{await navigator.clipboard.writeText(copy.dataset.cmsCopy);setStatus('Адрес изображения скопирован.');}catch{copy.parentElement.querySelector('input').select();setStatus('Выделен адрес изображения — скопируйте его.');}return;}
    const restore=event.target.closest('[data-cms-restore]');if(restore){if(!confirm('Вернуть эту сохранённую версию сайта? Текущий черновик будет заменён.'))return;try{const result=await request('/razmetka/api/admin/cms/restore',{method:'POST',body:JSON.stringify({id:restore.dataset.cmsRestore,revision})});cms=result.cms;revision=result.revision;checkpoint();$('#cms-save').disabled=true;setStatus('Предыдущая версия восстановлена.');render();}catch(error){setStatus(error.message,'error');}return;}
    if(event.target.id==='cms-reload'){if(dirty && !confirm('Загрузить настройки с сервера и убрать несохранённые изменения?'))return;load(true);}
    if(event.target.id==='cms-export')downloadConfig();
  });
  document.addEventListener('submit',async event=>{
    if(event.target.id==='cms-calc-test'){
      event.preventDefault();const form=event.target,output=$('#cms-calc-result'),button=form.querySelector('button');button.disabled=true;
      try{if(!window.CalculatorEngine)throw Error('Модуль расчёта не загрузился. Обновите страницу.');const data=await request('/razmetka/api/admin/prices');const input=Object.fromEntries(new FormData(form));input.extras=[...form.querySelectorAll('[name=extra]:checked')].map(node=>node.value);const result=window.CalculatorEngine.calculate(input,data.prices,cms.calculator);output.textContent=`Итого: ${new Intl.NumberFormat(cms.calculator.locale || 'ru-RU',{style:'currency',currency:cms.calculator.currency || 'RUB',maximumFractionDigits:cms.calculator.precision ?? 0}).format(result.total)}. Площадь линий: ${result.area} м². База: ${result.base}. Допработы: ${result.variables.extras}. Выезд: ${result.departure}. НДС: ${result.vat}%.`;}catch(error){output.textContent='Проверьте правила расчёта: '+error.message;}finally{button.disabled=false;}return;
    }
    if(event.target.id!=='cms-media-form')return;event.preventDefault();const file=$('#cms-media-file').files[0];if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setStatus('Допустимы JPEG, PNG и WebP.','error');return;}
    if(file.size>10*1024*1024){setStatus('Размер изображения — до 10 МБ.','error');return;}
    const button=event.target.querySelector('button');button.disabled=true;
    try{const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});const result=await request('/razmetka/api/admin/media',{method:'POST',body:JSON.stringify({name:file.name,type:file.type,data:encoded})});const item=result.media || result;setStatus('Фото загружено');renderMedia();}catch(error){setStatus(error.message,'error');}finally{button.disabled=false;}
  });
  $('#parking-prices').addEventListener('click',()=>{
    document.querySelector('[data-view="cms"]').click();
    currentTab='calculator';
    render();
    editor.querySelector('.cms-tariff input')?.focus();
  });
  $('#cms-save').addEventListener('click',save);
  window.addEventListener('admin-authenticated',()=>load());
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
})();
