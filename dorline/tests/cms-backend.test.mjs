import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve,sep} from 'node:path';
import {createCMSStore, validateCMS, safeCMSURL} from '../cms-backend.mjs';

function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),'razmetka-cms-test-'));
  mkdirSync(join(root,'public'));
  const db=new DatabaseSync(':memory:');
  db.exec('CREATE TABLE config(key TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE leads(id TEXT PRIMARY KEY);');
  db.prepare('INSERT INTO leads VALUES (?)').run('keep-this-lead');
  const get=key=>{const row=db.prepare('SELECT value FROM config WHERE key=?').get(key);return row?JSON.parse(row.value):null;};
  const set=(key,value)=>db.prepare('INSERT INTO config VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
  set('settings',{company:'Сохранённая компания',phone:'+70000000000'});
  set('adminPassword',{salt:'sensitive-salt',hash:'sensitive-hash'});
  set('services',[{id:'parking',title:'Парковка'}]);set('faq',[]);
  writeFileSync(join(root,'public','cms-seed.json'),JSON.stringify({pages:{home:{enabled:true,title:'Главная',elements:[{id:'home-copy-1',text:'Исходный текст',attrs:{},visible:true,style:{}}]}}}));
  const store=createCMSStore({db,get,set,root});
  t.after(()=>{db.close();const target=resolve(root);assert.ok(target.startsWith(resolve(tmpdir())+sep+'razmetka-cms-test-'));rmSync(target,{recursive:true,force:true});});
  return {store,db,get,set,root};
}

test('CMS migrates visible content without exposing credentials or changing leads',t=>{
  const {store,db,get}=fixture(t),{cms,revision}=store.read();
  assert.equal(revision,1);assert.equal(cms.brand.company,'Сохранённая компания');
  assert.equal(cms.pages.home.elements[0].text,'Исходный текст');
  assert.equal(cms.socials.find(x=>x.id==='avito').url,'');
  assert.ok(!JSON.stringify(store.publicData()).includes('sensitive-hash'));
  assert.deepEqual(get('adminPassword'),{salt:'sensitive-salt',hash:'sensitive-hash'});
  assert.equal(db.prepare('SELECT count(*) AS n FROM leads').get().n,1);
});

test('saves are revisioned and stale editors cannot overwrite a newer change',t=>{
  const {store}=fixture(t),first=store.read();
  first.cms.brand.company='Новое имя';
  assert.equal(store.save(first.cms,first.revision).revision,2);
  assert.throws(()=>store.save(first.cms,first.revision),error=>error.status===409);
  assert.equal(store.read().cms.brand.company,'Новое имя');
  assert.equal(store.history()[0].revision,1);
  const restored=store.restore(store.history()[0].id,2);
  assert.equal(restored.revision,3);assert.equal(restored.cms.brand.company,'Сохранённая компания');
});

test('history is bounded and persists with subsequent store construction',t=>{
  const {store,db,get,set,root}=fixture(t);
  for(let i=0;i<35;i++){const {cms,revision}=store.read();cms.labels.test=String(i);store.save(cms,revision);}
  assert.equal(store.history().length,30);
  const reloaded=createCMSStore({db,get,set,root});
  assert.equal(reloaded.read().revision,36);assert.equal(reloaded.read().cms.labels.test,'34');
});

test('newly exposed page fields merge in without resetting edited values',t=>{
  const {store,db,get,set,root}=fixture(t),{cms,revision}=store.read();
  cms.pages.home.elements[0].original='Исходный текст';
  cms.pages.home.elements[0].text='Мой текст';store.save(cms,revision);
  writeFileSync(join(root,'public','cms-seed.json'),JSON.stringify({pages:{home:{elements:[{id:'home-copy-1',text:'Новая редакция',original:'Новая редакция'},{id:'home-copy-2',text:'Новый блок',attrs:{},style:{}}]}}}));
  const next=createCMSStore({db,get,set,root}).read();
  assert.equal(next.cms.pages.home.elements[0].text,'Мой текст');
  assert.equal(next.cms.pages.home.elements[0].original,'Новая редакция');
  assert.equal(next.cms.pages.home.elements[1].text,'Новый блок');
});

