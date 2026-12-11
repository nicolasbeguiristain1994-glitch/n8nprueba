'use strict';
const {agents}=require('./schedule.cjs');
const {prepareSegmentation,applySegmentation}=require('./contact-segmentation.cjs');
function stalePlatforms(rows,until){return Object.entries(agents).filter(([platform,names])=>names.some(agent=>!rows.some(r=>r.platform===platform&&r.agente===agent&&r.covered_through>=until))).map(([p])=>p);}
async function refreshContacts(c,until,apply=true){
 await c.query("BEGIN;SET LOCAL TIME ZONE 'America/Argentina/Buenos_Aires';SET LOCAL statement_timeout='300s';SET LOCAL lock_timeout='5s';");
 try{
  if(!(await c.query("SELECT pg_try_advisory_xact_lock(hashtext('casino-segmentation')) locked")).rows[0].locked)throw Error('SEGMENTATION_BUSY');
  const cursors=(await c.query('SELECT platform,agente,covered_through::text FROM casino_sync_cursors')).rows;
  const preserved=stalePlatforms(cursors,until);
  const summary=await prepareSegmentation(c);
  if(apply)await applySegmentation(c,{updatePlayers:true,preserveActivityPlatforms:preserved});
  await c.query(apply?'COMMIT':'ROLLBACK');return {apply,preserved,...summary};
 }catch(e){await c.query('ROLLBACK');throw e;}
}
module.exports={stalePlatforms,refreshContacts};
