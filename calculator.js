(() => {
  'use strict';
  const $=selector=>document.querySelector(selector), form=$('#calc-form'), result=$('#calc-result'), next=$('#estimate-request');
  const breakdown = $('#estimate-breakdown');
  const lines = $('#estimate-lines');
  const otherField = $('#other-object-field');
  const callbackLink = $('#estimate-callback');
  const otherCallback = $('#other-callback');
  const printButton = $('#print-estimate');
  const escapeHTML = window.escapeSiteHTML;
  const storageKey='razmetka59-calculation';
  const otherObject='Другое';
  const idle='Укажите объём';
  let data={settings:{},prices:[]}, config=null, current=null, showingExample=false;
  const message=(key,fallback)=>config?.messages?.[key] ?? data.cms?.labels?.[key] ?? fallback;
  function money(value){try{return new Intl.NumberFormat(config?.locale || 'ru-RU',{style:'currency',currency:config?.currency || 'RUB',maximumFractionDigits:Number(config?.precision)||0}).format(value);}catch{return `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;}}
  const areaText = amount => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:4}).format(amount);
  function store(value){
    current=value;
    next.hidden=!value || config?.requestEnabled===false;
    breakdown.hidden=!value;
    printButton.hidden=!value || config?.printEnabled===false;
    try{value?sessionStorage.setItem(storageKey,JSON.stringify(value)):sessionStorage.removeItem(storageKey);}catch{}
  }
  function estimateRows(calculation) {
    const labels = data.cms?.labels || {};
    return [
      ...(calculation.underground?[[calculation.object, money(calculation.variables.rate)+"/м²"]]:[]),
      [`${calculation.material} · ${areaText(calculation.area)} ${message('areaUnit','м²')}`, money(calculation.base)],
      ...calculation.extras.map(item => [item.name, item.mode === 'multiplier' ? `× ${1 + item.rate / 100}` : money(item.amount)]),
      [labels.departure || 'Выезд', money(calculation.departure)],
      [labels.coefficients || 'Коэффициенты поверхности / региона / дополнительных работ', `${calculation.surface} / ${calculation.region} / ${calculation.night}`],
      [labels.minimum || 'Минимальный заказ', money(calculation.minimum)],
      [message('vat','НДС'), `${calculation.vat}%`],
    ];
  }
  function options(select,items){const previous=select.value;select.innerHTML=items.map(item=>typeof item==='string'?`<option>${escapeHTML(item)}</option>`:`<option value="${escapeHTML(item.id)}">${escapeHTML(item.label)}</option>`).join('');if([...select.options].some(option=>option.value===previous))select.value=previous;}
  function objectState(){
    const other=form.object.value===otherObject;
    otherField.hidden=!other;
    form.otherObject.disabled=!other || config?.enabled===false;
    const description=other?form.otherObject.value.trim():form.object.value;
    const params=new URLSearchParams({request:'callback'});
    if(description)params.set('object',description);
    const callbackEnabled=data.cms?.forms?.enabled!==false && data.cms?.forms?.phoneEnabled!==false;
    for (const link of [callbackLink, otherCallback]) link.href=`/razmetka/contacts.html?${params}#lead-form`;
    callbackLink.hidden=other || !callbackEnabled;
    otherCallback.hidden=!callbackEnabled;
    return description || otherObject;
  }
  function unitState(){
    const unit=config?.units?.find(item=>item.enabled!==false && item.id===form.unit.value);
    const requiresWidth=Boolean(unit?.requiresWidth);$('#width-field').hidden=!requiresWidth;form.width.required=requiresWidth;form.width.disabled=!requiresWidth || config?.enabled===false;
    form.width.min=String(config?.widthMin ?? 1);form.width.max=String(config?.widthMax ?? 100);
    if(!form.width.value)form.width.value=String(config?.widthDefault ?? 10);
    if(unit){
      const whole=unit.id==='places';
      const amount=form.amount;
      $('#amount-label').textContent=unit.label;
      amount.min=String(whole?Math.max(1,Math.ceil(unit.min ?? 1)):unit.min ?? 0.01);
      amount.max=String(unit.max ?? 1000000);
      amount.step=whole?'1':String(unit.step ?? 'any');
      amount.inputMode=whole?'numeric':'decimal';
      const fraction=whole && amount.value!=='' && !Number.isInteger(amount.valueAsNumber);
      const hint=$('#amount-error');
      amount.setCustomValidity(fraction?hint.textContent:'');
      hint.hidden=!fraction;
      if(fraction)amount.setAttribute('aria-invalid','true');
      else amount.removeAttribute('aria-invalid');
    }
  }
  let firstLoad=true;
  function setSurface(){
    const concrete=config.surfaces.find(s=>s.enabled!==false && s.priceId==='concrete');
    if(form.object.value==='Подземный паркинг' && concrete)form.surface.value=concrete.id;
    else if(form.object.value==='Парковка')form.surface.selectedIndex=0;
  }
  form.object.addEventListener('input',()=>{if(config)setSurface();});
  function controls(){
    const previousExtras=new Set([...form.querySelectorAll('[name=extra]:checked')].map(input=>input.value));
    const objects=(config.objects || []).filter(item=>String(item?.label ?? item).trim().toLowerCase()!==otherObject.toLowerCase());
    options(form.object,[...objects,otherObject]);options(form.unit,(config.units || []).filter(item=>item.enabled!==false));options(form.surface,(config.surfaces || []).filter(item=>item.enabled!==false));options(form.region,(config.regions || []).filter(item=>item.enabled!==false));
    if(firstLoad && new URLSearchParams(location.search).get('object')==='underground' && objects.includes('Подземный паркинг')){
      form.object.value='Подземный паркинг';setSurface();
    }
    firstLoad=false;
    $('#extras').innerHTML=(config.extras || []).filter(item=>item.enabled!==false).map(item=>`<label><input type="checkbox" name="extra" value="${escapeHTML(item.id)}"${previousExtras.has(item.id)?' checked':''}>${escapeHTML(item.label || item.id)}</label>`).join('');
    const extraDetails=$('.calc-extras');if(extraDetails)extraDetails.hidden=!$('#extras').children.length;
    const enabled=config.enabled!==false;
    form.querySelectorAll('input,select,button').forEach(element=>{element.disabled=!enabled;});
    objectState();
    unitState();
    if(!enabled){store(null);result.textContent=message('disabled','Онлайн-расчёт временно отключён. Отправьте заявку.');}
  }
  function calculate({ remember = true } = {}){
    if(!config)return null;
    try{
      const calculation=window.CalculatorEngine.calculate({object:objectState(),objectType:form.object.value,amount:form.amount.value,width:form.width.value,unit:form.unit.value,surface:form.surface.value,region:form.region.value,extras:[...form.querySelectorAll('[name=extra]:checked')].map(input=>input.value)},data.prices,config);
      if (remember) store(calculation);
      else {
        breakdown.hidden = false;
        printButton.hidden=config.printEnabled===false;
      }
      result.innerHTML=`<span>${escapeHTML(remember ? message('result','Предварительная стоимость') : 'Пример расчёта для парковки')}<small>${escapeHTML(message('area','Площадь линий'))}: ${areaText(calculation.area)} ${escapeHTML(message('areaUnit','м²'))} · ${escapeHTML(message('vat','НДС'))} ${calculation.vat}%</small></span><strong>${escapeHTML(money(calculation.total))}</strong>`;
      lines.innerHTML = estimateRows(calculation).map(([label, amount]) =>
        `<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(amount)}</dd></div>`
      ).join('');
      return calculation;
    }catch(error){store(null);result.innerHTML=`<span>${escapeHTML(message('invalid','Проверьте объём и параметры расчёта.'))}<small>${escapeHTML(error.message)}</small></span><strong>—</strong>`;return null;}
  }
  async function prepare(value){
    data=value;
    if(value.cms?.calculator)config=value.cms.calculator;
    else {const response=await fetch('/razmetka/calculator-defaults.json');if(!response.ok)throw Error('Настройки расчёта не загружены');config=await response.json();}
    controls();
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();const button=$('#calculate-button');button.disabled=true;
    button.setAttribute('aria-busy','true');
    showingExample=false;
    try {
      const response = await fetch('/razmetka/api/public', { cache: 'no-store' });
      if (!response.ok) throw Error();
      await prepare(window.sitePreview ? await window.siteData : await response.json());
      if (config.enabled !== false && form.reportValidity() && calculate()) {
        result.querySelector('strong')?.classList.add('is-confirmed');
      }
    }
    catch{store(null);result.textContent=message('loadingError','Не удалось получить актуальные тарифы. Повторите попытку.');}
    finally{button.removeAttribute('aria-busy');button.disabled=!config || config.enabled===false;}
  });
  function updateResult() {
    objectState();
    unitState();
    if (showingExample) {
      showingExample=false;
      breakdown.hidden=true;
      breakdown.open=false;
      printButton.hidden=true;
      result.textContent=idle;
    }
    if (current) {
      if(form.checkValidity())calculate();
      else {
        store(null);
        result.textContent=idle;
      }
    }
  }
  form.addEventListener('change',updateResult);
  form.addEventListener('input',updateResult);
  printButton.addEventListener('click',()=>{
    if(!form.reportValidity() || config?.printEnabled===false)return;const calculation=calculate({remember:!showingExample});if(!calculation)return;
    const popup=window.open('','_blank');if(!popup){result.textContent=message('popup','Разрешите всплывающее окно для печати расчёта.');return;}
    const labels=data.cms?.labels || {},printTitle=message('printTitle','Предварительный расчёт');
    const rows=[...estimateRows(calculation), [labels.total || 'Итого ориентировочно', money(calculation.total)]];
    popup.document.write(`<!doctype html><html lang="ru"><meta charset="utf-8"><title>${escapeHTML(printTitle)}</title><style>body{font:16px Arial;max-width:760px;margin:50px auto;line-height:1.6;color:#111316}h1{border-bottom:1px solid #9ca99e;padding-bottom:20px}table{border-collapse:collapse;width:100%}td{border-bottom:1px solid #ddd;padding:10px}td:last-child{text-align:right}.note{font-size:13px;color:#666}</style><h1>${escapeHTML(data.cms?.brand?.company || data.settings.company || 'Разметка 59')}</h1><h2>${escapeHTML(printTitle)}</h2><p>${new Date().toLocaleDateString(config.locale || 'ru-RU')} · ${escapeHTML(calculation.object)}</p><table>${rows.map(([label, amount])=>`<tr><td>${escapeHTML(label)}</td><td>${escapeHTML(amount)}</td></tr>`).join('')}</table><p class="note">${escapeHTML(message('printDisclaimer','Расчёт предварительный. Итоговую стоимость подтверждаем после проверки объекта.'))}</p><h3>График и доступ к объекту</h3><ul><li>Зоны работ и доступные маршруты</li><li>Начало работ и продолжительность по зонам</li><li>Время открытия для движения</li></ul><p class="note">Эти условия подтверждаются при согласовании сметы.</p><p>${escapeHTML(data.settings.phone || '')} ${escapeHTML(data.settings.email || '')}</p><script>window.onload=()=>window.print()<\/script></html>`);popup.document.close();
  });
  window.siteData.then(async value => {
    await prepare(value);
    if (new URLSearchParams(location.search).get('example') !== 'parking' || config.enabled === false) return;
    if (!config.objects?.includes('Парковка') || !config.units?.some(unit => unit.id === 'places' && unit.enabled !== false)) return;
    form.object.value = 'Парковка';
    form.unit.value = 'places';
    unitState();
    form.amount.value = '30';
    if (form.amount.validity.valid && calculate({ remember: false })) {
      showingExample=true;
      breakdown.open=true;
      if (location.hash === '#calc-result') result.scrollIntoView();
    }
  }).catch(()=>{result.textContent='Настройки расчёта не загрузились. Обновите страницу или отправьте заявку.';});
})();
