'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {makeBundle,acceptPage,validateBundle,inspect,nextCoverage,readPage}=require('../browser-bundle.cjs');
const day='2026-09-30',agent='adminbtc';
const row=(id,at='2026-09-30 10:00:00',amount='1.23')=>({id,created_at:at,from_user:agent,to_user:'fixture',operation:0,amount,note:'carga'});
function fixture(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'browser-bundle-')),b=makeBundle([{agent,day}],'verification');
 b.identities[agent]={agentId:'23851783',observedAt:new Date().toISOString()};
 function add(window,rows,total=rows.length,page=0){const source=path.join(dir,'incoming.json');fs.writeFileSync(source,JSON.stringify({status:0,result:{transfers:rows,details:{total_count:total}}}));return acceptPage(b,dir,{agent,day,window,page,source});}
 return {b,dir,add,cleanup:()=>fs.rmSync(dir,{recursive:true,force:true})};
}
test('browser bundle preserves exact IDs and cents, reconciles halves, rejects changed files',async()=>{
 const f=fixture();try{
 const first=row('9007199254740993'),second=row('9007199254740994','2026-09-30 20:00:00','99.99');
 f.add('full',[first,second]);f.add('firstHalf',[first]);f.add('secondHalf',[second]);
 assert.equal(inspect(f.b,f.dir).missing.length,0);const [p]=await validateBundle(f.b,f.dir);
 assert.equal(p.rows[0].source_id,'9007199254740993');assert.equal(p.rows[0].monto,'1.23');assert.equal(p.partitionVerified,true);
 fs.appendFileSync(path.join(f.dir,f.b.files[0].file),' ');await assert.rejects(validateBundle(f.b,f.dir),/BROWSER_FILE_CHANGED/);
 }finally{f.cleanup();}
});
test('browser bundle rejects missing pages, missing identity, changed partition and foreign agent',async()=>{
 const f=fixture();try{
 delete f.b.identities[agent];assert.throws(()=>f.add('full',[]),/IDENTITY_UNCONFIRMED/);
 f.b.identities[agent]={agentId:'23851783',observedAt:new Date().toISOString()};
 f.add('full',[row('1')]);await assert.rejects(validateBundle(f.b,f.dir),/DOWNLOAD_MISSING/);
 f.add('firstHalf',[row('1','2026-09-30 10:00:00','2.00')]);f.add('secondHalf',[]);await assert.rejects(validateBundle(f.b,f.dir),/PARTITION_MISMATCH/);
 assert.throws(()=>readPage(Buffer.from(JSON.stringify({status:0,result:{transfers:[{...row('2'),from_user:'adminzeus'}],details:{total_count:1}}})),agent,day,'full'),/AGENT_MISMATCH/);
 }finally{f.cleanup();}
});
test('exact page multiples require trailing empty page; totals and truncation are enforced',async()=>{
 const f=fixture();try{
 const rows=Array.from({length:500},(_,i)=>row(String(i+1)));f.add('full',rows);f.add('firstHalf',rows);f.add('secondHalf',[]);
 assert.ok(inspect(f.b,f.dir).missing.some(x=>x.window==='full'&&x.page===1));await assert.rejects(validateBundle(f.b,f.dir),/PAGINATION_INCOMPLETE/);
 f.add('full',[],500,1);f.add('firstHalf',[],500,1);assert.equal((await validateBundle(f.b,f.dir))[0].rows.length,500);
 }finally{f.cleanup();}
 const g=fixture();try{g.add('full',[row('1')],2);g.add('firstHalf',[row('1')]);g.add('secondHalf',[]);await assert.rejects(validateBundle(g.b,g.dir),/PAGE_TRUNCATED/);}finally{g.cleanup();}
});
test('zero rows require valid JSON and three independently saved windows; boundary excluded',async()=>{
 const f=fixture();try{
 assert.throws(()=>readPage(Buffer.from('<html>verify</html>'),agent,day,'full'),/NON_JSON/);
 for(const w of ['full','firstHalf','secondHalf'])f.add(w,[]);assert.equal((await validateBundle(f.b,f.dir))[0].rows.length,0);
 const raw=Buffer.from(JSON.stringify({status:0,result:{transfers:[row('1','2026-10-01 03:00:00')],details:{total_count:1}}}));assert.equal(readPage(raw,agent,day,'full').rows.length,0);
 f.b.createdAt='2026-09-01T00:00:00Z';await assert.rejects(validateBundle(f.b,f.dir),/EXPIRED/);
 }finally{f.cleanup();}
});
test('cursors never skip a gap or move backwards on replay',()=>{
 const c={coveredFrom:'2026-09-22',coveredThrough:'2026-09-29'};
 assert.deepEqual(nextCoverage(c,'2026-09-28'),c);
 assert.equal(nextCoverage(c,'2026-09-30').coveredThrough,'2026-09-30');
 assert.throws(()=>nextCoverage(c,'2026-10-01'),/CURSOR_GAP/);assert.throws(()=>nextCoverage(null,'2026-09-23'),/CURSOR_GAP/);
});
