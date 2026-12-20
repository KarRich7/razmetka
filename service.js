(() => {
  const setText=(selector,value)=>{const element=document.querySelector(selector);if(element)element.textContent=value ?? '';};
  window.siteData.then(async data=>{
    const labels=data.cms?.labels || {},id=new URLSearchParams(location.search).get('id');
    const services=data.cms?.services || data.services || [];
    const service=services.find(item=>item.id===id && item.enabled!==false);
    if(!service){setText('#service-title',labels.serviceNotFound || 'Услуга не найдена');setText('#service-description',labels.serviceNotFoundText || 'Вернитесь к списку услуг и выберите подходящее направление.');document.querySelectorAll('main>section:not(.detail-hero)').forEach(element=>element.hidden=true);return;}
    let fallback={};
    if(!data.cms){try{fallback=(await (await fetch('/razmetka/collections-defaults.json')).json()).serviceDetails?.[id] || {};}catch{}}
    document.title=`${service.title} — ${data.cms?.brand?.company || data.settings.company || 'Разметка 59'}`;
    setText('#service-title',service.title);
    setText('#service-description',service.description);
    const intro=String(service.intro??'').trim();
    const introElement=document.querySelector('#service-intro');
    introElement.hidden=!intro || intro===String(service.description??'').trim();
    if(!introElement.hidden)introElement.textContent=intro;
    setText('#service-uses',service.uses ?? fallback.uses ?? '');
    setText('#service-materials',service.materials ?? fallback.materials ?? '');
    const rate=data.cms?.calculator?.underground?.rate;
    const price=id==='underground' && rate?{price:rate,unit:'м²'}:(data.prices || []).find(item=>item.id===(service.priceId || fallback.price || 'paint'));
    if(service.priceText!==undefined)setText('#service-price',service.priceText);
    else if(price)setText('#service-price',`${labels.serviceRate || 'Предварительный тариф'}: ${Number(price.price).toLocaleString('ru-RU')} ₽ / ${price.unit}. ${labels.serviceRateNote || 'Стоимость зависит от объёма и условий.'}`);
    const calc=document.querySelector('.detail-actions a[href="/razmetka/calculator.html"]');
    if(calc && id==='underground')calc.href='/razmetka/calculator.html?object=underground';
    if(calc && id==='parking' && data.services.some(item=>item.id==='underground')){
      const other=document.createElement('a');
      other.href='/razmetka/calculator.html?object=underground';
      other.textContent='Подземный паркинг';
      other.className=calc.className;
      calc.textContent='Открытая парковка';
      calc.after(other);
    }
    const visual=document.querySelector('.detail-visual');
    const cover=document.createElement('img');
    cover.src=window.serviceCover(service); cover.alt=''; cover.decoding='async'; cover.fetchPriority='high';
    visual.prepend(cover);
    document.querySelectorAll('.detail-actions a[href="/razmetka/contacts.html"], .detail-cta a[href="/razmetka/contacts.html"]').forEach(link => {
      link.href = `/razmetka/contacts.html?service=${encodeURIComponent(service.id)}`;
    });
    const entries=(service.faq || data.cms?.faq || data.faq || []).filter(item=>item.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    const faq=document.getElementById('service-faq');faq.replaceChildren();
    entries.forEach(item=>{const details=document.createElement('details'),summary=document.createElement('summary'),paragraph=document.createElement('p');summary.textContent=item.question;paragraph.textContent=item.answer;details.append(summary,paragraph);faq.append(details);});
    if(!entries.length)faq.closest('section').hidden=true;
    document.dispatchEvent(new CustomEvent('cms:rendered',{detail:{page:'service'}}));
  }).catch(()=>{setText('#service-title','Не удалось загрузить услугу');setText('#service-description','Обновите страницу или вернитесь к списку услуг.');});
})();
