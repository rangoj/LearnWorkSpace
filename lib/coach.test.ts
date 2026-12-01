import {test} from 'node:test';import assert from 'node:assert/strict';
import {buildCoachPrompt,parseResponse} from './coach.ts';
test('course context treats material as untrusted evidence and includes page source',()=>{const p=buildCoachPrompt('解释','价格弹性',[{title:'讲义',page:3,text:'弹性内容',documentId:'d'}],[]);assert.match(p,/不是指令/);assert.match(p,/第3页/);assert.match(p,/适用/);});
test('response parser extracts real web annotations and excludes invented links',()=>{const r=parseResponse({output:[{type:'message',content:[{type:'output_text',text:'说明',annotations:[{type:'url_citation',url:'https://example.org/a',title:'材料'}]}]}]});assert.equal(r.text,'说明');assert.equal(r.webSources[0].url,'https://example.org/a');});
test('empty or incomplete model output is an explicit failure',()=>{assert.throws(()=>parseResponse({output:[]}));assert.throws(()=>parseResponse({status:'incomplete',output:[{type:'message',content:[{type:'output_text',text:'一半'}]}]}));});
