'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn,execFileSync}=require('node:child_process');
const {randomUUID,createHash}=require('node:crypto');
const {agents,closedDay}=require('./schedule.cjs');
const {activeAgents,readPolicy}=require('./local-scope.cjs');
const {save}=require('./nstbrowser-collectors.cjs');
const fail=code=>{throw Object.assign(Error(code),{code});};
function localDate(now=new Date()){return new Date(now.getTime()-10800000).toISOString().slice(0,10);}
function midnight(now=new Date()){const local=new Date(now.getTime()-10800000);return local.getUTCHours()===0&&local.getUTCMinutes()===0;}
function screenLocked(){
 const raw=execFileSync('/usr/sbin/ioreg',['-a','-n','Root','-d','1'],{timeout:10000,maxBuffer:16*1024*1024});
 return /<key>IOConsoleLocked<\/key>\s*<true\s*\/>/.test(raw.toString());
}
function coordination(root,now=new Date()){
 const file=path.join(root,'.local-tools/casino-local-daily/recovery-active.json');if(!fs.existsSync(file))return;
 const r=JSON.parse(fs.readFileSync(file)),age=now-Date.parse(r.heartbeatAt);
 if(r.status==='running'&&Number.isFinite(age)&&age<1800000)fail('MANUAL_RECOVERY_ACTIVE');
}
function acquireLocal(base){
 fs.mkdirSync(base,{recursive:true,mode:0o700});const dir=path.join(base,'run.lock'),owner=randomUUID();
 try{fs.mkdirSync(dir,{mode:0o700});}catch(e){
  if(e.code!=='EEXIST')throw e;
  let existing;try{existing=JSON.parse(fs.readFileSync(path.join(dir,'owner.json')));}catch{fail('BACKGROUND_LOCK_UNREADABLE');}
  if(!Number.isInteger(existing.pid)||existing.pid<1)fail('BACKGROUND_LOCK_INVALID');
  try{process.kill(existing.pid,0);fail('BACKGROUND_ALREADY_RUNNING');}catch(e){if(e.code!=='ESRCH')throw e;}
  fs.renameSync(dir,dir+'.expired-'+Date.now());fs.mkdirSync(dir,{mode:0o700});
 }
 save(path.join(dir,'owner.json'),{owner,pid:process.pid,startedAt:new Date().toISOString()});
 return {owner,release(){const current=JSON.parse(fs.readFileSync(path.join(dir,'owner.json')));if(current.owner!==owner)fail('BACKGROUND_LOCK_OWNER_CHANGED');fs.unlinkSync(path.join(dir,'owner.json'));fs.rmdirSync(dir);}};
}
function keepAwake(base,owner){
 let child=null,record=null,timer=null,stopping=false;
 async function start(){
  const startedAt=new Date();child=spawn('/usr/bin/caffeinate',['-i','-t','3600'],{stdio:'ignore'});
  record={owner,pid:child.pid,active:true,startedAt:startedAt.toISOString(),expiresAt:new Date(+startedAt+3600000).toISOString(),permanentSettingsChanged:false};save(path.join(base,'keep-awake.json'),record);
  timer=setTimeout(async()=>{await release();if(!stopping)await start();},55*60000);timer.unref();
 }
 async function release(){clearTimeout(timer);if(child&&child.exitCode===null&&child.signalCode===null){const p=child;await new Promise((resolve,reject)=>{p.once('exit',resolve);p.once('error',reject);p.kill('SIGTERM');});}if(record){record.active=false;record.releasedAt=new Date().toISOString();record.exitVerified=true;save(path.join(base,'keep-awake.json'),record);}child=null;}
 return {start,async stop(){stopping=true;await release();}};
}
async function writerLocks(db,platform){
 for(const sql of ["SELECT pg_try_advisory_lock(7125,hashtext('casino_sync:daily_worker')) locked","SELECT pg_try_advisory_lock(hashtext('casino-excel-import')) locked","SELECT pg_try_advisory_lock(7125,hashtext('casino_sync:"+platform+"')) locked"]){if(!(await db.query(sql)).rows[0].locked)fail('WRITER_BUSY');}
}
async function coverage(db,through=closedDay(),{respectDeferrals=false,policy=readPolicy()}={}){
 const cursors=(await db.query("SELECT c.platform,c.agente,c.covered_from::text,c.covered_through::text,c.last_run_id,r.status,r.segmentation_status,r.finished_at,r.segmentation_finished_at FROM casino_sync_cursors c LEFT JOIN casino_sync_runs r ON r.run_id=c.last_run_id WHERE c.platform IN ('ganamos','argenbet') ORDER BY c.platform,c.agente")).rows;
 const active=(await db.query("SELECT run_id,platform,status,segmentation_status FROM casino_sync_runs WHERE platform IN ('ganamos','argenbet') AND (status='running' OR segmentation_status='running') AND heartbeat_at>now()-interval '45 minutes'")).rows;
 const priority=(await db.query("SELECT j.is_running,j.last_complete_run_id,j.last_result,r.status,r.started_at,r.finished_at FROM system_jobs j LEFT JOIN recompute_runs r ON r.run_id=j.last_complete_run_id WHERE j.job_name='prioritization_recompute'")).rows[0];
 const platforms={};for(const platform of ['ganamos','argenbet']){
  const names=respectDeferrals?activeAgents(platform,policy):agents[platform];
  const rows=names.map(agent=>cursors.find(c=>c.platform===platform&&c.agente===agent));
  const financiallyCurrent=rows.every(c=>c&&c.covered_through>=through&&c.status==='success');
  const recalculationsVerified=rows.every(c=>c?.segmentation_status==='success')&&priority?.status==='success'&&!priority.is_running&&priority.last_result?.rankingStatus==='updated'&&rows.every(c=>c?.finished_at&&c?.segmentation_finished_at&&priority.finished_at&&new Date(priority.finished_at)>=new Date(c.finished_at));
  platforms[platform]={financiallyCurrent,recalculationsVerified,complete:financiallyCurrent&&recalculationsVerified,agents:rows.filter(Boolean)};
 }
 return {checkedAt:new Date().toISOString(),through,cursors,active,priority,platforms,scope:respectDeferrals?'authorized_active_agents':'all_agents',deferredAgents:policy.deferred.map(d=>({...d,cursor:cursors.find(c=>c.platform===d.platform&&c.agente===d.agent)||null}))};
}
function fingerprint(){
 const files=['local-scope.cjs','../../scripts/casino-local-daily.cjs','nstbrowser-session.cjs','nstbrowser-evidence.cjs','nstbrowser-collectors.cjs','nstbrowser-argen-resume.cjs','nstbrowser-runtime.cjs','nstbrowser-runner.cjs','nstbrowser-credentials.cjs'];
 const hash=createHash('sha256');for(const file of files)hash.update(file).update(fs.readFileSync(path.join(__dirname,file)));return hash.digest('hex');
}
module.exports={fingerprint,localDate,midnight,screenLocked,coordination,acquireLocal,keepAwake,writerLocks,coverage};
