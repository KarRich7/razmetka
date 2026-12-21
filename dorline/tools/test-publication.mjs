// Run after building Pages. Network requests stay inside this test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {connectOwner} from '../dist/pages/owner.js';
import {hydrate,snapshot} from '../dist/pages/shared.js';
import vm from 'node:vm';
const initial=JSON.parse(readFileSync(new URL('../dist/pages/demo-defaults.json',import.meta.url)));
const context={};
vm.runInNewContext(readFileSync(new URL('../public/calculator-engine.js',import.meta.url),'utf8'),context);
const engine=context.CalculatorEngine;
const rule=structuredClone(initial.cms.calculator);
const input={object:'Парковка',amount:200,unit:'places',surface:'1',region:'1'};
const total=()=>engine.calculate(input,initial.prices,rule);
const outdoor=total().total;
rule.underground={rate:300,areaPerPlace:1,minimum:15000,departure:5000};
assert.equal(total().total,outdoor);
input.object='Подземный паркинг';
assert.equal(total().area,200);
assert.equal(total().base,60000);
assert.equal(total().total,78000);
assert.equal(engine.calculate({...input,amount:1},initial.prices,rule).total,18000);
assert.equal(engine.calculate({...input,objectType:'Другое'},initial.prices,rule).total,outdoor);
assert.throws(()=>engine.calculate({...input,amount:3.01},initial.prices,rule));
let record={version:1,revision:1},sha='1';
globalThis.fetch=async (url,options={})=>{
  if(String(url).endsWith('demo-defaults.json'))return Response.json(initial);
  assert.ok(String(url).startsWith('https://api.github.com/repos/KarRich7/razmetka'));
  if(String(url).endsWith('razmetka'))return Response.json({permissions:{push:true}});
  if(options.method==='PUT'){
    const update=JSON.parse(options.body);
    assert.equal(update.branch,'site-data');
    if(update.sha!==sha)return new Response(null,{status:409});
    record=JSON.parse(Buffer.from(update.content,'base64'));
    sha=String(Number(sha)+1);
    return Response.json({content:{sha}});
  }
  return Response.json({sha,content:Buffer.from(JSON.stringify(record)).toString('base64')});
};
const connect=()=>connectOwner('github'+'_pat_'+'test');
const first=await connect(),second=await connect();
const draft=await (await first('cms','GET')).json();
draft.cms.calculator=rule;
draft.cms.gallery.groups=[
  {id:'group-one',title:'Паркинг',parent:'underground',album:true},
  {id:'group-two',title:'Новые объекты',parent:'',album:false}
];
draft.cms.gallery.items[0].groupIds=['group-one','group-two'];
draft.cms.gallery.items[1].groupIds=['group-one'];
draft.cms.pages.home.elements.find(x=>x.id==='home-e49').text='Новый текст';
draft.cms.socials[0].url='https://www.avito.ru/example';
await first('cms','PUT',draft);
assert.equal(record.version,2);
assert.equal(JSON.stringify(record).includes('github_pat'),false);
const restored=hydrate(initial,record);
assert.deepEqual(restored.cms,draft.cms);
const third=await connect();
assert.deepEqual((await (await third('cms','GET')).json()).cms,draft.cms);
await assert.rejects(second('cms','PUT',draft),e=>e.status===409);
const safe=snapshot(initial,{...restored,leads:['secret'],session:'secret',history:['secret']});
assert.ok(!JSON.stringify(safe).includes('secret'));
console.log('Separate underground pricing, shared publication, isolated leads and conflicting saves passed.');
