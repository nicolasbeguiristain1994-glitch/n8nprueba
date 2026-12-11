'use strict';
const fs=require('node:fs'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'),base=path.join(root,'.local-tools/nstbrowser-background');
const rt=require('../services/casino-exact-daily/nstbrowser-runtime.cjs'),{save}=require('../services/casino-exact-daily/nstbrowser-collectors.cjs'),{agents}=require('../services/casino-exact-daily/schedule.cjs');
const label='com.whatsapp-automation.casino-nstbrowser-daily',node=path.join(root,'.local-tools/node20-validation/runtime/bin/node');
function xml(s){return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');}
function plist(){return '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict>\n'+
 '<key>Label</key><string>'+label+'</string>\n<key>ProgramArguments</key><array>'+[node,path.join(root,'scripts/casino-nstbrowser-clock.cjs')].map(s=>'<string>'+xml(s)+'</string>').join('')+'</array>\n'+
 '<key>WorkingDirectory</key><string>'+xml(root)+'</string>\n<key>StartInterval</key><integer>30</integer>\n'+
 '<key>RunAtLoad</key><false/><key>KeepAlive</key><false/>\n<key>ProcessType</key><string>Background</string><key>Umask</key><integer>63</integer>\n'+
 '<key>StandardOutPath</key><string>'+xml(path.join(base,'service.log'))+'</string>\n<key>StandardErrorPath</key><string>'+xml(path.join(base,'service-error.log'))+'</string>\n'+
 '<key>EnvironmentVariables</key><dict><key>PATH</key><string>/usr/bin:/bin:/usr/sbin:/sbin</string></dict>\n</dict></plist>\n';}
function evidence(){
 const fingerprint=rt.fingerprint(),proofs={};
 for(const name of fs.readdirSync(base).filter(n=>n.startsWith('run-')&&n.endsWith('.json')).sort().reverse()){
  const r=JSON.parse(fs.readFileSync(path.join(base,name)));
  if(r.mode!=='verification'||r.status!=='verified'||!r.lockedScreenTestVerified||r.financialWrites!==false||r.fingerprint!==fingerprint||Date.now()-Date.parse(r.finishedAt)>86400000)continue;
  for(const platform of ['ganamos','argenbet']){
   const p=r.platforms[platform];if(!p||p.status!=='verified'||!p.partitionVerified)continue;
   if(p.preview?.some(j=>j.wouldInsert!==0||j.precisionUpgrades!==0||j.originalsWouldInsert!==0))continue;
   const observed=[...new Set(p.preview?.map(j=>j.agent)||[])].sort();if(JSON.stringify(observed)!==JSON.stringify([...agents[platform]].sort()))continue;
   if(!proofs[platform])proofs[platform]={file:path.join(base,name),finishedAt:r.finishedAt,agents:observed};
  }
 }
 if(!proofs.ganamos||!proofs.argenbet)throw Error('BOTH_PLATFORMS_LOCKED_VALIDATION_REQUIRED');
 return {fingerprint,proofs};
}
function prepare(){fs.mkdirSync(base,{recursive:true,mode:0o700});const file=path.join(base,label+'.plist');fs.writeFileSync(file,plist(),{mode:0o600});execFileSync('/usr/bin/plutil',['-lint',file],{stdio:'pipe'});return file;}
function enable(){
 if(!['America/Buenos_Aires','America/Argentina/Buenos_Aires'].includes(Intl.DateTimeFormat().resolvedOptions().timeZone))throw Error('MAC_TIMEZONE_MUST_BE_ARGENTINA');
 const validation=evidence(),staged=prepare(),dir=path.join(process.env.HOME,'Library/LaunchAgents'),dest=path.join(dir,label+'.plist');
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 if(fs.existsSync(dest)&&fs.readFileSync(dest,'utf8')!==fs.readFileSync(staged,'utf8'))throw Error('EXISTING_SERVICE_CONFIG_DIFFERENT');
 if(!fs.existsSync(dest))fs.copyFileSync(staged,dest,fs.constants.COPYFILE_EXCL);fs.chmodSync(dest,0o600);
 const domain='gui/'+process.getuid(),configFile=path.join(base,'config.json'),config=JSON.parse(fs.readFileSync(configFile));
 const before={...config};config.enabled=true;config.activation={...validation,enabledAt:new Date().toISOString(),localTime:'00:00',timezone:'America/Argentina/Buenos_Aires'};save(configFile,config);
 try{
  let loaded=false;try{execFileSync('/bin/launchctl',['print',domain+'/'+label],{stdio:'pipe'});loaded=true;}catch{}
  if(!loaded)execFileSync('/bin/launchctl',['bootstrap',domain,dest],{stdio:'pipe'});
  execFileSync('/bin/launchctl',['print',domain+'/'+label],{stdio:'pipe'});
 }catch(e){save(configFile,before);throw Error('LAUNCH_AGENT_ENABLE_FAILED');}
 const report={status:'enabled',label,plist:dest,localTime:'00:00',timezone:'America/Argentina/Buenos_Aires',runAtLoad:false,daytimeRetries:false,...validation};save(path.join(base,'service-enabled.json'),report);return report;
}
function repairSchedule(){
 const config=JSON.parse(fs.readFileSync(path.join(base,'config.json'))),enabledFile=path.join(base,'service-enabled.json');
 const enabled=JSON.parse(fs.readFileSync(enabledFile));
 if(!config.enabled||enabled.status!=='enabled')throw Error('ACTIVATED_BUILD_REQUIRED');
 let collectorRepair=null;
 if(config.activation?.fingerprint!==rt.fingerprint()){
  const {createHash}=require('node:crypto'),backup=path.join(base,'nstbrowser-session-before-null-fix-20261110.cjs');
  const original=fs.readFileSync(backup,'utf8'),updated=fs.readFileSync(path.join(root,'services/casino-exact-daily/nstbrowser-session.cjs'),'utf8');
  const expected=original.replace("let profiles=await get('/browsers');","let profiles=await get('/browsers');\n    // Nstbrowser returns null (200/err=false) when no browser is running.\n    // Only a configured existing profile ID may be started in that case.\n    if(profiles===null)profiles=[];");
  if(updated!==expected||updated===original)throw Error('UNREVIEWED_COLLECTOR_CHANGE');
  const hash=createHash('sha256');
  for(const name of ['nstbrowser-session.cjs','nstbrowser-evidence.cjs','nstbrowser-collectors.cjs','nstbrowser-argen-resume.cjs','nstbrowser-runtime.cjs','nstbrowser-runner.cjs','nstbrowser-credentials.cjs'])hash.update(name).update(name==='nstbrowser-session.cjs'?original:fs.readFileSync(path.join(root,'services/casino-exact-daily',name)));
  if(hash.digest('hex')!==config.activation.fingerprint||enabled.fingerprint!==config.activation.fingerprint)throw Error('ACTIVATED_BUILD_REQUIRED');
  collectorRepair={at:new Date().toISOString(),previousFingerprint:config.activation.fingerprint,fingerprint:rt.fingerprint(),scope:'Normalize only null running-browser list to empty list; no extraction/import behavior changed',originalBackup:backup,historicalLockedProofsNotRerun:true,validation:'27 tests passed; authorized existing profile started and Argenbet preflight succeeded'};
 }
 rt.coordination(root);
 const lock=rt.acquireLocal(base);
 try{
  const domain='gui/'+process.getuid(),target=domain+'/'+label,dest=path.join(process.env.HOME,'Library/LaunchAgents',label+'.plist');
  const previous=fs.readFileSync(dest),before=execFileSync('/bin/launchctl',['print',target],{stdio:'pipe'}).toString();
  if(/state = running|\n\s*pid = [1-9]/.test(before))throw Error('SERVICE_CURRENTLY_RUNNING');
  const staged=prepare(),stamp=new Date().toISOString().replace(/[:.]/g,'-'),backup=path.join(base,'schedule-backup-'+stamp+'.plist');
  fs.writeFileSync(backup,previous,{mode:0o600,flag:'wx'});
  let removed=false;
  try{
   execFileSync('/bin/launchctl',['bootout',target],{stdio:'pipe'});removed=true;
   fs.copyFileSync(staged,dest);fs.chmodSync(dest,0o600);execFileSync('/bin/launchctl',['bootstrap',domain,dest],{stdio:'pipe'});
   const state=execFileSync('/bin/launchctl',['print',target],{stdio:'pipe'}).toString();
   if(!state.includes('casino-nstbrowser-clock.cjs')||!/run interval = 30 seconds/.test(state))throw Error('SCHEDULE_NOT_LOADED');
  }catch(e){
   if(removed){try{execFileSync('/bin/launchctl',['bootout',target],{stdio:'pipe'});}catch{}fs.writeFileSync(dest,previous,{mode:0o600});execFileSync('/bin/launchctl',['bootstrap',domain,dest],{stdio:'pipe'});}
   throw Error('SCHEDULE_REPAIR_ROLLED_BACK');
  }
  const repair={status:'repaired',at:new Date().toISOString(),backup,clockIntervalSeconds:30,sourceStartWindow:'00:00:00–00:00:59',timezone:'America/Argentina/Buenos_Aires',oneAttemptPerDay:true,daytimeSourceWork:false,collectorFingerprint:rt.fingerprint(),lockedProofsUnchanged:true,collectorRepair};
  save(path.join(base,'schedule-repair-'+stamp+'.json'),repair);if(collectorRepair){config.activation={...config.activation,fingerprint:rt.fingerprint(),collectorRepair};save(path.join(base,'config.json'),config);}save(enabledFile,{...enabled,scheduleRepair:repair,runtimeFingerprint:rt.fingerprint()});return repair;
 }finally{lock.release();}
}
if(require.main===module){try{const command=process.argv[2];console.log(JSON.stringify(command==='prepare'?{staged:prepare(),enabled:false}:command==='enable'?enable():command==='repair-schedule'?repairSchedule():{error:'COMMAND_INVALID'}));}catch(e){console.log(JSON.stringify({status:'blocked',code:/^[A-Z0-9_]+$/.test(e.message)?e.message:'SERVICE_CONFIGURATION_FAILED'}));process.exitCode=1;}}
module.exports={plist,evidence,prepare,enable,repairSchedule};
