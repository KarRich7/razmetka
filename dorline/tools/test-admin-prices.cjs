const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const nodes=new Map();
const node=id=>{if(!nodes.has(id))nodes.set(id,{id,hidden:false,value:'',innerHTML:'',addEventListener(){},setAttribute(){},querySelector(){return null;},querySelectorAll(){return [];}});return nodes.get(id);};
const rows=new Map();
function row(fields){const controls=Object.fromEntries(Object.entries(fields).map(([key,value])=>[key,{value:String(value),checkValidity(){return key!=='price'||Number(value)>=0;},reportValidity(){}}]));return {querySelector(selector){return controls[selector.match(/data-field="(.+)"/)[1]];},querySelectorAll(){return Object.values(controls);}};}
const context={document:{querySelector:s=>s.startsWith('[data-price-index=')?rows.get(Number(s.match(/"(\d+)"/)[1])):node(s),querySelectorAll:()=>[],addEventListener(){}},window:{dispatchEvent(){}},fetch:async()=>({ok:false,status:401,json:async()=>({error:'Требуется вход'})}),Event:class{},console,URL,Blob,setTimeout,clearTimeout};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../public/admin.js'),'utf8'),context);
context.fixture=[{id:'paint',category:'material',name:'Краска',unit:'м²',price:150,note:''},{id:'draft',category:'extra',name:'Новый',unit:'шт.',price:0,note:'',_isNew:true}];
vm.runInContext('state.prices=fixture',vm.createContext(context));
rows.set(0,row({id:'attempt-change',category:'config',name:'Краска обновлена',unit:'м²',price:175,note:'Сохранить'}));
rows.set(1,row({id:'new-stencil',category:'extra',name:'Трафарет',unit:'шт.',price:500,note:'Новый'}));
let draft=vm.runInContext('readPriceDraft(true)',context);
assert.equal(draft[0].id,'paint');assert.equal(draft[0].category,'material');assert.equal(draft[0].name,'Краска обновлена');assert.equal(draft[0].price,175);
assert.equal(draft[1].id,'new-stencil');assert.equal(draft[1].price,500);
const priceList=node('#prices-list');
const headings=[...rows.values()].map(item=>({nextElementSibling:item}));
for(const item of rows.values())item.matches=selector=>selector==='.price-row';
priceList.querySelectorAll=selector=>selector==='h3'?headings:[...rows.values()];
priceList.querySelector=()=>[...rows.values()].find(item=>!item.hidden);
for(const [query,expected] of [['краска',[false,true]],['нет совпадений',[true,true]],['',[false,false]]]){
  node('#price-search').value=query;
  vm.runInContext('searchPrices()',context);
  assert.deepEqual([...rows.values()].map(item=>item.hidden),expected);
  assert.deepEqual(headings.map(item=>item.hidden),expected);
  assert.equal(node('#no-price-results').hidden,!expected.every(Boolean));
}
rows.set(1,row({id:'paint',category:'extra',name:'Дубль',unit:'шт.',price:500,note:''}));
assert.throws(()=>vm.runInContext('readPriceDraft(true)',context),/не повторяться/);
rows.set(1,row({id:'new-stencil',category:'extra',name:'Ошибка',unit:'шт.',price:-10,note:''}));
assert.throws(()=>vm.runInContext('readPriceDraft(true)',context),/Проверьте поля/);
console.log('Price editor: edited values retained, existing IDs locked, new IDs accepted, duplicates and negatives rejected.');
