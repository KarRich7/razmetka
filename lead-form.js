(() => {
  'use strict';
  function bindLeadForm(form, data, {callback = false, object = '', prepare, reset} = {}) {
    const config = data.cms?.forms || {};
    const submit = form.querySelector('[type=submit]');
    const status = form.querySelector('.form-message');
    const field = name => form.elements.namedItem(name);
    const quick = form.id === 'quick-call';
    if (config.enabled === false || (callback && config.phoneEnabled === false)) {
      form.hidden = true;
      if (!quick) {
        const notice = document.createElement('p');
        notice.className = 'form-disabled-message';
        notice.textContent = config.enabled === false
          ? config.disabledMessage || 'Приём заявок временно отключён.'
          : 'Заказ звонка сейчас недоступен.';
        if (config.enabled !== false) {
          const link = document.createElement('a');
          link.className = 'text-link';
          link.href = '/razmetka/contacts.html';
          link.textContent = 'Оставить заявку';
          notice.append(document.createElement('br'), link);
        }
        form.after(notice);
      }
      return;
    }
    for (const name of ['name', 'phone', 'email', 'consent', 'service', 'message']) {
      const input = field(name);
      if (!input) continue;
      const label = input.closest('label');
      const required = (name === 'phone' && callback) ||
        (name === 'email' ? config.emailRequired === true :
          ['name','phone','consent'].includes(name) && config[name + 'Required'] !== false);
      const enabled = config[name + 'Enabled'] !== false && !(callback && (name === 'service' || (name === 'email' && !required)));
      input.disabled = !enabled;
      input.required = enabled && required;
      label.hidden = !enabled || label.dataset.cmsHidden === '1';
      const optional = label.querySelector('small');
      if (optional) optional.hidden = required;
      else if (enabled && !required && ['name', 'phone'].includes(name)) {
        const hint = document.createElement('small');
        hint.textContent = ' необязательно';
        input.before(hint);
      }
    }
    if (quick && data.cms?.pages?.contacts?.enabled !== false && !form.dataset.cmsHidden) {
      form.hidden = false;
      if (location.hash === '#quick-call') form.scrollIntoView({block:'center'});
    }
    const link = document.querySelector('.site-cta');
    if (!form.hidden && link?.getAttribute('href') === '/razmetka/contacts.html' && link.textContent.trim() === 'Оставить заявку') {
      link.href = '#' + form.id;
      if (callback) link.firstChild.textContent = submit.textContent.trim() + ' ';
    }
    const contacts = form.querySelector('.request-contacts');
    const inputs = [...contacts.querySelectorAll('input:not(:disabled)')];
    contacts.classList.toggle('single-contact', inputs.length === 1);
    const checks = {
      name: input => input.required && !input.value.trim() ? 'Укажите, как к вам обращаться.' : '',
      phone: input => {
        if (!input.required && !input.value.trim()) return '';
        const number = input.value.trim().replace(/[\s().\-–—]/g,'');
        return /^\+?\d{7,15}$/.test(number) && (!/^\+7/.test(number) || number.length === 12)
          ? '' : 'Проверьте номер. Например, +7 900 123-45-67.';
      },
      email: input => input.validity.typeMismatch ? 'Укажите адрес в формате name@example.ru.' : ''
    };
    const validators = [];
    for (const input of inputs) {
      const error = document.createElement('span');
      error.className = 'field-error';
      error.setAttribute('aria-hidden','true');
      error.id = form.id + '-' + input.name + '-error';
      error.hidden = true;
      input.after(error);
      input.setAttribute('aria-describedby',error.id);
      function validate(show) {
        const text = checks[input.name]?.(input) || '';
        input.setCustomValidity(text);
        if (error.textContent !== text) error.textContent = text;
        error.hidden = !show || !text;
        if (error.hidden) input.removeAttribute('aria-invalid');
        else input.setAttribute('aria-invalid','true');
      }
      validators.push(validate);
      input.addEventListener('input', () => validate(!error.hidden));
      input.addEventListener('blur', () => validate(input.value.length > 0));
      input.addEventListener('invalid', event => {
        validate(true);
        if (!error.hidden) {
          event.preventDefault();
          const details = input.closest('details');
          if (details) details.open = true;
          if (input === form.querySelector('input:invalid')) input.focus();
        }
      });
      input.addEventListener('change', () => validate(true));
    }
    function display(text, kind) {
      status.className = 'form-message ' + kind;
      status.textContent = text;
    }
    submit.disabled = false;
    form.addEventListener('submit',async event => {
      event.preventDefault();
      if (submit.disabled || form.hidden) return;
      validators.forEach(validate => validate(true));
      if (!form.reportValidity()) return;
      const body = Object.fromEntries(new FormData(form));
      body.consent = Boolean(field('consent')?.checked && !field('consent')?.disabled);
      if (callback) Object.assign(body, {request:'callback', object});
      submit.disabled = true;
      submit.setAttribute('aria-busy','true');
      display(config.sendingMessage || 'Отправляем заявку…','is-sending');
      try {
        if (prepare) await prepare(body);
        const response = await fetch('/razmetka/api/leads', {
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok || !result.ok) throw Error(result.error || 'Не удалось отправить заявку. Повторите попытку.');
        form.reset();
        reset?.();
        form.classList.add('is-sent');
        display((config.successMessage || 'Заявка №{id} принята.').replaceAll('{id}',String(result.id).slice(0,8)), 'is-confirmed');
        const follow = document.createElement('p');
        follow.textContent = data.demo
          ? 'Её можно открыть в демо-админке.'
          : body.phone ? 'Перезвоним по указанному номеру.' : 'Свяжемся с вами по указанным контактам.';
        const again = document.createElement('button');
        again.type = 'button';
        again.className = 'simple-link';
        again.textContent = 'Отправить ещё одну заявку';
        again.addEventListener('click', () => {
          form.classList.remove('is-sent');
          display('','');
          submit.disabled = false;
          inputs[0]?.focus();
        });
        status.append(follow, again);
        status.tabIndex = -1;
        status.focus();
      } catch (error) {
        display(error instanceof TypeError || error instanceof SyntaxError
          ? 'Не удалось связаться с сервером. Проверьте соединение и попробуйте ещё раз.'
          : error.message, 'is-error');
        submit.disabled = false;
      } finally {
        submit.removeAttribute('aria-busy');
      }
    });
  }
  window.bindLeadForm = bindLeadForm;
  const quick = document.getElementById('quick-call');
  if (quick) window.siteData.then(data => bindLeadForm(quick, data, {callback:true})).catch(() => { quick.hidden = true; });
})();

