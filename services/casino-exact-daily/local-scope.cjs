 'use strict';
// Local browser pipeline only. Shared Railway schedule and historical cursors stay intact.
const fs=require('node:fs'),path=require('node:path');
const {agents}=require('./schedule.cjs');
const policyFile=path.resolve(__dirname,'../../.local-tools/nstbrowser-background/agent-deferrals.json');
function readPolicy(file=policyFile){
 if(!fs.existsSync(file))return {version:1,deferred:[]};
 const p=JSON.parse(fs.readFileSync(file,'utf8'));
 if(p.version!==1||!Array.isArray(p.deferred)||p.deferred.length>1)throw Error('LOCAL_SCOPE_POLICY_INVALID');
 for(const d of p.deferred)if(d.platform!=='ganamos'||d.agent!=='adminbtc'||d.reason!=='credentials_pending'||!d.authorization||!Number.isFinite(Date.parse(d.authorizedAt)))throw Error('LOCAL_SCOPE_POLICY_INVALID');
 return p;
}
function activeAgents(platform,policy=readPolicy()){
 if(!['ganamos','argenbet'].includes(platform))throw Error('PLATFORM_INVALID');
 return agents[platform].filter(a=>!policy.deferred.some(d=>d.platform===platform&&d.agent===a));
}
function assertDailyScope(jobs,platform,policy=readPolicy()){
 const actual=[...new Set(jobs.map(j=>j.agent))].sort(),expected=activeAgents(platform,policy).sort();
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('LOCAL_DAILY_SCOPE_INCOMPLETE');
}
function priorityAgents(b,receipt,now=new Date()){
 const request='dale prioridad a royal. actualizalo cuanto antes. luego segui con el resto. si algo te bloquea busca la solucion hasta desbloquearlo';
 if(receipt?.request!==request||receipt.platform!=='ganamos'||receipt.agent!=='adminroyal'||receipt.through!=='2026-11-18'||b.platform&&b.platform!=='ganamos'||b.scope!=='daily'||b.through!==receipt.through||b.id!==receipt.bundleId||receipt.consumedRunId||!Number.isFinite(Date.parse(receipt.authorizedAt))||!Number.isFinite(Date.parse(receipt.expiresAt))||Date.parse(receipt.authorizedAt)>+now||Date.parse(receipt.expiresAt)<+now||Date.parse(receipt.expiresAt)-Date.parse(receipt.authorizedAt)>86400000)throw Error('PRIORITY_AUTHORIZATION_INVALID');
 if(!b.jobs.length||b.jobs.some(j=>j.agent!=='adminroyal'))throw Error('PRIORITY_SCOPE_INVALID');
 return ['adminroyal'];
}

const continuationRequest='actualiza los datos de zeus y bet30 tambien. quiero que todos queden actualizados. si algun agente no lo podes descargar, dejalo pendiente y carga el resto';
function continuationAgents(b,r,now=new Date(),policy=readPolicy()){
 const platform=b.platform||'ganamos',names=r?.agents,missing=r?.pendingAgents,at=Date.parse(r?.authorizedAt),until=Date.parse(r?.expiresAt);
 if(r?.request!==continuationRequest||r.platform!==platform||b.scope!=='daily'||r.bundleId!==b.id||r.through!==b.through||r.consumedRunId||!Number.isFinite(at)||!Number.isFinite(until)||at>+now||until<+now||until-at>86400000||!Array.isArray(names)||!names.length||!Array.isArray(missing)||!missing.length)throw Error('CONTINUATION_AUTHORIZATION_INVALID');
 const expected=activeAgents(platform,policy),actual=[...names,...missing.map(p=>p.agent)];
 if(new Set(actual).size!==actual.length||JSON.stringify([...actual].sort())!==JSON.stringify([...expected].sort())||missing.some(p=>! /^[A-Z0-9_]+$/.test(p.code)||!Number.isFinite(Date.parse(p.observedAt))||Date.parse(p.observedAt)<at||Date.parse(p.observedAt)>+now)||JSON.stringify([...new Set(b.jobs.map(j=>j.agent))].sort())!==JSON.stringify([...names].sort()))throw Error('CONTINUATION_SCOPE_INVALID');
 return names;
}
module.exports={readPolicy,activeAgents,assertDailyScope,policyFile,priorityAgents,continuationAgents,continuationRequest};
