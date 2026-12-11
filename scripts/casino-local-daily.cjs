'use strict';
// Local-only entry point. Credentials remain in memory; output is aggregated.
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process'),{randomUUID}=require('node:crypto');
const root=path.resolve(__dirname,'..'),worker=path.join(root,'services/casino-exact-daily');
const {Client}=require(path.join(worker,'node_modules/pg'));
const bundle=require(path.join(worker,'browser-bundle.cjs'));
const {SyncRunStore}=require(path.join(worker,'monitor.cjs'));
const {agents,planForAgent,enrollmentStart,closedDay}=require(path.join(worker,'schedule.cjs'));
const {activeAgents,assertDailyScope,priorityAgents,continuationAgents}=require(path.join(worker,'local-scope.cjs'));
const {processImportedDay}=require(path.join(worker,'imported-ledger.cjs'));
const {refreshContacts}=require(path.join(worker,'refresh-contacts.cjs'));
const {recomputePriorities}=require(path.join(worker,'priorities.cjs'));
const {safeCode}=require(path.join(worker,'daily.cjs'));
const {cli,context}=require('./lib/railway-context.cjs');
const emit=x=>console.log(JSON.stringify({at:new Date().toISOString(),...x}));
function save(file,data){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(tmp,file);}
function environment(){
 const ctx=context.map(x=>x==='5ed7c2b8-9348-4269-b291-4043a0dce5b4'?'56151abf-b88c-42bd-9a50-c9e63e077eb4':x);
 let bytes;try{bytes=execFileSync(cli,['variable','list',...ctx,'--json'],{stdio:['ignore','pipe','pipe'],timeout:45000});return JSON.parse(bytes.toString());}catch{throw Error('RAILWAY_CREDENTIALS_UNAVAILABLE');}finally{bytes?.fill(0);}
}
async function connect(env){
 const u=new URL(env.DATABASE_URL);if(u.hostname!=='aws-1-us-east-2.pooler.supabase.com'||u.pathname!=='/postgres')throw Error('DESTINATION_INVALID');u.port='5432';
 if(!['true','1'].includes(env.CASINO_SYNC_PAUSED))throw Error('LEGACY_PIPELINE_MUST_STAY_PAUSED');
 const db=new Client({connectionString:u.toString(),connectionTimeoutMillis:15000,statement_timeout:120000,application_name:'casino-local-browser-daily'});
 db.on('error',()=>{});await db.connect();return db;
}
async function makePlan(db,store,until,platform='ganamos'){if(!['ganamos','argenbet'].includes(platform))throw Error('PLATFORM_INVALID');const jobs=[];for(const agent of activeAgents(platform)){const r=planForAgent(platform,agent,await store.getCursor(platform,agent),until);for(const day of r.days)jobs.push({agent,day});}return jobs;}
function sameJobs(a,b){const keys=x=>x.map(j=>j.agent+'/'+j.day).sort().join(',');return keys(a)===keys(b);}
async function applyBundle(db,store,b,payloads,env,{priorityAuthorizationFile=null,continuationAuthorizationFile=null}={}){
 const platform=b.platform||'ganamos';
 const priorityReceipt=priorityAuthorizationFile?JSON.parse(fs.readFileSync(priorityAuthorizationFile)):null;
 if(priorityAuthorizationFile&&continuationAuthorizationFile)throw Error('AUTHORIZATION_CONFLICT');
 const continuationReceipt=continuationAuthorizationFile?JSON.parse(fs.readFileSync(continuationAuthorizationFile)):null;
 const targetAgents=priorityReceipt?priorityAgents(b,priorityReceipt):continuationReceipt?continuationAgents(b,continuationReceipt):activeAgents(platform);
 if(!['ganamos','argenbet'].includes(platform)||!['daily','verification'].includes(b.scope))throw Error('BROWSER_SCOPE_INVALID');
 if(!sameJobs(b.jobs,payloads)||payloads.some(p=>p.platform!==platform||!agents[platform].includes(p.agent)))throw Error('BROWSER_PAYLOAD_SCOPE_MISMATCH');
 for(const sql of ["SELECT pg_try_advisory_lock(7125,hashtext('casino_sync:daily_worker')) locked","SELECT pg_try_advisory_lock(hashtext('casino-excel-import')) locked",`SELECT pg_try_advisory_lock(7125,hashtext('casino_sync:${platform}')) locked`]){if(!(await db.query(sql)).rows[0].locked)throw Error('WRITER_BUSY');}
 if(b.through!==closedDay())throw Error('BROWSER_PLAN_OUTDATED');
 if(b.scope==='daily'&&!priorityReceipt&&!continuationReceipt)assertDailyScope(b.jobs,platform);
 if(b.scope==='daily'&&!sameJobs(b.jobs,(await makePlan(db,store,b.through,platform)).filter(j=>targetAgents.includes(j.agent))))throw Error('BROWSER_PLAN_CHANGED');
 // Check every row and every cursor before committing the first financial day.
 const cursors=new Map();for(const p of payloads){const old=cursors.has(p.agent)?cursors.get(p.agent):await store.getCursor(platform,p.agent);if(b.scope==='verification'&&(!old||p.day>old.coveredThrough))throw Error('VERIFICATION_REQUIRES_COVERED_DAY');cursors.set(p.agent,bundle.nextCoverage(old,p.day,enrollmentStart(platform,p.agent)));await processImportedDay(db,p,false);}
 const runId=randomUUID(),names=[...new Set(payloads.map(p=>p.agent))],counters={agentsTotal:names.length,agentsOk:0,agentsFailed:0,rangesOk:0,rangesFailed:0,txFetched:0,txInserted:0};
 if(priorityReceipt){priorityAgents(b,JSON.parse(fs.readFileSync(priorityAuthorizationFile)));save(priorityAuthorizationFile,{...priorityReceipt,consumedRunId:runId,consumedAt:new Date().toISOString()});}
 if(continuationReceipt){continuationAgents(b,JSON.parse(fs.readFileSync(continuationAuthorizationFile)));save(continuationAuthorizationFile,{...continuationReceipt,consumedRunId:runId,consumedAt:new Date().toISOString()});}
 await store.closeInterruptedRuns(platform,runId,45);
 await store.startRun({runId,platform:platform,mode:b.scope==='daily'?'auto':'range',triggeredBy:'cli',requestedDesde:payloads.map(p=>p.day).sort()[0],requestedHasta:b.through,requestedAgents:names});
 try{
  for(const agent of names){
   for(const p of payloads.filter(p=>p.agent===agent).sort((a,c)=>a.day.localeCompare(c.day))){
    const r=await processImportedDay(db,p,true);await db.query('BEGIN');
    try{const old=await store.getCursor(platform,agent,db,{forUpdate:true}),next=bundle.nextCoverage(old,p.day,enrollmentStart(platform,p.agent));
     await store.saveCursor(db,platform,agent,next,runId);
     await store.recordRange(db,{runId,platform:platform,agente:agent,desde:p.day,hasta:p.day,status:'success',coverage:'complete',cursorMoved:!old||p.day>old.coveredThrough,fetchStartedAt:p.fetchedAt,txFetched:p.sourceIds.length,txNormalized:p.rows.length,txInserted:r.inserted,txExcluded:p.excludedIds.length});await db.query('COMMIT');
    }catch(e){await db.query('ROLLBACK');throw e;}
    counters.rangesOk++;counters.txFetched+=r.sourceRows;counters.txInserted+=r.inserted;await store.heartbeat(runId);
   }counters.agentsOk++;
  }
  if(b.scope==='daily')for(const agent of targetAgents){const cursor=await store.getCursor(platform,agent);if(!cursor||cursor.coveredThrough<b.through)throw Error('BACKLOG_REMAINS');}
  await store.finishRun(runId,{status:'success',counters,segmentationStatus:'not_requested'});
 }catch(e){counters.agentsFailed=names.length-counters.agentsOk;counters.rangesFailed++;await store.finishRun(runId,{status:counters.agentsOk?'partial':'failed',counters,errorCode:safeCode(e)});throw e;}
 let contacts=null,priorities=null;
 if(b.scope==='daily'){
  await store.setSegmentationStatus(runId,'running');
  try{contacts=await refreshContacts(db,b.through);priorities=await recomputePriorities({apply:true,failedAgents:0,env,db});if(priorities.reason==='already_running')throw Error('PRIORITIES_BUSY');await store.setSegmentationStatus(runId,'success');}catch(e){await store.setSegmentationStatus(runId,'failed');throw e;}
 }
 return {runId,scope:b.scope,...counters,contacts,priorities};
}
async function main(){
 const [cmd,arg,...rest]=process.argv.slice(2),offline=['identity','accept','inspect','validate'];let db;
 const dir=arg?path.resolve(arg):null,file=dir?path.join(dir,'manifest.json'):null;
 try{
  if(offline.includes(cmd)){
   const b=JSON.parse(fs.readFileSync(file));bundle.validateManifest(b);
   if(cmd==='identity'){const [agent,agentId]=rest;if(!b.jobs.some(j=>j.agent===agent)||require(path.join(worker,'paginated.cjs')).agentIds.ganamos[agent]!==agentId)throw Error('BROWSER_IDENTITY_MISMATCH');b.identities[agent]={agentId,observedAt:new Date().toISOString()};save(file,b);emit({event:'identity_recorded',agent});}
   if(cmd==='accept'){const [agent,day,window,page,source]=rest;const result=bundle.acceptPage(b,dir,{agent,day,window,page:Number(page),source});save(file,b);emit({event:'page_validated',agent,day,window,page:Number(page),...result});}
   if(cmd==='inspect')emit({event:'downloads',...bundle.inspect(b,dir)});
   if(cmd==='validate'){const payloads=await bundle.validateBundle(b,dir);emit({event:'bundle_valid',jobs:payloads.length,sourceRows:payloads.reduce((n,p)=>n+p.sourceIds.length,0),partitionVerified:true});}
   return;
  }
  if(!['plan','preview','apply','status'].includes(cmd))throw Error('COMMAND_INVALID');
  const env=environment();db=await connect(env);const store=new SyncRunStore(db,{instanceId:'mac-browser:'+process.pid});
  if(cmd==='status'){
   const cursors=(await db.query("SELECT platform,agente,covered_from::text,covered_through::text FROM casino_sync_cursors WHERE platform IN('ganamos','argenbet') ORDER BY platform,agente")).rows;
   const runs=(await db.query("SELECT platform,run_id,status,started_at,finished_at,agents_ok,agents_failed,tx_inserted,error_code,segmentation_status FROM casino_sync_runs WHERE platform IN('ganamos','argenbet') ORDER BY started_at DESC LIMIT 8")).rows;
   emit({event:'status',through:closedDay(),allCurrent:Object.entries(agents).filter(([p])=>['ganamos','argenbet'].includes(p)).every(([p,names])=>names.every(a=>cursors.some(c=>c.platform===p&&c.agente===a&&c.covered_through>=closedDay()))),cursors,runs});return;
  }
  if(cmd==='plan'){
   if(!dir||fs.existsSync(file))throw Error('BUNDLE_ALREADY_EXISTS_OR_PATH_MISSING');const scope=rest.length?'verification':'daily';
   if(rest.length&&rest.length!==2)throw Error('SCOPE_INVALID');const jobs=scope==='daily'?await makePlan(db,store,closedDay()):[{agent:rest[0],day:rest[1]}];
   const b=bundle.makeBundle(jobs,scope);fs.mkdirSync(dir,{recursive:true,mode:0o700});save(file,b);emit({event:'plan_created',directory:dir,...bundle.inspect(b,dir)});return;
  }
  const b=JSON.parse(fs.readFileSync(file)),payloads=await bundle.validateBundle(b,dir);let report;
  if(cmd==='preview'){const results=[];for(const p of payloads)results.push({agent:p.agent,day:p.day,...await processImportedDay(db,p,false)});report={scope:b.scope,results};}
  else report=await applyBundle(db,store,b,payloads,env);
  const result={event:cmd+'_complete',at:new Date().toISOString(),bundleId:b.id,...report};save(path.join(dir,cmd+'-result.json'),result);emit(result);
 }finally{if(db)await db.end();}
}
if(require.main===module){const deadline=setTimeout(()=>{emit({event:'local_failed',code:'JOB_DEADLINE'});process.exit(1)},35*60000);deadline.unref();main().catch(e=>{emit({event:'local_failed',code:safeCode(e)});process.exitCode=1}).finally(()=>clearTimeout(deadline));}
module.exports={applyBundle,sameJobs,environment,connect,makePlan};
