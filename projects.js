(() => {
  const grid = document.getElementById('work-grid');
  const filters = document.getElementById('work-filters');
  const categories = {parking:'Парковки', roads:'Дороги', warehouse:'Склады', underground:'Подземные паркинги', other:'Другие объекты'};
  const escapeHTML = window.escapeSiteHTML;
  const imageURL = value => {
    if (!value) return '';
    try { const url = new URL(value, location.origin); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
  };
  let projects = [], labels = {}, projectConfig = {}, categoryLabels=categories;
  function render(category = '') {
    const selected = projects.filter(project => !category || project.category === category);
    grid.innerHTML = selected.map(project => {
      const image = imageURL(project.image);
      const location = [project.location, project.year].filter(Boolean).join(' · ');
      const facts = [['Объём', project.area], ['Покрытие', project.surface], ['Срок', project.duration]]
        .filter(([, value]) => value)
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
      return `<article class="project-card">
        ${image ? `<img class="project-photo work-photo" src="${escapeHTML(image)}" alt="${escapeHTML(project.title)}" loading="lazy" decoding="async">` : ''}
        <div class="project-body">
          <small>${escapeHTML(categoryLabels[project.category] || project.category || 'Объект')}</small>
          <h2>${escapeHTML(project.title)}</h2>
          ${location ? `<p class="project-meta">${escapeHTML(location)}</p>` : ''}
          ${facts ? `<dl class="project-facts">${facts}</dl>` : ''}
          ${project.description ? `<p>${escapeHTML(project.description)}</p>` : ''}
          ${project.result ? `<p class="project-result"><strong>Результат</strong> ${escapeHTML(project.result)}</p>` : ''}
        </div>
      </article>`;
    }).join('');
    document.dispatchEvent(new CustomEvent('cms:rendered',{detail:{page:'projects'}}));
  }
  window.siteData.then(data => {
    labels=data.cms?.labels || {}; projectConfig=data.cms?.projects || {};categoryLabels=data.cms?.categories||categories;
    projects = (Array.isArray(data.projects) ? data.projects : []).filter(project=>project.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    if (!projects.length) {
      if (!document.getElementById('work-photos').hidden) {
        grid.hidden = true;
        return;
      }
      grid.innerHTML = `<div class="empty-state"><h2>${escapeHTML(labels.projectsEmpty || 'Готовим фото наших работ')}</h2><a class="button button-dark" href="/razmetka/contacts.html">Обсудить объект <span class="road-mark" aria-hidden="true"></span></a></div>`;
      return;
    }
    const available = [...new Set(projects.map(project => project.category).filter(Boolean))];
    if (available.length > 1 && projectConfig.filtersEnabled!==false) {
      const options = [['', labels.allProjects || 'Все работы'], ...available.map(id=>[id,categoryLabels[id] || id])];
      window.renderFilters(filters, options, category => {
        render(category);
        grid.classList.remove('filter-enter');
        requestAnimationFrame(() => grid.classList.add('filter-enter'));
      });
    }
    render();
  }).catch(() => { grid.innerHTML = '<div class="empty-state"><h2>Не удалось загрузить работы</h2><p>Обновите страницу или попробуйте позже.</p></div>'; });
})();
