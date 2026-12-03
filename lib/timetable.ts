import {uid} from './domain.ts';
import type {Session} from './domain';
export type TimetableRow={id:string;title:string;start:string;end:string;raw:string;courseId?:string};
const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
function safeDate(year:number,month:number,day:number){const d=new Date(Date.UTC(year,month-1,day));if(year<2000||year>2100||d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)return null;return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;}
export type DateOrder='auto'|'DMY'|'MDY';
function findDate(line:string,year?:number,order:DateOrder='auto'):{date:string|null;match:string;needsYear?:boolean;needsOrder?:boolean}|null{
 let m=/(20\d{2})\s*(?:年|[-/.])\s*(\d{1,2})\s*(?:月|[-/.])\s*(\d{1,2})\s*日?/.exec(line);
 if(m)return {date:safeDate(+m[1],+m[2],+m[3]),match:m[0]};
 m=/(\d{1,2})(?:st|nd|rd|th)?\s+([a-zA-Z]{3,9})\s*,?\s*(20\d{2})/i.exec(line);
 if(m){const mon=months.findIndex(x=>x.startsWith(m![2].toLowerCase()));return {date:safeDate(+m[3],mon+1,+m[1]),match:m[0]};}
 m=/([a-zA-Z]{3,9})\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(20\d{2})/i.exec(line);
 if(m){const mon=months.findIndex(x=>x.startsWith(m![1].toLowerCase()));return {date:safeDate(+m[3],mon+1,+m[2]),match:m[0]};}
 m=/(\d{1,2})[/.](\d{1,2})[/.](20\d{2})/.exec(line);
 if(m){const a=+m[1],b=+m[2];if(order==='auto'&&a<=12&&b<=12&&a!==b)return {date:null,match:m[0],needsOrder:true};const dmy=order==='DMY'||(order==='auto'&&a>12);return {date:safeDate(+m[3],dmy?b:a,dmy?a:b),match:m[0]};}
 m=/(\d{1,2})\s*(?:月|[/.])\s*(\d{1,2})\s*日?/.exec(line);if(m){const a=+m[1],b=+m[2];if(!year)return {date:null,match:m[0],needsYear:true};const numeric=!m[0].includes('月');if(numeric&&order==='auto'&&a<=12&&b<=12&&a!==b)return {date:null,match:m[0],needsOrder:true};const dmy=numeric&&(order==='DMY'||(order==='auto'&&a>12));return {date:safeDate(year,dmy?b:a,dmy?a:b),match:m[0]};}return null;
}
export function parseTimetable(text:string,year?:number,order:DateOrder='auto'):{rows:TimetableRow[];warnings:string[]}{
 const rows:TimetableRow[]=[];const warnings:string[]=[];let date:string|null=null;let previousTitle='';const seen=new Set<string>();let missingYear=false;let missingOrder=false;let invalid=0;let ambiguous=0;
 const lines=text.normalize('NFKC').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 for(const line of lines){const found=findDate(line,year,order);let clean=line;if(found){date=found.date;clean=clean.replace(found.match,' ');if(found.needsYear)missingYear=true;if(found.needsOrder)missingOrder=true;if(!found.date&&!found.needsYear&&!found.needsOrder)invalid++;}
  const times=[...clean.matchAll(/(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*(?:-|–|—|~|至|到)\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?/gi)];
  if(times.length>1){ambiguous++;continue;}if(!times.length){if(!found&&clean.length>2&&clean.length<100&&!/课程表|timetable|schedule|日期|时间|date|time|课程名称/i.test(clean))previousTitle=clean;continue;}
  if(!date)continue;const t=times[0];const hour=(h:string,meridian?:string)=>meridian?Number(h)%12+(meridian.toLowerCase()==='pm'?12:0):Number(h);const h1=hour(t[1],t[3]),h2=hour(t[4],t[6]),min1=+t[2],min2=+t[5];
  if(h1>23||h2>23||min1>59||min2>59||h2*60+min2<=h1*60+min1){invalid++;continue;}
  const title=clean.replace(t[0],' ').replace(/\b(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/gi,'').replace(/星期[一二三四五六日天]|周[一二三四五六日天]/g,'').replace(/[|\t]+/g,' ').replace(/\s+/g,' ').trim()||previousTitle||'待填写课次主题';
  const start=`${date}T${String(h1).padStart(2,'0')}:${t[2]}`,end=`${date}T${String(h2).padStart(2,'0')}:${t[5]}`;const key=title+'|'+start+'|'+end;if(seen.has(key))continue;seen.add(key);rows.push({id:uid(),title,start,end,raw:line});
 }
 if(missingOrder)warnings.push('存在日/月与月/日歧义，请选择日期顺序后重新识别，未自动猜测。');
 if(missingYear)warnings.push('部分日期没有年份，请填写课表年份后重新识别。');if(invalid)warnings.push(`${invalid}处日期或时间无效，未自动加入。`);if(ambiguous)warnings.push(`${ambiguous}行包含多组时间，需手动拆分确认。`);
 if(!rows.length)warnings.push('未找到能同时确认日期和起止时间的课次。请对照原件手动添加；周次、节次表或扫描件需要补充具体日期时间。');
 warnings.push('识别为规则提取，请逐项核对课程、日期与时间；没有确认前不会修改课表。');return {rows,warnings};
}
export function mergeSessions(existing:Session[],incoming:Session[]):Session[]{const seen=new Set(existing.map(x=>`${x.courseId}|${Date.parse(x.start)}|${Date.parse(x.end)}`));const all=[...existing];for(const s of incoming){if(!s.courseId||!s.title.trim()||!Number.isFinite(Date.parse(s.start))||!Number.isFinite(Date.parse(s.end))||Date.parse(s.end)<=Date.parse(s.start))throw Error('请补全每个课次的课程、主题和有效起止时间');const key=`${s.courseId}|${Date.parse(s.start)}|${Date.parse(s.end)}`;if(!seen.has(key)){all.push(s);seen.add(key);}}return all;}
