'use strict';
// Read-only provider transport. No browser challenges are solved or bypassed.
const {setTimeout:delay}=require('node:timers/promises');
const {createHash}=require('node:crypto');
const {parseExactJson,timestamp,exactCents,formatCents}=require('./exact.cjs');
const {windowsForDay}=require('./transport.cjs');
const {ArgenBetLoginAdapter}=require('./argenbet-login.cjs');
const {GanamosLoginAdapter}=require('./ganamos-login.cjs');
const agentIds=Object.freeze({
 argenbet:{adminbtc:'637249',adminzeus:'637252',adminroyal:'637255',duendeverde:'913165'},
 ganamos:{adminbtc:'23851783',adminzeus:'23851856',adminroyal:'24044323',admbigwin:'24045611',adminfara:'24050926',adminimperio:'34139043',duendeverde:'39175278'},
});
const fail=code=>{throw Error(code)};
function identity(id){
 if(typeof id!=='string'||!(/^[1-9]\d{0,18}$/.test(id)||/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)))fail('SOURCE_ID_INVALID');
 if(/^\d+$/.test(id)){if(BigInt(id)>9223372036854775807n)fail('SOURCE_ID_INVALID');return id;}
 return (-BigInt('0x'+createHash('sha256').update(id).digest('hex').slice(0,15))-1n).toString();
}
function decimal(value){
 if(typeof value!=='string')fail('AMOUNT_NOT_STRING');
 if(!/^[-+]?\d{1,18}(?:\.\d{1,20})?$/.test(value))fail('AMOUNT_SCALE_OR_FORMAT_INVALID');
 const [whole,fraction='']=value.replace(/^[-+]/,'').split('.');
 const units=BigInt(whole)*10n**20n+BigInt(fraction.padEnd(20,'0'));
 const cents=(units+5n*10n**17n)/10n**18n;
 const rounded=formatCents(cents);exactCents(rounded,{allowNegative:false});
 return {original:value,absolute:value.replace(/^[-+]/,''),units,rounded};
}
function normalizeRow(raw,platform,agent){
 const id=raw.id,id_rec=identity(id),when=timestamp(raw[platform==='argenbet'?'createdAt':'created_at'],platform==='ganamos');
 let tipo,username,amount,details,excluded=false;
 if(platform==='argenbet'){
  tipo=raw.operation==='INCOME'?'carga':raw.operation==='OUTCOME'?'retiro':null;if(!tipo)fail('SOURCE_TYPE_INVALID');
  const to=raw.toUserRole==='player',from=raw.fromUserRole==='player';if(to===from)fail('SOURCE_PLAYER_AMBIGUOUS');
  if((tipo==='carga')!==to)fail('SOURCE_DIRECTION_INVALID');
  username=raw[to?'toUsername':'fromUsername'];amount=decimal(raw.amount);
  details=JSON.stringify({operation:raw.operation,amount_original:amount.original,rounding_policy:'HALF_UP_2DP'});
 }else{
  const from=raw.from_user,to=raw.to_user;
  if(typeof from!=='string'||typeof to!=='string')fail('SOURCE_AGENT_INVALID');
  const a=from.trim().toLowerCase()===agent,b=to.trim().toLowerCase()===agent;if(a===b)fail('SOURCE_AGENT_MISMATCH');
  username=a?to:from;
  tipo=[0,'0'].includes(raw.operation)?'carga':[1,'1'].includes(raw.operation)?'retiro':null;if(!tipo)fail('SOURCE_TYPE_INVALID');
  amount={rounded:formatCents(exactCents(raw.amount))};
  if(raw.note!=null&&typeof raw.note!=='string')fail('SOURCE_DETAILS_INVALID');
  details=raw.note||tipo;excluded=Object.hasOwn(agentIds.ganamos,username.trim().toLowerCase());
 }
 if(typeof username!=='string'||!username.trim()||username.trim().length>100)fail('SOURCE_USERNAME_INVALID');
 return {id_rec,source_id:id,platform,agente:agent,username:username.trim(),tipo,monto:amount.rounded,fecha:when.day,fecha_hora_utc:when.utc,raw_detalles:details,...(platform==='argenbet'?{original_amount:amount.absolute}:{}),excluded};
}
function mergeCookies(jar,lines){
 for(const line of lines){const [first,...attrs]=line.split(';'),eq=first.indexOf('=');if(eq<=0)continue;
  const name=first.slice(0,eq).trim(),value=first.slice(eq+1).trim();
  const maxAge=attrs.find(a=>/^\s*max-age=/i.test(a)),expires=attrs.find(a=>/^\s*expires=/i.test(a));
  const expired=maxAge?Number(maxAge.split('=')[1])<=0:expires&&Date.parse(expires.slice(expires.indexOf('=')+1))<=Date.now();
  if(expired)jar.delete(name);else jar.set(name,value);
 }
}
async function readBody(r){
 const type=r.headers.get('content-type')||'';
 if(!type.includes('application/json')){await r.body?.cancel();fail('SOURCE_NON_JSON_VERIFICATION_REQUIRED');}
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>32*1024*1024){await reader.cancel();fail('SOURCE_BODY_LIMIT');}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
 return parseExactJson(Buffer.concat(chunks).toString(),['id','amount']);
}
function createPaginatedSource(platform,env=process.env,fetchImpl=fetch){
 if(!agentIds[platform])fail('PLATFORM_INVALID');
 const baseUrl=platform==='argenbet'?'https://admin.argenbet.net':'https://agents.ganamosnet.org';
 const adapter=platform==='argenbet'?new ArgenBetLoginAdapter({baseUrl,fetchImpl}):new GanamosLoginAdapter({baseUrl,fetchImpl});
 let token;const jars=new Map();
 async function login(agent){
  const prefix=platform==='argenbet'?'ARGENBET_ADMIN':'GANAMOS_'+agent.toUpperCase();
  if(!env[prefix+'_USER']?.trim()||!env[prefix+'_PASSWORD'])fail('AUTO_LOGIN_REQUIRED');
  let result;try{result=await adapter.login({agente:agent,credentials:{user:env[prefix+'_USER'].trim(),password:env[prefix+'_PASSWORD']}});}catch(e){
   fail(/^AUTH_NETWORK_[A-Z_0-9]+$/.test(e.code||'')?e.code:/non-JSON/.test(e.message)?'AUTH_NON_JSON_VERIFICATION_REQUIRED':/network/.test(e.message)?'AUTH_NETWORK_FAILED':/HTTP (\d+)/.test(e.message)?'AUTH_HTTP_'+/HTTP (\d+)/.exec(e.message)[1]:'AUTH_RESPONSE_INVALID');
  }
  if(platform==='argenbet'){token=result.token;return;}
  const jar=new Map(result.cookie.split(';').map(x=>{const n=x.indexOf('=');return [x.slice(0,n).trim(),x.slice(n+1).trim()];}));
  let r;try{r=await fetchImpl(baseUrl+'/api/user/check',{redirect:'error',headers:{Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),Accept:'application/json',Origin:baseUrl,Referer:baseUrl+'/'},signal:AbortSignal.timeout(15000)});}catch{fail('AUTH_NETWORK_FAILED');}
  if(!r.ok)fail('AUTH_IDENTITY_HTTP_'+r.status);const body=await readBody(r);
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  const profiles=[body.result,body.data?.result,body.data].filter(object).flatMap(x=>[x,x.user]).filter(object).filter(x=>Object.hasOwn(x,'id')||Object.hasOwn(x,'username'));
  if(body.status!==0||!profiles.length||profiles.some(x=>x.id!==agentIds.ganamos[agent]||x.username!==agent))fail('AUTH_IDENTITY_MISMATCH');
  mergeCookies(jar,r.headers.getSetCookie());if(!jar.size)fail('AUTH_SESSION_MISSING');jars.set(agent,jar);
 }
 async function request(url,agent,signal){
  let refreshed=false;
  for(let attempt=0;attempt<3;attempt++){
   signal.throwIfAborted();let r;
   try{r=await fetchImpl(url,{redirect:'error',headers:platform==='argenbet'?{Authorization:'Bearer '+token,Accept:'application/json'}:{Cookie:[...jars.get(agent)].map(([k,v])=>k+'='+v).join('; '),Accept:'application/json',Origin:baseUrl,Referer:baseUrl+'/'},signal});}catch(e){if(signal.aborted)throw e;if(attempt===2)fail('SOURCE_NETWORK_FAILED');}
   if(r){
    if(platform==='ganamos')mergeCookies(jars.get(agent),r.headers.getSetCookie());
    if(r.ok)return readBody(r);
    const status=r.status;await r.body?.cancel();
    if(status===401&&!refreshed){refreshed=true;await login(agent);continue;}
    if(status<500&&status!==429||attempt===2)fail('SOURCE_HTTP_'+status);
   }
   await delay(500*2**attempt,undefined,{signal});
  }
  fail('SOURCE_NETWORK_FAILED');
 }
 return {platform,async authenticate(){if(platform==='argenbet')await login();},
  async fetchWindow(agent,window,{signal,assertActive}){
   if(!agentIds[platform][agent])fail('AGENT_INVALID');
   if(platform==='ganamos'&&!jars.has(agent))await login(agent);
   const limit=platform==='argenbet'?30:500,rows=[],seen=new Set();
   for(let page=0;page<500;page++){
    assertActive();const params=platform==='argenbet'?new URLSearchParams({agentUserId:agentIds[platform][agent],dateFrom:window.low,dateTo:window.high,offset:String(page*limit),limit:String(limit)}):new URLSearchParams({date_from:window.start.replace(' ','T'),date_to:window.end.replace(' ','T'),username:'',role:'0',is_direct_structure:'false',is_higher_transaction_only:'false',is_withdrawal_transfers:'true',is_deposit_transfers:'true',is_bonus_deposits:'false',transfers_only:'true',page:String(page),count:String(limit)});
    if(platform==='argenbet'){params.append('operations[]','INCOME');params.append('operations[]','OUTCOME');}
    const endpoint=platform==='argenbet'?'/api/backoffice/v1/account-transfers/player':'/api/agent_admin/user/'+agentIds[platform][agent]+'/payment/history/';
    const body=await request(baseUrl+endpoint+'?'+params,agent,signal);
    const batch=platform==='argenbet'?body?.items:body?.status===0?body.result?.transfers:null;
    if(!Array.isArray(batch)||batch.length>limit)fail('SOURCE_RESPONSE_INVALID');
    for(const raw of batch){const row=normalizeRow(raw,platform,agent);if(seen.has(row.source_id))fail('SOURCE_ID_DUPLICATE');seen.add(row.source_id);
     const at=BigInt(timestamp(row.fecha_hora_utc).micros),lo=BigInt(timestamp(window.low).micros),hi=BigInt(timestamp(window.high).micros);
     if(at<lo||at>hi)fail('SOURCE_WINDOW_MISMATCH');if(at<hi)rows.push(row);
    }
    if(rows.length>100000)fail('SOURCE_ROW_LIMIT');
    if(batch.length<limit)return rows;
   }
   fail('SOURCE_PAGINATION_LIMIT');
  },
 };
}
async function fetchImportedDay(source,agent,day,options){
 const datasets=[];for(const window of windowsForDay(day))datasets.push(await source.fetchWindow(agent,window,options));
 const maps=datasets.map(rows=>new Map(rows.map(r=>[r.source_id,JSON.stringify(r)])));
 if(maps.some((m,i)=>m.size!==datasets[i].length))fail('SOURCE_ID_DUPLICATE');
 const halves=new Map([...maps[1],...maps[2]]);
 if(halves.size!==maps[1].size+maps[2].size||halves.size!==maps[0].size||[...maps[0]].some(([id,v])=>halves.get(id)!==v))fail('SOURCE_PARTITION_MISMATCH');
 const raw=datasets[0];return {platform:source.platform,agent,day,partitionVerified:true,sourceIds:raw.map(r=>r.source_id),rows:raw.filter(r=>!r.excluded),excludedIds:raw.filter(r=>r.excluded).map(r=>r.source_id),unsupportedIds:[],fetchedAt:new Date().toISOString(),sourceHash:createHash('sha256').update(JSON.stringify(raw)).digest('hex')};
}
module.exports={agentIds,identity,decimal,normalizeRow,mergeCookies,readBody,createPaginatedSource,fetchImportedDay};
