'use client';
import {useState} from 'react';

export default function ModelSettings({saved,onSave}:{saved:boolean;onSave:()=>void}){
  const [key,setKey]=useState('');
  const [pending,setPending]=useState('');
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  async function submit(action:'test'|'save'){
    if(pending)return;
    const value=key.trim();
    setPending(action);
    setError('');
    if(action==='test')setStatus('');
    try{
      const response=await fetch('/api/model',{
        method:action==='test'?'POST':'PUT',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({key:value})
      });
      const result=await response.json() as {error?:string};
      if(!response.ok)throw Error(result.error||'操作失败，请重试。');
      if(action==='test'){
        setStatus('连接成功 · DeepSeek Flash 已回复 · '+new Date().toLocaleString()+(value?'。点击「保存配置」后使用这把密钥。':'。使用的是已保存的密钥。'));
      }else{
        setKey('');
        setStatus(status.startsWith('连接成功')?status.split('。')[0]+'。配置已保存。':'密钥已保存。可随时测试连接。');
        onSave();
      }
    }catch(e){setError(e instanceof Error?e.message:'请求失败，请重试。');}
    finally{setPending('');}
  }
  return <form className="panel settings-form" onSubmit={e=>{e.preventDefault();if(key.trim())void submit('save');}}>
    <h2>DeepSeek</h2>
    <label>API Key<input type="password" autoComplete="off" maxLength={4096} disabled={!!pending} value={key}
      placeholder={saved?'已保存，输入新密钥可替换':'输入 DeepSeek API Key'}
      onChange={e=>{setKey(e.target.value);setStatus('');setError('');}}/></label>
    <p className="field-help">测试会向 Flash 发送一句“你好”，消耗少量 API 额度。{saved?'留空可测试已保存的密钥。':''}</p>
    <div className="two-fields">
      <button type="button" className="button" disabled={!!pending||(!saved&&!key.trim())} onClick={()=>submit('test')}>{pending==='test'?'正在测试…':'测试连接'}</button>
      <button className="button primary" disabled={!!pending||!key.trim()}>{pending==='save'?'正在保存…':'保存配置'}</button>
    </div>
    {status&&<p role="status">{status}</p>}
    {error&&<p role="alert" className="alert error">{error}</p>}
  </form>;
}
