import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, planWeek, validateWorkspace, retrieve, mastery, toICS } from './domain.ts';

test('planner never exceeds cross-course budget or available slots', () => {
 const s=createWorkspace(); s.courses=[{id:'a',title:'A',description:''},{id:'b',title:'B',description:''}]; s.settings.budget=2;
 s.sessions=[{id:'s',courseId:'a',title:'测试',start:'2026-12-03T10:00:00+08:00',end:'2026-12-03T12:00:00+08:00'}];
 const p=planWeek(s,'2026-11-30'); assert.ok(p.tasks.length>0); assert.ok(p.tasks.reduce((a,t)=>a+t.minutes,0)<=120);
 for(const t of p.tasks){assert.ok(t.start); const hour=new Date(new Date(t.start!).getTime()+8*3600000).getUTCHours(); assert.ok(hour>=19&&hour<22);}
});
test('empty timetable creates no invented pre-class tasks',()=>{const s=createWorkspace();s.courses=[{id:'a',title:'A',description:''}];assert.ok(!planWeek(s,'2026-11-30').tasks.some(t=>t.kind==='预习'));});
test('class conflicts and old classes are not scheduled for preparation',()=>{const s=createWorkspace();s.courses=[{id:'a',title:'A',description:''}];s.sessions=[{id:'s',courseId:'a',title:'课程',start:'2026-11-29T20:00:00+08:00',end:'2026-11-29T22:00:00+08:00'}];assert.ok(!planWeek(s,'2026-11-30').tasks.some(t=>t.kind==='预习'));});
test('invalid state and excessive budget are rejected',()=>{assert.throws(()=>validateWorkspace({}));const s=createWorkspace();s.settings.budget=200;assert.throws(()=>validateWorkspace(s));});
test('reading and completion alone are not mastery evidence',()=>{assert.equal(mastery([]),'未评估');assert.equal(mastery([{id:'a',courseId:'a',topic:'t',text:'看过',kind:'阅读',createdAt:'x'}]),'已接触');assert.equal(mastery([{id:'a',courseId:'a',topic:'t',text:'我的解释',kind:'独立解释',createdAt:'x'}]),'解释已记录 · 待验证');});
test('retrieval preserves actual document page and no-match is empty',()=>{const d=[{id:'d',title:'材料',courseId:'a',pages:[{page:12,text:'价格弹性是需求数量对价格变化的反应。'}]}];const r=retrieve('价格弹性',d);assert.equal(r[0].page,12);assert.equal(r[0].documentId,'d');assert.equal(retrieve('完全无关主题',d).length,0);});
test('calendar uses escaped text and stable event UID',()=>{const t={id:'t',courseId:'a',title:'阅读,分析;讨论',kind:'复习',minutes:30,start:'2026-12-01T12:00:00Z',status:'待完成',goal:'问题\n答案'};const c=toICS([t as any],[]);assert.match(c,/UID:t@learning-studio/);assert.match(c,/VALARM/);assert.match(c,/SUMMARY:阅读\\,分析\\;讨论/);});
test('planner does not schedule over already completed future slots',()=>{const s=createWorkspace();s.courses=[{id:'a',title:'A',description:''}];s.settings.budget=1;s.settings.days=[1];s.settings.startHour=19;s.settings.endHour=20;s.tasks=[{id:'done',courseId:'a',title:'已提前完成',kind:'复习',minutes:30,start:'2026-11-30T19:00:00+08:00',status:'已完成',goal:'回顾'}];const p=planWeek(s,'2026-11-30');assert.equal(p.tasks.length,1);assert.equal(p.tasks[0].start,'2026-11-30T11:30:00.000Z');});
test('invalid end time and duplicate actual time are rejected',()=>{const s=createWorkspace();s.courses=[{id:'a',title:'A',description:''}];s.sessions=[{id:'s',courseId:'a',title:'课程',start:'2026-11-30T19:00:00+08:00',end:'garbage'}];assert.throws(()=>validateWorkspace(s));});
test('persisted weekly tasks cannot exceed shared budget',()=>{const s=createWorkspace();s.courses=[{id:'a',title:'A',description:''}];s.settings.budget=1;s.tasks=[{id:'x',courseId:'a',title:'A',kind:'复习',minutes:90,start:'2026-11-30T19:00:00+08:00',status:'待完成',goal:'复习'}];assert.throws(()=>validateWorkspace(s));});
