import {DatabaseSync} from 'node:sqlite';
import {randomBytes,scryptSync} from 'node:crypto';
import {mkdirSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';

export function setAdminPassword(dataDir,password){
  if(typeof password!=='string'||password.length<12||password.length>1024)throw Error('Пароль должен содержать от 12 до 1024 символов.');
  mkdirSync(dataDir,{recursive:true});
  const db=new DatabaseSync(join(dataDir,'dorline.sqlite'));
  try{
    db.exec('CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
    const salt=randomBytes(16).toString('hex');
    const value=JSON.stringify({salt,hash:scryptSync(password,salt,64).toString('hex')});
    db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare('INSERT INTO config(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run('adminPassword',value);
      if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sessions'").get())db.exec('DELETE FROM sessions');
      if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='audit'").get())db.prepare('INSERT INTO audit(at,action,detail) VALUES (?,?,?)').run(new Date().toISOString(),'admin_password_changed','local terminal');
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }finally{db.close();}
}

async function main(){
  if(!process.stdin.isTTY)throw Error('Запустите команду в обычном интерактивном терминале.');
  const silent=new Writable({write(_chunk,_encoding,callback){callback();}});
  const input=createInterface({input:process.stdin,output:silent,terminal:true});
  const ask=async prompt=>{process.stdout.write(prompt);const value=await input.question('');process.stdout.write('\n');return value;};
  try{
    const password=await ask('Новый пароль администратора (минимум 12 символов): ');
    if(password.length<12||password.length>1024)throw Error('Пароль должен содержать от 12 до 1024 символов.');
    const repeat=await ask('Повторите пароль: ');
    if(password!==repeat)throw Error('Пароли не совпали. Изменения не сохранены.');
    const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
    setAdminPassword(process.env.DORLINE_DATA_DIR?resolve(process.env.DORLINE_DATA_DIR):join(root,'data'),password);
    console.log('Пароль сохранён. Войдите в админку с новым паролем. Прежние сеансы завершены.');
  }finally{input.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{console.error(error.message);process.exitCode=1;});
