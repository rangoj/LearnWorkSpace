import {requestAnswer,ModelError} from '../../../lib/deepseek';
import {modelAccess,saveModel} from '../../../lib/model-store';
import {AppError,identity,checkMutation,errorResponse} from '../../../lib/store';
export async function PUT(request:Request){
  try{
    await checkMutation(request);
    const user=await identity();
    const {key}=await request.json() as {model:string,key:string};
    await saveModel(user.userId,key);
    return Response.json({model:'deepseek'});
  }catch(error){return errorResponse(error);}
}

export async function POST(request:Request){
  try{
    await checkMutation(request);
    const user=await identity();
    const body=await request.json() as {key?:string};
    const key=body.key?.trim()||(await modelAccess(user.userId)).key;
    await requestAnswer(key,'deepseek-flash','你好，请只回复你好。',true);
    return Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
  }catch(e){return errorResponse(e instanceof ModelError?new AppError(e.message,502):e);}
}
