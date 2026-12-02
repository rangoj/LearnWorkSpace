'use client';
import {useState} from 'react';
export default function AccountForm({bind,initialRegister=false}:{bind:boolean;initialRegister?:boolean}){
  const register=initialRegister,[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const title=bind?'绑定原学习空间':register?'注册学习账号':'登录学习室';
  return <main style={{maxWidth:460,margin:'10vh auto',padding:20}}><form className="panel settings-form" onSubmit={async e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');
    try{const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:bind?'bind':register?'register':'login',username:f.get('username'),password:f.get('password')})});if(!r.ok)throw Error(((await r.json()) as {error:string}).error);const session=await fetch('/api/workspace',{cache:'no-store'});if(session.status===401)throw Error(location.protocol==='http:'?'登录会话未保存，请通过 HTTPS 或本机 SSH 隧道访问。':'登录会话未保存，请检查浏览器是否允许本站 Cookie。');if(!session.ok)throw Error('账号验证已完成，但学习空间加载失败，请稍后重试。');location.replace('/');}
    catch(err){setError((err as Error).message);}finally{setBusy(false);}
  }}><h1>{title}</h1>{bind&&<p>为已有课程、学习记录和模型配置设置登录账号。</p>}<label>账号<input name="username" required minLength={3} maxLength={64} autoComplete="username"/></label><label>密码<input name="password" type="password" placeholder="至少 10 个字符" minLength={10} maxLength={128} required autoComplete={bind||register?'new-password':'current-password'}/></label>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>{title}</button><a className="text-button" href={register?'/':'/register'}>{register?'已有账号，去登录':'注册新账号'}</a></form></main>;
}
