import { env } from 'cloudflare:workers';
import {accountSession} from './accounts';
import { createWorkspace, type Workspace, type Document } from './domain';
import seed from './seed.json';
export function database(){if(!env.DB)throw Error('数据库尚未连接');return env.DB;}
export async function identity(){const u=await accountSession();if(!u)throw new AppError('请先登录',401);return u;}
export class AppError extends Error{constructor(message:string,public status=400){super(message);}}
export function errorResponse(e:unknown){return Response.json({error:e instanceof AppError?e.message:e instanceof Error?e.message:'请求失败，请重试'},{status:e instanceof AppError?e.status:500,headers:{'Cache-Control':'no-store'}});}
export async function readWorkspace(owner:string){let row=await database().prepare('SELECT payload,version FROM workspaces WHERE owner=?').bind(owner).first<{payload:string;version:number}>();if(!row){const s=createWorkspace();if(!owner.startsWith("account-"))s.courses=[{id:'pmba6097',title:'数字创新管理',description:'PMBA6097 · 香港大学 · 已导入第5–8讲资料。课次日期待填写。',color:'green'}];const now=new Date().toISOString();await database().batch([database().prepare('INSERT OR IGNORE INTO workspaces(owner,payload,version,updated_at) VALUES(?,?,0,?)').bind(owner,JSON.stringify(s),now),...(owner.startsWith("account-")?[]:seed).map((d,i)=>database().prepare('INSERT OR IGNORE INTO documents(id,owner,course_id,title,pages,file_key,mime,created_at) VALUES(?,?,?,?,?,NULL,?,?)').bind(owner+'-seed-'+i,owner,'pmba6097',d.title,JSON.stringify(d.pages),'text/plain',now))]);row=await database().prepare('SELECT payload,version FROM workspaces WHERE owner=?').bind(owner).first<{payload:string;version:number}>();}return {state:JSON.parse(row!.payload) as Workspace,version:row!.version};}
export async function writeWorkspace(owner:string,state:Workspace,version:number){const result=await database().prepare('UPDATE workspaces SET payload=?, version=version+1, updated_at=? WHERE owner=? AND version=?').bind(JSON.stringify(state),new Date().toISOString(),owner,version).run();if(!result.meta.changes)throw new AppError('其他页面已经修改了学习空间。请刷新后重试，当前内容未被覆盖。',409);return version+1;}
export async function listDocuments(owner:string,full=false):Promise<Document[]>{const {results}=await database().prepare('SELECT id,course_id,title,pages,file_key,mime,created_at FROM documents WHERE owner=? ORDER BY created_at DESC').bind(owner).all<any>();return results.map(d=>({id:d.id,courseId:d.course_id,title:d.title,pages:full?JSON.parse(d.pages):[],pageCount:JSON.parse(d.pages).length,hasOriginal:!!d.file_key,mime:d.mime,indexed:JSON.parse(d.pages).some((p:any)=>p.text?.trim()),createdAt:d.created_at}));}
export async function checkMutation(request:Request){
  const origin=request.headers.get('origin');
  if(!origin||origin===new URL(request.url).origin)return;
  // Browsers set Fetch Metadata themselves. Require same-origin evidence
  // before using the public host supplied by the reverse proxy.
  const host=request.headers.get('x-forwarded-host')||request.headers.get('host');
  if(request.headers.get('sec-fetch-site')==='same-origin' &&
     request.headers.get('x-forwarded-proto')==='https' &&
     origin==='https://'+host)return;
  throw new AppError('不允许跨站提交',403);
}
