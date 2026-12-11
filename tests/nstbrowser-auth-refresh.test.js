'use strict';
const {EventEmitter}=require('node:events');
const {authRefreshGate}=require('../services/casino-exact-daily/nstbrowser-session.cjs');
const {receive}=require('../services/casino-exact-daily/nstbrowser-collectors.cjs');
const scope={agent:'adminbtc',day:'2026-11-07',window:'firstHalf',offset:45,limit:15};
const range=require('../services/casino-exact-daily/nstbrowser-evidence.cjs').expectedRange(scope.agent,scope.day,scope.window);
const params=new URLSearchParams({...range,offset:'45',limit:'15'});params.append('operations[]','INCOME');params.append('operations[]','OUTCOME');
const url='https://admin.argenbet.net/api/backoffice/v1/account-transfers/player?'+params;
const authUrl='https://admin.argenbet.net/api/backoffice/v1/auth/exchange-token';
const request=(u=authUrl,method='POST')=>({url:()=>u,method:()=>method});
const response=(u,status,req=request(u,'GET'),text='{"original":true}')=>({url:()=>u,status:()=>status,request:()=>req,text:async()=>text,headers:()=>({'content-type':'application/json'})});
test('renewal permits one exact retry only after a subsequent successful normal exchange',()=>{
 const g=authRefreshGate('argenbet'),old=request();g.request(old);g.response(response(authUrl,200,old));expect(g.retry(url)).toBe(false);
 expect(g.report(url,401)).toBe('waiting');const wrong=request('https://elsewhere.test/auth/exchange-token');g.request(wrong);g.response(response(authUrl,200,wrong));expect(g.retry(url)).toBe(false);
 const auth=request();g.request(auth);expect(g.response(response(authUrl,200,request()))).toBeNull();expect(g.retry(url)).toBe(false);
 expect(g.response(response(authUrl,200,auth))).toBe('refreshed');expect(g.retry(url+'&agent=other')).toBe(false);expect(g.retry(url)).toBe(true);expect(g.retry(url)).toBe(false);expect(g.report(url,401)).toBe('failed');g.reset();expect(g.retry(url)).toBe(false);
});
test('capture preserves actual 200 bytes after the official refresh; it never accepts the 401 body',async()=>{
 const page=new EventEmitter(),capture=receive(page,'argenbet',scope),original=' { "rows" : [] }\n';page.emit('response',response(url,401,undefined,'rejected'));
 const auth=request();page.emit('request',auth);page.emit('response',response(authUrl,200,auth));page.emit('response',response(url,200,undefined,original));
 const r=await capture.promise;expect(r.status).toBe(200);expect(r.text).toBe(original);expect(r.sessionRefreshed).toBe(true);expect(page.listenerCount('response')).toBe(0);expect(page.listenerCount('request')).toBe(0);
});
test.each([401,403,500])('failed normal refresh (%i) stops the source',async status=>{
 const page=new EventEmitter(),capture=receive(page,'argenbet',scope);page.emit('response',response(url,401));const auth=request();page.emit('request',auth);page.emit('response',response(authUrl,status,auth));await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_401');
});
test('second report rejection cannot initiate another renewal',async()=>{
 const page=new EventEmitter(),capture=receive(page,'argenbet',scope);page.emit('response',response(url,401));const auth=request();page.emit('request',auth);page.emit('response',response(authUrl,200,auth));page.emit('response',response(url,401));await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_401');
});
test.each([403,304])('report HTTP %i fails immediately without conversion',async status=>{
 const page=new EventEmitter(),capture=receive(page,'argenbet',scope);page.emit('response',response(url,status));await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_'+status);
});
test('missing refresh times out as a terminal 401, not a retryable network timeout',async()=>{
 jest.useFakeTimers();const page=new EventEmitter(),capture=receive(page,'argenbet',scope);try{page.emit('response',response(url,401));await jest.advanceTimersByTimeAsync(45000);await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_401');}finally{capture.cancel();jest.useRealTimers();}
});
test('a failed request while renewal is pending is a terminal authentication failure',async()=>{
 const page=new EventEmitter(),capture=receive(page,'argenbet',scope);page.emit('response',response(url,401));page.emit('requestfailed',request(url,'GET'));await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_401');
});
test('Ganamos 401 remains an immediate rejection',async()=>{
 const page=new EventEmitter(),s={agent:'adminbtc',day:'2026-11-07',window:'full',page:0},u=require('../services/casino-exact-daily/browser-bundle.cjs').reportUrl(s.agent,s.day,s.window,0),capture=receive(page,'ganamos',s);page.emit('response',response(u,401));await expect(capture.promise).rejects.toThrow('BROWSER_SOURCE_HTTP_401');
});
test('browser interception allows exactly one renewed request and preserves page scope',async()=>{
 jest.useFakeTimers();const {attach}=require('../services/casino-exact-daily/nstbrowser-session.cjs');let marker;
 const page=new EventEmitter();Object.assign(page,{setDefaultTimeout(){},async setCacheEnabled(){},async setRequestInterception(){},mainFrame:()=> 'main',isClosed:()=>false,async close(){}});
 const browser={target:()=>({createCDPSession:async()=>({async send(name,args){if(name==='Target.createTarget')marker=args.url;return {targetId:'own'};},async detach(){}})}),waitForTarget:async()=>({page:async()=>page}),async disconnect(){}};
 const fetchImpl=async u=>({ok:true,json:async()=>({code:200,data:u.endsWith('/debugger')?{webSocketDebuggerUrl:'ws://127.0.0.1:9/devtools/browser/owned'}:[{profileId:'approved',name:'Known',running:true}]})});
 const session=await attach({profileId:'approved',profileName:'Known',readKey:async()=> 'test-only',fetchImpl,connectBrowser:async()=>browser});
 const req=(u,method='GET')=>({...request(u,method),resourceType:()=> 'xhr',isNavigationRequest:()=>false,frame:()=> 'main',redirectChain:()=>[],continue:jest.fn(async()=>{}),abort:jest.fn(async()=>{})});
 try{const p=await session.page('argenbet');p.authorizeReport(scope);const first=req(url);p.emit('request',first);await jest.advanceTimersByTimeAsync(15000);expect(first.continue).toHaveBeenCalledTimes(1);p.emit('response',response(url,401,first));
  const premature=req(url);p.emit('request',premature);expect(premature.abort).toHaveBeenCalled();
  const auth=req(authUrl,'POST');p.emit('request',auth);expect(auth.continue).toHaveBeenCalled();p.emit('response',response(authUrl,200,auth));
  const changed=req(url.replace('offset=45','offset=60'));p.emit('request',changed);expect(changed.abort).toHaveBeenCalled();
  const retry=req(url);p.emit('request',retry);await jest.advanceTimersByTimeAsync(15000);expect(retry.continue).toHaveBeenCalledTimes(1);
  const duplicate=req(url);p.emit('request',duplicate);expect(duplicate.abort).toHaveBeenCalled();
  p.emit('response',response(url,401,retry));const secondAuth=req(authUrl,'POST');p.emit('request',secondAuth);p.emit('response',response(authUrl,200,secondAuth));const third=req(url);p.emit('request',third);expect(third.abort).toHaveBeenCalled();
 }finally{await session.disconnect();jest.useRealTimers();}
});
