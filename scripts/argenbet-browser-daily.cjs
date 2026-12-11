'use strict';
// Download-free CLI. Provider data comes only from sanitized Nstchrome exports.
const fs=require('node:fs'),path=require('node:path');
const worker=path.resolve(__dirname,'../services/casino-exact-daily');
const bundle=require(path.join(worker,'argenbet-browser-bundle.cjs'));
const {agentIds}=require(path.join(worker,'paginated.cjs'));
const {closedDay}=require(path.join(worker,'schedule.cjs'));
const {SyncRunStore}=require(path.join(worker,'monitor.cjs'));
const {processImportedDay}=require(path.join(worker,'imported-ledger.cjs'));
const {safeCode}=require(path.join(worker,'daily.cjs'));
const {applyBundle,environment,connect,makePlan}=require('./casino-local-daily.cjs');
const emit=x=>console.log(JSON.stringify({at:new Date().toISOString(),...x}));
function save(file,value){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2),{mode:0o600});fs.renameSync(tmp,file);}
async function main(){
 const [cmd,arg,...rest]=process.argv.slice(2);let db;
 if(!arg)throw Error('BUNDLE_PATH_REQUIRED');const dir=path.resolve(arg),file=path.join(dir,'manifest.json');
 try{
  if(['identity','accept','inspect','validate'].includes(cmd)){
   const b=JSON.parse(fs.readFileSync(file));bundle.validateManifest(b);
   if(cmd==='identity'){
    const [agent,agentId,username]=rest;
    if(rest.length!==3||!b.jobs.some(j=>j.agent===agent)||agentIds.argenbet[agent]!==agentId||username!==agent)throw Error('BROWSER_IDENTITY_MISMATCH');
    b.identities[agent]={agentId,username,observedAt:new Date().toISOString()};save(file,b);emit({event:'identity_recorded',agent});
   }
   if(cmd==='accept'){if(rest.length!==1)throw Error('SOURCE_PATH_REQUIRED');const report=bundle.acceptHar(b,dir,rest[0]);save(file,b);emit({event:'har_validated',...report});}
   if(cmd==='inspect')emit({event:'downloads',...bundle.inspect(b,dir)});
   if(cmd==='validate'){const p=await bundle.validateBundle(b,dir);emit({event:'bundle_valid',jobs:p.length,sourceRows:p.reduce((n,p)=>n+p.sourceIds.length,0),partitionVerified:true});}
   return;
  }
  if(!['plan','preview','apply'].includes(cmd))throw Error('COMMAND_INVALID');
  // Complete offline validation before opening a production connection.
  let b,payloads;if(cmd!=='plan'){b=JSON.parse(fs.readFileSync(file));payloads=await bundle.validateBundle(b,dir);}
  const env=environment();db=await connect(env);const store=new SyncRunStore(db,{instanceId:'mac-argenbet-browser:'+process.pid});
  if(cmd==='plan'){
   if(fs.existsSync(file))throw Error('BUNDLE_ALREADY_EXISTS');if(rest.length&&rest.length!==2)throw Error('SCOPE_INVALID');
   const scope=rest.length?'verification':'daily',jobs=scope==='daily'?await makePlan(db,store,closedDay(),'argenbet'):[{agent:rest[0],day:rest[1]}];
   b=bundle.makeBundle(jobs,scope);fs.mkdirSync(dir,{recursive:true,mode:0o700});save(file,b);emit({event:'plan_created',directory:dir,...bundle.inspect(b,dir)});return;
  }
  let report;if(cmd==='preview'){const results=[];for(const p of payloads)results.push({agent:p.agent,day:p.day,...await processImportedDay(db,p,false)});report={scope:b.scope,results};}
  else report=await applyBundle(db,store,b,payloads,env);
  const result={at:new Date().toISOString(),event:cmd+'_complete',platform:'argenbet',bundleId:b.id,...report};save(path.join(dir,cmd+'-result.json'),result);emit(result);
 }finally{if(db)await db.end();}
}
if(require.main===module){const timer=setTimeout(()=>{emit({event:'local_failed',code:'JOB_DEADLINE'});process.exit(1);},35*60000);timer.unref();main().catch(e=>{emit({event:'local_failed',code:safeCode(e)});process.exitCode=1;}).finally(()=>clearTimeout(timer));}
module.exports={main};
