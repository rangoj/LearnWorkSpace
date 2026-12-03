import test from 'node:test';
import assert from 'node:assert/strict';
import {uid} from './domain.ts';
import {requestAnswer} from './deepseek.ts';

test('HTTP without randomUUID still creates distinct v4 IDs',()=>{
  Object.defineProperty(crypto,'randomUUID',{value:undefined,configurable:true});
  try{
    const ids=Array.from({length:200},()=>uid());
    assert.equal(new Set(ids).size,200);
    for(const id of ids)assert.match(id,/^[a-f0-9]{8}(-[a-f0-9]{4})-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  }finally{Reflect.deleteProperty(crypto,'randomUUID');}
});
test('connection requires a reply and distinguishes billing from authentication',async t=>{
  let status=200,content='你好';
  t.mock.method(globalThis,'fetch',async()=>Response.json({choices:[{message:{content}}]},{status}));
  const check=()=>requestAnswer('dummy','deepseek-flash','你好',true);
  assert.equal(await check(),'你好');
  content=' ';await assert.rejects(check(),/有效回答/);
  status=401;await assert.rejects(check(),/密钥无效/);
  status=402;await assert.rejects(check(),/余额不足/);
  status=429;await assert.rejects(check(),/频繁/);
});
