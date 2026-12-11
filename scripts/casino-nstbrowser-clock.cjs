'use strict';
// This lightweight clock performs no source/DB/keychain work outside 00:00 ART.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),defaultBase=path.join(root,'.local-tools/nstbrowser-background');
function argentinaClock(now){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Argentina/Buenos_Aires',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,midnight:p.hour==='00'&&p.minute==='00'};
}
async function tick({now=new Date(),base=defaultBase,execute}={}){
 const clock=argentinaClock(now);
 if(!clock.midnight)return {status:'skipped',code:'OUTSIDE_MIDNIGHT'};
 const config=JSON.parse(fs.readFileSync(path.join(base,'config.json')));
 if(!config.enabled||!fs.existsSync(path.join(base,'service-enabled.json')))return {status:'skipped',code:'BACKGROUND_NOT_ACTIVATED'};
 const dir=path.join(base,'scheduled-claims');fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const file=path.join(dir,clock.day+'.json');let fd;
 try{fd=fs.openSync(file,'wx',0o600);}catch(e){if(e.code==='EEXIST')return {status:'skipped',code:'ALREADY_ATTEMPTED_TODAY'};throw e;}
 const claim={day:clock.day,startedAt:now.toISOString(),pid:process.pid,status:'claimed'};
 try{fs.writeFileSync(fd,JSON.stringify(claim,null,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
 // A failed/interrupted attempt keeps its claim. No automatic daytime catch-up.
 try{
  const run=execute||require('../services/casino-exact-daily/nstbrowser-runner.cjs').execute;
  const result=await run(config,{scheduled:true});claim.status=result.status;claim.code=result.code||null;claim.finishedAt=new Date().toISOString();
  fs.writeFileSync(file,JSON.stringify(claim,null,2)+'\n',{mode:0o600});return result;
 }catch(e){claim.status='failed';claim.finishedAt=new Date().toISOString();fs.writeFileSync(file,JSON.stringify(claim,null,2)+'\n',{mode:0o600});throw e;}
}
if(require.main===module)tick().then(r=>{if(r.status!=='skipped')console.log(JSON.stringify({status:r.status,code:r.code}));if(['blocked','incomplete'].includes(r.status))process.exitCode=2;}).catch(()=>{console.error(JSON.stringify({status:'blocked',code:'CLOCK_WORKER_FAILED'}));process.exitCode=1;});
module.exports={argentinaClock,tick};
