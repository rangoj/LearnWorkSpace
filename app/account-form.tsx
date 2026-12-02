'use client';
import {useState} from 'react';
export default function AccountForm({bind,open}:{bind:boolean;open:boolean}){
  const [register,setRegister]=useState(false),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const title=bind?'绑定原学习空间':register?'注册学习账号':'登录学习室';
  return <main style={{maxWidth:460,margin:'10vh auto',padding:20}}><form className="panel settings-form" onSubmit={async e=>{
    e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');
    try{const r=await fetch('/api/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:bind?'bind':register?'register':'login',username:f.get('username'),password:f.get('password')})});if(!r.ok)throw Error(((await r.json()) as {error:string}).error);location.reload();}
    catch(err){setError((err as Error).message);}finally{setBusy(false);}
  }}><h1>{title}</h1>{bind&&<p>为已有课程、学习记录和模型配置设置登录账号。</p>}<label>账号<input name="username" required minLength={3} maxLength={64} autoComplete="username"/></label><label>密码<input name="password" type="password" placeholder="至少 10 个字符" minLength={10} maxLength={128} required autoComplete={bind||register?'new-password':'current-password'}/></label>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy}>{title}</button>{open&&!bind&&<button type="button" className="text-button" onClick={()=>{setRegister(!register);setError('');}}>{register?'已有账号，去登录':'注册新账号'}</button>}</form></main>;
}
