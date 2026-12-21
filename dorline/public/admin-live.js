// The preview reads only public fields and the unsaved CMS model, never the admin session.
window.createLiveEditor = function({pageLinks,pageNames,draft,select,openGroup}){
  const frame=document.querySelector('#cms-live-frame');
  const panel=document.querySelector('#view-cms');
  const picker=document.querySelector('#live-page');
  const screen=frame.parentElement;
  const hint=document.querySelector('#live-hint');
  let width=matchMedia('(max-width:840px)').matches?390:1280, current='home', previousTab, href, pending, selected, reloadTimer, stale=true;
  const targets={elements:'home',gallery:'projects',categories:'projects',projects:'projects',services:'services',faq:'service',articles:'articles',calculator:'calculator',forms:'contacts'};
  const elements=new Map();
  const key=path=>JSON.stringify(path);
  const fields=new WeakMap();
  for(const [id,title] of Object.entries(pageNames))picker.add(new Option(title,id));
  picker.onchange=()=>select(picker.value);
  frame.readDraft=()=>({cms:draft(),prices:state.prices,settings:state.settings,projects:state.projects.filter(p=>p.enabled!==false)});

  function fit(){
    if(!screen.clientWidth)return;
    const scale=Math.min(1,screen.clientWidth/width);
    frame.style.width=width+'px';
    frame.style.height=Math.round(screen.clientHeight/scale)+'px';
    frame.style.transform='scale('+scale+')';
  }
  new ResizeObserver(fit).observe(screen);
  for(const button of panel.querySelectorAll('[data-width]')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.width)===width));
    button.onclick=()=>{
      width=Number(button.dataset.width);
      for(const option of button.parentElement.children)option.setAttribute('aria-pressed',String(option===button));
      fit();
      if(selected)requestAnimationFrame(()=>highlight(selected));
    };
  }

  function bind(node,path,kind='text'){
    if(!node)return;
    if(node.matches('cms-copy') && node.closest('option'))return;
    const item={node,path,kind};
    elements.set(key(path),item);
    fields.set(node,item);
    node.setAttribute('data-live-edit','');
  }
  function index(doc){
    elements.clear();
    const cms=draft();
    const nodes=new Map([...doc.querySelectorAll('[data-cms-id]')].map(n=>[n.dataset.cmsId,n]));
    cms.pages[current]?.elements.forEach((item,i)=>{
      const node=nodes.get(item.id);
      if(!node)return;
      const path=['pages',current,'elements',i];
      if(typeof item.text==='string' && (item.text || item.original))bind(node,[...path,'text']);
      for(const attr of ['src','placeholder','href']){
        if(item.attrs?.[attr])bind(node,[...path,'attrs',attr],attr);
      }
    });
    for(const link of doc.querySelectorAll('.site-footer nav a,.site-nav a')){
      const i=cms.navigation.findIndex(n=>n.url===link.getAttribute('href'));
      if(i>=0)bind(link,['navigation',i,'label']);
    }
    for(const logo of doc.querySelectorAll('.site-logo'))bind(logo,['brand','logo'],'src');
    bind(doc.querySelector('.site-cta'),['brand','ctaText'],'label');
    bind(doc.querySelector('.site-footer-main p'),['brand','footerText']);
    bind(doc.querySelector('.site-footer-bottom > span + span'),['brand','footerNote']);
    for(const tile of doc.querySelectorAll('.gallery-tile[data-slot]')){
      if(!tile.dataset.slot)continue;
      const path=['gallery','items',Number(tile.dataset.slot)];
      bind(tile.querySelector('img'),[...path,'image'],'src');
      bind(tile.querySelector('strong'),[...path,'title']);
    }
    for(const card of doc.querySelectorAll('.catalog-service')){
      const i=cms.services.findIndex(s=>s.id===new URL(card.href).searchParams.get('id'));
      if(i<0)continue;
      bind(card.querySelector('h2'),['services',i,'title']);
      bind(card.querySelector('p'),['services',i,'description']);
      bind(card.querySelector('img'),['services',i,'image'],'src');
    }
    if(current==='service'){
      const i=cms.services.findIndex(s=>s.id===new URL(href).searchParams.get('id'));
      if(i>=0){
        for(const name of ['title','description','intro','uses','materials'])bind(doc.getElementById('service-'+name),['services',i,name]);
        bind(doc.querySelector('.detail-visual img'),['services',i,'image'],'src');
      }
      const faq=cms.faq.filter(q=>q.enabled!==false).sort((a,b)=>a.order-b.order);
      doc.querySelectorAll('#service-faq details').forEach((row,j)=>{
        const i=cms.faq.indexOf(faq[j]);
        if(i<0)return;
        bind(row.querySelector('summary'),['faq',i,'question']);
        bind(row.querySelector('p'),['faq',i,'answer']);
      });
    }
    cms.articles.forEach((article,i)=>{
      const card=doc.getElementById(article.id);
      if(!card?.matches('.article-card'))return;
      bind(card.querySelector('summary span'),['articles',i,'title']);
      card.querySelectorAll('p').forEach((p,j)=>bind(p,['articles',i,'paragraphs',j]));
    });
  }
  function highlight(path){
    const doc=frame.contentDocument;
    doc.querySelector('[data-live-active]')?.removeAttribute('data-live-active');
    const item=elements.get(key(path));
    if(!item)return;
    let node=item.node;
    if(node.matches('cms-copy'))node=node.parentElement;
    if(node.matches('.home-hero-photo img'))node=node.closest('.home-hero');
    const details=node.closest('details');
    if(details)details.open=true;
    node.setAttribute('data-live-active','');
    const rect=node.getBoundingClientRect();
    const preview=frame.contentWindow;
    if(rect.top<90 || rect.bottom>preview.innerHeight-30)
      preview.scrollBy({top:rect.top+rect.height/2-preview.innerHeight/2,behavior:'instant'});
  }
  let revealGroup;
  function addGroupControls(doc){
    const filters=doc.querySelector('#gallery-filters');
    if(!filters)return;
    const add=doc.createElement('button');
    add.type='button';
    add.textContent='＋ Создать группу';
    add.style.cssText='border:1px dashed #aa8300;background:#fff3bf;color:#191918';
    add.onclick=e=>{e.stopPropagation();openGroup();};
    filters.append(add);
    filters.hidden=false;
    const group=revealGroup;
    revealGroup=null;
    if(!group)return;
    const activate=value=>[...doc.querySelectorAll('button[data-category]')].find(b=>b.dataset.category===value)?.click();
    if(group.parent)activate(group.parent);
    if(!group.album)activate('group:'+group.id);
    else {
      const tile=[...doc.querySelectorAll('[data-album]')].find(el=>el.dataset.album===group.id);
      if(tile){
        tile.setAttribute('data-live-active','');
        const rect=tile.getBoundingClientRect();
        frame.contentWindow.scrollBy(0,rect.top-120);
      }
    }
  }
  function attach(doc,top){
    index(doc);
    hint.textContent='';
    const style=doc.createElement('style');
    style.textContent='[data-live-edit],:has(>cms-copy[data-live-edit]){cursor:pointer!important} [data-live-active],[data-live-edit]:hover,:has(>cms-copy[data-live-edit]):hover{outline:3px solid #ffbd00!important;outline-offset:3px} [data-live-active]{box-shadow:0 0 0 3px #fff9} html{scroll-behavior:auto!important}';
    doc.head.append(style);
    doc.addEventListener('click',event=>{
      const target=event.target;
      const node=target.closest('[data-live-edit]') ||
        (target.matches('.home-hero,.home-hero-copy,.home-hero-copy h1,.home-hero-copy p') ? doc.querySelector('.home-hero-photo img') : target.querySelector(':scope > cms-copy[data-live-edit]'));
      const item=fields.get(node);
      if(target.closest('a,button[type=submit]') || item)event.preventDefault();
      if(!item)return;
      event.stopImmediatePropagation();
      selected=item.path;
      previousTab=selected[0]==='navigation'?'pages':selected[0];
      select(current,selected);
      highlight(selected);
    },true);
    doc.addEventListener('auxclick',e=>e.preventDefault(),true);
    doc.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();},true);
    doc.querySelector('#work-photos')?.addEventListener('click',event=>{
      if(event.target.closest('button[data-category]'))index(doc);
    });
    frame.contentWindow.scrollTo(0,revealGroup?0:top);
    addGroupControls(doc);
    if(selected)highlight(selected);
  }

  function navigate(url,force=false){
    if(!force && href===url && !stale)return;
    clearTimeout(reloadTimer);
    const top=href===url?frame.contentWindow.scrollY:0;
    if(href!==url)selected=null;
    href=url;
    stale=false;
    elements.clear();
    hint.textContent='Загружаем страницу…';
    const target=new URL(href);
    target.searchParams.set('preview','live');
    pending=target.href;
    frame.contentWindow.location.replace(pending);
    let attached=false;
    frame.onload=()=>{
      if(attached)return;
      const doc=frame.contentDocument;
      if(doc?.querySelector('script[data-demo-src]'))return;
      if(!doc || doc.URL!==pending || !frame.contentWindow.livePreview){
        hint.textContent='Страница недоступна для просмотра.';
        return;
      }
      attached=true;
      attach(doc,top);
    };
  }
  frame.addEventListener('draft-ready',()=>frame.onload?.());
  function show(tab,page){
    if(!draft())return;
    if(panel.hidden){picker.value=page;return;}
    if(tab==='elements')current=page;
    else if(previousTab!==tab && targets[tab])current=targets[tab];
    previousTab=tab;
    picker.value=current;
    const url=new URL(pageLinks[current],location.origin);
    if(current==='service' && tab==='faq')url.searchParams.set('id',draft().services.find(s=>s.enabled!==false)?.id || 'parking');
    navigate(url.href);
  }
  const visible=new MutationObserver(()=>{
    if(!panel.hidden && draft())show(previousTab || 'pages',picker.value || 'home');
  });
  visible.observe(panel,{attributes:true,attributeFilter:['hidden']});
  document.querySelector('#cms-editor').addEventListener('focusin',event=>{
    if(!event.target.dataset.cmsPath)return;
    selected=JSON.parse(event.target.dataset.cmsPath);
    highlight(selected);
  });
  function update(path){
    if(panel.hidden || !href){stale=true;return;}
    const win=frame.contentWindow;
    if(!path)selected=null;
    if(path){
      const [group,i,prop]=path;
      const value=path.reduce((v,k)=>v?.[k],draft());
      selected=path;
      if(group==='gallery' && i==='items' && current==='home' && !elements.has(key(path))){
        picker.value=current='projects';
        navigate(new URL(pageLinks.projects,location.origin).href);
        selected=path;
        return;
      }
      if(group==='gallery' && i==='limit' && current!=='home'){
        picker.value=current='home';
        navigate(new URL(pageLinks.home,location.origin).href);
        return;
      }
      if(group==='services' && ['uses','intro','materials','priceText','priceId'].includes(prop)){
        const url=new URL(pageLinks.service,location.origin);
        url.searchParams.set('id',draft().services[i].id);
        if(href!==url.href){picker.value=current='service';navigate(url.href);selected=path;return;}
      }
      if(group==='calculator' && i==='underground'){
        const url=new URL(pageLinks.calculator,location.origin);
        url.searchParams.set('object','underground');
        if(href!==url.href){navigate(url.href);return;}
      }
      if(['theme','navigation','brand','socials'].includes(group) && win.refreshAppearance){
        win.refreshAppearance();
        index(frame.contentDocument);
        highlight(path);
        return;
      }
      const item=elements.get(key(path));
      if(item){
        const {node,kind}=item;
        if(kind==='text'){
          node.textContent=value;
          if(node.id==='service-intro')node.hidden=!value.trim();
          if(group==='gallery'){
            const tile=node.closest('.gallery-tile');
            tile.querySelector('img').alt=value;
            tile.setAttribute('aria-label',value);
          }
        }
        else if(['src','href'].includes(kind)){
          const safe=win.safeSiteURL(value,kind==='src');
          if(safe)node.setAttribute(kind,safe);
          else node.removeAttribute(kind);
        }else node.setAttribute(kind,value);
        highlight(path);
        return;
      }
      if(group==='pages' && prop==='elements' && win.applyCMSContent){
        win.applyCMSContent();
        return;
      }
    }
    clearTimeout(reloadTimer);
    reloadTimer=setTimeout(()=>navigate(href,true),180);
  }
  function showGroup(group){
    revealGroup=group;
    picker.value=current='projects';
    navigate(new URL(pageLinks.projects,location.origin).href,true);
  }
  return {show,update,showGroup,invalidate(){stale=true;},target:()=>current,href:()=>href};
};
