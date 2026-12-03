export class ModelError extends Error {}

export async function requestAnswer(key:string,model:string,input:string,testing=false){
  if(!key || key.length>4096 || /\s/.test(key))throw new ModelError('请输入有效的 DeepSeek API Key');
  let response:Response;
  try{
    response=await fetch('https://api.deepseek.com/chat/completions',{
      method:'POST',redirect:'error',
      headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({
        model,messages:[{role:'user',content:input}],
        max_tokens:testing?32:3200,
        ...(testing?{thinking:{type:'disabled'}}:{})
      }),
      signal:AbortSignal.timeout(testing?20000:90000)
    });
  }catch{throw new ModelError('连接 DeepSeek 超时或网络不可达，请稍后重试。');}
  const errors:Record<number,string>={
    401:'密钥无效或已失效，请检查 API Key。',
    402:'DeepSeek 账户余额不足，请检查余额。',
    403:'当前账户无权访问该模型。',
    429:'DeepSeek 请求过于频繁，请稍后重试。'
  };
  if(!response.ok)throw new ModelError(errors[response.status]||'DeepSeek 请求失败（'+response.status+'），请稍后重试。');
  const raw=await response.json().catch(()=>null) as {choices?:{message?:{content?:string}}[]}|null;
  const text=raw?.choices?.[0]?.message?.content;
  if(typeof text!=='string'||!text.trim())throw new ModelError('模型没有返回有效回答，请重试。');
  return text.trim();
}
