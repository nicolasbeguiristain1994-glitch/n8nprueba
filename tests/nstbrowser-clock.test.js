'use strict';
const fs=require('fs'),os=require('os'),path=require('path');
const {tick,argentinaClock}=require('../scripts/casino-nstbrowser-clock.cjs');
let base,run;
beforeEach(()=>{base=fs.mkdtempSync(path.join(os.tmpdir(),'casino-clock-'));fs.writeFileSync(path.join(base,'config.json'),JSON.stringify({enabled:true}));fs.writeFileSync(path.join(base,'service-enabled.json'),'{}');run=jest.fn(async()=>({status:'complete'}));});
afterEach(()=>fs.rmSync(base,{recursive:true,force:true}));
test('Argentina clock uses midnight minute independently from host timezone',()=>{
 for(const tz of ['UTC','America/Los_Angeles','Asia/Tokyo']){const old=process.env.TZ;process.env.TZ=tz;try{
 expect(argentinaClock(new Date('2026-11-11T02:59:59Z')).midnight).toBe(false);
 expect(argentinaClock(new Date('2026-11-11T03:00:00Z'))).toEqual({day:'2026-11-11',midnight:true});
 expect(argentinaClock(new Date('2026-11-11T03:00:59Z')).midnight).toBe(true);
 expect(argentinaClock(new Date('2026-11-11T03:01:00Z')).midnight).toBe(false);
 }finally{if(old===undefined)delete process.env.TZ;else process.env.TZ=old;}}
});
test('outside midnight reads nothing and initializes no collector',async()=>{
 fs.rmSync(base,{recursive:true});expect((await tick({now:new Date('2026-11-11T08:00:00Z'),base,execute:run})).code).toBe('OUTSIDE_MIDNIGHT');expect(run).not.toHaveBeenCalled();expect(fs.existsSync(base)).toBe(false);
});
test('two concurrent ticks run once, next day may run, wake after midnight does not catch up',async()=>{
 await Promise.all([tick({now:new Date('2026-11-11T03:00:00Z'),base,execute:run}),tick({now:new Date('2026-11-11T03:00:30Z'),base,execute:run})]);expect(run).toHaveBeenCalledTimes(1);expect(run).toHaveBeenCalledWith({enabled:true},{scheduled:true});
 await tick({now:new Date('2026-11-12T03:10:00Z'),base,execute:run});expect(run).toHaveBeenCalledTimes(1);
 await tick({now:new Date('2026-11-12T03:00:10Z'),base,execute:run});expect(run).toHaveBeenCalledTimes(2);
});
test('failed attempt is not replayed',async()=>{
 run.mockRejectedValueOnce(Error('failed'));await expect(tick({now:new Date('2026-11-11T03:00:00Z'),base,execute:run})).rejects.toThrow('failed');expect((await tick({now:new Date('2026-11-11T03:00:30Z'),base,execute:run})).code).toBe('ALREADY_ATTEMPTED_TODAY');expect(run).toHaveBeenCalledTimes(1);
});
test('disabled or unactivated services do no work or claim',async()=>{
 fs.writeFileSync(path.join(base,'config.json'),'{"enabled":false}');await tick({now:new Date('2026-11-11T03:00:00Z'),base,execute:run});fs.writeFileSync(path.join(base,'config.json'),'{"enabled":true}');fs.unlinkSync(path.join(base,'service-enabled.json'));await tick({now:new Date('2026-11-11T03:00:00Z'),base,execute:run});expect(run).not.toHaveBeenCalled();expect(fs.existsSync(path.join(base,'scheduled-claims'))).toBe(false);
});
