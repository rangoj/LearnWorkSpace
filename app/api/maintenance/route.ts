import {database,errorResponse,checkMutation} from '../../../lib/store';
import {reminderSummary,reminderId} from '../../../lib/reminders';

// A clock tick has no user-selected inputs. Only the signed-in workspace API
// returns the resulting notifications. Coalesce ticks into hourly batches.
export async function POST(request:Request){
  try{
    await checkMutation(request);
    const now=Date.now();
    const local=new Date(now+8*3600000);
    const slot=local.toISOString().slice(0,13);
    const date=slot.slice(0,10);
    const hour=local.getUTCHours();
    const done=()=>Response.json({ok:true},{headers:{'Cache-Control':'no-store'}});
    if(hour<8||hour>=22)return done();
    const db=database();
    await db.prepare('CREATE TABLE IF NOT EXISTS reminder_ticks(slot TEXT PRIMARY KEY, started INTEGER NOT NULL)').run();
    const claim=await db.prepare('INSERT INTO reminder_ticks VALUES(?,?) ON CONFLICT(slot) DO UPDATE SET started=excluded.started WHERE started>0 AND started<?').bind(slot,now,now-300000).run();
    if(!claim.meta.changes)return done();
    try{
      const {results}=await db.prepare('SELECT owner,payload FROM workspaces').all<{owner:string,payload:string}>();
      for(const row of results){
        const state=JSON.parse(row.payload);
        if(hour<state.settings.dailyHour)continue;
        const body=reminderSummary(state,now);
        if(body)await db.prepare('INSERT OR IGNORE INTO notifications(id,owner,date,body,status,created_at) VALUES(?,?,?,?,?,?)').bind(reminderId(row.owner,date),row.owner,date,body,'后台已生成',new Date(now).toISOString()).run();
      }
      await db.prepare('UPDATE reminder_ticks SET started=0 WHERE slot=? AND started=?').bind(slot,now).run();
      return done();
    }catch{
      await db.prepare('DELETE FROM reminder_ticks WHERE slot=? AND started=?').bind(slot,now).run();
      return Response.json({error:'提醒生成失败'},{status:503});
    }
  }catch(e){return errorResponse(e);}
}
