'use strict';
// Offline only: consumes the sanitized HAR exported by Nstchrome's Network UI.
// Never reads browser profiles, credentials, cookies or makes provider requests.
const fs=require('node:fs'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {agentIds,normalizeRow,fetchImportedDay}=require('./paginated.cjs');
const {parseExactJson,timestamp}=require('./exact.cjs');
const {windowsForDay}=require('./transport.cjs');
const {validDay,closedDay,FLOOR}=require('./schedule.cjs');
const {nextCoverage}=require('./browser-bundle.cjs');
const fail=code=>{throw Error(code);};
const sha=b=>createHash('sha256').update(b).digest('hex');
const MAX_BYTES=64*1024*1024,MAX_AGE=36*3600000,MAX_PAGES=500;
const ENDPOINT='/api/backoffice/v1/account-transfers/player';
const sensitive=/authorization|cookie|token|api[-_]?key|password|secret/i;
const key=p=>[p.agent,p.day,p.window,p.offset].join('/');
function makeBundle(jobs,scope='daily',now=new Date()){
 const b={version:1,platform:'argenbet',format:'nstchrome-sanitized-har',id:randomUUID(),createdAt:now.toISOString(),through:closedDay(now),scope,jobs:jobs.map(j=>({...j})),identities:{},files:[]};
 validateManifest(b,now);return b;
}
function validateManifest(b,now=new Date()){
 const age=now-Date.parse(b.createdAt);
 if(b.version!==1||b.platform!=='argenbet'||b.format!=='nstchrome-sanitized-har'||!['daily','verification'].includes(b.scope)||!validDay(b.through)||b.through>closedDay(now)||!Number.isFinite(age)||age< -60000||age>MAX_AGE||!Array.isArray(b.jobs)||!b.jobs.length||b.jobs.length>Object.keys(agentIds.argenbet).length*31||!Array.isArray(b.files)||!b.identities)fail('BROWSER_MANIFEST_INVALID_OR_EXPIRED');
 const jobs=new Set();for(const j of b.jobs){const k=j.agent+'/'+j.day;if(!agentIds.argenbet[j.agent]||!validDay(j.day)||j.day<FLOOR||j.day>b.through||jobs.has(k))fail('BROWSER_JOB_INVALID');jobs.add(k);}
 const files=new Set();for(const f of b.files){if(!f||f.file!==path.basename(f.file)||!/^report-[a-f0-9]{64}\.har$/.test(f.file)||f.file!=='report-'+f.sha256+'.har'||files.has(f.file))fail('BROWSER_FILE_INVALID');files.add(f.file);}
}
function assertIdentity(b,agent){
 const i=b.identities[agent],at=Date.parse(i?.observedAt);
 if(i?.agentId!==agentIds.argenbet[agent]||i?.username!==agent||!Number.isFinite(at)||at<Date.parse(b.createdAt)||at>Date.now()+60000||Date.now()-at>MAX_AGE)fail('BROWSER_IDENTITY_UNCONFIRMED');
}
function readHar(bytes,now=new Date()){
 if(bytes.length>MAX_BYTES)fail('BROWSER_BODY_LIMIT');
 let h;try{h=JSON.parse(bytes.toString('utf8'));}catch{fail('BROWSER_NON_HAR');}
 if(h?.log?.version!=='1.2'||!Array.isArray(h.log.entries)||!h.log.entries.length||h.log.entries.length>1500)fail('BROWSER_HAR_INVALID');
 const pages=[];
 for(const e of h.log.entries){
  const q=e?.request,r=e?.response;
  if(!q||!r||!Array.isArray(q.headers)||!Array.isArray(r.headers)||!Array.isArray(q.cookies)||!Array.isArray(r.cookies)||q.cookies.length||r.cookies.length||[...q.headers,...r.headers,...(q.queryString||[])].some(x=>typeof x.name!=='string'||sensitive.test(x.name))||q.postData)fail('BROWSER_HAR_NOT_SANITIZED');
  let u;try{u=new URL(q.url);}catch{fail('BROWSER_REPORT_URL_INVALID');}
  if(q.method!=='GET'||u.origin!=='https://admin.argenbet.net'||u.pathname!==ENDPOINT||u.hash||u.username||u.password)fail('BROWSER_REPORT_URL_INVALID');
  const params=u.searchParams,allowed=['agentUserId','dateFrom','dateTo','offset','limit','operations[]'];
  if([...params.keys()].some(k=>!allowed.includes(k))||allowed.filter(k=>k!=='operations[]').some(k=>params.getAll(k).length!==1)||params.getAll('operations[]').sort().join(',')!=='INCOME,OUTCOME')fail('BROWSER_FILTER_INVALID');
  const agent=Object.keys(agentIds.argenbet).find(a=>agentIds.argenbet[a]===params.get('agentUserId'));
  if(!agent)fail('BROWSER_AGENT_MISMATCH');
  const low=timestamp(params.get('dateFrom')),high=timestamp(params.get('dateTo')),day=low.day;
  const window=windowsForDay(day).find(w=>timestamp(w.low).micros===low.micros&&timestamp(w.high).micros===high.micros)?.name;
  const capturedAt=Date.parse(e.startedDateTime);
  if(!window||day<FLOOR||day>closedDay(now)||!Number.isFinite(capturedAt)||capturedAt>now.getTime()+60000||capturedAt<Date.parse(high.utc))fail('BROWSER_WINDOW_INVALID');
  if(!/^\d+$/.test(params.get('offset'))||!/^\d+$/.test(params.get('limit')))fail('BROWSER_PAGE_INVALID');
  const offset=Number(params.get('offset')),limit=Number(params.get('limit'));
  if(![5,10,15,20,25,30,50,100].includes(limit)||!Number.isSafeInteger(offset)||offset<0||offset%limit||offset/limit>=MAX_PAGES)fail('BROWSER_PAGE_INVALID');
  if(r.status!==200)fail('BROWSER_SOURCE_HTTP_'+(Number.isInteger(r.status)?r.status:'INVALID'));
  if(!/^application\/json(?:;|$)/i.test(r.content?.mimeType||'')||r.content.encoding||typeof r.content.text!=='string'||Buffer.byteLength(r.content.text)>32*1024*1024)fail('BROWSER_RESPONSE_INVALID');
  let body;try{body=parseExactJson(r.content.text,['id','amount']);}catch{fail('BROWSER_NON_JSON');}
  if(!body||Object.keys(body).some(k=>k!=='items')||!Array.isArray(body.items)||body.items.length>limit)fail('BROWSER_RESPONSE_INVALID');
  const rows=[],seen=new Set(),lo=BigInt(low.micros),hi=BigInt(high.micros);
  for(const raw of body.items){
   if(Object.keys(raw).some(k=>sensitive.test(k)))fail('BROWSER_HAR_NOT_SANITIZED');
   const row=normalizeRow(raw,'argenbet',agent),at=BigInt(timestamp(row.fecha_hora_utc).micros);
   const side=raw.fromUserRole==='player'?'to':'from';
   if(String(raw[side+'UserId'])!==agentIds.argenbet[agent]||typeof raw[side+'Username']!=='string'||raw[side+'Username'].trim().toLowerCase()!==agent)fail('SOURCE_AGENT_MISMATCH');
   if(seen.has(row.source_id))fail('SOURCE_ID_DUPLICATE');seen.add(row.source_id);
   if(at<lo||at>hi)fail('SOURCE_WINDOW_MISMATCH');if(at<hi)rows.push(row);
  }
  pages.push({agent,day,window,offset,limit,count:body.items.length,rows,capturedAt:e.startedDateTime,responseHash:sha(r.content.text)});
 }
 return pages;
}
function readFile(file){
 if(!fs.lstatSync(file).isFile()||fs.statSync(file).size>MAX_BYTES)fail('BROWSER_FILE_INVALID');return fs.readFileSync(file);
}
function storedPages(b,dir){
 validateManifest(b);const pages=new Map();
 for(const f of b.files){const bytes=readFile(path.join(dir,f.file));if(sha(bytes)!==f.sha256)fail('BROWSER_FILE_CHANGED');for(const p of readHar(bytes)){
  if(!b.jobs.some(j=>j.agent===p.agent&&j.day===p.day))fail('BROWSER_JOB_INVALID');assertIdentity(b,p.agent);
  const old=pages.get(key(p));if(old&&old.responseHash!==p.responseHash)fail('BROWSER_PAGE_CONFLICT');pages.set(key(p),p);
 }}return pages;
}
function acceptHar(b,dir,source){
 validateManifest(b);const bytes=readFile(source),parsed=readHar(bytes),known=storedPages(b,dir),digest=sha(bytes);
 for(const p of parsed){assertIdentity(b,p.agent);if(!b.jobs.some(j=>j.agent===p.agent&&j.day===p.day))fail('BROWSER_JOB_INVALID');const old=known.get(key(p));if(old&&(old.responseHash!==p.responseHash||old.limit!==p.limit))fail('BROWSER_PAGE_CONFLICT');known.set(key(p),p);}
 for(const j of b.jobs)for(const w of windowsForDay(j.day))windowPages(known,j.agent,j.day,w.name);
 const file='report-'+digest+'.har',reused=b.files.some(f=>f.file===file);
 if(!reused){fs.writeFileSync(path.join(dir,file),bytes,{mode:0o600,flag:'wx'});b.files.push({file,sha256:digest,acceptedAt:new Date().toISOString()});}
 return {pages:parsed.length,sourceRows:parsed.reduce((n,p)=>n+p.count,0),reused};
}
function windowPages(pages,agent,day,window){
 const found=[...pages.values()].filter(p=>p.agent===agent&&p.day===day&&p.window===window).sort((a,b)=>a.offset-b.offset),missing=[];
 if(!found.length)return {rows:[],missing:[{agent,day,window,offset:0}],complete:false};
 const limit=found[0].limit,rows=[],seen=new Set();let end=false,offset=0;
 for(const p of found){
  if(p.limit!==limit)fail('BROWSER_PAGE_SIZE_CHANGED');if(end)fail('BROWSER_PAGE_AFTER_END');
  while(offset<p.offset){missing.push({agent,day,window,offset,limit});offset+=limit;}
  for(const row of p.rows){if(seen.has(row.source_id))fail('SOURCE_ID_DUPLICATE');seen.add(row.source_id);rows.push(row);}
  offset=p.offset+limit;end=p.count<limit;
 }
 if(!end)missing.push({agent,day,window,offset,limit});
 return {rows,missing,complete:missing.length===0};
}
function inspect(b,dir){
 const pages=storedPages(b,dir),missing=[];let complete=0;
 for(const j of b.jobs){const results=windowsForDay(j.day).map(w=>windowPages(pages,j.agent,j.day,w.name));missing.push(...results.flatMap(r=>r.missing));if(results.every(r=>r.complete))complete++;}
 return {platform:'argenbet',jobs:b.jobs.length,complete,pages:pages.size,missing,identityNeeded:[...new Set(b.jobs.map(j=>j.agent))].filter(a=>!b.identities[a])};
}
async function validateBundle(b,dir){
 const pages=storedPages(b,dir),source={platform:'argenbet',async fetchWindow(agent,w){assertIdentity(b,agent);const r=windowPages(pages,agent,w.start.slice(0,10),w.name);if(!r.complete)fail('BROWSER_PAGINATION_INCOMPLETE');return r.rows;}};
 const payloads=[];for(const j of b.jobs)payloads.push(await fetchImportedDay(source,j.agent,j.day,{}));return payloads;
}
module.exports={makeBundle,validateManifest,readHar,acceptHar,inspect,validateBundle,nextCoverage};
