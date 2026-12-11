'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {probe,errorInfo}=require('../provider-diagnostics.cjs');
test('provider diagnostics expose only safe error codes, never URL or credential text',()=>{
 const input=Object.assign(Error('https://secret.example/token'),{code:'secret token',cause:{errors:[{code:'ETIMEDOUT',address:'private'},{code:'ENETUNREACH'}]}});
 const report=errorInfo(input);assert.deepEqual(report,{name:'Error',code:'UNKNOWN',causes:['ETIMEDOUT','ENETUNREACH']});assert.doesNotMatch(JSON.stringify(report),/https|token|private/);
});
test('source probe reads a single agent and exits without a database',async()=>{
 const events=[],urls=[];
 const r=await probe({platform:'argenbet',env:{ARGENBET_ADMIN_USER:'fixture',ARGENBET_ADMIN_PASSWORD:'secret'},paceMs:0,log:e=>events.push(e),fetchImpl:async(url,options)=>{
  urls.push(url);assert.equal(options.redirect,'error');
  return new Response(JSON.stringify(url.endsWith('/signin')?{meta:{accessToken:'secret-token'}}:{items:[]}),{headers:{'content-type':'application/json'}});
 }});
 assert.equal(r.ok,true);assert.equal(urls.length,2);assert.equal(new URL(urls[1]).searchParams.get('agentUserId'),'637249');
 assert.equal(events.at(-1).rows,0);assert.doesNotMatch(JSON.stringify(events),/secret|fixture|Bearer/);
});
test('probe rejects any unintended platform before issuing a request',async()=>{
 let called=false;await assert.rejects(probe({platform:'ganamos',fetchImpl:async()=>{called=true;}}),/PROBE_PLATFORM_INVALID/);assert.equal(called,false);
});
test('probe bounds response bodies, even after HTTP headers have succeeded',async()=>{
 const start=Date.now(),events=[];
 const result=await probe({platform:'argenbet',env:{ARGENBET_ADMIN_USER:'fixture',ARGENBET_ADMIN_PASSWORD:'secret'},paceMs:0,timeoutMs:20,log:e=>events.push(e),fetchImpl:async(url,options)=>{
  return new Response(new ReadableStream({start(c){options.signal.addEventListener('abort',()=>c.error(options.signal.reason),{once:true});}}),{headers:{'content-type':'application/json'}});
 }});
 assert.equal(result.ok,false);assert.ok(Date.now()-start<1000);assert.doesNotMatch(JSON.stringify(events),/secret|fixture/);
});
