import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,unlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const password='isolated-cms-test-password';
async function start(dataDir){
  const child=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,PORT:'0',HOST:'127.0.0.1',DORLINE_DATA_DIR:dataDir,ADMIN_PASSWORD:password},stdio:['ignore','pipe','pipe'],windowsHide:true});
  let output='';
  const url=await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{child.kill();reject(Error(`Server timeout: ${output}`));},10000);
    child.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0]);}});
    child.stderr.on('data',chunk=>output+=chunk);
    child.once('error',error=>{clearTimeout(timer);reject(error);});
    child.once('exit',code=>{clearTimeout(timer);reject(Error(`Server exited ${code}: ${output}`));});
  });
  return {url,child,async stop(){if(child.exitCode!==null)return;const stopped=new Promise(resolve=>child.once('exit',resolve));child.kill();await stopped;}};
}

test('CMS API authentication, save conflicts, restore, upload, direct visibility and persistence',{timeout:30000},async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'razmetka-cms-api-'));
  let server=await start(dataDir),cookie='',uploadPath;
  t.after(async()=>{await server.stop();if(uploadPath)try{unlinkSync(uploadPath);}catch{}const target=resolve(dataDir);assert.ok(target.startsWith(resolve(tmpdir())+sep+'razmetka-cms-api-'));rmSync(target,{recursive:true,force:true});});
  const request=async(path,{method='GET',body,headers={}}={})=>{
    const response=await fetch(server.url+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(cookie?{Cookie:cookie}:{}),...headers},body:body?JSON.stringify(body):undefined});
    let data;try{data=await response.json();}catch{}
    return {response,data};
  };
  assert.equal((await request('/api/admin/cms')).response.status,401);
  assert.equal((await request('/api/admin/cms',{method:'PUT',body:{}})).response.status,401);
  assert.equal((await request('/api/admin/login',{method:'POST',body:{password:'wrong'}})).response.status,401);
  let login=await request('/api/admin/login',{method:'POST',body:{password}});
  assert.equal(login.response.status,200);cookie=login.response.headers.get('set-cookie').split(';')[0];
  let {data:initial}=await request('/api/admin/cms');
  assert.equal(initial.revision,1);assert.equal(initial.cms.socials.find(s=>s.id==='vk').url,'');
  const changed=structuredClone(initial.cms);changed.brand.company='Изолированный тест CMS';changed.pages.contacts.enabled=false;
  let saved=await request('/api/admin/cms',{method:'PUT',body:{cms:changed,revision:initial.revision}});
  assert.equal(saved.response.status,200);assert.equal(saved.data.revision,2);
  assert.equal((await request('/contacts.html')).response.status,404);
  const missing = await fetch(server.url+'/contacts.html',{headers:{Accept:'text/html'}});
  assert.equal(missing.status,404);
  assert.match(missing.headers.get('content-type'),/text\/html/);
  assert.match(await missing.text(),/Страница не найдена/);
  const css = await fetch(server.url+'/style.css');
  assert.equal(css.status,200);
  assert.ok(css.headers.get('etag'));
  const fresh = await fetch(server.url+'/style.css',{headers:{'If-None-Match':css.headers.get('etag')}});
  assert.equal(fresh.status,304);
  const compressed = await request('/api/public',{headers:{'Accept-Encoding':'gzip'}});
  assert.equal(compressed.response.headers.get('content-encoding'),'gzip');
  const plain = await request('/api/public',{headers:{'Accept-Encoding':'gzip;q=0'}});
  assert.equal(plain.response.headers.get('content-encoding'),null);
  assert.deepEqual(compressed.data,plain.data);
  assert.equal((await request('/api/admin/cms',{method:'PUT',body:{cms:initial.cms,revision:1}})).response.status,409);
  assert.equal((await request('/api/public')).data.cms.brand.company,'Изолированный тест CMS');
  assert.equal((await request('/api/admin/cms',{method:'PUT',body:{cms:changed,revision:2},headers:{Origin:'https://untrusted.example'}})).response.status,403);
  const malicious=structuredClone(changed);malicious.socials[0].url='javascript:alert(1)';
  assert.equal((await request('/api/admin/cms',{method:'PUT',body:{cms:malicious,revision:2}})).response.status,400);
  const {data:history}=await request('/api/admin/cms/history');assert.equal(history.history[0].revision,1);
  let restored=await request('/api/admin/cms/restore',{method:'POST',body:{id:history.history[0].id,revision:2}});
  assert.equal(restored.response.status,200);assert.equal(restored.data.revision,3);assert.equal((await request('/contacts.html')).response.status,200);
  const {data:exported,response:exportResponse}=await request('/api/admin/cms/export');assert.equal(exported.revision,3);assert.match(exportResponse.headers.get('content-disposition'),/attachment/);assert.ok(!JSON.stringify(exported).includes('adminPassword'));
  assert.equal((await request('/api/admin/media',{method:'POST',body:{name:'x.svg',type:'image/svg+xml',data:Buffer.from('<svg/>').toString('base64')}})).response.status,400);
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9kAAAAASUVORK5CYII=';
  let media=await request('/api/admin/media',{method:'POST',body:{name:'api-test.png',type:'image/png',data:png}});
  assert.equal(media.response.status,201);uploadPath=join(root,'public',media.data.media.url);assert.ok(uploadPath.startsWith(join(root,'public','uploads')));
  const image=await fetch(server.url+media.data.media.url);assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/png');
  assert.ok((await request('/api/admin/media')).data.media.some(m=>m.id===media.data.media.id));
  let current=restored.data;current.cms.forms.enabled=false;
  saved=await request('/api/admin/cms',{method:'PUT',body:{cms:current.cms,revision:current.revision}});assert.equal(saved.response.status,200);
  assert.equal((await request('/api/leads',{method:'POST',body:{name:'Тест',phone:'+70000000000',consent:true}})).response.status,403);
  current=saved.data;current.cms.forms.enabled=true;current.cms.forms.maxFiles=0;
  saved=await request('/api/admin/cms',{method:'PUT',body:{cms:current.cms,revision:current.revision}});assert.equal(saved.response.status,200);
  assert.equal((await request('/api/leads',{method:'POST',body:{name:'Тест',phone:'+70000000000',consent:true,files:[{name:'x.png',type:'image/png',data:png}]}})).response.status,400);
  assert.equal((await request('/api/leads',{method:'POST',body:{name:'Тест',phone:'+70000000000',consent:true}})).response.status,201);
  const enquiry=await request('/api/leads',{method:'POST',body:{
    name:'Тест',phone:'+70000000000',consent:true,location:'Тестовый объект',scope:'refresh',message:'Въезд должен быть доступен.'
  }});
  assert.equal(enquiry.response.status,201);
  const callbackBody={request:'callback',object:'Школьный двор',name:'Тест',consent:true};
  assert.equal((await request('/api/leads',{method:'POST',body:callbackBody})).response.status,400);
  const callback=await request('/api/leads',{method:'POST',body:{...callbackBody,phone:'+70000000000'}});
  assert.equal(callback.response.status,201);
  const leads=(await request('/api/admin/leads')).data.leads;
  assert.equal(leads.find(lead=>lead.id===enquiry.data.id).message,
    'Объект: Тестовый объект\nЗадача: Обновление разметки\nВъезд должен быть доступен.');
  assert.equal(leads.find(lead=>lead.id===callback.data.id).message,
    'Запрос обратного звонка\nТип объекта: Школьный двор');
  const photoCase={title:'Проверка кейса',category:'parking',area:'30 мест',surface:'Асфальт',duration:'Одна смена',result:'Въезд открыт после сдачи.'};
  assert.equal((await request('/api/admin/projects',{method:'POST',body:photoCase})).response.status,201);
  await server.stop();server=await start(dataDir);cookie='';
  const persisted=await request('/api/public');assert.equal(persisted.data.cms.forms.maxFiles,0);
  assert.equal(persisted.data.projects[0].duration,photoCase.duration);
  assert.equal(persisted.data.projects[0].result,photoCase.result);
  assert.equal((await request('/api/admin/cms')).response.status,401);
});