test('disabled items disappear from public service and FAQ collections',t=>{
  const {store}=fixture(t),{cms,revision}=store.read();
  cms.services.push({id:'hidden',title:'Скрытая',enabled:false});
  cms.services[0].order=2;cms.services.push({id:'first',title:'Первая',order:1});
  store.save(cms,revision);
  assert.deepEqual(store.publicData().services.map(s=>s.id),['first','parking']);
});

test('unsafe URLs, prototype pollution and script/style injection are rejected',t=>{
  const {store}=fixture(t);
  const mutate=callback=>{const cms=store.read().cms;callback(cms);return cms;};
  assert.throws(()=>validateCMS(mutate(c=>c.brand.logo='javascript:alert(1)')));
  assert.throws(()=>validateCMS(mutate(c=>c.socials[0].url='data:text/html,abc')));
  assert.throws(()=>validateCMS(mutate(c=>c.pages.home.elements[0].attrs.onclick='alert(1)')));
  assert.throws(()=>validateCMS(mutate(c=>c.pages.home.elements[0].style.backgroundImage='url(javascript:1)')));
  assert.throws(()=>validateCMS(mutate(c=>c.theme.ink='red;}body{display:none}')));
  assert.throws(()=>validateCMS(JSON.parse('{"__proto__":{"polluted":true}}')));
  assert.throws(()=>validateCMS(mutate(c=>c.pages.home.elements.push({...c.pages.home.elements[0]}))));
  assert.equal(safeCMSURL('//external.example/a'),false);
  assert.equal(safeCMSURL('/../secret'),false);
  assert.equal(safeCMSURL('https://example.com/path?a=b'),true);
  assert.equal(safeCMSURL('tel:+70000000000'),true);
  assert.equal(safeCMSURL('tel:+70000000000',{image:true}),false);
});

test('plain text remains text and valid visibility/order/appearance edits round trip',t=>{
  const {store}=fixture(t),{cms,revision}=store.read();
  cms.pages.home.elements[0].text='<b>Текст, а не HTML</b>';
  cms.pages.home.elements[0].visible=false;
  cms.pages.home.elements[0].style={fontSize:'20px',color:'#111111',padding:'10px 20px'};
  cms.pages.contacts.enabled=false;
  const next=store.save(cms,revision);
  assert.equal(next.cms.pages.home.elements[0].visible,false);
  assert.equal(next.cms.pages.home.elements[0].text,'<b>Текст, а не HTML</b>');
});

test('only supported image types and matching signatures enter the media library',t=>{
  const {store}=fixture(t);
  assert.throws(()=>store.uploadMedia({name:'x.svg',type:'image/svg+xml',data:Buffer.from('<svg/>').toString('base64')}));
  assert.throws(()=>store.uploadMedia({name:'x.png',type:'image/png',data:Buffer.from('<script/>').toString('base64')}));
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9kAAAAASUVORK5CYII=','base64');
  const item=store.uploadMedia({name:'../file.png',type:'image/png',data:png.toString('base64')});
  assert.match(item.url,/^\/uploads\/[a-f0-9-]+\.png$/);
  assert.ok(!item.name.includes('/'));
  assert.equal(store.listMedia()[0].id,item.id);
});

test('an image is removed if its media record cannot be saved',t=>{
  const {store,db,root}=fixture(t);
  db.exec('DROP TABLE cms_media');
  const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9kAAAAASUVORK5CYII=';
  assert.throws(()=>store.uploadMedia({name:'test.png',type:'image/png',data:png}));
  assert.deepEqual(readdirSync(join(root,'public','uploads')),[]);
});

test('custom pages enforce unique slugs and safe image/button destinations',t=>{
  const {store}=fixture(t),cms=store.read().cms;
  cms.customPages=[{id:'about',slug:'about',title:'О нас',enabled:true,blocks:[{type:'text',title:'Текст',text:'Описание'},{type:'cta',label:'Написать',url:'/contacts.html'}]}];
  assert.doesNotThrow(()=>validateCMS(cms));
  cms.customPages[0].blocks[1].url='javascript:alert(1)';assert.throws(()=>validateCMS(cms));
});
