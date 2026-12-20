(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CalculatorEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const variables = new Set(['amount','width','factor','area','rate','base','extras','surface','region','night','departure','minimum','vat']);
  const functions = {min:{fn:Math.min,min:1,max:20},max:{fn:Math.max,min:1,max:20},round:{fn:Math.round,min:1,max:1},ceil:{fn:Math.ceil,min:1,max:1},floor:{fn:Math.floor,min:1,max:1},abs:{fn:Math.abs,min:1,max:1}};
  const finite = (value, name) => { const number=Number(value); if(!Number.isFinite(number)) throw Error(`Некорректное число: ${name}`); return number; };
  function evaluate(expression, values = {}) {
    if(typeof expression!=='string' || !expression.trim() || expression.length>1000) throw Error('Некорректная формула');
    const tokens=[]; let offset=0;
    while(offset<expression.length) {
      const rest=expression.slice(offset);
      const match=/^(?:\s+|\d+(?:\.\d*)?(?:[eE][+-]?\d+)?|\.\d+(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z_0-9]*|[()+\-*/,])/.exec(rest);
      if(!match) throw Error('Недопустимый символ в формуле');
      offset+=match[0].length;
      if(match[0].trim()) tokens.push(match[0]);
      if(tokens.length>400) throw Error('Формула слишком сложная');
    }
    let cursor=0, depth=0;
    const peek=()=>tokens[cursor];
    const take=()=>tokens[cursor++];
    const expect=token=>{if(take()!==token)throw Error('Неверные скобки в формуле');};
    function primary() {
      if(++depth>32)throw Error('Формула слишком вложенная');
      const token=take(); let result;
      if(token==='('){result=sum();expect(')');}
      else if(token==='+' || token==='-'){result=primary()*(token==='-'?-1:1);}
      else if(token && /^(?:\d|\.)/.test(token)){result=finite(token,'формула');}
      else if(token && variables.has(token)){result=finite(values[token],token);}
      else if(token && Object.prototype.hasOwnProperty.call(functions,token)){
        expect('(');const args=[sum()];while(peek()===','){take();args.push(sum());}expect(')');
        const definition=functions[token];if(args.length<definition.min || args.length>definition.max)throw Error('Неверное число аргументов функции');result=definition.fn(...args);
      } else throw Error('Неизвестное имя или незавершённая формула');
      depth--;return finite(result,'результат формулы');
    }
    function product(){let value=primary();while(peek()==='*' || peek()==='/'){const op=take(),right=primary();if(op==='/' && right===0)throw Error('Деление на ноль');value=finite(op==='*'?value*right:value/right,'формула');}return value;}
    function sum(){let value=product();while(peek()==='+' || peek()==='-'){const op=take(),right=product();value=finite(op==='+'?value+right:value-right,'формула');}return value;}
    const result=sum();if(cursor!==tokens.length)throw Error('Лишние символы в формуле');return result;
  }
  function calculate(input, prices, config) {
    if(!config || config.enabled===false)throw Error(config?.messages?.disabled || 'Калькулятор отключён');
    const items=Array.isArray(prices)?prices:[];
    const price=(id,fallback,name)=>{const row=id?items.find(item=>item.id===id):null;const value=finite(row?row.price:fallback,name);if(value<0)throw Error(`Отрицательное значение: ${name}`);return value;};
    const unit=(config.units || []).find(item=>item.enabled!==false && item.id===input.unit);if(!unit)throw Error('Выберите единицу расчёта');
    const amount=finite(input.amount,'объём'), width=finite(input.width ?? config.widthDefault ?? 10,'ширина');
    if(unit.id==='places' && !Number.isInteger(amount))throw Error('Укажите целое число машиномест.');
    if(amount<=0 || amount<Number(unit.min ?? 0) || amount>Number(unit.max ?? 1000000))throw Error('Объём вне допустимого диапазона');
    if(unit.requiresWidth && (width<Number(config.widthMin ?? 1)||width>Number(config.widthMax ?? 100)))throw Error('Ширина линии вне допустимого диапазона');
    const underground=['Подземный паркинг','Закрытый паркинг'].includes(input.objectType ?? input.object);
    const tariff=underground && config.underground;
    const factor=tariff && unit.id==='places'?price(null,tariff.areaPerPlace,'площадь на место'):price(unit.factorPriceId,unit.factor ?? 1,'площадь на единицу');
    const area=evaluate(unit.formula || 'amount',{amount,width,factor});if(area<=0)throw Error('Площадь разметки должна быть больше нуля');
    const rate=tariff?price(null,tariff.rate,"подземный паркинг"):price(config.ratePriceId,config.rate ?? 0,'тариф');
    const base=area*rate;
    const selectCoefficient=(list,id,name)=>{const row=(list || []).find(item=>item.enabled!==false && String(item.id)===String(id));if(!row)throw Error(`Выберите ${name}`);return price(row.priceId,row.value ?? 1,name);};
    const surface=selectCoefficient(config.surfaces,input.surface,'поверхность');
    const region=selectCoefficient(config.regions,input.region,'регион');
    const selected=new Set(Array.isArray(input.extras)?input.extras:[]);
    let extras=0,night=1;
    const details=(config.extras || []).filter(item=>item.enabled!==false && selected.has(item.id)).map(item=>{
      const value=price(item.priceId,item.value ?? 0,item.label || item.id);let quantity=1,total=value;
      switch(item.mode){
        case 'perArea':quantity=area;total=value*quantity;break;
        case 'perPlace':quantity=input.unit==='places'?amount:1;total=value*quantity;break;
        case 'perUnit':quantity=amount;total=value*quantity;break;
        case 'percent':total=base*value/100;break;
        case 'multiplier':night*=1+value/100;total=0;break;
        case 'fixed':case undefined:break;
        default:throw Error('Неизвестный способ расчёта дополнительной работы');
      }
      extras+=total;return {name:item.label || item.id,id:item.id,amount:total,quantity,rate:value,mode:item.mode || 'fixed'};
    });
    const departure=tariff?price(null,tariff.departure,"выезд"):price(config.departurePriceId,config.departure ?? 0,'выезд'),minimum=tariff?price(null,tariff.minimum,"минимальный заказ"):price(config.minimumPriceId,config.minimum ?? 0,'минимальный заказ'),vat=price(config.vatPriceId,config.vat ?? 0,'НДС');
    const vars={amount,width,factor,area,rate,base,extras,surface,region,night,departure,minimum,vat};
    const total=evaluate(config.formula,vars);if(total<0)throw Error('Стоимость не может быть отрицательной');
    const precision=Math.max(0,Math.min(4,Math.trunc(Number(config.precision)||0))),scale=10**precision;
    const roundingModes={round:Math.round,ceil:Math.ceil,floor:Math.floor,none:value=>value};const roundingMode=config.rounding || 'round';if(!Object.prototype.hasOwnProperty.call(roundingModes,roundingMode))throw Error('Неверное округление');const rounding=roundingModes[roundingMode];
    return {underground,object:String(input.object || ''),material:String(config.materialLabel || 'Краска'),unit:input.unit,amount,width,area:Math.round(area*10000)/10000,base,extras:details,surface,region,night,departure,minimum,vat,total:rounding(total*scale)/scale,formula:config.formula,currency:config.currency || 'RUB',variables:vars};
  }
  return {evaluate,calculate,variables:[...variables]};
});
