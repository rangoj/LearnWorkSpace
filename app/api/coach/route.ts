import {requestAnswer,ModelError} from '../../../lib/deepseek';
import {selectCoachModel} from '../../../lib/models';
import {modelAccess} from '../../../lib/model-store';
import {identity,readWorkspace,listDocuments,database,errorResponse,AppError,checkMutation} from '../../../lib/store';
import {retrieve,type Source} from '../../../lib/domain';
import {buildCoachPrompt} from '../../../lib/coach';
export async function POST(request:Request){try{await checkMutation(request);const u=await identity();const access=await modelAccess(u.userId);const {question,courseId,mode,history=[]}=await request.json() as any;if(typeof question!=='string'||!question.trim()||question.length>8000)throw new AppError('请输入1–8000字的问题');const w=await readWorkspace(u.userId);if(!w.state.courses.some(c=>c.id===courseId))throw new AppError('请选择课程');const docs=(await listDocuments(u.userId,true)).filter(d=>d.courseId===courseId);let sources=retrieve(question,docs);if(mode==='知识地图'&&!sources.length)sources=docs.slice(0,6).flatMap(d=>d.pages.filter(p=>p.text.trim().length>50).slice(0,2).map(p=>({documentId:d.id,title:d.title,page:p.page,text:p.text.slice(0,2200)}))).slice(0,8);const month=new Date().toISOString().slice(0,7);const id=crypto.randomUUID();const r=await database().prepare('INSERT INTO usage(id,owner,month,created_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM usage WHERE owner=? AND month=?) < ?').bind(id,u.userId,month,new Date().toISOString(),u.userId,month,w.state.settings.monthlyRequests).run();if(!r.meta.changes)throw new AppError('已达到本月AI请求上限，可在设置中调整。已有资料和提醒不受影响。',429);
 const input=buildCoachPrompt(String(mode),question,sources,Array.isArray(history)?history.filter((h:any)=>typeof h?.text==='string').slice(-6):[]);const model=selectCoachModel(String(mode),question);let text:string;
 try{text=await requestAnswer(access.key,model,input);}
 catch(e){throw new AppError(e instanceof ModelError?e.message:'模型请求失败',502);}
 const answer={text,webSources:[],model};return Response.json({...answer,sources:sources.map((s:Source)=>({...s,text:s.text?.slice(0,350)})),mode,createdAt:new Date().toISOString()},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return errorResponse(e);}}
