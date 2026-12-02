import {env} from 'cloudflare:workers';
import {parseByteRange,parseFile} from '../../../../lib/files';
import {identity,database,errorResponse,AppError,checkMutation} from '../../../../lib/store';
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){try{
 const u=await identity();const {id}=await params;const d=await database().prepare('SELECT * FROM documents WHERE id=? AND owner=?').bind(id,u.userId).first<any>();if(!d)throw new AppError('资料不存在',404);
 const query=new URL(request.url).searchParams;
 if(query.get('download')==='1'||query.get('original')==='1'){
  if(!d.file_key)throw new AppError('尚未保存原件，请补充上传原始文件。',404);const meta=await env.BUCKET?.head(d.file_key);if(!meta)throw new AppError('原件不存在',404);
  const range=parseByteRange(request.headers.get('range'),meta.size);if(range==='invalid')return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+meta.size}});
  const f=await env.BUCKET?.get(d.file_key,range?{range}:undefined);if(!f)throw new AppError('原件不存在',404);
  const headers:Record<string,string>={'Content-Type':d.mime,'Content-Disposition':(query.get('download')==='1'?'attachment':'inline')+"; filename*=UTF-8''"+encodeURIComponent(d.title),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Accept-Ranges':'bytes','Content-Length':String(range?range.length:meta.size),'ETag':meta.httpEtag,'Content-Security-Policy':"frame-ancestors 'self'"};
  if(range)headers['Content-Range']=`bytes ${range.offset}-${range.offset+range.length-1}/${meta.size}`;return new Response(f.body,{status:range?206:200,headers});
 }
 const pages=JSON.parse(d.pages);return Response.json({id:d.id,title:d.title,courseId:d.course_id,pages,hasOriginal:!!d.file_key,mime:d.mime,indexed:pages.some((p:any)=>p.text?.trim())},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return errorResponse(e);}}
export async function PUT(request:Request,{params}:{params:Promise<{id:string}>}){let storedKey:string|undefined;try{
 await checkMutation(request);const u=await identity();const {id}=await params;const d=await database().prepare('SELECT * FROM documents WHERE id=? AND owner=?').bind(id,u.userId).first<any>();if(!d)throw new AppError('资料不存在',404);if(d.file_key)throw new AppError('已有原件，不能覆盖。请作为新资料上传。',409);
 if(Number(request.headers.get('content-length'))>26*1024*1024)throw new AppError('文件最大25MB',413);const form=await request.formData();const file=form.get('file');if(!(file instanceof File)||file.name!==d.title)throw new AppError('请选择与原资料名称完全一致的原件');const bytes=await file.arrayBuffer();const parsed=await parseFile(file.name,bytes);
 if(JSON.stringify(parsed.pages)!==d.pages)throw new AppError('原件文字与已保存资料不一致，请作为新资料上传，不会覆盖原记录。');
 if(!env.BUCKET)throw Error('文件存储未连接');storedKey=u.userId+'/'+crypto.randomUUID();await env.BUCKET.put(storedKey,bytes,{httpMetadata:{contentType:parsed.mime}});
 const result=await database().prepare('UPDATE documents SET file_key=?, mime=? WHERE id=? AND owner=? AND file_key IS NULL').bind(storedKey,parsed.mime,id,u.userId).run();if(!result.meta.changes)throw new AppError('资料已变化，请刷新后重试',409);return Response.json({ok:true});
 }catch(e){if(storedKey)await env.BUCKET?.delete(storedKey);return errorResponse(e);}}
export async function DELETE(request:Request,{params}:{params:Promise<{id:string}>}){try{await checkMutation(request);const u=await identity();const {id}=await params;const d=await database().prepare('SELECT file_key FROM documents WHERE id=? AND owner=?').bind(id,u.userId).first<any>();if(!d)throw new AppError('资料不存在',404);if(d.file_key)await env.BUCKET?.delete(d.file_key);await database().prepare('DELETE FROM documents WHERE id=? AND owner=?').bind(id,u.userId).run();return Response.json({ok:true,warning:'依赖此资料的笔记引用需重新核对'});}catch(e){return errorResponse(e);}}
