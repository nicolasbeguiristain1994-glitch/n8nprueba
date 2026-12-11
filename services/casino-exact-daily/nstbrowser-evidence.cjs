'use strict';
// Sanitized HAR containers for original responses observed in the authorized
// Nstbrowser tab. This does not perform HTTP requests or reconstruct JSON rows.
const crypto=require('node:crypto');
const {agentIds}=require('./paginated.cjs');
const {windowsForDay}=require('./transport.cjs');
const {readHar}=require('./argenbet-browser-bundle.cjs');
const {sourceUrl,assertAgent}=require('./nstbrowser-session.cjs');
function expectedRange(agent,day,window){
  assertAgent('argenbet',agent);const w=windowsForDay(day).find(x=>x.name===window);if(!w)throw Error('BROWSER_SCOPE_INVALID');
  return {agentUserId:agentIds.argenbet[agent],dateFrom:new Date(w.low).toISOString(),dateTo:new Date(w.high).toISOString()};
}
function matchesArgenUrl(url,agent,day,window){
  try{const u=sourceUrl(url,'argenbet'),expected=expectedRange(agent,day,window);return u.pathname==='/api/backoffice/v1/account-transfers/player'&&Object.entries(expected).every(([k,v])=>u.searchParams.get(k)===v);}catch{return false;}
}
function originalHar({url,status,mimeType,text,startedAt,agent,day,window}){
  if(!matchesArgenUrl(url,agent,day,window))throw Error('BROWSER_RANGE_MISMATCH');
  if(status!==200)throw Error('BROWSER_SOURCE_HTTP_'+status);
  if(typeof text!=='string'||Buffer.byteLength(text)>32*1024*1024)throw Error('BROWSER_BODY_LIMIT');
  const u=new URL(url),har={log:{version:'1.2',creator:{name:'Nstbrowser scoped background capture',version:'1'},entries:[{
    startedDateTime:startedAt,time:0,
    request:{method:'GET',url,httpVersion:'HTTP/2',headers:[],cookies:[],queryString:[...u.searchParams].map(([name,value])=>({name,value})),headersSize:-1,bodySize:0},
    response:{status,statusText:'',httpVersion:'HTTP/2',headers:[],cookies:[],content:{size:Buffer.byteLength(text),mimeType,text},redirectURL:'',headersSize:-1,bodySize:Buffer.byteLength(text)},
    cache:{},timings:{send:0,wait:0,receive:0},
    _provenance:{transport:'existing-nstbrowser-session',capture:'original-browser-response',responseSha256:crypto.createHash('sha256').update(text).digest('hex')}
  }]}};
  const bytes=Buffer.from(JSON.stringify(har));readHar(bytes);return bytes;
}
function providerBlock(status,content=''){
  if([401,403,429].includes(status))return 'PROVIDER_HTTP_'+status;
  if(/captcha|verify (?:you are|your)|verificaci[oó]n (?:personal|humana)|access denied|acceso denegado|cf-chl-/i.test(content))return 'PROVIDER_VERIFICATION_REQUIRED';
  return null;
}
module.exports={expectedRange,matchesArgenUrl,originalHar,providerBlock};
