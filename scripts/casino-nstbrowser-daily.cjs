'use strict';
// Setup/diagnostic entry point. Production scheduling remains disabled until a
// real provider dry run and locked-screen test have both been reviewed.
const fs=require('node:fs'),path=require('node:path');
const {attach}=require('../services/casino-exact-daily/nstbrowser-session.cjs');
const root=path.resolve(__dirname,'..'),base=path.join(root,'.local-tools/nstbrowser-background');
function save(file,value){fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{mode:0o600});fs.renameSync(tmp,file);}
async function doctor(config){
  let session;const result={checkedAt:new Date().toISOString(),providerQueries:false,productionWrites:false};
  try{
    session=await attach(config);result.profile=session.profile;
    // Only attach and disconnect. The diagnostic does not read existing tabs.
    result.status='connected';
  }catch(e){result.status='blocked';result.code=/^[A-Z0-9_]+$/.test(e.code||'')?e.code:'NST_DIAGNOSTIC_FAILED';}
  finally{if(session)await session.disconnect();}
  save(path.join(base,'doctor-result.json'),result);console.log(JSON.stringify(result));
  return result;
}
async function main(){
  const cmd=process.argv[2]||'doctor';const config=JSON.parse(fs.readFileSync(path.join(base,'config.json')));
  if(cmd==='doctor'){const r=await doctor(config);if(r.status!=='connected')process.exitCode=2;return;}
  if(['run','verify','verify-locked'].includes(cmd)){
    const {execute}=require('../services/casino-exact-daily/nstbrowser-runner.cjs');
    let options;
    if(cmd==='run'){if(process.argv.length!==3)throw Error('COMMAND_INVALID');options={scheduled:true};}
    else{const [platform,agent,day]=process.argv.slice(3);if(process.argv.length!==6||!['ganamos','argenbet'].includes(platform))throw Error('COMMAND_INVALID');options={platforms:[platform],verification:{agent:agent==='all'?null:agent,day,requireLocked:cmd==='verify-locked'}};}
    const result=await execute(config,options);console.log(JSON.stringify({status:result.status,code:result.code,mode:result.mode,through:result.through,platforms:Object.fromEntries(Object.entries(result.platforms||{}).map(([p,r])=>[p,{status:r.status,code:r.code,manifest:r.manifest}]))}));
    if(['blocked','incomplete'].includes(result.status))process.exitCode=2;return;
  }
  throw Object.assign(new Error('COMMAND_INVALID'),{code:'COMMAND_INVALID'});
}
if(require.main===module)main().catch(e=>{console.log(JSON.stringify({status:'blocked',code:e.code||'BACKGROUND_SETUP_FAILED'}));process.exitCode=1;});
module.exports={doctor};
