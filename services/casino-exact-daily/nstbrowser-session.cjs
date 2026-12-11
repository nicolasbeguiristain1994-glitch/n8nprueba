'use strict';
// Local Nstbrowser attachment. Never changes profile settings, reads
// cookies, or exports authentication headers. The API key stays in memory.
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const {randomUUID}=require('node:crypto');
const {agentIds}=require('./paginated.cjs');
const execFileAsync=promisify(execFile);
const API='http://127.0.0.1:8848/api/v2';
const SERVICE='com.whatsapp-automation.nstbrowser-local-api';
const ACCOUNT='casino-local-daily';
const ORIGINS=Object.freeze({ganamos:'https://agents.ganamosnet.org',argenbet:'https://admin.argenbet.net'});
async function backgroundPage(browser){
  const control=await browser.target().createCDPSession();
  const marker='about:blank#casino-download-'+randomUUID();
  let targetId;
  try{
    ({targetId}=await control.send('Target.createTarget',{url:marker,background:true}));
    const target=await browser.waitForTarget(t=>t.url()===marker,{timeout:15000});
    const page=await target.page();
    if(!page)throw Error('NST_BACKGROUND_PAGE_UNAVAILABLE');
    return page;
  }catch(e){
    if(targetId)await control.send('Target.closeTarget',{targetId}).catch(()=>{});
    throw e;
  }finally{await control.detach();}
}
function fail(code){throw Object.assign(new Error(code),{code});}
function sourceUrl(value,platform){
  let u;try{u=new URL(value);}catch{fail('SOURCE_URL_INVALID');}
  if(!ORIGINS[platform]||u.origin!==ORIGINS[platform]||u.username||u.password)fail('SOURCE_OUTSIDE_SCOPE');
  return u;
}
function localDebugger(value){
  let u;try{u=new URL(value);}catch{fail('NST_DEBUGGER_INVALID');}
  if(!['ws:','wss:'].includes(u.protocol)||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||!/^\/devtools\/browser\/[a-zA-Z0-9-]+$/.test(u.pathname))fail('NST_DEBUGGER_NOT_LOCAL');
  return u.toString();
}
function allowedRequest({url,method,type,topLevel},platform){
  const u=new URL(url);
  if(topLevel){if(u.protocol==='about:')return true;sourceUrl(url,platform);}
  if(!['http:','https:'].includes(u.protocol))return ['about:','data:','blob:'].includes(u.protocol);
  if(u.origin!==ORIGINS[platform]){
    // Static dependencies referenced by the provider's normal page. Never
    // navigate to them, submit forms, or send report/API requests to them.
    return !topLevel && u.protocol==='https:' && !u.username && !u.password &&
      method==='GET' && ['script','stylesheet','image','font','manifest'].includes(type) &&
      ((platform==='ganamos' && u.hostname==='servicepipe.tech') ||
       (platform==='argenbet' && u.hostname==='3hop.to' && u.pathname.startsWith('/fe-static/')));
  }
  if(['GET','HEAD','OPTIONS'].includes(method))return true;
  const logins=platform==='ganamos'?['/api/user/login','/api/user/logout']:['/api/backoffice/v1/auth/signin','/api/backoffice/v1/auth/exchange-token','/api/backoffice/v1/auth/signout'];
  return method==='POST' && logins.includes(u.pathname.replace(/\/$/,''));
}
function reportRequest(url,platform){
  const u=sourceUrl(url,platform);
  return platform==='argenbet'?u.pathname==='/api/backoffice/v1/account-transfers/player':/\/payment\/history\/?$/.test(u.pathname);
}
function reportMatches(url,platform,scope){
  if(!scope)return false;
  try{
    assertAgent(platform,scope.agent);
    const {closedDay,validDay}=require('./schedule.cjs');
    if(!validDay(scope.day)||scope.day>closedDay())return false;
    const u=sourceUrl(url,platform);
    if(platform==='ganamos'){
      const expected=new URL(require('./browser-bundle.cjs').reportUrl(scope.agent,scope.day,scope.window,scope.page));
      u.searchParams.sort();expected.searchParams.sort();return u.href===expected.href;
    }
    const w=require('./transport.cjs').windowsForDay(scope.day).find(w=>w.name===scope.window);
    if(!w||u.pathname!=='/api/backoffice/v1/account-transfers/player')return false;
    const expected={agentUserId:agentIds.argenbet[scope.agent],dateFrom:new Date(w.low).toISOString(),dateTo:new Date(w.high).toISOString(),offset:String(scope.offset),limit:String(scope.limit)};
    return Object.entries(expected).every(([k,v])=>u.searchParams.getAll(k).length===1&&u.searchParams.get(k)===v)&&u.searchParams.getAll('operations[]').sort().join(',')==='INCOME,OUTCOME'&&[...u.searchParams.keys()].every(k=>Object.hasOwn(expected,k)||k==='operations[]');
  }catch{return false;}
}
function assertAgent(platform,agent){if(!agentIds[platform]?.[agent]||!ORIGINS[platform])fail('AGENT_OUTSIDE_SCOPE');return agentIds[platform][agent];}
// Observe the provider's own one-time token refresh. Never read tokens or
// initiate authentication here; only permit the same request after its success.
function authRefreshGate(platform){
 let pending=null,refresh=null,successful=false,attempted=false,retried=false;
 return {
  reset(){pending=null;refresh=null;successful=false;attempted=false;retried=false;},
  report(url,status){
   if(platform!=='argenbet')return 'normal';
   if(status===401){if(attempted)return 'failed';attempted=true;pending=url;return 'waiting';}
   if(pending&&status===200)return successful?'recovered':'failed';
   return 'normal';
  },
  request(r){if(!pending||refresh)return;try{const u=new URL(r.url());if(u.origin===ORIGINS.argenbet&&u.pathname==='/api/backoffice/v1/auth/exchange-token'&&r.method()==='POST')refresh=r;}catch{}},
  response(r){if(!refresh||r.request()!==refresh)return null;if(r.status()!==200)return 'failed';successful=true;return 'refreshed';},
  retry(url){if(!successful||retried||url!==pending)return false;retried=true;return true;},
  waiting(){return pending!==null;}
 };
}
async function readApiKey(){
  let result;
  try{result=await execFileAsync('/usr/bin/security',['find-generic-password','-a',ACCOUNT,'-s',SERVICE,'-w'],{timeout:90000,maxBuffer:8192});}
  catch{fail('NST_KEYCHAIN_ACCESS_REQUIRED');}
  const key=result.stdout.trim();result.stdout='';
  if(!key||key.length>4096||/[\r\n]/.test(key))fail('NST_KEYCHAIN_ENTRY_INVALID');
  return key;
}
async function attach({profileName,profileId,startExisting=false,readKey=readApiKey,fetchImpl=fetch,connectBrowser,shouldStop=()=>false}={}){
  if(!profileName&&!profileId)fail('NST_PROFILE_REQUIRED');
  let key=await readKey();
  async function get(route){
    if(route!=='/browsers'&&!/^\/browsers\/[a-zA-Z0-9-]+\/debugger$/.test(route))fail('NST_API_OUTSIDE_SCOPE');
    let response;
    try{response=await fetchImpl(API+route,{method:'GET',headers:{'x-api-key':key},redirect:'error',signal:AbortSignal.timeout(15000)});}catch{fail('NST_LOCAL_API_UNAVAILABLE');}
    if(!response.ok)fail('NST_LOCAL_API_HTTP_'+response.status);
    const body=await response.json().catch(()=>null);
    if(!body||body.err===true||![0,200].includes(body.code))fail('NST_LOCAL_API_REJECTED');
    return body.data;
  }
  let browser,profile;
  try{
    let profiles=await get('/browsers');
    // Nstbrowser returns null (200/err=false) when no browser is running.
    // Only a configured existing profile ID may be started in that case.
    if(profiles===null)profiles=[];
    if(startExisting && profileId && /^[a-zA-Z0-9-]+$/.test(profileId) && Array.isArray(profiles) && !profiles.some(p=>p.profileId===profileId&&p.running)){
      // Start only the configured existing ID, without configuration overrides.
      let response;
      try{response=await fetchImpl(API+'/browsers/'+profileId,{method:'POST',headers:{'x-api-key':key},redirect:'error',signal:AbortSignal.timeout(60000)});}catch{fail('NST_PROFILE_START_FAILED');}
      const body=await response.json().catch(()=>null);
      if(!response.ok||!body||body.err===true||![0,200].includes(body.code))fail('NST_PROFILE_START_REJECTED');
      profiles=await get('/browsers');
    }
    if(!Array.isArray(profiles))fail('NST_PROFILE_LIST_INVALID');
    const matches=profiles.filter(p=>profileId?p.profileId===profileId:p.name===profileName);
    if(matches.length!==1||!matches[0].running)fail('NST_AUTHORIZED_PROFILE_NOT_RUNNING');
    profile=matches[0];
    if(profileName&&profile.name!==profileName)fail('NST_PROFILE_IDENTITY_CHANGED');
    if(!/^[a-zA-Z0-9-]+$/.test(profile.profileId))fail('NST_PROFILE_ID_INVALID');
    const debuggerData=await get('/browsers/'+profile.profileId+'/debugger');
    const endpoint=localDebugger(debuggerData?.webSocketDebuggerUrl);
    const connect=connectBrowser||((await import('puppeteer')).default.connect);
    browser=await connect({browserWSEndpoint:endpoint,defaultViewport:null,protocolTimeout:20000});
  }finally{key='';}
  // Only pages created by this run are used or closed. Existing tabs are never
  // enumerated for content, navigated, or closed; the profile itself stays open.
  const owned=new Set();let lastReportAt=0,reportQueue=Promise.resolve();
  return {
    profile:{id:profile.profileId,name:profile.name,kernel:profile.kernelMillis},
    async page(platform){
      if(!ORIGINS[platform])fail('SOURCE_OUTSIDE_SCOPE');
      const page=await backgroundPage(browser);owned.add(page);page.setDefaultTimeout(20000);page.on('dialog',dialog=>void dialog.dismiss().catch(()=>{}));
      let reportScope=null,consumedScope=null;const refreshGate=authRefreshGate(platform);
      page.authorizeReport=scope=>{assertAgent(platform,scope.agent);reportScope={...scope};consumedScope=null;refreshGate.reset();};
      page.clearReportScope=()=>{reportScope=null;consumedScope=null;refreshGate.reset();};
      page.on('response',response=>{try{if(consumedScope&&reportMatches(response.url(),platform,consumedScope))refreshGate.report(response.url(),response.status());else refreshGate.response(response);}catch{}});
      await page.setCacheEnabled(false);
      await page.setRequestInterception(true);
      page.on('request',request=>{
        try{
          if(shouldStop())throw Error('STOPPED_BY_OWNER');
          if(!allowedRequest({url:request.url(),method:request.method(),type:request.resourceType?.(),topLevel:request.isNavigationRequest()&&request.frame()===page.mainFrame()},platform))throw Error('REQUEST_OUTSIDE_SCOPE');
          if(platform==='argenbet'&&new URL(request.url()).origin===ORIGINS.argenbet&&/account.*(?:transfers|transaction)/.test(new URL(request.url()).pathname)&&new URL(request.url()).pathname!=='/api/backoffice/v1/account-transfers/player')throw Error('REPORT_OUTSIDE_SCOPE');
          refreshGate.request(request);
          if(['http:','https:'].includes(new URL(request.url()).protocol)&&new URL(request.url()).origin===ORIGINS[platform]&&reportRequest(request.url(),platform)){
            const chain=request.redirectChain?.()||[];
            const sameRedirect=chain.length===1&&[307,308].includes(chain[0].response()?.status())&&chain[0].url()===request.url();
            const refreshedRetry=request.method()==='GET'&&refreshGate.retry(request.url());
            const scope=reportScope||((sameRedirect||refreshedRetry)?consumedScope:null);
            if(request.method()!=='GET'||!reportMatches(request.url(),platform,scope))throw Error('REPORT_OUTSIDE_SCOPE');
            consumedScope={...scope};reportScope=null;
            reportQueue=reportQueue.then(async()=>{await new Promise(resolve=>setTimeout(resolve,Math.max(0,lastReportAt+15000-Date.now())));if(shouldStop()){await request.abort('blockedbyclient').catch(()=>{});return;}lastReportAt=Date.now();if(!page.isClosed())await request.continue().catch(()=>{});});
          }else void request.continue().catch(()=>{});
        }catch{void request.abort('blockedbyclient').catch(()=>{});}
      });
      return page;
    },
    async closePage(page){if(!owned.has(page))fail('PAGE_NOT_OWNED');await page.close();owned.delete(page);},
    async disconnect(){for(const p of owned)if(!p.isClosed())await p.close().catch(()=>{});owned.clear();await browser.disconnect();}
  };
}
module.exports={authRefreshGate,attach,backgroundPage,allowedRequest,reportRequest,reportMatches,readApiKey,sourceUrl,localDebugger,assertAgent,ORIGINS,SERVICE,ACCOUNT};
