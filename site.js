(() => {
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeURL=(value,image=false)=>{if(typeof value!=='string'||!value)return '';try{const u=new URL(value,location.origin);return (image?['http:','https:']:['http:','https:','tel:','mailto:']).includes(u.protocol)?value:'';}catch{return '';}};
  window.safeSiteURL=safeURL;
  window.escapeSiteHTML=escapeHTML;
  window.renderFilters = (target, options, onChange) => {
    if (options.length < 2) return;
    target.hidden = false;
    target.replaceChildren();
    for (const [value, label] of options) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.category = value;
      button.textContent = label;
      button.setAttribute('aria-pressed', String(!value));
      target.append(button);
    }
    target.onclick = event => {
      const button = event.target.closest('button');
      if (!button || button.getAttribute('aria-pressed') === 'true') return;
      for (const item of target.children) item.setAttribute('aria-pressed', String(item === button));
      onChange(button.dataset.category);
    };
  };
  const serviceCovers = new Map([
    ['parking','/razmetka/gallery/site-open-parking.webp'],
    ['underground','/razmetka/gallery/work-garage-lane.webp'],
    ['warehouse','/razmetka/gallery/work-crossings.webp'],
    ['road','/razmetka/gallery/site-crosswalk-painting.webp'],
    ['stencils','/razmetka/gallery/site-accessible-stencils.webp'],
    ['territory','/razmetka/gallery/site-running-track.webp'],
  ]);
  window.serviceCover = service => safeURL(service.image,true) || serviceCovers.get(service.id) || '/razmetka/hero-parking.webp';
  const fallback={brand:{company:'Разметка 59',logo:'/razmetka/logo-chevron.png',logoAlt:'Разметка 59',logoWidth:210,logoHeight:76,logoFit:'contain',footerText:'',footerNote:'',ctaText:'Оставить заявку',ctaUrl:'/razmetka/contacts.html'},navigation:[['home','Главная','/razmetka/'],['services','Услуги','/razmetka/services.html'],['projects','Наши работы','/razmetka/projects.html'],['calculator','Калькулятор','/razmetka/calculator.html'],['articles','Статьи','/razmetka/articles.html'],['contacts','Контакты','/razmetka/contacts.html']].map(([id,label,url],order)=>({id,label,url,visible:true,order,footer:['services','calculator','contacts'].includes(id)})),socials:[{id:'avito',label:'Мы на Авито',url:'',icon:'/razmetka/social/avito.svg',enabled:true,home:true,contacts:true,footer:true},{id:'vk',label:'Мы ВКонтакте',url:'',icon:'/razmetka/social/vk.svg',enabled:true,home:true,contacts:true,footer:true}],pages:{}};
  let currentCMS=fallback;
  const navVisible=item=>item.visible!==false && currentCMS.pages?.[item.id]?.enabled!==false;
  const current=location.pathname;
  const active=url=>url===current||(url==='/razmetka/'&&current==='/razmetka/index.html')||(url==='/razmetka/services.html'&&current==='/razmetka/service.html');
  const socials=(cms,place)=>(cms.socials||[]).filter(s=>{
    if (s.enabled === false || s[place] === false) return false;
    return s.id === 'avito' || s.id === 'vk' || safeURL(s.url);
  }).map(s=>{
    const icon=safeURL(s.icon,true)?`<img src="${escapeHTML(s.icon)}" alt="" aria-hidden="true">`:'';
    const classes=`social-link social-${escapeHTML(s.id)}`;
    const label=`${icon}<span>${escapeHTML(s.label)}</span>`;
    const href=safeURL(s.url);
    return href
      ? `<a class="${classes}" href="${escapeHTML(href)}" target="_blank" rel="noopener noreferrer">${label}<b class="road-mark" aria-hidden="true"></b></a>`
      : `<span class="${classes}">${label}</span>`;
  }).join('');
  const renderShell=cms=>{
    const footerSocials = socials(cms,'footer');
    currentCMS=cms;const b={...fallback.brand,...cms.brand};
    const brand=safeURL(b.logo,true)?`<img class="site-logo" src="${escapeHTML(b.logo)}" alt="${escapeHTML(b.logoAlt||b.company)}" width="223" height="86">`:`<span class="site-brand-name">${escapeHTML(b.company)}</span>`;
    const navigation=(cms.navigation||[]).filter(navVisible).sort((a,b)=>(a.order||0)-(b.order||0));
    document.getElementById('site-header').innerHTML=`<header class="site-header"><div class="site-header-inner wrap"><a class="site-brand" href="/razmetka/" aria-label="${escapeHTML(b.company)}">${brand}</a><nav class="site-nav" id="site-nav" aria-label="${escapeHTML(cms.labels?.navigation||'Основная навигация')}">${navigation.map(item=>`<a href="${escapeHTML(safeURL(item.url)||'/razmetka/')}"${active(item.url)?' aria-current="page"':''}>${escapeHTML(item.label)}</a>`).join('')}</nav><div class="site-header-actions">${b.ctaText&&safeURL(b.ctaUrl)&&cms.pages?.contacts?.enabled!==false?`<a class="button button-dark site-cta" href="${escapeHTML(b.ctaUrl)}">${escapeHTML(b.ctaText)} <span class="road-mark" aria-hidden="true"></span></a>`:''}<button class="site-menu" aria-label="${escapeHTML(cms.labels?.openMenu||'Открыть меню')}" aria-expanded="false" aria-controls="site-nav"><span>${escapeHTML(cms.labels?.menu||'Меню')}</span><i aria-hidden="true"></i></button></div></div></header>`;
    document.getElementById('site-footer').innerHTML=`<footer class="site-footer"><div class="wrap site-footer-main"><a class="site-brand" href="/razmetka/" aria-label="${escapeHTML(b.company)}">${brand}</a>${b.footerText ? `<p>${escapeHTML(b.footerText)}</p>` : ''}<nav aria-label="${escapeHTML(cms.labels?.footerNavigation||'Навигация в подвале')}">${navigation.filter(item=>item.footer).map(item=>`<a href="${escapeHTML(safeURL(item.url)||'/razmetka/')}">${escapeHTML(item.label)}</a>`).join('')}</nav>${b.employeeLinkVisible!==false?`<a class="footer-admin" href="/razmetka/admin.html">${escapeHTML(cms.labels?.employees||'Для сотрудников')} <span class="road-mark" aria-hidden="true"></span></a>`:''}</div>${footerSocials ? `<div class="wrap footer-socials social-links">${footerSocials}</div>` : ''}<div class="wrap site-footer-bottom"><span>© ${new Date().getFullYear()} ${escapeHTML(b.company)}</span>${b.footerNote ? `<span>${escapeHTML(b.footerNote)}</span>` : ''}</div></footer>`;
    const width=Math.min(1000,Math.max(40,Number(b.logoWidth)||234));document.documentElement.style.setProperty('--cms-logo-width',`${width}px`);
    document.getElementById('site-header').hidden=b.headerEnabled===false;document.getElementById('site-footer').hidden=b.footerEnabled===false;
    const cta=document.querySelector('.site-cta');if(cta)cta.hidden=b.ctaEnabled===false;
    document.documentElement.style.setProperty('--cms-logo-height',`${Math.min(180,Math.max(20,Number(b.logoHeight)||58))}px`);document.querySelectorAll('.site-logo').forEach(el=>el.style.objectFit=b.logoFit==='contain'?'contain':'cover');
    if(safeURL(b.favicon,true)){let icon=document.querySelector('link[rel=icon]');if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon);}icon.href=b.favicon;}
    for(const place of ['home','contacts']){
      const target=place==='home'?document.querySelector('.home-hero-copy'):document.querySelector('.contact-page-details');if(!target)continue;
      let holder=target.querySelector('.social-presence');if(!holder){holder=document.createElement('div');holder.className='social-presence social-links';target.append(holder);}holder.innerHTML=socials(cms,place);holder.hidden=!holder.childElementCount;
    }
  };
  renderShell(fallback);
  function setMenuOpen(menu, toggle, open) {
    menu.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    const labels = currentCMS.labels;
    toggle.setAttribute('aria-label', open ? labels?.closeMenu || 'Закрыть меню' : labels?.openMenu || 'Открыть меню');
  }

  document.addEventListener('click', event => {
    const menu = document.querySelector('.site-nav');
    const toggle = document.querySelector('.site-menu');
    if (!menu || !toggle) return;
    if (event.target.closest('.site-menu')) {
      setMenuOpen(menu, toggle, !menu.classList.contains('is-open'));
      if (!event.detail && menu.classList.contains('is-open')) menu.querySelector('a')?.focus();
    } else if (menu.classList.contains('is-open')) {
      setMenuOpen(menu, toggle, false);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const menu = document.querySelector('.site-nav.is-open');
    const toggle = document.querySelector('.site-menu');
    if (!menu || !toggle) return;
    setMenuOpen(menu, toggle, false);
    toggle.focus();
  });
  document.addEventListener('focusin',event=>{
    const menu=document.querySelector('.site-nav.is-open');
    if (menu && !event.target.closest('.site-header')) setMenuOpen(menu,document.querySelector('.site-menu'),false);
  });
  const legacy={calculator:'/razmetka/calculator.html',contacts:'/razmetka/contacts.html',services:'/razmetka/services.html',projects:'/razmetka/projects.html'};if(current==='/razmetka/'&&legacy[location.hash.slice(1)])location.replace(legacy[location.hash.slice(1)]);
  const loading=document.querySelector('main');
  loading.setAttribute('aria-busy','true');
  const previewKey=new URLSearchParams(location.search).get('preview');
  const getDraft=data=>{
    if(!window.livePreview && !/^preview-[\da-f-]{36}$/.test(previewKey))return data;
    const draft=window.livePreview?.cms || JSON.parse(sessionStorage.getItem(previewKey) || 'null');
    if(!draft)return data;
    const active=items=>items.filter(s=>s.enabled!==false).sort((a,b)=>a.order-b.order);
    window.sitePreview=true;
    const badge=document.createElement('span');
    badge.textContent='Предпросмотр';
    badge.style.cssText='position:fixed;bottom:12px;left:12px;z-index:1000;background:#17191c;color:white;border-radius:10px;padding:8px 14px;font:14px Arial;pointer-events:none';
    if(!window.livePreview)document.body.append(badge);
    document.addEventListener('submit',e=>{if(e.target.id!=='calc-form'){e.preventDefault();e.stopImmediatePropagation();badge.textContent='Предпросмотр · отправка отключена';}},true);
    return {...data,cms:draft,services:active(draft.services),faq:active(draft.faq)};
  };
  window.livePreview=previewKey==='live' && window.frameElement?.readDraft?.();
  const source=window.livePreview?Promise.resolve(window.livePreview):fetch('/razmetka/api/public',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('Сервер недоступен');return response.json();});
  window.siteData=source.then(getDraft).finally(()=>loading.removeAttribute("aria-busy"));
  window.siteData.then(data=>{
    if(data.version && !window.sitePreview){
      let editing=false,checking=false;
      document.addEventListener('input',event=>{if(event.target.closest('form'))editing=true;});
      async function refresh(){
        if(document.hidden || checking || document.querySelector('dialog[open]'))return;
        checking=true;
        try{
          const response=await fetch('/razmetka/api/version',{cache:'no-store'});
          if(!response.ok)return;
          const {version}=await response.json();
          if(!version || data.version===version)return;
          if(!editing){location.reload();return;}
          if(document.getElementById('update-site'))return;
          const button=document.createElement('button');
          button.id='update-site';button.className='button button-yellow';
          button.style.cssText='position:fixed;bottom:16px;right:16px;z-index:1000';
          button.textContent='Сайт обновился · Обновить';
          button.onclick=()=>{if(confirm('Обновить страницу и сбросить введённые данные?'))location.reload();};
          document.body.append(button);
        }catch{}finally{checking=false;}
      }
      setInterval(refresh,data.demo?10000:4000);
      document.addEventListener('visibilitychange',refresh);
    }
    const cms=data.cms||fallback;renderShell(cms);
    for(const card of document.querySelectorAll('.object-card')) {
      const id=new URL(card.href).searchParams.get('id');
      if(id==='parking' && cms.services?.some(s=>s.id==='underground' && s.enabled!==false) && !cms.services.some(s=>s.id==='parking' && s.enabled!==false)){
        card.href='/razmetka/service.html?id=underground';continue;
      }
      if (cms.services && !cms.services.some(item=>item.id===id && item.enabled!==false)) card.hidden=true;
    }
    const applyTheme=()=>{
      const theme=cms.theme||{};const style=document.documentElement.style;
      for(const [field,variable]of Object.entries({ink:'--ink',muted:'--muted',accent:'--strong',background:'--pale'}))if(theme[field])style.setProperty(variable,String(theme[field]));
      const number=(key,fallback,min,max)=>Math.min(max,Math.max(min,Number(theme[key])||fallback));
      style.setProperty('--cms-container',`${number('containerWidth',1280,320,2200)}px`);style.setProperty('--cms-radius',`${number('radius',8,0,60)}px`);style.setProperty('--cms-header-height',`${number('headerHeight',92,55,200)}px`);
      style.setProperty('--cms-mobile-header',`${number('mobileHeaderHeight',74,50,160)}px`);style.setProperty('--cms-tablet-header',`${number('tabletHeaderHeight',78,50,160)}px`);style.setProperty('--cms-hero-height',`${number('heroHeight',570,280,1400)}px`);style.setProperty('--cms-hero-radius',`${number('heroRadius',18,0,100)}px`);style.setProperty('--cms-hero-overlay',String(Math.min(1,Math.max(0,Number(theme.heroOverlayOpacity??1)))));
      if (/^#[0-9a-f]{6}$/i.test(theme.accent)) {
        const [red,green,blue]=theme.accent.slice(1).match(/../g).map(value=>parseInt(value,16));
        style.setProperty('--accent-ink', red*.299+green*.587+blue*.114 > 144 ? '#151617' : '#fff');
      }
      if(theme.fontFamily)document.body.style.fontFamily=theme.fontFamily;document.body.style.fontSize=`${number('baseFontSize',16,10,28)}px`;if(theme.background)document.body.style.backgroundColor=theme.background;
    };
    applyTheme();
    if(window.livePreview)window.refreshAppearance=()=>{renderShell(cms);applyTheme();};
    const settings=data.settings||{};
    document.querySelectorAll('.service-region').forEach(element => {
      element.textContent = settings.serviceRegion || '';
      element.hidden = !settings.serviceRegion;
      const city = element.closest('.page-kicker')?.querySelector('cms-copy');
      if (city) city.hidden = Boolean(settings.serviceRegion);
    });
    document.querySelectorAll('.contact-phone').forEach(el=>{el.hidden=!settings.phone;if(settings.phone){el.textContent=settings.phone;el.href='tel:'+settings.phone.replace(/[^+\d]/g,'');}});
    document.querySelectorAll('.contact-email').forEach(el=>{el.hidden=!settings.email;if(settings.email){el.textContent=settings.email;el.href='mailto:'+settings.email;}});
    for(const name of ['address','hours'])document.querySelectorAll('.contact-'+name).forEach(el=>{el.textContent=settings[name]||'';el.hidden=!settings[name];});
    if(!settings.phone&&!settings.email){const title=document.querySelector('.contact-page-details h2');if(title)title.textContent=cms.labels?.contactAside||'Что указать в заявке';}
    const currentPage=Object.entries(cms.pages||{}).find(([,p])=>p.url===current||current==='/razmetka/'&&p.url==='/razmetka/index.html')?.[1];if(currentPage?.title)document.title=currentPage.title;
    const description=document.querySelector('meta[name=description]');if(description&&currentPage)description.content=currentPage.description||'';
    if(cms.pages){document.querySelectorAll('main a[href]').forEach(a=>{const path=new URL(a.href,location.origin).pathname;const page=Object.values(cms.pages).find(p=>p.url===path);if(page?.enabled===false)a.hidden=true;});}
  }).catch(()=>{});
})();

(() => {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const targets = '.object-card, .gallery-tile, .catalog-service, .project-card, .article-card';
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      if (target.matches(':focus-within') || target.getBoundingClientRect().bottom <= 0) continue;
      target.classList.add('site-enter');
    }
  }, { threshold: .08 });

  function watchSections() {
    for (const [index, target] of [...document.querySelectorAll(targets)].entries()) {
      if (seen.has(target) || !target.getClientRects().length) continue;
      seen.add(target);
      if (target.getBoundingClientRect().top < window.innerHeight) continue;
      target.style.setProperty('--site-enter-delay', `${index % 3 * 52}ms`);
      observer.observe(target);
    }
  }

  watchSections();
  document.addEventListener('cms:rendered', watchSections);
})();
