import {database,AppError,checkMutation,errorResponse} from '../../../lib/store';
import {accountTables,allowedAttempt,bindingOwner,registrationOpen,issueSession,revokeSession,verifier,sessionCookie} from '../../../lib/accounts';

export async function POST(request:Request){
  try{
    await checkMutation(request);
    const {action,username,password}=await request.json() as Record<string,string>;
    const cookie=(value:string,age:number)=>Response.json({ok:true},{headers:{'Cache-Control':'no-store','Set-Cookie':sessionCookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age}});
    if(action==='logout'){await revokeSession();return cookie('',0);}
    if(!['login','register','bind'].includes(action)||typeof username!=='string'||typeof password!=='string')throw new AppError('请输入账号和密码');
    const login=username.trim().toLowerCase();
    if(!/^[\p{L}\p{N}_.@-]{3,64}$/u.test(login)||password.length<10||password.length>128)throw new AppError('账号需为3–64个字，密码需为10–128个字符');
    await accountTables();
    if(!await allowedAttempt(request.headers.get('cf-connecting-ip')||'local'))throw new AppError('尝试过于频繁，请十分钟后重试',429);
    let owner:string;
    if(action==='login'){
      const row=await database().prepare('SELECT owner,salt,verifier FROM accounts WHERE login=?').bind(login).first<{owner:string,salt:string,verifier:string}>();
      const actual=await verifier(password,row?.salt||'invalid-account');
      if(!row||row.verifier!==actual)throw new AppError('账号或密码错误',401);
      owner=row.owner;
    }else{
      if(action==='bind'){
        const legacy=await bindingOwner();
        if(!legacy)throw new AppError('无法绑定此学习空间',403);
        owner=legacy;
      }else{
        if(!await registrationOpen())throw new AppError('原学习空间尚未完成绑定',403);
        owner='account-'+crypto.randomUUID();
      }
      const salt=crypto.randomUUID();
      const result=await database().prepare('INSERT OR IGNORE INTO accounts VALUES(?,?,?,?,?)').bind(owner,login,salt,await verifier(password,salt),Number(action==='bind')).run();
      if(!result.meta.changes)throw new AppError('账号已存在或空间已绑定',409);
    }
    return cookie(await issueSession(owner),2592000);
  }catch(e){return errorResponse(e);}
}
