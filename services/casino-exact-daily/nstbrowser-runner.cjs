'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..'),base=path.join(root,'.local-tools/nstbrowser-background'),dailyBase=path.join(root,'.local-tools/casino-local-daily');
const {attach}=require('./nstbrowser-session.cjs'),ui=require('./nstbrowser-collectors.cjs'),rt=require('./nstbrowser-runtime.cjs');
const adapters={ganamos:require('./browser-bundle.cjs'),argenbet:require('./argenbet-browser-bundle.cjs')};
const {agents,closedDay,validDay}=require('./schedule.cjs');
const {environment,connect,makePlan,sameJobs,applyBundle}=require('../../scripts/casino-local-daily.cjs');
const {SyncRunStore}=require('./monitor.cjs'),{processImportedDay}=require('./imported-ledger.cjs');
const {refreshContacts}=require('./refresh-contacts.cjs'),{recomputePriorities}=require('./priorities.cjs');
const downloadsRoot='/Users/trabajo/Downloads/Datos de plataformas';
function fail(code){throw Object.assign(Error(code),{code});}
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
function candidates(platform){
 const out=[];for(const entry of fs.readdirSync(dailyBase,{withFileTypes:true})){
  if(!entry.isDirectory())continue;const dir=path.join(dailyBase,entry.name),file=path.join(dir,'manifest.json');
  if(!fs.existsSync(file))continue;
  try{const b=JSON.parse(fs.readFileSync(file));if((b.platform||'ganamos')!==platform)continue;adapters[platform].validateManifest(b);
   for(const f of b.files){if(digest(fs.readFileSync(path.join(dir,f.file)))!==f.sha256)fail('BROWSER_FILE_CHANGED');}
   out.push({b,dir});
  }catch{/* Keep incompatible or expired originals untouched. */}
 }return out.sort((a,b)=>b.b.createdAt.localeCompare(a.b.createdAt));
}
function prepare(platform,jobs,scope){
 const compatible=candidates(platform);
 if(scope==='daily')for(const item of compatible)if(item.b.scope===scope&&item.b.through===closedDay()&&sameJobs(jobs,item.b.jobs)){adapters[platform].inspect(item.b,item.dir);return {...item,compatible};}
 const b=adapters[platform].makeBundle(jobs,scope),dir=path.join(dailyBase,'background-'+platform+'-'+new Date().toISOString().replace(/[:.]/g,'-'));
 ui.save(path.join(dir,'manifest.json'),b);return {b,dir,compatible};
}
function reuse(platform,plan){
 const {b,dir,compatible}=plan,adapter=adapters[platform];
 for(const old of compatible){if(old.dir===dir)continue;
  for(const f of old.b.files){const source=path.join(old.dir,f.file);if(digest(fs.readFileSync(source))!==f.sha256)fail('BROWSER_FILE_CHANGED');
   if(platform==='ganamos'){
    if(!b.identities[f.agent]||!b.jobs.some(j=>j.agent===f.agent&&j.day===f.day)||b.files.some(x=>x.agent===f.agent&&x.day===f.day&&x.window===f.window&&x.page===f.page))continue;
    adapter.acceptPage(b,dir,{...f,source});
   }else{
    const pages=adapter.readHar(fs.readFileSync(source));
    if(pages.some(p=>!b.identities[p.agent]||!b.jobs.some(j=>j.agent===p.agent&&j.day===p.day)))continue;
    if(b.files.some(x=>x.sha256===f.sha256))continue;
    // Accept only windows still missing, retaining complete originals as-is.
    const missing=adapter.inspect(b,dir).missing;
    if(!pages.every(p=>missing.some(m=>m.agent===p.agent&&m.day===p.day&&m.window===p.window&&m.offset===p.offset)))continue;
    adapter.acceptHar(b,dir,source);
   }
   ui.save(path.join(dir,'manifest.json'),b);
  }
 }
}
async function recover(db,env,platform,state){
 const runIds=[...new Set(state.platforms[platform].agents.map(c=>c.last_run_id))].sort(),through=state.through;
 const result={platform,through,runIds,startedAt:new Date().toISOString(),financialWrites:false,status:'running'};
 const file=path.join(base,'recalculation-'+platform+'-'+Date.now()+'.json');ui.save(file,result);
 try{
  const before=(await db.query("SELECT clock_timestamp() checked_at,last_complete_run_id,is_running FROM system_jobs WHERE job_name='prioritization_recompute'")).rows[0];
  if(!before||before.is_running)fail('PRIORITIES_BUSY');
  result.contacts=await refreshContacts(db,through);result.contactsCommittedAt=new Date().toISOString();
  result.priorities=await recomputePriorities({apply:true,failedAgents:0,db,env});
  if(result.priorities.reason==='already_running')fail('PRIORITIES_BUSY');
  const after=(await db.query("SELECT j.last_complete_run_id,j.is_running,r.status,r.started_at,r.finished_at FROM system_jobs j JOIN recompute_runs r ON r.run_id=j.last_complete_run_id WHERE j.job_name='prioritization_recompute'")).rows[0];
  if(!after||after.is_running||after.status!=='success'||after.last_complete_run_id===before.last_complete_run_id||new Date(after.started_at)<new Date(result.contactsCommittedAt))fail('PRIORITIES_COMPLETION_UNVERIFIED');
  result.priorityRunId=after.last_complete_run_id;result.status='success';
 }catch(e){result.status='failed';result.code=ui.safeCode(e);throw e;}finally{result.finishedAt=new Date().toISOString();ui.save(file,result);}
 return result;
}
async function recognizeRecoveries(db,state){
 for(const platform of ['ganamos','argenbet']){
  const p=state.platforms[platform];if(!p.financiallyCurrent||p.recalculationsVerified)continue;
  const runIds=[...new Set(p.agents.map(c=>c.last_run_id))].sort();
  for(const file of fs.readdirSync(base).filter(f=>f.startsWith('recalculation-'+platform+'-')&&f.endsWith('.json'))){
   const r=JSON.parse(fs.readFileSync(path.join(base,file)));
   if(r.status!=='success'||r.through!==state.through||JSON.stringify(r.runIds)!==JSON.stringify(runIds)||r.contacts?.apply!==true||r.priorities?.rankingStatus!=='updated'||!r.priorityRunId)continue;
   const q=(await db.query('SELECT status,started_at,finished_at FROM recompute_runs WHERE run_id=$1',[r.priorityRunId])).rows[0];
   if(q?.status==='success'&&new Date(q.started_at)>=new Date(r.contactsCommittedAt)&&!state.priority?.is_running&&state.priority?.last_result?.rankingStatus==='updated')p.complete=p.recalculationsVerified=true;
  }
 }return state;
}
async function execute(config,{scheduled=false,platforms=['ganamos','argenbet'],verification=null}={}){
 // Never initialize credentials, DB connections or the browser outside schedule.
 if(scheduled&&!rt.midnight())return {status:'skipped',code:'OUTSIDE_MIDNIGHT',checkedAt:new Date().toISOString()};
 if(scheduled&&!config.enabled)return {status:'skipped',code:'BACKGROUND_NOT_ACTIVATED',checkedAt:new Date().toISOString()};
 if(!scheduled&&!verification)fail('EXPLICIT_VERIFICATION_REQUIRED');
 if(platforms.some(p=>!['ganamos','argenbet'].includes(p)))fail('PLATFORM_INVALID');
 if(verification?.requireLocked&&!rt.screenLocked())fail('LOCKED_SCREEN_TEST_REQUIRES_LOCK');
 rt.coordination(root);const lock=rt.acquireLocal(base),awake=rt.keepAwake(base,lock.owner);
 let db,session,env,tick,cancelled=false,awakeStarted=false,lastDay=null,lastDayAt=0;
 const result={owner:lock.owner,pid:process.pid,startedAt:new Date().toISOString(),through:closedDay(),mode:verification?'verification':'daily',fingerprint:rt.fingerprint(),screenLockedBefore:rt.screenLocked(),status:'running',financialWrites:false,platforms:{},downloads:[]};
 const coordFile=path.join(dailyBase,'recovery-active.json');
 const previous=fs.existsSync(coordFile)?JSON.parse(fs.readFileSync(coordFile)):{};
 const coord={...previous,owner:lock.owner,pid:process.pid,status:'running',mode:'nstbrowser-background',startedAt:result.startedAt,heartbeatAt:result.startedAt};
 const onSignal=()=>{cancelled=true;};process.on('SIGTERM',onSignal);process.on('SIGINT',onSignal);
 function check(){const current=JSON.parse(fs.readFileSync(coordFile));if(cancelled||current.owner!==lock.owner||current.status==='cancelled'||current.stopRequested)fail('STOPPED_BY_OWNER');}
 function record(){coord.heartbeatAt=new Date().toISOString();const current=JSON.parse(fs.readFileSync(coordFile));if(current.owner===lock.owner&&current.status==='running')ui.save(coordFile,coord);ui.save(path.join(base,'latest-run.json'),result);}
 ui.save(coordFile,coord);tick=setInterval(record,30000);tick.unref();
 try{
  env=environment();db=await connect(env);const store=new SyncRunStore(db,{instanceId:'mac-nstbrowser:'+process.pid});
  result.before=await recognizeRecoveries(db,await rt.coverage(db,undefined,{respectDeferrals:!verification}));
  if(result.before.active.length||result.before.priority?.is_running)fail('WRITER_BUSY');
  const pending=platforms.filter(p=>verification||!result.before.platforms[p].complete);
  if(!pending.length){result.status=result.before.deferredAgents.length?'already_complete_with_deferred':'already_complete';return result;}
  for(const platform of pending){
   check();await rt.writerLocks(db,platform);
   if(!verification&&result.before.platforms[platform].financiallyCurrent){if(!awakeStarted){await awake.start();awakeStarted=true;}result.platforms[platform]={recovery:await recover(db,env,platform,result.before)};continue;}
   const jobs=verification?agents[platform].filter(a=>!verification.agent||a===verification.agent).map(agent=>({agent,day:verification.day})):await makePlan(db,store,result.through,platform);
   if(!jobs.length||verification&&(!validDay(verification.day)||jobs.some(j=>!result.before.cursors.some(c=>c.platform===platform&&c.agente===j.agent&&c.covered_through>=j.day))))fail('VERIFICATION_REQUIRES_COVERED_DAY');
   if(!session){session=await attach({...config,startExisting:true,shouldStop:()=>{try{check();return false;}catch{return true;}}});if(!awakeStarted){await awake.start();awakeStarted=true;}result.profile=session.profile;}
   const plan=prepare(platform,jobs,verification?'verification':'daily'),{b,dir}=plan,adapter=adapters[platform];result.platforms[platform]={manifest:dir,status:'collecting'};
   const page=await session.page(platform),reportPage=platform==='ganamos'?await session.page(platform):null;
   try{
    for(const agent of [...new Set(jobs.map(j=>j.agent))]){
     result.platforms[platform].currentAgent=agent;check();
     if(platform==='ganamos')b.identities[agent]=await ui.ganamosIdentity(page,agent);
     else{
      await page.goto(ui.panelUrl(agent,jobs.find(j=>j.agent===agent).day,'full'),{waitUntil:'domcontentloaded',timeout:45000});await ui.poll(page,()=>!!document.querySelector('#dateFrom'));await ui.checkPage(page);b.identities[agent]=await ui.argenIdentity(page,agent);
     }
     ui.save(path.join(dir,'manifest.json'),b);reuse(platform,plan);
     for(const job of jobs.filter(j=>j.agent===agent).sort((a,b)=>a.day.localeCompare(b.day))){
      for(const window of ['full','firstHalf','secondHalf']){
       check();const missing=adapter.inspect(b,dir).missing.filter(m=>m.agent===agent&&m.day===job.day&&m.window===window);if(!missing.length)continue;
       if(lastDay!==null&&lastDay!==job.day)await ui.sleep(Math.max(0,lastDayAt+60000-Date.now()));lastDay=job.day;lastDayAt=Date.now();
       const options={page,reportPage,b,dir,job,window,downloadsRoot,checkContinue:check,onProgress:p=>{lastDayAt=Date.now();result.downloads.push(p);record();check();}};
       if(platform==='ganamos')await ui.collectGanamosWindow(options);else await ui.collectArgenWindow(options);
      }
     }
    }
    const payloads=await adapter.validateBundle(b,dir),previews=[];
    for(const p of payloads)previews.push({agent:p.agent,day:p.day,...await processImportedDay(db,p,false)});
    ui.save(path.join(dir,'preview-result.json'),{at:new Date().toISOString(),bundleId:b.id,scope:b.scope,results:previews});
    check();if(!verification){result.financialWrites=true;const applied=await applyBundle(db,store,b,payloads,env);ui.save(path.join(dir,'apply-result.json'),{at:new Date().toISOString(),bundleId:b.id,...applied});result.platforms[platform].apply=applied;}
    result.platforms[platform].status=verification?'verified':'published';result.platforms[platform].preview=previews;result.platforms[platform].partitionVerified=true;
   }catch(e){try{check();}catch(stop){e=stop;}result.platforms[platform].status='blocked';result.platforms[platform].code=ui.safeCode(e);result.platforms[platform].diagnosticStack=e.stack?.split('\n').slice(1,4);if(result.platforms[platform].code==='STOPPED_BY_OWNER')throw e;}
   finally{await session.closePage(page).catch(()=>{});if(reportPage)await session.closePage(reportPage).catch(()=>{});}
  }
  result.after=await recognizeRecoveries(db,await rt.coverage(db,undefined,{respectDeferrals:!verification}));
  result.status=Object.values(result.platforms).some(p=>p.status==='blocked')?'blocked':verification?'verified':Object.values(result.after.platforms).every(p=>p.complete)?(result.after.deferredAgents.length?'complete_with_deferred':'complete'):'incomplete';return result;
 }catch(e){result.status='blocked';result.code=ui.safeCode(e);return result;}
 finally{
  clearInterval(tick);await session?.disconnect().catch(()=>{});await awake.stop();await db?.end().catch(()=>{});if(env)for(const key of Object.keys(env))env[key]='';
  process.off('SIGTERM',onSignal);process.off('SIGINT',onSignal);result.finishedAt=new Date().toISOString();result.keepAwakeReleased=true;result.screenLockedAfter=rt.screenLocked();
  result.lockedScreenTestVerified=result.mode==='verification'&&result.status==='verified'&&result.screenLockedBefore&&result.screenLockedAfter&&result.downloads.length>0;
  if(result.status==='verified'&&result.fingerprint!==rt.fingerprint()){result.status='blocked';result.code='BUILD_CHANGED_DURING_VERIFICATION';result.lockedScreenTestVerified=false;}
  if(verification?.requireLocked&&result.status==='verified'&&!result.lockedScreenTestVerified){result.status='blocked';result.code='LOCKED_SCREEN_TEST_INCOMPLETE';}
  const current=JSON.parse(fs.readFileSync(coordFile));if(current.owner===lock.owner){current.status=result.status;current.finishedAt=result.finishedAt;current.heartbeatAt=result.finishedAt;current.keepAwake={active:false,permanentSettingsChanged:false};ui.save(coordFile,current);}
  const availabilityFile=path.join(dailyBase,'source-availability.json'),availability=fs.existsSync(availabilityFile)?JSON.parse(fs.readFileSync(availabilityFile)):{};
  availability.background={checkedAt:result.finishedAt,mode:result.mode,screenLocked:result.screenLockedAfter,status:result.status,code:result.code||null,platforms:Object.fromEntries(platforms.map(platform=>[platform,{checkedAt:result.finishedAt,platform,agent:result.platforms[platform]?.currentAgent||null,status:result.platforms[platform]?.status||result.status,code:result.platforms[platform]?.code||result.code||null,description:result.mode==='verification'?'Prueba de descarga y conciliación; sin publicación financiera.':'Ejecución programada de medianoche.',coveredThrough:result.after?.platforms[platform]?.agents.map(a=>({agent:a.agente,through:a.covered_through}))||result.before?.platforms[platform]?.agents.map(a=>({agent:a.agente,through:a.covered_through}))||[]}]))};ui.save(availabilityFile,availability);
  ui.save(path.join(base,'latest-run.json'),result);ui.save(path.join(base,'run-'+result.startedAt.replace(/[:.]/g,'-')+'.json'),result);lock.release();
 }
}
module.exports={execute,prepare,reuse,recognizeRecoveries,recover};
