import {saveModel} from '../../../lib/model-store';
import {identity,checkMutation,errorResponse} from '../../../lib/store';
export async function PUT(request:Request){
  try{
    await checkMutation(request);
    const user=await identity();
    const {model,key}=await request.json() as {model:string,key:string};
    await saveModel(user.userId,model,key);
    return Response.json({model});
  }catch(error){return errorResponse(error);}
}
