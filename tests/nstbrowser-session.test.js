'use strict';
const {attach,backgroundPage,allowedRequest,reportMatches,sourceUrl,localDebugger,assertAgent}=require('../services/casino-exact-daily/nstbrowser-session.cjs');
test('only the two exact source origins and eleven enrolled accounts are allowed',()=>{
  expect(sourceUrl('https://agents.ganamosnet.org/','ganamos').hostname).toBe('agents.ganamosnet.org');
  for(const u of ['http://agents.ganamosnet.org/','https://agents.ganamosnet.org.evil.test/','https://u:p@agents.ganamosnet.org/','https://admin.argenbet.net/'])expect(()=>sourceUrl(u,'ganamos')).toThrow();
  expect(assertAgent('ganamos','duendeverde')).toBe('39175278');
  expect(assertAgent('argenbet','duendeverde')).toBe('913165');
  expect(()=>assertAgent('argenbet','adminfara')).toThrow();
  expect(()=>assertAgent('zeus','facuadmin1')).toThrow();
});
test('the debugger cannot redirect to an external machine or carry credentials',()=>{
  expect(localDebugger('ws://127.0.0.1:9222/devtools/browser/abc-123')).toContain('127.0.0.1');
  for(const u of ['ws://example.com/devtools/browser/abc','ws://127.0.0.1/devtools/browser/abc?key=x','ws://u:p@localhost/devtools/browser/abc','https://localhost/devtools/browser/abc'])expect(()=>localDebugger(u)).toThrow();
});
test('no fallback to another profile and no profile mutation',async()=>{
  const fetchImpl=jest.fn(async()=>({ok:true,json:async()=>({code:200,data:[{profileId:'other',name:'Other',running:true}]})}));
  await expect(attach({profileName:'Activa-Commando BD',readKey:async()=> 'test-only',fetchImpl})).rejects.toThrow('NST_AUTHORIZED_PROFILE_NOT_RUNNING');
  expect(fetchImpl).toHaveBeenCalledTimes(1);
  expect(fetchImpl.mock.calls[0][1].method).toBe('GET');
});
test('successful attachment scopes operations and disconnect never closes the browser',async()=>{
  const requests=[];let onRequest;
  const p={setDefaultTimeout:jest.fn(),setCacheEnabled:jest.fn(),setRequestInterception:jest.fn(),on:jest.fn((event,fn)=>{if(event==='request')onRequest=fn;}),mainFrame:()=> 'main',close:jest.fn(async()=>{}),isClosed:()=>false};
  let marker;
  const control={send:jest.fn(async(name,args)=>{if(name==='Target.createTarget')marker=args.url;return {targetId:'owned'};}),detach:jest.fn()};
  const browser={target:()=>({createCDPSession:async()=>control}),waitForTarget:jest.fn(async predicate=>{expect(predicate({url:()=>marker})).toBe(true);return {page:async()=>p};}),disconnect:jest.fn(),close:jest.fn()};
  const fetchImpl=jest.fn(async url=>{requests.push(url);return {ok:true,json:async()=>({code:200,data:url.endsWith('/debugger')?{webSocketDebuggerUrl:'ws://127.0.0.1:9999/devtools/browser/abc'}:[{profileId:'approved',name:'Activa-Commando BD',running:true}]})};});
  const s=await attach({profileName:'Activa-Commando BD',readKey:async()=> 'test-only',fetchImpl,connectBrowser:async()=>browser});
  const page=await s.page('ganamos');
  expect(control.send).toHaveBeenCalledWith('Target.createTarget',expect.objectContaining({background:true}));
  const make=(url,method='GET')=>({url:()=>url,method:()=>method,isNavigationRequest:()=>true,frame:()=> 'main',continue:jest.fn(async()=>{}),abort:jest.fn(async()=>{})});
  const external=make('https://unrelated.test/'),payment=make('https://agents.ganamosnet.org/api/pay','POST'),report=make('https://agents.ganamosnet.org/api/agent_admin/user/23851783/payment/history/');
  onRequest(external);onRequest(payment);onRequest(report);
  expect(external.abort).toHaveBeenCalled();expect(payment.abort).toHaveBeenCalled();expect(report.abort).toHaveBeenCalled();
  await expect(s.closePage({})).rejects.toThrow('PAGE_NOT_OWNED');
  await s.disconnect();expect(p.close).toHaveBeenCalledTimes(1);expect(browser.disconnect).toHaveBeenCalledTimes(1);expect(browser.close).not.toHaveBeenCalled();
  expect(requests.every(u=>u.startsWith('http://127.0.0.1:8848/api/v2/browsers'))).toBe(true);
});
test('a failed background-page attachment closes only the created target',async()=>{
  const control={send:jest.fn(async()=>({targetId:'own-target'})),detach:jest.fn()};
  const browser={target:()=>({createCDPSession:async()=>control}),waitForTarget:async()=>{throw Error('timeout');}};
  await expect(backgroundPage(browser)).rejects.toThrow('timeout');
  expect(control.send).toHaveBeenCalledWith('Target.closeTarget',{targetId:'own-target'});
  expect(control.detach).toHaveBeenCalled();
});

 test('static dependencies cannot become navigation or write destinations',()=>{
 const q={url:'https://3hop.to/fe-static/build/assets/main.js',method:'GET',type:'script',topLevel:false};
 expect(allowedRequest(q,'argenbet')).toBe(true);
 expect(()=>allowedRequest({...q,topLevel:true},'argenbet')).toThrow();
 expect(allowedRequest({...q,method:'POST'},'argenbet')).toBe(false);
 expect(allowedRequest({...q,type:'fetch'},'argenbet')).toBe(false);
 expect(allowedRequest({...q,url:'https://3hop.to/api/data'},'argenbet')).toBe(false);
 });
 test('reports require the exact agent, closed window, filters and page',()=>{
 const scope={agent:'adminbtc',day:'2026-11-01',window:'full',page:0};
 const url=require('../services/casino-exact-daily/browser-bundle.cjs').reportUrl(scope.agent,scope.day,scope.window,scope.page);
 expect(reportMatches(url,'ganamos',scope)).toBe(true);
 expect(reportMatches(url,'ganamos',null)).toBe(false);
 expect(reportMatches(url,'ganamos',{...scope,agent:'adminroyal'})).toBe(false);
 expect(reportMatches(url+'&extra=true','ganamos',scope)).toBe(false);
 const r=require('../services/casino-exact-daily/nstbrowser-evidence.cjs').expectedRange(scope.agent,scope.day,scope.window);
 const params=new URLSearchParams({...r,offset:'0',limit:'100'});params.append('operations[]','INCOME');params.append('operations[]','OUTCOME');
 const arg='https://admin.argenbet.net/api/backoffice/v1/account-transfers/player?'+params;
 expect(reportMatches(arg,'argenbet',{...scope,offset:0,limit:100})).toBe(true);
 expect(reportMatches(arg,'argenbet',{...scope,offset:100,limit:100})).toBe(false);
 expect(reportMatches(arg+'&playerId=1','argenbet',{...scope,offset:0,limit:100})).toBe(false);
 });

