'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
const rt=require('../services/casino-exact-daily/nstbrowser-runtime.cjs');
const {writeDownload,panelUrl}=require('../services/casino-exact-daily/nstbrowser-collectors.cjs');
let dir;beforeEach(()=>{dir=fs.mkdtempSync(path.join(os.tmpdir(),'nst-scope-'));});afterEach(()=>fs.rmSync(dir,{recursive:true,force:true}));
test('scheduled execution starts only in the midnight minute in Argentina',()=>{
 expect(rt.midnight(new Date('2026-11-04T03:00:00Z'))).toBe(true);
 expect(rt.midnight(new Date('2026-11-04T03:00:59Z'))).toBe(true);
 for(const t of ['2026-11-04T02:59:59Z','2026-11-04T03:01:00Z','2026-11-04T11:00:00Z'])expect(rt.midnight(new Date(t))).toBe(false);
 expect(rt.localDate(new Date('2026-11-04T02:59:59Z'))).toBe('2026-11-03');
});
test('an active worker lock cannot be forced or removed by another worker',()=>{
 const lock=rt.acquireLocal(dir),file=path.join(dir,'run.lock/owner.json'),before=fs.readFileSync(file);
 expect(()=>rt.acquireLocal(dir)).toThrow('BACKGROUND_ALREADY_RUNNING');expect(fs.readFileSync(file)).toEqual(before);lock.release();expect(fs.existsSync(file)).toBe(false);
});
test('fresh manual recovery prevents concurrent browser work',()=>{
 const folder=path.join(dir,'.local-tools/casino-local-daily');fs.mkdirSync(folder,{recursive:true});
 fs.writeFileSync(path.join(folder,'recovery-active.json'),JSON.stringify({status:'running',heartbeatAt:'2026-11-04T03:00:00Z'}));
 expect(()=>rt.coordination(dir,new Date('2026-11-04T03:29:59Z'))).toThrow('MANUAL_RECOVERY_ACTIVE');
 expect(()=>rt.coordination(dir,new Date('2026-11-04T03:31:00Z'))).not.toThrow();
});
test('downloads are private, organized, hash-verified and never overwrite conflicting originals',()=>{
 const bytes=Buffer.from('original response'),job={platform:'ganamos',agent:'adminbtc',day:'2026-11-01',window:'full'};
 const r=writeDownload(bytes,job,dir);expect(r.file).toContain('/Betcoin/JSON/2026-11-01/');expect(fs.readFileSync(r.file)).toEqual(bytes);expect(fs.statSync(r.file).mode&0o777).toBe(0o600);
 expect(writeDownload(bytes,job,dir).file).toBe(r.file);fs.writeFileSync(r.file,'changed');expect(()=>writeDownload(bytes,job,dir)).toThrow('DOWNLOAD_HASH_CONFLICT');expect(fs.readFileSync(r.file,'utf8')).toBe('changed');
});
test('the normal panel route encodes independent day and half-day filters',()=>{
 const full=new URL(panelUrl('adminbtc','2026-11-01','full')),half=new URL(panelUrl('adminbtc','2026-11-01','firstHalf'));
 expect(full.origin).toBe('https://admin.argenbet.net');expect(full.pathname).toBe('/transactions/player');expect(full.searchParams.get('dateTo')).toBe('2026-11-02T03:00:00.000Z');expect(half.searchParams.get('dateTo')).toBe('2026-11-01T15:00:00.000Z');
 expect(()=>panelUrl('adminfara','2026-11-01','full')).toThrow();
});

test('old priority success cannot certify a newer financial load',async()=>{
 const {agents}=require('../services/casino-exact-daily/schedule.cjs');
 const rows=Object.entries(agents).flatMap(([platform,names])=>names.map(agente=>({platform,agente,covered_through:'2026-11-03',status:'success',segmentation_status:'success',finished_at:'2026-11-04T03:10:00Z',segmentation_finished_at:'2026-11-04T03:20:00Z'})));
 const priority={is_running:false,status:'success',last_result:{rankingStatus:'updated'},finished_at:'2026-11-04T03:00:00Z'};
 const db={query:async sql=>({rows:sql.includes('casino_sync_cursors')?rows:sql.includes('system_jobs')?[priority]:[]})};
 let c=await rt.coverage(db,'2026-11-03');expect(c.platforms.ganamos.financiallyCurrent).toBe(true);expect(c.platforms.ganamos.complete).toBe(false);expect(c.platforms.argenbet.complete).toBe(false);
 priority.finished_at='2026-11-04T03:30:00Z';c=await rt.coverage(db,'2026-11-03');expect(c.platforms.ganamos.complete).toBe(true);expect(c.platforms.argenbet.complete).toBe(true);
});
