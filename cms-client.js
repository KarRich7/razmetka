(() => {
  const pageNames={'/razmetka/':'home','/razmetka/index.html':'home','/razmetka/services.html':'services','/razmetka/projects.html':'projects','/razmetka/calculator.html':'calculator','/razmetka/contacts.html':'contacts','/razmetka/articles.html':'articles','/razmetka/service.html':'service'};
  const pageId=pageNames[location.pathname];
  const boolAttrs=new Set(['required','disabled','readonly','multiple']);
  const allowedAttrs=new Set(['href','src','alt','title','placeholder','aria-label','aria-description','min','max','step','minlength','maxlength','rows','cols','required','disabled','readonly','type','accept','multiple','autocomplete','inputmode','pattern','value','target','rel','loading','width','height','download']);
  const safeURL=(value,image=false)=>{if(!value)return '';try{const url=new URL(value,location.origin);return (image?['http:','https:']:['http:','https:','tel:','mailto:']).includes(url.protocol)?value:'';}catch{return '';}};
  let page, applying=false;
  const applyElements=()=>{
    if(!page||applying)return;applying=true;
    const nodeMap=new Map([...document.querySelectorAll('[data-cms-id]')].map(node=>[node.dataset.cmsId,node]));
    const reorder=new Map();
    for(const item of page.elements||[]){
      const el=nodeMap.get(item.id);if(!el)continue;
      if(item.visible===false){if(!el.hidden)el.hidden=true;el.dataset.cmsHidden='1';}
      else if(el.dataset.cmsHidden){el.hidden=false;delete el.dataset.cmsHidden;}
      if(typeof item.text==='string' && item.text!==item.original && el.textContent!==item.text)el.textContent=item.text;
      for(const [key,value] of Object.entries(item.attrs||{})){
        if(!allowedAttrs.has(key) || (item.originalAttrs && value===item.originalAttrs[key]))continue;
        if(['href','src'].includes(key)&&value&&!safeURL(String(value),key==='src'))continue;
        if(boolAttrs.has(key)){if(el.hasAttribute(key)!==Boolean(value))el.toggleAttribute(key,Boolean(value));}
        else if(value===null||value===false){if(el.hasAttribute(key))el.removeAttribute(key);}
        else if(key==='value') {if(!el.dataset.cmsValueApplied){el.value=String(value);el.dataset.cmsValueApplied='1';}}
        else if(el.getAttribute(key)!==String(value))el.setAttribute(key,String(value));
        if(key==='target'&&value==='_blank')el.setAttribute('rel','noopener noreferrer');
      }
      for(const [key,value] of Object.entries(item.style||{})){if(value!==''&&value!=null&&el.style[key]!==String(value))el.style[key]=String(value);}
      if(item.order!==null&&item.order!==undefined&&el.parentElement){if(!reorder.has(el.parentElement))reorder.set(el.parentElement,[]);reorder.get(el.parentElement).push({el,order:Number(item.order)});}
    }
    for(const [parent,items]of reorder){const sorted=[...parent.children].map((el,index)=>({el,order:items.find(x=>x.el===el)?.order??index})).sort((a,b)=>a.order-b.order);sorted.forEach(({el},i)=>{if(parent.children[i]!==el)parent.insertBefore(el,parent.children[i]||null);});}
    applying=false;
  };
  window.siteData.then(data=>{
    page=data.cms?.pages?.[pageId];
    if(!page)return;
    if(page.title)document.title=page.title;
    const description=document.querySelector('meta[name=description]');if(description)description.content=page.description||'';
    applyElements();
    let queued=false;
    const observer=new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;applyElements();});});
    observer.observe(document.querySelector('main')||document.body,{subtree:true,childList:true});
    window.applyCMSContent=applyElements;
  }).catch(()=>{});
})();
