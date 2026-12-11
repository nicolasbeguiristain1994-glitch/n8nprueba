'use strict';
// Offline adapter for reports saved through the authenticated browser UI.
// It never launches a browser, reads its profile, or makes provider requests.
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const {agentIds,normalizeRow,fetchImportedDay}=require('./paginated.cjs');
const {parseExactJson,timestamp}=require('./exact.cjs');
const {windowsForDay}=require('./transport.cjs');
const {validDay,closedDay,FLOOR}=require('./schedule.cjs');
const fail=code=>{throw Error(code);},sha=b=>createHash('sha256').update(b).digest('hex');
const MAX_AGE=36*3600000,MAX_BYTES=32*1024*1024;
function reportUrl(agent,day,name,page=0){
 const w=windowsForDay(day).find(x=>x.name===name);
 if(!agentIds.ganamos[agent]||!w||!Number.isInteger(page)||page<0||page>=200)fail('BROWSER_SCOPE_INVALID');
 return 'https://agents.ganamosnet.org/api/agent_admin/user/'+agentIds.ganamos[agent]+'/payment/history/?'+new URLSearchParams({date_from:w.start.replace(' ','T'),date_to:w.end.replace(' ','T'),username:'',role:'0',is_direct_structure:'false',is_higher_transaction_only:'false',is_withdrawal_transfers:'true',is_deposit_transfers:'true',page:String(page),count:'500',is_bonus_deposits:'false',transfers_only:'true'});
}
function makeBundle(jobs,scope='daily',now=new Date()){
 const b={version:1,id:randomUUID(),createdAt:now.toISOString(),through:closedDay(now),scope,jobs:jobs.map(j=>({...j})),identities:{},files:[]};validateManifest(b,now);return b;
}
function validateManifest(b,now=new Date()){
 const age=now-Date.parse(b.createdAt);
 if(b.version!==1||!['daily','verification'].includes(b.scope)||!Array.isArray(b.jobs)||!b.jobs.length||b.jobs.length>Object.keys(agentIds.ganamos).length*31||!Array.isArray(b.files)||!b.identities||!validDay(b.through)||b.through>closedDay(now)||!Number.isFinite(age)||age< -60000||age>MAX_AGE)fail('BROWSER_MANIFEST_INVALID_OR_EXPIRED');
 const seen=new Set();for(const j of b.jobs){const key=j.agent+'/'+j.day;if(!agentIds.ganamos[j.agent]||!validDay(j.day)||j.day<FLOOR||j.day>b.through||seen.has(key))fail('BROWSER_JOB_INVALID');seen.add(key);}
 const keys=new Set();for(const f of b.files){
  const k=[f.agent,f.day,f.window,f.page].join('/');
  if(!seen.has(f.agent+'/'+f.day)||keys.has(k)||!['full','firstHalf','secondHalf'].includes(f.window)||!Number.isInteger(f.page)||f.page<0||f.page>=200||f.file!==path.basename(f.file)||!/^\w[\w.-]*\.json$/.test(f.file)||!/^[a-f0-9]{64}$/.test(f.sha256)||f.url!==reportUrl(f.agent,f.day,f.window,f.page))fail('BROWSER_FILE_INVALID');
  keys.add(k);
 }
}
function readPage(bytes,agent,day,name){
 if(bytes.length>MAX_BYTES)fail('BROWSER_BODY_LIMIT');
 let body;try{body=parseExactJson(bytes.toString('utf8'),['id','amount']);}catch{fail('BROWSER_NON_JSON');}
 const batch=body?.status===0?body.result?.transfers:null,total=body.result?.details?.total_count;
 if(!Array.isArray(batch)||batch.length>500||!Number.isSafeInteger(total)||total<0||total>100000)fail('BROWSER_RESPONSE_INVALID');
 const w=windowsForDay(day).find(x=>x.name===name);if(!w)fail('BROWSER_SCOPE_INVALID');
 const lo=BigInt(timestamp(w.low).micros),hi=BigInt(timestamp(w.high).micros),ids=new Set(),rows=[];
 for(const raw of batch){const row=normalizeRow(raw,'ganamos',agent),at=BigInt(timestamp(row.fecha_hora_utc).micros);
  if(ids.has(row.source_id))fail('SOURCE_ID_DUPLICATE');ids.add(row.source_id);
  if(at<lo||at>hi)fail('SOURCE_WINDOW_MISMATCH');if(at<hi)rows.push(row);
 }
 return {total,count:batch.length,rows};
}
function assertIdentity(b,agent){
 const i=b.identities[agent],at=Date.parse(i?.observedAt);
 if(i?.agentId!==agentIds.ganamos[agent]||!Number.isFinite(at)||at<Date.parse(b.createdAt)||Date.now()-at>MAX_AGE||at>Date.now()+60000)fail('BROWSER_IDENTITY_UNCONFIRMED');
}
function inspect(b,dir){
 validateManifest(b);const missing=[],complete=[];
 for(const j of b.jobs){let ready=true;for(const w of windowsForDay(j.day)){
  const pages=b.files.filter(f=>f.agent===j.agent&&f.day===j.day&&f.window===w.name).sort((a,c)=>a.page-c.page);
  let required=1;if(pages.length){const p=readStored(pages[0],dir);required=Math.floor(p.total/500)+1;}
  for(let page=0;page<required;page++)if(!pages.some(p=>p.page===page)){ready=false;missing.push({...j,window:w.name,page,url:reportUrl(j.agent,j.day,w.name,page)});}
 }if(ready)complete.push(j);}
 return {jobs:b.jobs.length,complete:complete.length,missing,identityNeeded:[...new Set(b.jobs.map(j=>j.agent))].filter(a=>!b.identities[a])};
}
function readStored(f,dir){
 const filename=path.join(dir,f.file);if(!fs.lstatSync(filename).isFile()||fs.statSync(filename).size>MAX_BYTES)fail('BROWSER_FILE_INVALID');
 const bytes=fs.readFileSync(filename);if(sha(bytes)!==f.sha256)fail('BROWSER_FILE_CHANGED');return readPage(bytes,f.agent,f.day,f.window);
}
function acceptPage(b,dir,{agent,day,window,page,source}){
 validateManifest(b);assertIdentity(b,agent);
 if(!b.jobs.some(j=>j.agent===agent&&j.day===day))fail('BROWSER_JOB_INVALID');
 const url=reportUrl(agent,day,window,page);
 if(!fs.statSync(source).isFile()||fs.statSync(source).size>MAX_BYTES)fail('BROWSER_FILE_INVALID');
 const bytes=fs.readFileSync(source),parsed=readPage(bytes,agent,day,window),digest=sha(bytes);
 if(page>Math.floor(parsed.total/500))fail('BROWSER_PAGE_UNEXPECTED');
 const found=b.files.find(f=>f.agent===agent&&f.day===day&&f.window===window&&f.page===page);
 if(found){if(found.sha256!==digest)fail('BROWSER_PAGE_CONFLICT');readStored(found,dir);return {count:parsed.count,total:parsed.total,reused:true};}
 const file=[agent,day,window,'page'+page,digest.slice(0,12)].join('-')+'.json';
 fs.writeFileSync(path.join(dir,file),bytes,{mode:0o600,flag:'wx'});
 b.files.push({agent,day,window,page,file,sha256:digest,url,acceptedAt:new Date().toISOString()});
 return {count:parsed.count,total:parsed.total,reused:false};
}
function createBrowserSource(b,dir){
 validateManifest(b);return {platform:'ganamos',async authenticate(){},async fetchWindow(agent,w){
  validateManifest(b);assertIdentity(b,agent);const day=w.start.slice(0,10);
  const pages=b.files.filter(f=>f.agent===agent&&f.day===day&&f.window===w.name).sort((a,c)=>a.page-c.page);
  if(!pages.length)fail('BROWSER_DOWNLOAD_MISSING');
  let total=null,rawCount=0;const rows=[],seen=new Set();
  for(let n=0;n<pages.length;n++){
   if(pages[n].page!==n)fail('BROWSER_PAGE_GAP');const p=readStored(pages[n],dir);
   if(total===null)total=p.total;else if(p.total!==total)fail('BROWSER_TOTAL_CHANGED');
   if(p.count!==(n<Math.floor(total/500)?500:total%500))fail('BROWSER_PAGE_TRUNCATED');
   rawCount+=p.count;for(const row of p.rows){if(seen.has(row.source_id))fail('SOURCE_ID_DUPLICATE');seen.add(row.source_id);rows.push(row);}
  }
  if(pages.length!==Math.floor(total/500)+1||rawCount!==total)fail('BROWSER_PAGINATION_INCOMPLETE');return rows;
 }};
}
async function validateBundle(b,dir){
 const source=createBrowserSource(b,dir),payloads=[];
 for(const j of b.jobs)payloads.push(await fetchImportedDay(source,j.agent,j.day,{}));
 return payloads;
}
function nextCoverage(cursor,day,floor=FLOOR){
 const {addDay}=require('./schedule.cjs');
 if(!cursor){if(day!==floor)fail('CURSOR_GAP');return {coveredFrom:floor,coveredThrough:day};}
 if(day<cursor.coveredFrom||day>addDay(cursor.coveredThrough,1))fail('CURSOR_GAP');
 return {...cursor,coveredThrough:day>cursor.coveredThrough?day:cursor.coveredThrough};
}
module.exports={reportUrl,makeBundle,validateManifest,readPage,inspect,acceptPage,validateBundle,nextCoverage};
