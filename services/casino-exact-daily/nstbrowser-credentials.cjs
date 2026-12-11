'use strict';
const fs=require('node:fs'),path=require('node:path');
const {assertAgent}=require('./nstbrowser-session.cjs');
const ROOT=path.resolve(__dirname,'../..');
function credentials(platform,agent){
 assertAgent(platform,agent);
 if(agent==='duendeverde'&&platform==='ganamos'){
  const all=require(path.join(ROOT,'.local-tools/el-duende-20261020/probe.cjs')).readCredentials();
  const wanted={...all.ganamos};for(const c of Object.values(all))c.password='';return wanted;
 }
 const files=['/Users/trabajo/Desktop/Accesos plataformas/casino-accesos-local.txt','/Users/trabajo/Desktop/casino-accesos-local.txt'];
 const file=files.find(f=>fs.existsSync(f));if(!file)throw Error('AUTHORIZED_CREDENTIAL_FILE_MISSING');
 const raw=fs.readFileSync(file),env={};try{
  for(const line of raw.toString().split(/\r?\n/)){const match=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);if(match)env[match[1]]=match[2].replace(/^(['"])(.*)\1$/,'$2');}
  const prefix=platform==='ganamos'?'GANAMOS_'+agent.toUpperCase():'ARGENBET_ADMIN';
  const username=env[prefix+'_USER'],password=env[prefix+'_PASSWORD'];
  if(!username||!password)throw Error('AUTHORIZED_CREDENTIALS_INCOMPLETE');
  return {username,password};
 }finally{raw.fill(0);for(const k of Object.keys(env))env[k]='';}
}
module.exports={credentials};
