'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const {ORIGINS,assertAgent,reportMatches,authRefreshGate}=require('./nstbrowser-session.cjs');
const {expectedRange,originalHar,providerBlock}=require('./nstbrowser-evidence.cjs');
const gan=require('./browser-bundle.cjs'),arg=require('./argenbet-browser-bundle.cjs');
const {windowsForDay}=require('./transport.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const folders={adminbtc:'Betcoin',adminzeus:'Ofizeus',adminroyal:'Royal',admbigwin:'Bigwin',adminfara:'Farabet',adminimperio:'Imperio',duendeverde:'El Duende'};
function fail(code){throw Object.assign(Error(code),{code});}
function safeCode(e){return /^[A-Z0-9_]+$/.test(e.code||e.message||'')?(e.code||e.message):/ERR_NAME_NOT_RESOLVED/.test(e.message)?'NST_BROWSER_DNS_FAILURE':/net::(ERR_[A-Z_]+)/.test(e.message)?'BROWSER_'+e.message.match(/net::(ERR_[A-Z_]+)/)[1]:/timeout|timed out/i.test(e.message)?'BROWSER_TIMEOUT':'BROWSER_CONTROL_FAILED';}
function save(file,value){fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});const tmp=file+'.tmp-'+process.pid;fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n',{mode:0o600});fs.renameSync(tmp,file);}
async function poll(page,fn,args=[],timeout=20000){const end=Date.now()+timeout;while(Date.now()<end){const x=await page.evaluate(fn,...args);if(x)return x;await sleep(300);}fail('BROWSER_CONTROLS_UNAVAILABLE');}
async function checkPage(page){
 const flags=await page.evaluate(()=>({body:document.body?.innerText.slice(0,3000)||'',verification:!!document.querySelector('.login-blocked,[class*="two-factor-login"],iframe[src*="recaptcha"],iframe[src*="hcaptcha"]')}));
 if(flags.verification||providerBlock(200,flags.body))fail('PROVIDER_VERIFICATION_REQUIRED');
}
async function fill(page,selector,value){
 await page.evaluate((selector,value)=>{const e=document.querySelector(selector);if(!e||e.disabled||e.readOnly)throw Error('BROWSER_INPUT_UNAVAILABLE');e.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},selector,value);
}
async function clickText(page,selector,text){
 return page.evaluate((selector,text)=>{const es=[...document.querySelectorAll(selector)].filter(e=>e.textContent.trim().toLowerCase()===text.toLowerCase()&&e.getBoundingClientRect().width);if(es.length!==1)throw Error('BROWSER_CONTROL_AMBIGUOUS');es[0].click();return true;},selector,text);
}
function panelUrl(agent,day,window,limit=15){
 assertAgent('argenbet',agent);const r=expectedRange(agent,day,window);
 return ORIGINS.argenbet+'/transactions/player?'+new URLSearchParams({dateFrom:r.dateFrom,dateTo:r.dateTo,limit:String(limit),deposits:'true',withdrawals:'true',bonuses:'false',onlyDirectPlayers:'false',byHigherPrice:'false'});
}
function receive(page,platform,scope){
 let timer,done=false,resolve,reject;const refreshGate=authRefreshGate(platform);
 const promise=new Promise((res,rej)=>{resolve=res;reject=rej;});
 function end(err,result){if(done)return;done=true;clearTimeout(timer);page.off('response',listener);page.off('requestfailed',failed);page.off('request',requested);err?reject(err):resolve(result);}
 async function listener(response){
  if(!reportMatches(response.url(),platform,scope)){if(refreshGate.response(response)==='failed')end(Object.assign(Error('BROWSER_SOURCE_HTTP_401'),{code:'BROWSER_SOURCE_HTTP_401'}));return;}
  try{
   const refresh=refreshGate.report(response.url(),response.status());
   if(refresh==='waiting'){clearTimeout(timer);timer=setTimeout(()=>end(Object.assign(Error('BROWSER_SOURCE_HTTP_401'),{code:'BROWSER_SOURCE_HTTP_401'})),45000);return;}
   if(refresh==='failed')fail('BROWSER_SOURCE_HTTP_401');
   if(response.status()!==200)fail('BROWSER_SOURCE_HTTP_'+response.status());
   const text=await response.text(),mimeType=response.headers()['content-type']||'';
   if(!/^application\/json(?:;|$)/i.test(mimeType))fail(providerBlock(response.status(),text)||'BROWSER_NON_JSON');
   end(null,{url:response.url(),status:response.status(),text,mimeType,startedAt:new Date().toISOString(),sessionRefreshed:refreshGate.waiting()});
  }catch(e){end(e);}
 }
 function requested(request){refreshGate.request(request);}
 function failed(request){if(reportMatches(request.url(),platform,scope)){const code=refreshGate.waiting()?'BROWSER_SOURCE_HTTP_401':'BROWSER_REPORT_NETWORK_FAILED';end(Object.assign(Error(code),{code}));}}
 page.on('response',listener);page.on('requestfailed',failed);page.on('request',requested);timer=setTimeout(()=>end(Object.assign(Error('BROWSER_REPORT_TIMEOUT'),{code:'BROWSER_REPORT_TIMEOUT'})),90000);
 promise.catch(()=>{});return {promise,cancel(){end(Object.assign(Error('BROWSER_REPORT_CANCELLED'),{code:'BROWSER_REPORT_CANCELLED'}));}};
}
function writeDownload(bytes,{platform,agent,day,window,page=0},downloadsRoot){
 const digest=createHash('sha256').update(bytes).digest('hex'),format=platform==='ganamos'?'JSON':'HAR',ext=format.toLowerCase();
 const dir=path.join(downloadsRoot,folders[agent],format,day);fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const file=path.join(dir,[platform,agent,day,window,'page'+page,digest.slice(0,16)].join('-')+'.'+ext);
 if(fs.existsSync(file)){if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==digest)fail('DOWNLOAD_HASH_CONFLICT');}
 else fs.writeFileSync(file,bytes,{mode:0o600,flag:'wx'});
 if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==digest)fail('DOWNLOAD_HASH_MISMATCH');
 return {file,sha256:digest,bytes:bytes.length};
}
async function argenIdentity(page,agent,onObserved=()=>{}){
 const id=assertAgent('argenbet',agent);
 const opened=await page.evaluate(()=>!!document.querySelector('.ant-drawer-open #agent-tree-user-search-select'));
 if(!opened){await poll(page,()=>!!document.querySelector('#agent-tree-button'));await page.evaluate(()=>document.querySelector('#agent-tree-button').click());}
 await poll(page,()=>!!document.querySelector('.ant-drawer-open #agent-tree-user-search-select'));
 await fill(page,'#agent-tree-user-search-select',agent);
 await poll(page,(agent,id)=>[...document.querySelectorAll('.ant-select-item-option')].some(e=>e.title.toLowerCase()===agent&&e.innerText.includes(id)),[agent,id]);
 // Both values come from a visible option before it is selected.
 const observed=await page.evaluate((agent,id)=>{
  const e=[...document.querySelectorAll('.ant-select-item-option')].find(e=>e.title.toLowerCase()===agent&&e.innerText.includes(id));
  if(!e||!e.getBoundingClientRect().width)throw Error('BROWSER_IDENTITY_UNCONFIRMED');
  const actualId=e.innerText.match(/\b\d+\b/)?.[0],username=e.title.trim().toLowerCase();return {agentId:actualId,username,observedAt:new Date().toISOString()};
 },agent,id);
 if(observed.agentId!==id||observed.username!==agent)fail('BROWSER_IDENTITY_MISMATCH');
 await onObserved(observed);
 await page.evaluate((agent,id)=>{const e=[...document.querySelectorAll('.ant-select-item-option')].find(e=>e.title.toLowerCase()===agent&&e.innerText.includes(id));if(!e)throw Error('BROWSER_IDENTITY_UNCONFIRMED');e.click();},agent,id);
 await poll(page,agent=>[...document.querySelectorAll('.ant-drawer-open [role="button"]')].some(e=>e.innerText.trim().toLowerCase()===agent),[agent]);
 return observed;
}
async function collectArgenWindow({page,b,dir,job,window,downloadsRoot,onProgress=()=>{},checkContinue=()=>{}}){
 const {agent,day}=job;
 const missing=()=>arg.inspect(b,dir).missing.filter(m=>m.agent===agent&&m.day===day&&m.window===window);
 let needed=missing();if(!needed.length)return;
 let offset=needed[0].offset,limit=needed[0].limit||15,resuming=offset!==0;
 await page.goto(panelUrl(agent,day,window,limit),{waitUntil:'domcontentloaded',timeout:45000});
 await poll(page,()=>!!document.querySelector('#dateFrom')||!!document.querySelector('input[type="password"]'));
 await checkPage(page);if(await page.$('input[type="password"]'))fail('PROVIDER_LOGIN_REQUIRED');
 const w=windowsForDay(day).find(w=>w.name===window);
 const dates=await page.evaluate(()=>[document.querySelector('#dateFrom')?.value,document.querySelector('#dateTo')?.value]);
 if(dates[0]!==w.start.slice(0,16)||dates[1]!==w.end.slice(0,16))fail('BROWSER_FILTER_MISMATCH');
 let capture;
 await argenIdentity(page,agent,observed=>{b.identities[agent]=observed;save(path.join(dir,'manifest.json'),b);const scope={agent,day,window,offset,limit};capture=receive(page,'argenbet',scope);page.authorizeReport(scope);});
 for(let attemptPage=0;attemptPage<500;attemptPage++){
  checkContinue();
  const scope={agent,day,window,offset,limit};let response,client;
  try{
   const selected=await page.evaluate(agent=>document.querySelector('#agent-tree-button')?.innerText.toLowerCase().includes(agent),agent);
   if(!selected)await page.evaluate(agent=>{const row=[...document.querySelectorAll('.ant-drawer-open [role="button"]')].find(e=>e.innerText.trim().toLowerCase()===agent);const label=row&&[...row.querySelectorAll('div,span')].find(e=>e.childElementCount===0&&e.textContent.trim().toLowerCase()===agent);if(!label)throw Error('BROWSER_AGENT_CONTROL_MISSING');label.click();},agent);
   if(resuming)client=await require('./nstbrowser-argen-resume.cjs').requestMissingPage(page,scope);
   else if(offset!==0)await clickText(page,'button','Load more');
   response=await capture.promise;
  }catch(e){
   capture.cancel();page.clearReportScope();checkContinue();
   if(!['BROWSER_REPORT_TIMEOUT','BROWSER_REPORT_NETWORK_FAILED'].includes(e.code))throw e;
   // One spaced retry, within the same session and same exact read-only range.
   await sleep(60000);checkContinue();capture=receive(page,'argenbet',scope);page.authorizeReport(scope);
   client=await require('./nstbrowser-argen-resume.cjs').requestMissingPage(page,scope);response=await capture.promise;resuming=true;
  }finally{capture.cancel();page.clearReportScope();}
  const bytes=originalHar({...response,agent,day,window}),parsed=arg.readHar(bytes)[0];
  const saved=writeDownload(bytes,{platform:'argenbet',agent,day,window,page:offset/limit},downloadsRoot);
  arg.acceptHar(b,dir,saved.file);save(path.join(dir,'manifest.json'),b);
  onProgress({platform:'argenbet',agent,day,window,offset,count:parsed.count,...saved,...client,sessionRefreshed:!!response.sessionRefreshed});
  needed=missing();if(!needed.length)return;
  const next=needed[0];if(next.offset!==offset+limit)resuming=true;offset=next.offset;limit=next.limit||limit;
  const nextScope={agent,day,window,offset,limit};capture=receive(page,'argenbet',nextScope);page.authorizeReport(nextScope);
 }
 fail('BROWSER_PAGINATION_LIMIT');
}
// Observe only status of the normal login initiated by this page. Never read
// response bodies, credentials or session headers; rejection never triggers retry.
async function waitForGanamosLogin(page,submit,timeout=20000){
 let rejected=null;
 const onResponse=response=>{
  try{const u=new URL(response.url()),request=response.request();
   if(u.origin===ORIGINS.ganamos&&u.pathname==='/api/user/login'&&request.method()==='POST'&&request.frame()===page.mainFrame()){
    const status=response.status();if(Number.isInteger(status)&&status>=400&&status<=599)rejected='PROVIDER_LOGIN_HTTP_'+status;
   }
  }catch{}
 };
 page.on('response',onResponse);
 try{
  await submit();const end=Date.now()+timeout;
  while(Date.now()<end){
   if(rejected)fail(rejected);
   const ready=await page.evaluate(()=>!!document.querySelector('.header__user-info-id,.login-blocked,[class*="two-factor-login"]'));
   if(rejected)fail(rejected);if(ready)return;
   await sleep(300);
  }
  if(rejected)fail(rejected);fail('BROWSER_CONTROLS_UNAVAILABLE');
 }finally{page.off('response',onResponse);}
}
async function ganamosIdentity(page,agent){
 const id=assertAgent('ganamos',agent);
 await page.goto(ORIGINS.ganamos+'/',{waitUntil:'domcontentloaded',timeout:45000});
 try{await poll(page,()=>!!document.querySelector('.header__user-info-id,.profile-block__user')||!!document.querySelector('.auth input[type="password"]'),[],45000);}catch(e){await checkPage(page);throw e;}
 await checkPage(page);
 async function identity(){return page.evaluate(()=>({agentId:document.querySelector('.header__user-info-id')?.textContent.match(/\d+/)?.[0],username:document.querySelector('.header__user .header__user-info-login')?.textContent.trim().toLowerCase()}));}
 let observed=await identity();
 if(observed.agentId && (observed.agentId!==id||observed.username!==agent)){
  await page.evaluate(()=>document.querySelector('.header__user')?.click());
  await poll(page,()=>!!document.querySelector('.header-dropdown__item'));
  await clickText(page,'.header-dropdown__item','Cerrar sesión');
  await poll(page,()=>!!document.querySelector('.auth input[type="password"]'));
 }
 if((await identity()).agentId!==id){
  const c=require('./nstbrowser-credentials.cjs').credentials('ganamos',agent);
  try{
   if(c.username.trim().toLowerCase()!==agent)fail('CREDENTIAL_IDENTITY_MISMATCH');
   await fill(page,'.auth input:not([type="password"])',c.username);await fill(page,'.auth input[type="password"]',c.password);
   await waitForGanamosLogin(page,()=>page.evaluate(()=>{const e=document.querySelector('.auth__button button');if(!e||e.disabled)throw Error('BROWSER_LOGIN_UNAVAILABLE');e.click();}));
  }finally{c.password='';}
 }
 await checkPage(page);observed=await identity();
 if(observed.agentId!==id||observed.username!==agent)fail('BROWSER_IDENTITY_MISMATCH');
 return {...observed,observedAt:new Date().toISOString()};
}
async function collectGanamosWindow({page,reportPage,b,dir,job,window,downloadsRoot,onProgress=()=>{},checkContinue=()=>{}}){
 const {agent,day}=job;
 const missing=gan.inspect(b,dir).missing.filter(j=>j.agent===agent&&j.day===day&&j.window===window);
 if(!missing.length)return;
 let next=missing[0].page;
 for(;next<200;next++){
  checkContinue();
  if(b.files.some(f=>f.agent===agent&&f.day===day&&f.window===window&&f.page===next))continue;
  const scope={agent,day,window,page:next};reportPage.authorizeReport(scope);
  let response;try{response=await reportPage.goto(gan.reportUrl(agent,day,window,next),{waitUntil:'domcontentloaded',timeout:90000});}finally{reportPage.clearReportScope();}
  if(response.status()!==200)fail('BROWSER_SOURCE_HTTP_'+response.status());
  const text=await response.text();if(!/^application\/json(?:;|$)/i.test(response.headers()['content-type']||''))fail(providerBlock(response.status(),text)||'BROWSER_NON_JSON');
  const bytes=Buffer.from(text),parsed=gan.readPage(bytes,agent,day,window),saved=writeDownload(bytes,{platform:'ganamos',agent,day,window,page:next},downloadsRoot);
  gan.acceptPage(b,dir,{agent,day,window,page:next,source:saved.file});save(path.join(dir,'manifest.json'),b);
  onProgress({platform:'ganamos',agent,day,window,page:next,count:parsed.count,...saved});
  if(next>=Math.floor(parsed.total/500))return;
 }
 fail('BROWSER_PAGINATION_LIMIT');
}
module.exports={save,sleep,poll,checkPage,fill,clickText,panelUrl,receive,writeDownload,argenIdentity,collectArgenWindow,ganamosIdentity,collectGanamosWindow,safeCode,waitForGanamosLogin};
