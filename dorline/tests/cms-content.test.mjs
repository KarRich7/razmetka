import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {dirname,resolve,join} from 'node:path';import {DatabaseSync} from 'node:sqlite';import {createCMSStore,validateCMS} from '../cms-backend.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');const read=file=>readFileSync(join(root,file),'utf8');
test('all CMS element addresses match the real public templates, and assets exist',()=>{
 const seed=JSON.parse(read('public/cms-seed.json'));const pages={home:'index',services:'services',projects:'projects',calculator:'calculator',contacts:'contacts',articles:'articles',service:'service'};let count=0;
 for(const [id,file]of Object.entries(pages)){const html=read(`public/${file}.html`);const addresses=[...html.matchAll(/data-cms-id="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(addresses).size,addresses.length,`${file} duplicate addresses`);assert.deepEqual(new Set(addresses),new Set(seed.pages[id].elements.map(e=>e.id)));assert.match(html,/src="\/cms-client.js"/);assert.match(html,/src="\/site.js"/);count+=addresses.length;}
 assert.ok(count>=470);for(const file of ['logo-chevron.png','social/avito.svg','social/vk.svg'])assert.ok(existsSync(join(root,'public',file)));
 const shell=read('public/site.js');assert.doesNotMatch(shell,/painter-machine|motion-assets|playPainter|back-to-top/);assert.match(shell,/socials\(cms,'footer'\)/);
});
test('full site configuration edits save and restore against current real seed',()=>{
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE config(key TEXT PRIMARY KEY,value TEXT NOT NULL)');const get=k=>{const row=db.prepare('SELECT value FROM config WHERE key=?').get(k);return row?JSON.parse(row.value):null;};const set=(k,v)=>db.prepare('INSERT INTO config VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(k,JSON.stringify(v));set('settings',{company:'Разметка 59'});set('services',[{id:'parking',title:'Парковка',description:'Краской'}]);set('faq',[]);
 const store=createCMSStore({db,get,set,root});const initial=store.read();assert.ok(initial.cms.calculator.formula.includes('area'));assert.equal(initial.cms.socials[0].url,'');assert.equal(initial.cms.articles.length,4);const draft=structuredClone(initial.cms);draft.pages.home.elements.find(e=>e.text?.includes('Наносим линии')).text='Текст из админки';draft.pages.articles.enabled=false;draft.socials.find(s=>s.id==='vk').url='https://vk.com/example';draft.calculator.formula='area * rate';assert.doesNotThrow(()=>validateCMS(draft));const saved=store.save(draft,initial.revision);assert.equal(saved.cms.calculator.formula,'area * rate');assert.equal(saved.cms.pages.articles.enabled,false);const restored=store.restore(store.history()[0].id,saved.revision);assert.deepEqual(restored.cms,initial.cms);db.close();
});

test('portfolio includes categorized full photos and lightweight previews',()=>{
  const {gallery,categories}=JSON.parse(read('public/cms-seed.json'));
  const added=gallery.items.filter(p=>p.image.startsWith('/gallery/work-'));
  assert.equal(new Set(added.map(p=>p.image)).size,26);
  for(const photo of added){
    assert.ok(photo.title && photo.description && categories[photo.category]);
    const full=readFileSync(join(root,'public',photo.image));
    const small=readFileSync(join(root,'public',photo.image.replace('.webp','-720.webp')));
    assert.equal(full.toString('ascii',8,12),'WEBP');
    assert.equal(small.toString('ascii',8,12),'WEBP');
    assert.ok(small.length<full.length);
  }
});

test('default gallery upgrades once and preserves owner changes',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const data=new Map();
  const get=k=>structuredClone(data.get(k)??null),set=(k,v)=>data.set(k,structuredClone(v));
  const open=()=>createCMSStore({db,get,set,root}).read().cms;
  const old=open();
  delete old.categories.playground;
  old.gallery.items=old.gallery.items.filter(p=>!p.image.startsWith('/gallery/work-'));
  set('cms',old);
  const updated=open();
  assert.equal(updated.gallery.items.length,old.gallery.items.length+26);
  updated.gallery.items=old.gallery.items;
  set('cms',updated);
  assert.deepEqual(open().gallery.items,old.gallery.items);
  old.gallery.items[0].title='Моя работа';
  set('cms',old);
  assert.deepEqual(open().gallery.items,old.gallery.items);
});

test('gallery groups persist with photos and validate references',t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  const data=new Map();
  const get=k=>structuredClone(data.get(k)??null),set=(k,v)=>data.set(k,structuredClone(v));
  const store=createCMSStore({db,get,set,root});
  const {cms,revision}=store.read();
  const {gallery}=cms;
  gallery.groups=[
    {id:'group-a',title:'Работы',parent:'warehouse',album:false},
    {id:'group-b',title:'Новые работы',parent:'',album:true}
  ];
  gallery.items[0].groupIds=['group-a','group-b'];
  gallery.items[1].groupIds=['group-b'];
  gallery.items.reverse();
  store.save(cms,revision);
  assert.deepEqual(store.read().cms.gallery,gallery);
  for(const ids of [['missing'],['group-b','group-b'],'group-a']){
    gallery.items[0].groupIds=ids;
    assert.throws(()=>validateCMS(cms));
  }
  delete gallery.items[0].groupIds;
  gallery.groups[1].parent='missing-category';
  assert.throws(()=>validateCMS(cms));
  gallery.groups[1].parent='';
  gallery.groups[1].id='group-a';
  assert.throws(()=>validateCMS(cms));
});

test('default form fields omit examples in templates and site settings',()=>{
  const seed=JSON.parse(read('public/cms-seed.json'));
  for(const page of ['home','contacts','calculator']){
    for(const field of seed.pages[page].elements)assert.ok(!field.attrs?.placeholder);
    assert.doesNotMatch(read('public/'+(page==='home'?'index':page)+'.html'),/placeholder=|Например,/i);
  }
  assert.doesNotMatch(read('public/admin.html'),/Например,/i);
});
