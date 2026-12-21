(() => {
  const escapeHTML = window.escapeSiteHTML;
  let photos = [], viewer = [], tiles = [], selected = 0, galleryConfig={limit:3};
  const grid = document.getElementById('gallery-grid');
  const portfolio = document.getElementById('work-photos');
  const section = portfolio || document.querySelector('.home-gallery');
  const galleryOpen = section.querySelector('.gallery-open');
  const stockPhotos = new Set(['/razmetka/gallery/parking-aerial.jpg','/razmetka/gallery/indoor-parking.jpg','/razmetka/gallery/painted-lines.jpg']);
  const safeURL = value => {if(!value)return '';try{const u=new URL(value,location.origin);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}};
  const dialog = document.createElement('dialog');
  dialog.className='gallery-dialog';
  dialog.setAttribute('aria-labelledby','gallery-photo-title');
  dialog.innerHTML='<div class="gallery-viewer"><button type="button" class="gallery-close" aria-label="Закрыть галерею">×</button><figure><img id="gallery-full-image" alt=""><figcaption><div><h2 id="gallery-photo-title"></h2><p id="gallery-photo-caption"></p><a id="gallery-credit" target="_blank" rel="noopener noreferrer"></a></div><span id="gallery-count" aria-live="polite"></span></figcaption></figure><button type="button" class="gallery-prev" aria-label="Предыдущее фото">←</button><button type="button" class="gallery-next" aria-label="Следующее фото">→</button></div>';
  document.body.append(dialog);
  const fullImage = dialog.querySelector('#gallery-full-image');
  const photoCaption = dialog.querySelector('#gallery-photo-caption');
  const photoTitle = dialog.querySelector('#gallery-photo-title');
  const photoCount = dialog.querySelector('#gallery-count');
  const credit = dialog.querySelector('#gallery-credit');
  const previous = dialog.querySelector('.gallery-prev');
  const next = dialog.querySelector('.gallery-next');
  previous.innerHTML = window.siteIcon('prev');
  next.innerHTML = window.siteIcon('next');
  dialog.querySelector('.gallery-close').innerHTML = window.siteIcon('close');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let photoAnimation;
  let pendingDirection = 0;

  function finishLoading() {
    fullImage.classList.remove('is-loading');
    const direction = pendingDirection;
    pendingDirection = 0;
    if (!direction || !dialog.open || !fullImage.naturalWidth || reducedMotion.matches || !fullImage.animate) return;

    photoAnimation = fullImage.animate([
      { opacity: .62, transform: 'translateX(' + direction * 16 + 'px)' },
      { opacity: 1, transform: 'translateX(0)' }
    ], { duration: 275, easing: 'cubic-bezier(.22, 1, .36, 1)' });
  }
  dialog.addEventListener('close', () => {
    pendingDirection = 0;
    photoAnimation?.cancel();
  });
  reducedMotion.addEventListener?.('change', event => {
    if (event.matches) photoAnimation?.cancel();
  });
  fullImage.addEventListener('load', finishLoading);
  fullImage.addEventListener('error', finishLoading);

  function showPhoto(index, direction = 0) {
    if (!viewer.length) return;
    selected = (index + viewer.length) % viewer.length;
    const photo = viewer[selected];
    fullImage.alt = photo.title;
    if (fullImage.getAttribute('src') !== photo.image) {
      photoAnimation?.cancel();
      pendingDirection = direction;
      fullImage.classList.add('is-loading');
      fullImage.src = photo.image;
      if (fullImage.complete) finishLoading();
    }
    photoTitle.textContent = photo.title;
    photoCaption.textContent = photo.description || '';
    photoCaption.hidden = !photo.description;
    photoCount.textContent = `${selected + 1} / ${viewer.length}`;
    const source = safeURL(photo.source);
    credit.hidden = !source;
    credit.textContent = photo.credit || '';
    if (source) credit.href = source;
    else credit.removeAttribute('href');
    previous.hidden = viewer.length < 2;
    next.hidden = viewer.length < 2;
  }

  function movePhoto(step) {
    if (viewer.length > 1) showPhoto(selected + step, step);
  }

  function openPhoto(index, list=photos) {
    viewer=list;
    if (!viewer.length) return;
    showPhoto(index);
    if (!dialog.open) dialog.showModal();
  }

  function setupHero(items) {
    const frame = document.querySelector('.home-hero-photo');
    const cover = frame?.querySelector('img');
    if (!cover || cover.hidden || frame.hidden) return;
    // These originals are small or portrait crops. Keep them in the gallery.
    const compact = new Set(['site-covered-parking.webp','site-road-checker.webp',
      'site-crosswalk-painting.webp','site-accessible-parking.webp',
      'site-internal-driveway.webp','site-bike-crossing.webp']);
    const slides = [{ image: cover.src, title: cover.alt }];
    for (const item of items) {
      if (slides.length === 4) break;
      if (compact.has(item.image.split('/').pop())) continue;
      if (!slides.some(slide => slide.image === item.image)) slides.push(item);
    }
    if (slides.length < 2) return;
    let active = cover, cursor = 0, timer, busy = false;
    let inView = !('IntersectionObserver' in window);
    const visible = () => inView && !document.hidden && !dialog.open;
    function schedule(elapsed = 0) {
      clearTimeout(timer);
      if (!busy && visible() && slides.length > 1) {
        const period = reducedMotion.matches ? 10000 : 6000;
        timer = setTimeout(advance, Math.max(1000, period - (Number.isFinite(elapsed) ? elapsed : 0)));
      }
    }
    async function advance() {
      if (!visible()) return;
      busy = true;
      const index = (cursor + 1) % slides.length;
      const slide = slides[index];
      let started;
      const image = slide.image === cover.src ? cover : new Image();
      if (image !== cover) {
        image.decoding = 'async';
        image.alt = slide.title;
        image.src = slide.image;
      }
      try {
        await image.decode();
        if (!visible()) return;
        started = performance.now();
        image.hidden = false;
        frame.append(image);
        if (!reducedMotion.matches && image.animate) {
          const fade = image.animate([{opacity:0},{opacity:1}], {duration:850,easing:'ease-in-out'});
          await fade.finished.catch(()=>{});
        }
        if (active === cover) active.hidden = true;
        else active.remove();
        active = image;
        cursor = index;
      } catch {
        // Keep the last successfully decoded photo on screen.
        slides.splice(index, 1);
        if (index < cursor) cursor--;
      } finally {
        busy = false;
        schedule(started === undefined ? 0 : performance.now() - started);
      }
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        inView = entry.isIntersecting;
        schedule();
      }).observe(frame);
    }
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('pagehide', () => clearTimeout(timer));
    window.addEventListener('pageshow', schedule);
    dialog.addEventListener('close', schedule);
    reducedMotion.addEventListener?.('change', schedule);
    schedule();
  }

  function setupFilters(data) {
    const filters = document.getElementById('gallery-filters');
    const all = photos;
    const groups = (galleryConfig.groups || []).map(group=>({
      ...group, members:all.filter(item=>item.groupIds?.includes(group.id))
    })).filter(group=>group.members.length);
    const labels = {sport:'Спортплощадки', ...data.cms?.categories};
    const categories = new Set(all.map(item=>item.category || 'other'));
    for(const group of groups)if(group.parent)categories.add(group.parent);
    const controls = data.cms?.projects?.filtersEnabled!==false;
    const sub = document.createElement('div');
    sub.className='filter-row gallery-subgroups';
    sub.hidden=true;
    sub.setAttribute('aria-label','Подгруппы фотографий');
    filters.after(sub);

    function display(list,albums){
      photos=list;
      tiles=[];
      const shown=new Set();
      for(const photo of list){
        const matches=albums.filter(group=>group.members.includes(photo));
        if(!matches.length)tiles.push(photo);
        for(const group of matches){
          if(shown.has(group.id))continue;
          shown.add(group.id);
          tiles.push({image:group.members[0].image,title:group.title,album:group});
        }
      }
      render();
      grid.classList.remove('filter-enter');
      requestAnimationFrame(()=>grid.classList.add('filter-enter'));
    }
    const option=group=>['group:'+group.id,group.title];
    function choose(category){
      sub.hidden=true;
      sub.replaceChildren();
      const direct=groups.find(group=>'group:'+group.id===category);
      if(direct){display(direct.members,[]);return;}
      const children=groups.filter(group=>group.parent===category);
      const subset=category ? all.filter(item=>(item.category || 'other')===category || children.some(g=>g.members.includes(item))) : all;
      const albums=(category?children:groups).filter(group=>group.album);
      const nested=children.filter(group=>!group.album);
      if(category && nested.length){
        window.renderFilters(sub,[['','Все фото'],...nested.map(option)],value=>{
          const group=nested.find(g=>'group:'+g.id===value);
          display(group?group.members:subset,group?[]:albums);
        });
      }
      display(subset,albums);
    }
    const options=[['',data.cms?.labels?.allProjects || 'Все работы'],
      ...Array.from(categories,id=>[id,labels[id] || id]),
      ...groups.filter(g=>!g.album && !g.parent).map(option)];
    if(controls)window.renderFilters(filters,options,choose);
    choose('');
  }

  function thumbnail(photo) {
    const image = new URL(photo.image, location.origin);
    const alt = escapeHTML(photo.title);
    if (image.origin === location.origin && /\/gallery\/work-[a-z-]+\.webp$/.test(image.pathname)) {
      const small = image.pathname.replace('.webp','-720.webp');
      return `<img src="${small}" alt="${alt}" loading="lazy" decoding="async">`;
    }
    if (image.origin !== location.origin || !stockPhotos.has(image.pathname)) {
      return `<img src="${escapeHTML(photo.image)}" alt="${alt}" loading="lazy" decoding="async">`;
    }
    const stem = image.pathname.slice(0, -4);
    const sizes = '(max-width: 660px) 92vw, (max-width: 1350px) 55vw, 740px';
    return `<img src="${stem}-960.webp" srcset="${stem}-480.webp 480w, ${stem}-960.webp 960w" sizes="${sizes}" alt="${alt}" loading="lazy" decoding="async">`;
  }

  function render() {
    if(!portfolio)tiles=photos.slice(0, galleryConfig.limit || 3);
    grid.innerHTML = tiles.map((photo, index) => {
      const title = escapeHTML(photo.title);
      if(photo.album){
        const count=photo.album.members.length+' фото';
        return `<button type="button" class="gallery-tile" data-photo="${index}" data-album="${escapeHTML(photo.album.id)}" aria-label="Открыть альбом «${title}», ${count}">${thumbnail(photo)}<span class="album-count"><svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="7" y="3" width="14" height="14" rx="2"/><path d="M3 7v12a2 2 0 0 0 2 2h12M7 14l5-5 4 4 2-2 3 3"/></svg>${count}</span><span class="gallery-tile-caption"><strong>${title}</strong>${window.siteIcon('expand')}</span></button>`;
      }
      const label = escapeHTML(galleryConfig.openLabel || 'Открыть фото:');
      return `<button type="button" class="gallery-tile" data-photo="${index}" data-slot="${photo.slot ?? ''}" aria-label="${label} ${title}">${thumbnail(photo)}<span class="gallery-tile-caption"><strong>${title}</strong>${window.siteIcon('expand')}</span></button>`;
    }).join('');
  }
  grid.addEventListener('click',e=>{
    const button=e.target.closest('[data-photo]');
    if(!button)return;
    const tile=tiles[Number(button.dataset.photo)];
    if(tile.album)openPhoto(0,tile.album.members);
    else openPhoto(photos.indexOf(tile));
  });
  galleryOpen?.addEventListener('click',()=>openPhoto(0));
  dialog.querySelector('.gallery-close').addEventListener('click',()=>dialog.close());
  previous.addEventListener('click', () => movePhoto(-1));
  next.addEventListener('click', () => movePhoto(1));
  let swipeStart = null;
  fullImage.addEventListener('touchstart', event => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  fullImage.addEventListener('touchcancel', () => { swipeStart = null; });
  fullImage.addEventListener('touchend', event => {
    if (swipeStart && event.touches.length === 0 && viewer.length > 1) {
      const end = event.changedTouches[0];
      const horizontal = end.clientX - swipeStart.clientX;
      const vertical = end.clientY - swipeStart.clientY;
      if (Math.abs(horizontal) >= 48 && Math.abs(horizontal) > Math.abs(vertical) * 1.5) {
        movePhoto(horizontal < 0 ? 1 : -1);
      }
    }
    swipeStart = null;
  }, { passive: true });
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1);
  });
  window.siteData.then(data=>{
    galleryConfig=data.cms?.gallery||galleryConfig;
    const enabledProjects=(data.projects || []).filter(p=>p.enabled!==false);
    if(galleryConfig.enabled===false || (portfolio && ((enabledProjects.length && !galleryConfig.groups?.length) || galleryConfig.mode==='projects'))){section.hidden=true;return;}
    const projects=enabledProjects.map(p=>({...p,image:safeURL(p.image)})).filter(p=>p.image);
    const items=(galleryConfig.items||[]).map((p,slot)=>({...p,slot,image:safeURL(p.image)})).filter(p=>p.enabled!==false).filter(p=>p.image);
    photos=galleryConfig.mode==='projects'?projects:galleryConfig.mode==='auto'&&projects.length?projects:items;
    if(portfolio && galleryConfig.groups?.length)photos=items;
    section.hidden=!photos.length;
    if (portfolio) setupFilters(data);
    else {
      if(!window.livePreview)setupHero(photos);
      render();
    }
    if(dialog.open&&photos.length)showPhoto(0);else if(dialog.open)dialog.close();
    const labels=data.cms?.labels||{};
    const update=(selector,text)=>{const el=document.querySelector(selector);(el.querySelector('cms-copy')||el).textContent=text;};
    if(galleryOpen){
      if(projects.length&&photos===projects)update('#gallery-title',galleryConfig.projectsTitle||'Наши работы');
      const note=projects.length&&photos===projects ? galleryConfig.projectsNote : galleryConfig.note;
      update('#gallery-note',note || '');
      document.querySelector('#gallery-note').hidden=!note || note==='Фото с объектов.';
    }
    dialog.querySelector('.gallery-close').setAttribute('aria-label',labels.closeGallery||'Закрыть галерею');previous.setAttribute('aria-label',labels.previousPhoto||'Предыдущее фото');next.setAttribute('aria-label',labels.nextPhoto||'Следующее фото');
    document.dispatchEvent(new Event('cms:rendered'));
  }).catch(()=>{section.hidden=true;});
})();
