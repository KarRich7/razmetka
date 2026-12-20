import {adminRoute,branch,decodeFile,hydrate,imageTypes,json,raw,snapshot} from './shared.js';
import {failure} from './demo-validation.js';

const repo='https://api.github.com/repos/KarRich7/razmetka';
const directory=new URL('.',import.meta.url);
const encode=text=>{
  const bytes=new TextEncoder().encode(text);
  if(bytes.length>950000)failure('Слишком много данных. Уменьшите объём содержимого.');
  let s='';
  for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));
  return btoa(s);
};
const decode=content=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content),c=>c.charCodeAt(0))));

export async function connectOwner(token){
  if(!/^github_pat_[A-Za-z0-9_]+$/.test(token))failure('Введите ключ доступа GitHub для этого репозитория.');
  async function github(path,body){
    const res=await fetch(repo+path,{
      method:body?'PUT':'GET',cache:'no-store',redirect:'error',credentials:'omit',
      headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},
      body:body?JSON.stringify(body):undefined
    });
    if(res.status===409 || res.status===422)failure('Сайт уже изменён. Обновите страницу.',409);
    if(!res.ok)failure('Не удалось получить доступ. Проверьте ключ и разрешение на запись.',403);
    return res.json();
  }
  async function read(ref){
    const file=await github('/contents/site.json?ref='+encodeURIComponent(ref));
    return {sha:file.sha,site:hydrate(initial,decode(file.content))};
  }
  const initial=await (await fetch(new URL('demo-defaults.json',directory),{cache:'no-cache'})).json();
  const access=await github('');
  if(!access.permissions?.push)failure('Нужны права на изменение сайта.');
  let {sha,site}=await read(branch);
  let busy=false;
  return async function handle(route,method,data){
    if(method==='GET' && route==='cms/history'){
      const commits=await github('/commits?sha='+branch+'&path=site.json&per_page=31');
      return json({history:commits.slice(1).map((commit,i)=>({id:commit.sha,revision:commits.length-i-1,createdAt:commit.commit.committer.date}))});
    }
    const write=method!=='GET';
    if(busy && write)failure('Дождитесь сохранения.');
    if(write)busy=true;
    try{
      const draft={...structuredClone(site),session:Date.now()+60000,history:[]};
      let result;
      if(route==='cms/restore' && method==='POST'){
        const previous=await read(data.id);
        result=adminRoute(draft,null,'PUT','cms',{cms:previous.site.cms,revision:data.revision});
      }else if(route==='media' && method==='POST'){
        const {bytes,...info}=decodeFile(data,Object.keys(imageTypes),10);
        const file='photos/'+info.id+imageTypes[info.type];
        await github('/contents/'+file,{message:'Фото сайта',content:data.data,branch});
        const media={...info,url:raw+file,createdAt:new Date().toISOString()};
        draft.media.unshift(media);
        result=json({ok:true,media},201);
      }else{
        result=adminRoute(draft,null,method,route,data);
      }
      if(write){
        draft.version=site.version+1;
        const record=snapshot(initial,draft);
        const updated=await github('/contents/site.json',{message:'Обновление сайта',branch,sha,content:encode(JSON.stringify(record))});
        sha=updated.content.sha;
        site=hydrate(initial,record);
      }
      return result;
    }finally{if(write)busy=false;}
  };
}

export function prepareLogin(){
  const form=document.querySelector('#login-form');
  const password=form.elements.password;
  const submit=form.querySelector('button');
  form.querySelector('label').textContent='Ключ GitHub';
  password.autocomplete='off';
  submit.firstChild.textContent='Войти как владелец ';
  form.insertAdjacentHTML('beforeend','<a class="owner-help" href="https://github.com/settings/personal-access-tokens/new?name=Razmetka59&amp;target_name=KarRich7&amp;contents=write" target="_blank" rel="noopener noreferrer">Создать ключ · только razmetka</a><button type="button" class="button secondary" id="try-editor">Попробовать без публикации</button>');
  let owner=null;
  window.localOnly=true;
  const mode=document.createElement('small');
  mode.className='owner-mode';
  mode.textContent='Только в этом браузере';
  document.querySelector('.sidebar-bottom').prepend(mode);
  document.querySelector('#cms-save').textContent='Сохранить у меня';
  const local=form.querySelector('#try-editor');
  local.onclick=()=>{password.value='';password.required=false;form.requestSubmit();password.required=true;};
  window.adminFetch=async(url,options={})=>{
    const route=new URL(url,location.href).pathname.slice(directory.pathname.length+'api/admin/'.length);
    const method=options.method || 'GET';
    const data=options.body?JSON.parse(options.body):{};
    try{
      if(route==='login'){
        local.disabled=true;
        password.value='';
        owner=data.password?await connectOwner(data.password):null;
        window.localOnly=!owner;
        mode.textContent=owner?'Владелец · для всех':'Только в этом браузере';
        document.querySelector('#cms-save').textContent=owner?'Опубликовать':'Сохранить у меня';
        if(owner){
          await fetch(new URL('api/admin/logout',directory),{method:'POST',body:'{}'});
          return json({ok:true,role:'admin'});
        }
        return fetch(url,{...options,body:'{}'});
      }
      if(route==='logout'){
        owner=null;window.localOnly=true;
        const res=await fetch(url,{...options,body:'{}'});
        if(res.ok)location.reload();
        return res;
      }
      if(!owner)return fetch(url,options);
      if(route==='me')return json({authenticated:true,role:'admin'});
      if(route==='leads')return json({leads:[]});
      return await owner(route,method,data);
    }catch(error){return json({error:error.status?error.message:'Нет связи с GitHub. Повторите попытку.'},error.status || 503);}
    finally{if(route==='login')local.disabled=false;}
  };
}
