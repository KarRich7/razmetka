(() => {
  const escapeHTML = window.escapeSiteHTML;
  window.siteData.then(async data=>{
    let articles=data.cms?.articles;
    if(!Array.isArray(articles)){try{articles=(await (await fetch('/razmetka/collections-defaults.json')).json()).articles;}catch{articles=[];}}
    const list=(articles || []).filter(article=>article.enabled!==false).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
    const validId=(article,index)=>/^[a-zA-Z0-9_-]{1,100}$/.test(article.id || '')?article.id:`article-${index}`;
    const grid=document.getElementById('articles-grid');
    grid.innerHTML=list.length?list.map((article,index)=>`
      <details class="article-card" id="${validId(article,index)}">
        <summary><span>${escapeHTML(article.title)}</span><b aria-hidden="true">+</b></summary>
        <div class="article-reading">
          ${(article.paragraphs || []).map(paragraph=>`<p>${escapeHTML(paragraph)}</p>`).join('')}
        </div>
      </details>
    `).join(''):`<div class="empty-state">${escapeHTML(data.cms?.labels?.articlesEmpty || 'Готовим статьи.')}</div>`;
    document.dispatchEvent(new CustomEvent('cms:rendered',{detail:{page:'articles'}}));
    function openLinkedArticle(){
      const target=document.getElementById(location.hash.slice(1));
      if(!target?.matches('#articles-grid > details'))return;
      target.open=true;
      target.scrollIntoView({block:'start'});
    }
    openLinkedArticle();
    window.addEventListener('hashchange',openLinkedArticle);
  }).catch(()=>{document.getElementById('articles-grid').textContent='Не удалось загрузить статьи. Обновите страницу.';});
})();
