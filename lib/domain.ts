export type Course={id:string;title:string;description:string;color?:string};
export type Session={id:string;courseId:string;title:string;start:string;end:string};
export type Task={id:string;courseId:string;title:string;kind:string;minutes:number;start?:string;status:string;goal:string;actualMinutes?:number;completedAt?:string;sourceId?:string;sourcePage?:number};
export type Evidence={id:string;courseId:string;topic:string;text:string;kind:string;createdAt:string;feedback?:string};
export type Note={id:string;courseId:string;title:string;text:string;kind:string;createdAt:string;sources?:Source[]};
export type Source={documentId?:string;title:string;page?:number;text?:string;url?:string};
export type Document={id:string;courseId:string;title:string;pages:{page:number;text:string}[];createdAt?:string;hasOriginal?:boolean;mime?:string;indexed?:boolean;warning?:string};
export type Workspace={chats?:Record<string,{role:"user"|"assistant";text:string;sources?:Source[];mode?:string}[]>;courses:Course[];sessions:Session[];tasks:Task[];notes:Note[];evidence:Evidence[];settings:{budget:number;startHour:number;endHour:number;days:number[];timezone:string;reminders:boolean;dailyHour:number;monthlyRequests:number};planWeek?:string;planStale?:boolean;weeklyFocus?:Record<string,{courseIds:string[];goal:string}>};
export function uid():string{
  if(typeof crypto.randomUUID==='function')return crypto.randomUUID();
  // Public HTTP origins still provide cryptographically random bytes.
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
}
export function createWorkspace():Workspace{return {courses:[],sessions:[],tasks:[],notes:[],evidence:[],settings:{budget:30,startHour:19,endHour:22,days:[0,1,2,3,4,5,6],timezone:'Asia/Shanghai',reminders:true,dailyHour:8,monthlyRequests:100}};}
export function validateWorkspace(value:unknown):asserts value is Workspace{
 const s=value as Workspace;if(!s||!['courses','sessions','tasks','notes','evidence'].every(k=>Array.isArray((s as any)[k])))throw Error('学习空间数据格式不正确');
 if(!s.settings||!Number.isFinite(s.settings.budget)||s.settings.budget<1||s.settings.budget>80)throw Error('每周预算须为1–80小时');
 if(!Number.isInteger(s.settings.startHour)||!Number.isInteger(s.settings.endHour)||s.settings.startHour<0||s.settings.endHour>24||s.settings.startHour>=s.settings.endHour)throw Error('可用时段不正确');
 if(!Array.isArray(s.settings.days)||!s.settings.days.length||s.settings.days.some(d=>!Number.isInteger(d)||d<0||d>6))throw Error('请选择可学习日期');
 if(s.settings.timezone!=='Asia/Shanghai')throw Error('第一版目前使用北京时间');
 if(!Number.isInteger(s.settings.dailyHour)||s.settings.dailyHour<8||s.settings.dailyHour>21)throw Error('提醒时间须在08:00至21:00之间');
 if(!Number.isInteger(s.settings.monthlyRequests)||s.settings.monthlyRequests<1||s.settings.monthlyRequests>500)throw Error('每月AI次数须为1–500');
 const courseIds=new Set(s.courses.map(c=>c.id));if(courseIds.size!==s.courses.length)throw Error('课程ID重复');
 for(const c of s.courses)if(!c.id||!c.title?.trim()||c.title.length>160)throw Error('课程名称不正确');
 for(const list of [s.sessions,s.tasks,s.notes,s.evidence]){const ids=new Set<string>();for(const x of list){if(!x.id||ids.has(x.id)||!courseIds.has(x.courseId))throw Error('记录所属课程或ID不正确');ids.add(x.id);}}
 for(const x of s.sessions)if(!x.title?.trim()||!Number.isFinite(Date.parse(x.start))||!Number.isFinite(Date.parse(x.end))||Date.parse(x.end)<=Date.parse(x.start))throw Error('课次时间不正确');
 for(const x of s.tasks){if(!Number.isFinite(x.minutes)||x.minutes<1||x.minutes>600||!x.title?.trim()||!['待完成','已完成'].includes(x.status))throw Error('任务内容不正确');if(x.start&&!Number.isFinite(Date.parse(x.start)))throw Error('任务时间不正确');if(x.actualMinutes!==undefined&&(!Number.isFinite(x.actualMinutes)||x.actualMinutes<0||x.actualMinutes>1440))throw Error('实际用时不正确');}
 const weekly=new Map<string,{minutes:number;pending:boolean}>();for(const x of s.tasks){if(!x.start)continue;const week=monday(new Date(x.start));const current=weekly.get(week)||{minutes:0,pending:false};current.minutes+=x.minutes;current.pending ||= x.status!=='已完成';weekly.set(week,current);}for(const [week,v] of weekly)if(v.pending&&v.minutes>s.settings.budget*60)throw Error(week+'所在周超过共享预算，请先减少任务或提高预算');
 for(const x of s.notes)if(typeof x.title!=='string'||!x.title.trim()||typeof x.text!=='string'||!x.text.trim()||typeof x.kind!=='string'||!Number.isFinite(Date.parse(x.createdAt)))throw Error('笔记内容不正确');
 for(const x of s.evidence)if(typeof x.topic!=='string'||!x.topic.trim()||typeof x.text!=='string'||!x.text.trim()||!['独立解释','迁移应用','阅读'].includes(x.kind)||!Number.isFinite(Date.parse(x.createdAt)))throw Error('学习证据不正确');
 if(s.weeklyFocus)for(const [week,f] of Object.entries(s.weeklyFocus)){if(!/^\d{4}-\d{2}-\d{2}$/.test(week)||!Array.isArray(f.courseIds)||f.courseIds.some(id=>!courseIds.has(id))||typeof f.goal!=='string'||f.goal.length>1000)throw Error('每周突破目标不正确');}
 if(JSON.stringify(s).length>900000)throw Error('学习记录过大，请先导出部分历史记录');
}
export function chinaDate(date=new Date()):string{return new Date(date.getTime()+8*3600000).toISOString().slice(0,10);}
export function monday(date=new Date()):string{const d=new Date(chinaDate(date)+'T00:00:00+08:00');const day=new Date(d.getTime()+8*3600000).getUTCDay();d.setUTCDate(d.getUTCDate()-((day+6)%7));return chinaDate(d);}
export type WeekFocus={courseIds:string[];goal:string;documents?:Document[]};
export function planWeek(s:Workspace,weekStart:string,now?:number,focus?:WeekFocus):{tasks:Task[];warnings:string[]}{
 const start=Date.parse(weekStart+'T00:00:00+08:00');if(!Number.isFinite(start))throw Error('周开始时间不正确');const end=start+7*86400000;
 const chosen=focus||s.weeklyFocus?.[weekStart];
 if(chosen&&(!chosen.courseIds.length||chosen.courseIds.some(id=>!s.courses.some(c=>c.id===id))))throw Error('请选择本周要突破的有效课程');
 const courses=chosen?s.courses.filter(c=>chosen.courseIds.includes(c.id)):s.courses;
 const slots:{start:number;end:number}[]=[];
 for(let day=0;day<7;day++){
  const d=start+day*86400000;const weekday=new Date(d+8*3600000).getUTCDay();if(!s.settings.days.includes(weekday))continue;
  for(let t=d+s.settings.startHour*3600000;t+30*60000<=d+s.settings.endHour*3600000;t+=30*60000){
   if(now&&t<now)continue;
   if(s.sessions.some(x=>Date.parse(x.start)<t+30*60000&&Date.parse(x.end)>t)||s.tasks.some(x=>x.status==='已完成'&&x.start&&Date.parse(x.start)<t+30*60000&&Date.parse(x.start)+x.minutes*60000>t))continue;
   slots.push({start:t,end:t+30*60000});
  }
 }
 const existing=s.tasks.filter(t=>t.status==='已完成'&&t.start&&Date.parse(t.start)>=start&&Date.parse(t.start)<end);
 let remaining=Math.max(0,Math.floor(s.settings.budget*60)-existing.reduce((n,t)=>n+t.minutes,0));const tasks:Task[]=[];const warnings:string[]=[];
 const add=(c:Course,title:string,kind:string,goal:string,before?:number,source?:{id:string;page:number})=>{
  if(remaining<30)return false;
  const eligible=slots.map((slot,i)=>({slot,i})).filter(x=>!before||(x.slot.end<=before&&x.slot.start>=before-48*3600000));
  if(!eligible.length)return false;const at=before?eligible[eligible.length-1].i:eligible[0].i;const slot=slots.splice(at,1)[0];
  tasks.push({id:uid(),courseId:c.id,title,kind,goal,minutes:30,start:new Date(slot.start).toISOString(),status:'待完成',...(source?{sourceId:source.id,sourcePage:source.page}:{})});remaining-=30;return true;
 };
 for(const session of [...s.sessions].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start))){
  const t=Date.parse(session.start);if(t<start||t>=end+48*3600000||(now&&t<=now))continue;
  const c=s.courses.find(x=>x.id===session.courseId);
  if(c&&!add(c,'预习：'+session.title,'预习','为“'+session.title+'”阅读相关材料，写下2个核心概念和1个课堂问题。',t))warnings.push(session.title+'课前48小时内没有可用时段，请手动调整。');
 }
 const stages=[['梳理资料','深入理解','梳理材料中的核心概念、前置知识与不理解的问题。'],['独立解释','深入理解','不看资料，用自己的话解释关键概念，并举一个反例。'],['案例应用','实践应用','选择一个实际问题，写出分析、依据与验证方法。'],['关联拓展','知识拓展','列出一个相关领域，比较适用前提与不同观点。'],['检验与复习','复习','回顾本周解释和案例，找出薄弱点，用一个新情境再次检验。']];
 let round=0;
 while(remaining>=30&&slots.length&&courses.length){
  const c=courses[round%courses.length];const index=Math.floor(round/courses.length);const stage=stages[index%stages.length];
  const docs=(focus?.documents||[]).filter(d=>d.courseId===c.id&&d.pages.some(p=>p.text.trim()));const d=docs.length?docs[Math.floor(index/stages.length)%docs.length]:undefined;
  const pages=d?.pages.filter(p=>p.text.trim())||[];const page=pages[Math.min(pages.length-1,Math.floor(index/stages.length)*2)];
  const goal=[chosen?.goal?'本周突破目标：'+chosen.goal+'。':'',d&&page?'参考《'+d.title+'》第'+page.page+'页。':'',stage[2]].join('');
  if(!add(c,c.title+' · '+stage[0],stage[1],goal,undefined,d&&page?{id:d.id,page:page.page}:undefined))break;round++;
 }
 if(remaining>=30&&s.courses.length)warnings.push('可用时段少于周预算，已安排'+(tasks.reduce((n,t)=>n+t.minutes,0)/60)+'小时；请在设置中增加时段。');
 if(!s.sessions.length)warnings.push('尚未录入课表，当前仅安排自主学习，不生成具体课前任务。');if(!s.courses.length)warnings.push('请先添加至少一门课程。');
 if(chosen)warnings.push('自主学习集中于本周重点课程；其他课程仍保留必要的课前预习。');
 return {tasks:tasks.sort((a,b)=>Date.parse(a.start!)-Date.parse(b.start!)),warnings};
}
export type PlanDraft={tasks:Task[];warnings:string[];week:string;focus:{courseIds:string[];goal:string}};
export function applyWeekPlan(s:Workspace,draft:PlanDraft):Workspace{
 const start=Date.parse(draft.week+'T00:00:00+08:00'),end=start+7*86400000;if(!Number.isFinite(start))throw Error('计划周不正确');
 if(draft.tasks.some(t=>!t.start||Date.parse(t.start)<start||Date.parse(t.start)>=end))throw Error('草稿任务不属于生成时选定的周，请重新生成');
 const next={...s,tasks:[...s.tasks.filter(t=>t.status==='已完成'||!t.start||Date.parse(t.start)<start||Date.parse(t.start)>=end),...draft.tasks],planWeek:draft.week,planStale:false,weeklyFocus:{...s.weeklyFocus,[draft.week]:draft.focus}};validateWorkspace(next);return next;
}
export function retrieve(question:string,docs:Document[],limit=6):Source[]{const q=question.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');if(!q)return [];const tokens=new Set<string>();for(let i=0;i<q.length-1;i++)tokens.add(q.slice(i,i+2));for(const word of question.toLowerCase().match(/[a-z]{3,}/g)||[])tokens.add(word);return docs.flatMap(d=>d.pages.map(p=>{const text=p.text.toLowerCase();let score=text.includes(q)?20:0;for(const t of tokens)if(text.includes(t))score+=t.length;return {documentId:d.id,title:d.title,page:p.page,text:p.text.slice(0,3500),score};})).filter(p=>p.score>=Math.max(4,Math.min(10,tokens.size*.5))).sort((a,b)=>b.score-a.score).slice(0,limit).map(({score,...r})=>r);}
export function mastery(e:Evidence[]):string{if(!e.length)return '未评估';if(e.some(x=>x.kind==='迁移应用'))return '应用已记录 · 待验证';if(e.some(x=>x.kind==='独立解释'))return '解释已记录 · 待验证';return '已接触';}
export function toICS(tasks:Task[],sessions:Session[]):string{const esc=(x:string)=>x.replace(/\\/g,'\\\\').replace(/\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');const dt=(x:string)=>new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z/,'Z');const events=[...tasks.filter(t=>t.start&&t.status!=='已完成').map(t=>({id:t.id,title:t.title,start:t.start!,end:new Date(Date.parse(t.start!)+t.minutes*60000).toISOString(),text:t.goal})),...sessions.map(s=>({id:s.id,title:s.title,start:s.start,end:s.end,text:'正式课程'}))];return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Learning Studio//ZH','CALSCALE:GREGORIAN',...events.flatMap(e=>['BEGIN:VEVENT','UID:'+e.id+'@learning-studio','DTSTAMP:'+dt(new Date().toISOString()),'DTSTART:'+dt(e.start),'DTEND:'+dt(e.end),'SUMMARY:'+esc(e.title),'DESCRIPTION:'+esc(e.text),'BEGIN:VALARM','TRIGGER:-PT30M','ACTION:DISPLAY','DESCRIPTION:学习提醒','END:VALARM','END:VEVENT']),'END:VCALENDAR',''].join('\r\n');}
