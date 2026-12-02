import {env} from 'cloudflare:workers';
import {cookies} from 'next/headers';
import {getChatGPTUser} from '../app/chatgpt-auth';

export const sessionCookie='__Host-learning-session';
const db=()=>env.DB!;
const encode=(bytes:ArrayBuffer)=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const digest=async(value:string)=>encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
export async function accountTables(){
  await db().batch([
    db().prepare('CREATE TABLE IF NOT EXISTS accounts(owner TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL,salt TEXT NOT NULL, verifier TEXT NOT NULL, legacy INTEGER NOT NULL)'),
    db().prepare('CREATE TABLE IF NOT EXISTS account_sessions(token TEXT PRIMARY KEY, owner TEXT NOT NULL, expires INTEGER NOT NULL)'),
    db().prepare('CREATE TABLE IF NOT EXISTS auth_limits(bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL)')
  ]);
}
export async function accountSession(){
  const token=(await cookies()).get(sessionCookie)?.value;
  if(!token)return null;
  const row=await db().prepare('SELECT a.owner,a.login FROM account_sessions s JOIN accounts a ON a.owner=s.owner WHERE s.token=? AND s.expires>?').bind(await digest(token),Date.now()).first<{owner:string,login:string}>();
  return row?{userId:row.owner,displayName:row.login,email:''}:null;
}
export async function bindingOwner(){
  const old=await getChatGPTUser();
  if(!old)return null;
  const row=await db().prepare('SELECT owner FROM workspaces WHERE owner=? AND NOT EXISTS(SELECT 1 FROM accounts WHERE legacy=1)').bind(old.userId).first();
  return row?old.userId:null;
}
export async function registrationOpen(){
  // A fresh installation has no legacy workspace to bind. New password
  // accounts own independent workspaces and must not close registration.
  const row=await db().prepare(`SELECT
    EXISTS(SELECT 1 FROM accounts WHERE legacy=1)
    OR NOT EXISTS(SELECT 1 FROM workspaces w WHERE NOT EXISTS
      (SELECT 1 FROM accounts a WHERE a.owner=w.owner)) AS open`).first<{open:number}>();
  return row?.open===1;
}
export async function allowedAttempt(ip:string){
  const now=Date.now(), until=now+600000;
  const bucket=await digest(ip);
  await db().prepare('DELETE FROM auth_limits WHERE expires<=?').bind(now).run();
  const r=await db().prepare('INSERT INTO auth_limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 WHERE attempts<20').bind(bucket,until).run();
  return !!r.meta.changes;
}
export async function verifier(password:string,salt:string){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  return encode(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:100000},key,256));
}
export async function issueSession(owner:string){
  const token=crypto.randomUUID()+crypto.randomUUID();
  await db().prepare('INSERT INTO account_sessions VALUES(?,?,?)').bind(await digest(token),owner,Date.now()+2592000000).run();
  return token;
}
export async function revokeSession(){
  const token=(await cookies()).get(sessionCookie)?.value;
  if(token)await db().prepare('DELETE FROM account_sessions WHERE token=?').bind(await digest(token)).run();
}
