(() => {
  const target = document.getElementById('catalog-services');
  const escapeHTML = window.escapeSiteHTML;
  window.siteData.then(data => {
    const labels=data.cms?.labels || {};
    const services = (data.cms?.services || data.services || []).filter(item=>item.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    target.innerHTML = services.length ? services.map((service,index) => {
      const cover=window.serviceCover(service);
      return `<a class="catalog-service" href="/razmetka/service.html?id=${encodeURIComponent(service.id)}">
        <div class="catalog-photo"><img src="${escapeHTML(cover)}" alt="" loading="${index<3?'eager':'lazy'}" decoding="async" width="640" height="360"></div>
        <div class="catalog-copy">
          <h2>${escapeHTML(service.title)}</h2>
          <p>${escapeHTML(service.description)}</p>
          <span class="catalog-service-more">${escapeHTML(labels.serviceMore || 'Подробнее')} <b class="road-mark" aria-hidden="true"></b></span>
        </div>
      </a>`;
    }).join('') : '<div class="empty-state"><h2>Расскажите об объекте</h2><a class="text-link" href="/razmetka/contacts.html">Связаться с нами <span class="road-mark" aria-hidden="true"></span></a></div>';
    document.dispatchEvent(new CustomEvent('cms:rendered',{detail:{page:'services'}}));
  }).catch(() => {
    target.innerHTML = '<div class="empty-state"><h2>Не удалось загрузить услуги</h2><p>Обновите страницу или попробуйте позже.</p></div>';
  });
})();
