'use strict';
const {clientContract}=require('../services/casino-exact-daily/nstbrowser-argen-resume.cjs');
const source='import{a8 as p,a4 as d}from"./index-example.js";const O=()=>({findManyPlayerTransfers:(o,i)=>p({url:"/api/backoffice/v1/account-transfers/player",method:"GET",params:o},i)});';
const url='https://3hop.to/fe-static/version/assets/account-transactions-queries-example.js';
test('resuming binds only to the exact read client imported by the public panel',()=>{
 expect(clientContract(source,url)).toMatchObject({moduleUrl:'https://3hop.to/fe-static/version/assets/index-example.js',exportName:'a8'});
 expect(()=>clientContract(source.replace('method:"GET"','method:"POST"'),url)).toThrow('PROVIDER_UI_CONTRACT_CHANGED');
 expect(()=>clientContract(source,url.replace('3hop.to','unrelated.test'))).toThrow('PROVIDER_UI_CONTRACT_CHANGED');
 expect(()=>clientContract(source.replace('/player','/agent'),url)).toThrow('PROVIDER_UI_CONTRACT_CHANGED');
 expect(()=>clientContract(source.replace('./index-example.js','https://unrelated.test/app.js'),url)).toThrow('PROVIDER_UI_CONTRACT_CHANGED');
});
