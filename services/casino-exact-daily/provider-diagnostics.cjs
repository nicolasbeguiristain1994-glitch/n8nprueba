'use strict';
// Explicit read-only probe: one known agent/day, bounded requests, no database.
const {setTimeout:delay}=require('node:timers/promises');
const {createPaginatedSource}=require('./paginated.cjs');
const {windowsForDay}=require('./transport.cjs');
const {closedDay}=require('./schedule.cjs');
const safe=value=>typeof value==='string'&&/^[A-Z0-9_]{1,80}$/i.test(value)?value:'UNKNOWN';
function errorInfo(error){return {name:safe(error?.name),code:safe(error?.code||error?.cause?.code),causes:Array.isArray(error?.cause?.errors)?error.cause.errors.slice(0,4).map(e=>safe(e.code)):[]};}
async function probe({platform=process.env.CASINO_EXACT_DAILY_SOURCE_PROBE,env=process.env,fetchImpl=fetch,log=value=>console.log(JSON.stringify(value)),paceMs=5000,timeoutMs=20000}={}){
 if(platform!=='argenbet')throw Error('PROBE_PLATFORM_INVALID');
 const until=closedDay(),events=[],controller=new AbortController(),deadline=controller.signal,timers=new Set();let calls=0,last=0;
 const timeout=()=>new DOMException('Provider deadline exceeded','TimeoutError');
 const deadlineTimer=setTimeout(()=>controller.abort(timeout()),120000);timers.add(deadlineTimer);
 const emit=e=>{const record={at:new Date().toISOString(),...e};events.push(record);log(record);};
 emit({event:'source_probe_started',platform,day:until,readOnly:true});
 const transport=async(url,options)=>{
  if(++calls>8)throw Error('PROBE_REQUEST_LIMIT');
  await delay(Math.max(0,paceMs-(Date.now()-last)),undefined,{signal:deadline});
  const stage=url.includes('/signin')?'login':url.includes('/exchange-token')?'refresh':'history';
  const start=Date.now(),requestController=new AbortController();
  // Keep an explicit timer/controller alive through response-body consumption.
  // A header-only success must not leave JSON parsing unbounded.
  const requestTimer=setTimeout(()=>{requestController.abort(timeout());timers.delete(requestTimer);},timeoutMs);timers.add(requestTimer);
  const signal=AbortSignal.any([deadline,options.signal,requestController.signal].filter(Boolean));
  emit({event:'source_probe_request',platform,stage});
  try{
   const response=await fetchImpl(url,{...options,signal});last=Date.now();
   emit({event:'source_probe_response',platform,stage,status:response.status,contentType:(response.headers.get('content-type')||'').split(';')[0],contentEncoding:(response.headers.get('content-encoding')||'identity').slice(0,30),durationMs:Date.now()-start});
   return response;
  }catch(error){last=Date.now();emit({event:'source_probe_network_error',platform,stage,durationMs:Date.now()-start,...errorInfo(error)});throw error;}
 };
 try{
  const source=createPaginatedSource(platform,env,transport);await source.authenticate();emit({event:'source_probe_authenticated',platform});
  const rows=await source.fetchWindow('adminbtc',windowsForDay(until)[0],{signal:deadline,assertActive(){deadline.throwIfAborted();}});
  emit({event:'source_probe_finished',platform,ok:true,rows:rows.length,calls});return {ok:true,events};
 }catch(error){emit({event:'source_probe_finished',platform,ok:false,...errorInfo(error),code:error?.name==='TimeoutError'?'REQUEST_TIMEOUT':safe(error?.code||error?.message),calls});return {ok:false,events};}
 finally{for(const timer of timers)clearTimeout(timer);}
}
if(require.main===module)probe().then(r=>{if(!r.ok)process.exitCode=1;}).catch(()=>{console.log(JSON.stringify({event:'source_probe_failed',code:'PROBE_FAILED'}));process.exitCode=1;});
module.exports={probe,errorInfo};
