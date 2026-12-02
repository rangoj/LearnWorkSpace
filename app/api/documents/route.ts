import {env} from 'cloudflare:workers';
import {parseFile} from '../../../lib/files';
import {identity,readWorkspace,database,listDocuments,errorResponse,AppError,checkMutation} from '../../../lib/store';
export async function GET(request:Request){try{const u=await identity();return Response.json({documents:await listDocuments(u.userId,new URL(request.url).searchParams.get('full')==='1')},{headers:{'Cache-Control':'no-store'}});}catch(e){return errorResponse(e);}}
export async function POST(request:Request){let storedKey:string|undefined;try{
 await checkMutation(request);const u=await identity();if(Number(request.headers.get('content-length'))>26*1024*1024)throw new AppError('文件最大25MB',413);
 const form=await request.formData();const file=form.get('file');const courseId=String(form.get('courseId')||'');const w=await readWorkspace(u.userId);
 if(!w.state.courses.some(c=>c.id===courseId))throw new AppError('课程不存在',404);if(!(file instanceof File))throw new AppError('请选择资料文件');
 const name=file.name.slice(0,200);const bytes=await file.arrayBuffer();const parsed=await parseFile(name,bytes);if(!env.BUCKET)throw Error('原始文件存储尚未连接');
 const id=crypto.randomUUID();storedKey=u.userId+'/'+id;await env.BUCKET.put(storedKey,bytes,{httpMetadata:{contentType:parsed.mime}});
 const inserted=await database().prepare("INSERT INTO documents(id,owner,course_id,title,pages,file_key,mime,created_at) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM workspaces w, json_each(w.payload, '$.courses') c WHERE w.owner=? AND json_extract(c.value,'$.id')=?)").bind(id,u.userId,courseId,name,JSON.stringify(parsed.pages),storedKey,parsed.mime,new Date().toISOString(),u.userId,courseId).run();
 if(!inserted.meta.changes)throw new AppError('课程已被移除，文件未导入。请刷新后选择其他课程。',409);
 return Response.json({id,pages:parsed.pages.length,indexed:parsed.indexed,warning:parsed.warning});
 }catch(e){if(storedKey)await env.BUCKET?.delete(storedKey);return errorResponse(e);}}
