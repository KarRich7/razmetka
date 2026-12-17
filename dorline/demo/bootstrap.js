const directory = new URL('.', import.meta.url);

function prepareLogin() {
  const form = document.getElementById('login-form');
  if (!form) return;
  const password = form.elements.password;
  password.required = false;
  password.hidden = true;
  password.removeAttribute('autofocus');
  form.querySelector('label').hidden = true;
  form.querySelector('button').firstChild.textContent = 'Открыть демо-админку ';
}

async function connect() {
  if (!navigator.serviceWorker) throw Error('Для демо нужен браузер с поддержкой Service Worker.');
  await navigator.serviceWorker.register(new URL('demo-worker.js', directory), { type: 'module' });
  if (!navigator.serviceWorker.controller) {
    await new Promise((resolve, reject) => {
      const onControl = () => {
        if (!navigator.serviceWorker.controller) return;
        clearTimeout(timeout);
        navigator.serviceWorker.removeEventListener('controllerchange', onControl);
        resolve();
      };
      const timeout = setTimeout(() => {
        navigator.serviceWorker.removeEventListener('controllerchange', onControl);
        reject(Error('Не удалось запустить демо. Перезагрузите страницу.'));
      }, 10000);
      navigator.serviceWorker.addEventListener('controllerchange', onControl);
      onControl();
    });
  }
}

async function run() {
  await connect();
  const response = await fetch(new URL('api/public', directory));
  if (!response.ok) throw Error((await response.json()).error);
  const data = await response.json();
  const page = Object.values(data.cms.pages).find(item => new URL(item.url, directory).pathname === location.pathname);
  if (page?.enabled === false) {
    location.replace(new URL('404.html', directory));
    return;
  }
  prepareLogin();
  for (const placeholder of document.querySelectorAll('script[data-demo-src]')) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = placeholder.dataset.demoSrc;
      script.onload = resolve;
      script.onerror = () => reject(Error('Часть интерфейса не загрузилась. Перезагрузите страницу.'));
      placeholder.replaceWith(script);
    });
  }
}

run().catch(error => {
  const status = document.createElement('p');
  status.className = 'demo-error';
  status.setAttribute('role', 'alert');
  status.textContent = error.message || 'Не удалось открыть демо. Перезагрузите страницу.';
  document.body.prepend(status);
});
