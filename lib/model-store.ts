import {env} from 'cloudflare:workers';
import {database,AppError} from './store';


async function table(){
  const db=database();
  await db.prepare('CREATE TABLE IF NOT EXISTS model_settings(owner TEXT PRIMARY KEY, model TEXT NOT NULL, encrypted TEXT NOT NULL, iv TEXT NOT NULL)').run();
  return db;
}
export async function modelConfig(owner:string){
  return (await table()).prepare('SELECT model,encrypted,iv FROM model_settings WHERE owner=? AND model IN (?,?,?)' ).bind(owner,'deepseek','deepseek-flash','deepseek-v4-pro').first<{model:string,encrypted:string,iv:string}>();
}
const decode=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const encode=(b:Uint8Array)=>btoa(String.fromCharCode(...b));
async function encryptionKey(){
  if(!env.MODEL_KEY_SECRET)throw new AppError('服务端密钥保护尚未配置',503);
  return crypto.subtle.importKey('raw',decode(env.MODEL_KEY_SECRET),'AES-GCM',false,['encrypt','decrypt']);
}
function algorithm(owner:string,model:string,iv:Uint8Array<ArrayBuffer>){
  return {name:'AES-GCM',iv,additionalData:new TextEncoder().encode(JSON.stringify([owner,model]))};
}
export async function saveModel(owner:string,key:string){
  const model="deepseek";
  if(typeof key!=='string'||!key.trim()||key.length>4096||/\s/.test(key))throw new AppError('请输入有效的 DeepSeek API Key');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt(algorithm(owner,model,iv),await encryptionKey(),new TextEncoder().encode(key));
  await (await table()).prepare('INSERT INTO model_settings(owner,model,encrypted,iv) VALUES(?,?,?,?) ON CONFLICT(owner) DO UPDATE SET model=excluded.model,encrypted=excluded.encrypted,iv=excluded.iv').bind(owner,model,encode(new Uint8Array(encrypted)),encode(iv)).run();
}
export async function modelAccess(owner:string){
  const config=await modelConfig(owner);
  if(!config)throw new AppError('请先在「配置」中保存 DeepSeek API Key');
  const bytes=await crypto.subtle.decrypt(algorithm(owner,config.model,decode(config.iv)),await encryptionKey(),decode(config.encrypted));
  return {model:config.model,key:new TextDecoder().decode(bytes)};
}
