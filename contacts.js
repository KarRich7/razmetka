(() => {
  const $ = s => document.querySelector(s);
  const escapeHTML = window.escapeSiteHTML;
  const form = $('#lead-form'), message = $('#form-message');
  const request = new URLSearchParams(location.search);
  const callback = request.get('request') === 'callback';
  const object = callback ? (request.get('object') || '').trim().slice(0, 150) : '';
  const storageKey = 'razmetka59-calculation';
  const serviceSelect = $('#lead-service'), customService = $('#custom-service');
  const otherOption = new Option('Другое', 'other');
  function showCustomService() {
    const show = !callback && !serviceSelect.disabled && serviceSelect.selectedOptions[0] === otherOption;
    customService.disabled = !show;
    customService.closest('label').hidden = !show;
  }
  serviceSelect.addEventListener('change', showCustomService);
  let selectedFiles = [], calculation = null;
  let formConfig={enabled:true,maxFiles:3,maxFileMB:5,allowedTypes:['image/jpeg','image/png','image/webp','application/pdf']};
  const say=(key,fallback)=>String(formConfig[key] ?? fallback).replaceAll('{maxFiles}',formConfig.maxFiles).replaceAll('{maxFileMB}',formConfig.maxFileMB);
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey));
    if (!callback && value && Number.isFinite(value.total) && value.total >= 0 && Number.isFinite(value.area) && value.area > 0 && typeof value.object === 'string' && typeof value.material === 'string') calculation = value;
  } catch {}
  if (callback) {
    form.classList.add('is-callback');
    $('.page-heading h1 cms-copy').textContent = 'Заказать звонок';
    $('#lead-intro cms-copy').textContent = 'Оставьте номер, чтобы обсудить разметку по телефону.';
    $('#lead-submit cms-copy').textContent = 'Заказать звонок ';
    if (object) {
      $('#callback-object').textContent = 'Объект — ' + object;
      $('#callback-object').hidden = false;
    }
  }
  if (calculation) {
    const attached = $('#attached-estimate'); attached.hidden = false;
    attached.innerHTML = `<span></span><button type="button" id="remove-estimate" aria-label="Убрать расчёт из заявки">×</button>`;
    $('#remove-estimate').addEventListener('click', () => {
      calculation = null;
      attached.hidden = true;
      if (!request.has('service') && !$('.request-details').open) {
        serviceSelect.selectedIndex = 0;
        customService.value = '';
        showCustomService();
      }
      try { sessionStorage.removeItem(storageKey); } catch {}
    });
  }
  function renderFiles() {
    $('#file-list').innerHTML = selectedFiles.map((file, index) => `<div>${escapeHTML(file.name)} (${Math.ceil(file.size / 1024)} КБ) <button type="button" data-remove="${index}" aria-label="Удалить файл ${escapeHTML(file.name)}">×</button></div>`).join('');
  }
  const fileInput = $('#files');
  const fileError = $('#file-error');
  function reportFileError(text = '') {
    fileError.hidden = !text;
    fileError.textContent = text;
    fileInput.setAttribute('aria-invalid', String(Boolean(text)));
  }
  fileInput.setAttribute('aria-describedby', 'file-error');
  const upload = fileInput.closest('.upload');
  function fileTypes(allowed) {
    return allowed.map(type => type.split('/').pop().toUpperCase().replace('JPEG', 'JPG')).join(', ');
  }
  function addFiles(added) {
    if (formConfig.enabled === false || !added.length) return;
    const allowed = formConfig.allowedTypes;
    const types = fileTypes(allowed);
    if (added.some(file => !allowed.includes(file.type))) return reportFileError('Выберите файл в формате ' + types + '.');
    if (added.some(file => !file.size)) return reportFileError('Этот файл пуст. Выберите другой.');
    if (added.some(file => file.size > formConfig.maxFileMB * 1024 * 1024)) return reportFileError('Размер каждого файла — до ' + formConfig.maxFileMB + ' МБ.');
    if (selectedFiles.length + added.length > formConfig.maxFiles) return reportFileError(say('filesError','Слишком много файлов.'));
    selectedFiles.push(...added);
    reportFileError();
    renderFiles();
  }
  fileInput.addEventListener('change', event => {
    addFiles([...event.target.files]);
    event.target.value = '';
  });
  upload.addEventListener('dragover', event => {
    if (!event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    upload.classList.add('is-dragging');
  });
  upload.addEventListener('dragleave', event => {
    if (!upload.contains(event.relatedTarget)) upload.classList.remove('is-dragging');
  });
  upload.addEventListener('drop', event => {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    upload.classList.remove('is-dragging');
    addFiles([...event.dataTransfer.files]);
  });
  $('#file-list').addEventListener('click', event => {
    const button = event.target.closest('[data-remove]'); if (!button) return;
    selectedFiles.splice(Number(button.dataset.remove), 1); reportFileError(); renderFiles();
  });
  function readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve({name:file.name,type:file.type,data:String(reader.result).split(',')[1]});
      reader.onerror = () => reject(Error(say('readFileError','Не удалось прочитать файл. Прикрепите его ещё раз.')));
      reader.readAsDataURL(file);
    });
  }
  window.siteData.then(data => {
    formConfig = {...formConfig,...data.cms?.forms};
    window.bindLeadForm(form,data,{
      callback, object,
      async prepare(body) {
        if (!customService.disabled) body.service = customService.value.trim() || otherOption.text;
        body.files = await Promise.all(selectedFiles.map(readFile));
        body.calculation = calculation;
      },
      reset() {
        selectedFiles = [];
        calculation = null;
        renderFiles();
        reportFileError();
        $('#attached-estimate').hidden = true;
        showCustomService();
        if (!callback) try { sessionStorage.removeItem(storageKey); } catch {}
      }
    });
    if (form.hidden) return;
    const details = $('.request-details');
    const email = form.elements.email;
    if (!email.required && !email.disabled) details.append(email.closest('label'));
    if (callback) {
      details.hidden = form.elements.message.disabled;
      $('#lead-details-heading cms-copy').textContent = 'Добавить комментарий';
      $('.request-object-fields').hidden = true;
      $('.request-scope').hidden = true;
    }
    fileInput.accept = formConfig.allowedTypes.join(',');
    upload.hidden = callback || Number(formConfig.maxFiles) === 0 || !formConfig.allowedTypes.length;
    const hint = upload.querySelector('small');
    if (hint) hint.textContent = 'По желанию · ' + fileTypes(formConfig.allowedTypes) + ' · ' + say('filesHint','До {maxFiles} файлов по {maxFileMB} МБ');
    $('#lead-service').innerHTML = `<option>${escapeHTML(say('generalServiceLabel','Общая консультация'))}</option>` + data.services.map(service => `<option>${escapeHTML(service.title)}</option>`).join('');
    serviceSelect.append(otherOption);
    const objectServices = {'Парковка':'parking','Подземный паркинг':'underground','Закрытый паркинг':'underground','Склад':'warehouse','Территория предприятия':'territory','Проезды':'road'};
    const service = request.get('service') || objectServices[calculation?.object];
    const serviceTitle = data.services.find(item => item.id === service)?.title || service;
    if (serviceTitle && [...serviceSelect.options].some(option => option.value === serviceTitle)) {
      serviceSelect.value = serviceTitle;
      if (request.has('service')) serviceSelect.selectedOptions[0].defaultSelected = true;
    } else if (calculation?.object) {
      otherOption.selected = true;
      customService.value = calculation.object === 'Другое' ? '' : calculation.object.slice(0,150);
    }
    showCustomService();
    if (serviceSelect.selectedIndex > 0 && !serviceSelect.disabled && !calculation) details.open = true;
    if (calculation) {
      const attached = $('#attached-estimate');
      const amount = new Intl.NumberFormat('ru-RU').format(calculation.total);
      const currency = calculation.currency === 'RUB' || !calculation.currency ? '₽' : calculation.currency;
      attached.querySelector('span').textContent = say('attachedLabel','К заявке приложен ваш расчёт:')+' '+amount+' '+currency+' · '+calculation.object;
      attached.querySelector('button').setAttribute('aria-label',say('removeEstimateLabel','Убрать расчёт из заявки'));
    }
    document.dispatchEvent(new Event('cms:rendered'));
    if (callback) {
      const heading = $('.contact-page-details h2');
      (heading.querySelector('cms-copy') || heading).textContent = 'Контакты';
    }
  }).catch(() => { message.classList.add('is-error');message.textContent = 'Не удалось загрузить настройки заявки. Обновите страницу.';form.querySelector('[type=submit]').disabled=true; });
})();
