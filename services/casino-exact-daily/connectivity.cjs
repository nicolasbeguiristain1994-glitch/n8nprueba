'use strict';
const dns=require('node:dns/promises'),tls=require('node:tls');
// Explicit diagnostic mode only. No credentials, redirects or weakened TLS.
async function probe(){
 const host='admin.argenbet.net',report={event:'connectivity',host,at:new Date().toISOString()};
 try{report.dns=await dns.lookup(host,{all:true});}catch(e){report.dnsError=e.code;}
 for(const family of [4,6]){
  report['tls'+family]=await new Promise(resolve=>{
   const socket=tls.connect({host,servername:host,port:443,family,timeout:8000});
   const finish=value=>{socket.destroy();resolve(value)};
   socket.on('secureConnect',()=>finish({ok:true,authorized:socket.authorized}));socket.on('timeout',()=>finish({ok:false,code:'TIMEOUT'}));socket.on('error',e=>finish({ok:false,code:e.code||'TLS_FAILED'}));
  });
 }
 console.log(JSON.stringify(report));
}
module.exports={probe};
