// Exercise stateful editor behaviour without requiring a live browser or its credentials.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const documentEvents={},windowEvents={},nodes=new Map();
const node=id=>{if(!nodes.has(id))nodes.set(id,{id,innerHTML:'',textContent:'',className:'',disabled:false,addEventListener(type,fn){this[type]=fn;},querySelector(){return null;}});return nodes.get(id);};
const fixture={brand:{company:'Разметка 59',logo:'/logo-hd.png'},theme:{ink:'#202521'},navigation:[{id:'home',label:'Главная',url:'/',visible:true,footer:true}],pages:{home:{enabled:true,title:'Главная',description:'',elements:[{id:'copy-1',label:'<script>alert(1)</script>',tag:'p',original:'Служебный оригинал',originalAttrs:{href:'/'},text:'<script>alert(1)</script>',attrs:{},style:{},visible:true,order:null}]}},services:[],articles:[],faq:[],socials:[],gallery:{enabled:true,items:[]},calculator:{enabled:true,units:[],surfaces:[],regions:[],extras:[]},forms:{enabled:true},labels:{},customPages:[]};
let revision=3,saved=null,conflict=false,gets=0;
const context={document:{querySelector:s=>node(s.replace(/^#/,'')),addEventListener(type,fn){(documentEvents[type]??=[]).push(fn);},createElement(){return {click(){}};}},window:{addEventListener(type,fn){(windowEvents[type]??=[]).push(fn);}},fetch:async(url,options={})=>{if(url==='/api/admin/cms' && options.method==='PUT'){saved=JSON.parse(options.body);if(conflict)return {ok:false,status:409,json:async()=>({error:'Конфликт'})};return {ok:true,json:async()=>({cms:saved.cms,revision:++revision})};}gets++;return {ok:true,json:async()=>({cms:structuredClone(fixture),revision})};},structuredClone,console,Blob,URL,setTimeout,clearTimeout,confirm:()=>true,Event:class{},navigator:{clipboard:{writeText:async()=>{}}}};
context.window.CalculatorEngine={calculate(){}};
vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../public/admin-cms.js'),'utf8'),context);
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function target(matches={},id=''){return {id,closest(selector){return matches[selector]||null;}};}
async function dispatch(type,t){for(const callback of documentEvents[type]||[])await callback({target:t,preventDefault(){}});await flush();}
(async()=>{
  for(const callback of windowEvents['admin-authenticated'])callback();await flush();
  assert.match(node('cms-tabs').innerHTML,/Страницы и меню/);
  assert.match(node('cms-editor').innerHTML,/Меню и ссылки/);
  const field={dataset:{cmsPath:JSON.stringify(['brand','company']),kind:'string'},type:'text',value:'Новый бренд'};
  await dispatch('input',target({'[data-cms-path]':field}));
  assert.equal(node('cms-save').disabled,false);
  await node('cms-save').click();
  assert.equal(saved.cms.brand.company,'Новый бренд');assert.equal(saved.revision,3);
  assert.equal(node('cms-save').disabled,true);
  // Editing with stale revision must retain the draft, then submit that same draft again.
  field.value='Не потерять черновик';await dispatch('input',target({'[data-cms-path]':field}));conflict=true;
  await node('cms-save').click();assert.match(node('cms-status').textContent,/другой вкладке/);assert.equal(node('cms-save').disabled,false);
  conflict=false;await node('cms-save').click();assert.equal(saved.cms.brand.company,'Не потерять черновик');
  await dispatch('click',target({'[data-cms-tab]':{dataset:{cmsTab:'elements'}}}));
  assert.match(node('cms-editor').innerHTML,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(node('cms-editor').innerHTML,/<script>/);
  const lazy={innerHTML:''};const details={dataset:{cmsDetails:JSON.stringify(['pages','home','elements',0])},open:true,matches:()=>true,querySelector:()=>lazy};
  for(const callback of documentEvents.toggle)callback({target:details});
  assert.match(lazy.innerHTML,/textarea/);assert.doesNotMatch(lazy.innerHTML,/служебное поле|Идентификатор|Настройки стиля|HTML|cms-copy/);assert.doesNotMatch(lazy.innerHTML,/Служебный оригинал/);assert.doesNotMatch(lazy.innerHTML,/originalAttrs/);
  await dispatch('click',target({'[data-cms-tab]':{dataset:{cmsTab:'articles'}}}));
  await dispatch('click',target({'[data-cms-add]':{dataset:{cmsAdd:JSON.stringify(['articles'])}}}));
  await node('cms-save').click();assert.equal(saved.cms.articles.length,1);assert.equal(saved.cms.articles[0].enabled,true);
  console.log('CMS editor: draft save, conflict preservation, escaped content, hidden technical fields and collection creation passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