test.each([[],null])('starting a stopped configured profile (%j) uses only its ID and no settings overrides',async(empty)=>{
 const calls=[];const fetchImpl=async(url,opts)=>{calls.push({url,opts});return {ok:true,json:async()=>({code:200,data:url.endsWith('/debugger')?{webSocketDebuggerUrl:'ws://127.0.0.1:9/devtools/browser/abc'}:opts.method==='POST'?{profileId:'approved'}:calls.length===1?empty:[{profileId:'approved',name:'Known',running:true}]})};};
 const browser={disconnect:jest.fn()};const session=await attach({profileId:'approved',profileName:'Known',startExisting:true,readKey:async()=> 'test-only',fetchImpl,connectBrowser:async()=>browser});await session.disconnect();
 expect(calls.filter(c=>c.opts.method==='POST').map(c=>c.url)).toEqual(['http://127.0.0.1:8848/api/v2/browsers/approved']);expect(calls[1].opts.body).toBeUndefined();
});

test('a stop signal cancels a report already queued for rate limiting',async()=>{
 jest.useFakeTimers();let stopped=false,onRequest,marker;
 const p={setDefaultTimeout(){},async setCacheEnabled(){},async setRequestInterception(){},on(event,fn){if(event==='request')onRequest=fn;},mainFrame:()=> 'main',isClosed:()=>false,async close(){}};
 const control={async send(name,args){if(name==='Target.createTarget')marker=args.url;return {targetId:'owned'};},async detach(){}};
 const browser={target:()=>({createCDPSession:async()=>control}),waitForTarget:async()=>({page:async()=>p}),async disconnect(){}};
 const fetchImpl=async url=>({ok:true,json:async()=>({code:200,data:url.endsWith('/debugger')?{webSocketDebuggerUrl:'ws://127.0.0.1:9/devtools/browser/test'}:[{profileId:'approved',name:'Known',running:true}]})});
 const s=await attach({profileId:'approved',profileName:'Known',readKey:async()=> 'test-only',fetchImpl,connectBrowser:async()=>browser,shouldStop:()=>stopped});
 try{
  const page=await s.page('ganamos'),scope={agent:'adminbtc',day:'2026-11-01',window:'full',page:0};page.authorizeReport(scope);
  const url=require('../services/casino-exact-daily/browser-bundle.cjs').reportUrl(scope.agent,scope.day,scope.window,0);
  const request={url:()=>url,method:()=> 'GET',isNavigationRequest:()=>true,frame:()=> 'main',redirectChain:()=>[],continue:jest.fn(async()=>{}),abort:jest.fn(async()=>{})};
  onRequest(request);await Promise.resolve();stopped=true;await jest.runAllTimersAsync();
  expect(request.abort).toHaveBeenCalledWith('blockedbyclient');expect(request.continue).not.toHaveBeenCalled();
 }finally{await s.disconnect();jest.useRealTimers();}
});
