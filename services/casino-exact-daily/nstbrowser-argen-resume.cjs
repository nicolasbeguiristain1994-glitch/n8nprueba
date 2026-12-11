'use strict';
// Resume through the same public request client used by the loaded panel. Its
// session handling stays inside the browser; no credentials or headers leave it.
const {createHash}=require('node:crypto');
const {expectedRange}=require('./nstbrowser-evidence.cjs');
function clientContract(source,scriptUrl){
 const u=new URL(scriptUrl);if(u.origin!=='https://3hop.to'||!u.pathname.startsWith('/fe-static/')||!u.pathname.includes('/assets/account-transactions-queries-'))throw Error('PROVIDER_UI_CONTRACT_CHANGED');
 const use=source.match(/findManyPlayerTransfers:\([^)]*\)=>(\w+)\(\{url:"\/api\/backoffice\/v1\/account-transfers\/player",method:"GET"/);
 if(!use)throw Error('PROVIDER_UI_CONTRACT_CHANGED');
 for(const match of source.matchAll(/import\{([^}]+)\}from"(\.\/index-[\w-]+\.js)"/g)){
  const symbol=match[1].split(',').map(x=>x.trim().split(/\s+as\s+/)).find(x=>x[1]===use[1]);
  if(symbol&&/^[A-Za-z_$][\w$]*$/.test(symbol[0]))return {moduleUrl:new URL(match[2],u).href,exportName:symbol[0],sha256:createHash('sha256').update(source).digest('hex')};
 }
 throw Error('PROVIDER_UI_CONTRACT_CHANGED');
}
async function discover(page){
 const c=await page.createCDPSession(),scripts=[];
 c.on('Debugger.scriptParsed',e=>{if(/^https:\/\/3hop\.to\/fe-static\/[^/]+\/assets\/account-transactions-queries-[\w-]+\.js$/.test(e.url))scripts.push({id:e.scriptId,url:e.url});});
 try{await c.send('Debugger.enable');if(scripts.length!==1)throw Error('PROVIDER_UI_CONTRACT_CHANGED');const {scriptSource}=await c.send('Debugger.getScriptSource',{scriptId:scripts[0].id});return clientContract(scriptSource,scripts[0].url);}finally{await c.detach();}
}
async function requestMissingPage(page,scope){
 const {agent,day,window,offset,limit}=scope,params={...expectedRange(agent,day,window),offset,limit,operations:['INCOME','OUTCOME']};
 if(!Number.isInteger(offset)||offset<0||offset%limit||![5,10,15,20,25,30,50,100].includes(limit))throw Error('BROWSER_PAGE_INVALID');
 const contract=await discover(page);
 await page.evaluate(async({moduleUrl,exportName},params)=>{const module=await import(moduleUrl);if(typeof module[exportName]!=='function')throw Error('PROVIDER_UI_CONTRACT_CHANGED');void module[exportName]({url:'/api/backoffice/v1/account-transfers/player',method:'GET',params}).catch(()=>{});return true;},contract,params);
 return {publicClientSha256:contract.sha256};
}
module.exports={clientContract,discover,requestMissingPage};
