import {DatabaseSync} from 'node:sqlite';import {createCMSStore} from '../cms-backend.mjs';import {fileURLToPath} from 'node:url';import {resolve,dirname,join} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');const db=new DatabaseSync(join(root,'data','dorline.sqlite'));
const get=key=>{const row=db.prepare('SELECT value FROM config WHERE key=?').get(key);return row?JSON.parse(row.value):null;};const set=(key,value)=>db.prepare('INSERT INTO config VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key,JSON.stringify(value));
const store=createCMSStore({db,get,set,root});const {cms,revision}=store.read();
Object.assign(cms.brand,{logo:'/logo-chevron.png',logoAlt:'Разметка 59 — дорожная разметка, Пермь',logoWidth:210,logoHeight:76,logoFit:'contain',favicon:'/logo-chevron.png'});
const saved=store.save(cms,revision,'selected-chevron-logo');console.log('Selected logo saved; revision',saved.revision);db.close();
