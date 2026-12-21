// Group membership travels with each photo when the gallery is reordered.
window.createPhotoGroups=function({draft,esc,previewURL,upload,changed}){
  const dialog=document.querySelector('#photo-group-dialog');
  const form=dialog.querySelector('form');
  const list=form.querySelector('.group-picker');
  const message=form.querySelector('[role=status]');
  const fields=form.elements;
  let uploading=false, editing, pending=[];
  const imageURL=photo=>previewURL(photo.image).replace(/(\/gallery\/work-[a-z-]+)\.webp$/,'$1-720.webp');
  const member=(photo,id)=>photo.groupIds?.includes(id);

  function panel(){
    const {gallery,categories}=draft();
    const rows=(gallery.groups || []).map(group=>{
      const items=gallery.items.filter(p=>member(p,group.id));
      const cover=items.find(p=>p.enabled!==false && imageURL(p));
      const location=group.parent?categories[group.parent]:'Все работы';
      return `<button type="button" class="photo-group-row" data-edit-group="${esc(group.id)}">
        ${cover?'<img alt="" class="cms-thumb" loading="lazy" src="'+esc(imageURL(cover))+'">':''}
        <span><b>${esc(group.title)}</b><small>${esc(location)} · ${group.album?'Альбом':'Фильтр'} · ${items.length} фото</small></span>
        <span aria-hidden="true">›</span></button>`;
    }).join('');
    return `<section class="cms-group photo-groups"><h2>Группы фотографий</h2>${rows}
      <button type="button" class="button primary" data-edit-group="">＋ Создать группу</button></section>`;
  }
  function count(){
    const total=list.querySelectorAll('input:checked').length+pending.length;
    form.querySelector('output').textContent='Выбрано фото · '+total;
  }
  function filter(){
    const search=fields.search.value.trim().toLowerCase();
    for(const label of list.children)label.hidden=!label.textContent.toLowerCase().includes(search);
  }
  function open(id=''){
    const {gallery,categories}=draft();
    editing=gallery.groups?.find(g=>g.id===id);
    form.reset();
    pending=[];
    message.textContent='';
    form.querySelector('h2').textContent=editing?'Изменить группу':'Новая группа фото';
    fields.title.value=editing?.title || '';
    fields.parent.replaceChildren(new Option('Все работы',''));
    for(const [key,name] of Object.entries(categories))fields.parent.add(new Option(name,key));
    fields.parent.value=editing?.parent || '';
    fields.kind.value=editing?.album?'album':'filter';
    fields.remove.hidden=!editing;
    fields.apply.textContent=editing?'Сохранить группу':'Создать группу';
    list.innerHTML=gallery.items.map((photo,i)=>{
      const url=imageURL(photo);
      if(!url)return '';
      const caption=photo.title || 'Фото '+(i+1);
      return `<label class="photo-choice"><input type="checkbox" name="photos" value="${i}" ${member(photo,id)?'checked':''}>
        <img src="${esc(url)}" alt="" loading="lazy"><span>${esc(caption)}${photo.enabled===false?' · Скрыто':''}</span></label>`;
    }).join('');
    count();
    dialog.showModal();
    list.scrollTop=0;
    fields.title.focus();
  }
  function update(group,selected){
    const gallery=draft().gallery;
    const id=group?.id || editing.id;
    const groups=gallery.groups || [];
    if(!group)groups.splice(groups.indexOf(editing),1);
    else if(editing)groups[groups.indexOf(editing)]=group;
    else groups.push(group);
    if(groups.length)gallery.groups=groups;
    else delete gallery.groups;
    gallery.items.forEach((photo,i)=>{
      const ids=new Set(photo.groupIds || []);
      if(group && selected.has(i))ids.add(id);
      else ids.delete(id);
      if(ids.size)photo.groupIds=[...ids];
      else delete photo.groupIds;
    });
    if(group){
      gallery.enabled=true;
      if(gallery.mode==='projects')gallery.mode='custom';
      if(!group.album && draft().projects)draft().projects.filtersEnabled=true;
    }
    dialog.close();
    changed(group);
  }
  fields.search.oninput=filter;
  list.onchange=count;
  fields.files.onchange=()=>{
    pending=Array.from(fields.files.files);
    message.textContent=pending.length?'Новых файлов · '+pending.length:'';
    count();
  };
  fields.remove.onclick=()=>{
    if(confirm('Удалить группу «'+editing.title+'»? Фотографии останутся в галерее.'))update(null);
  };
  for(const button of dialog.querySelectorAll('[data-cancel]'))button.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(uploading)event.preventDefault();};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(uploading)return;
    const cms=draft(),gallery=cms.gallery;
    const title=fields.title.value.trim(),parent=fields.parent.value,album=fields.kind.value==='album';
    const fail=text=>{message.textContent=text;};
    if(!title)return fail('Введите название группы.');
    const same=name=>name?.trim().toLowerCase()===title.toLowerCase();
    if(gallery.groups?.some(g=>g!==editing && g.parent===parent && same(g.title)) ||
       (!album && (parent?same('Все фото'):[cms.labels?.allProjects || 'Все работы',...Object.values(cms.categories)].some(same))))
      return fail('Это название уже есть в разделе. Выберите другое.');
    const selected=new Set([...list.querySelectorAll('input:checked')].map(input=>Number(input.value)));
    if(!selected.size && !pending.length)return fail('Выберите фото в галерее или загрузите новые.');
    if(pending.some(f=>!['image/jpeg','image/png','image/webp'].includes(f.type) || !f.size || f.size>10*1024*1024))
      return fail('Выберите файлы JPG, PNG или WebP до 10 МБ каждый.');
    const group={id:editing?.id || 'group-'+crypto.randomUUID(),title,parent,album};
    uploading=true;
    form.querySelector('fieldset').disabled=true;
    const total=pending.length;
    try{
      while(pending.length){
        message.textContent='Загружаем фото '+(total-pending.length+1)+' из '+total+'…';
        const file=pending[0],image=await upload(file);
        if(draft()!==cms)throw Error('Черновик изменился. Откройте группу заново.');
        const photo={image,title:file.name.replace(/\.[^.]+$/,'') || title,category:parent || 'other',description:'',enabled:true};
        const i=gallery.items.push(photo)-1;
        selected.add(i);
        pending.shift();
        const label=document.createElement('label');
        label.className='photo-choice';
        label.innerHTML='<input name="photos" type="checkbox" checked value="'+i+'"><img alt="" src="'+esc(imageURL(photo))+'"><span>'+esc(photo.title)+'</span>';
        list.prepend(label);
      }
      update(group,selected);
    }catch(error){
      if(pending.length<total)changed();
      fail(error.message+(pending.length<total?' Загруженные фото сохранены в черновике.':''));
    }finally{
      uploading=false;
      form.querySelector('fieldset').disabled=false;
    }
  };
  return {panel,open};
};
