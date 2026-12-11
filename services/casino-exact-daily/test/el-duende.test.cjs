'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{Client}=require('pg');
const {agents,planForAgent,enrollmentStart}=require('../schedule.cjs');
const {normalize}=require('../normalize.cjs');
const {processDay,compare}=require('../ledger.cjs');
const {normalizeRow}=require('../paginated.cjs');
const {processImportedDay}=require('../imported-ledger.cjs');
const {nextCoverage}=require('../browser-bundle.cjs');
test('new enrollment starts at historical cutoff, replays closed days and never skips gaps',()=>{
 for(const alias of ['elduende','duendeverde','facuadmin1'])assert(require('../contact-segmentation.cjs').AGENTS.includes(alias));
 for(const platform of Object.keys(agents)){
  const agent=platform==='zeus'?'facuadmin1':'duendeverde';assert(agents[platform].includes(agent));
  assert.deepEqual(planForAgent(platform,agent,null,'2026-10-21').days,['2026-10-20','2026-10-21']);
  const cursor=nextCoverage(null,'2026-10-20',enrollmentStart(platform,agent));
  assert.equal(cursor.coveredFrom,'2026-10-20');
  assert.deepEqual(planForAgent(platform,agent,cursor,'2026-10-22').days,['2026-10-20','2026-10-21','2026-10-22']);
  assert.throws(()=>nextCoverage(cursor,'2026-10-22'),/CURSOR_GAP/);
 }
 assert.equal(planForAgent('zeus','royal',null,'2026-10-20').days[0],'2026-09-22');
});
const raw={id:'1001',username:'Player',creator_username:'DuendeVerde',valor:'123.45',fecha:'2026-10-20T12:34:56Z',detalles:'Carga'};
function payload(){const n=normalize([raw,{...raw,id:'1002',detalles:'Bono'},{...raw,id:'1003',username:'DuendeVerde',detalles:'Carga subagente'}],'bet30','duendeverde','2026-10-20');return {platform:'bet30',agent:'duendeverde',day:'2026-10-20',partitionVerified:true,dayOpen:false,sourceIds:['1001','1002','1003'],...n};}
test('Duende keeps deposits and bonuses distinct, excludes capital and rejects wrong creators',()=>{
 const p=payload();assert.equal(p.rows.length,2);assert.equal(p.rows[1].raw_detalles,'Bono');assert.deepEqual(p.excludedIds,['1003']);assert.deepEqual(p.unsupportedIds,[]);
 assert.throws(()=>normalize([{...raw,creator_username:'otro'}],'bet30','duendeverde',p.day),/SOURCE_AGENT_MISMATCH/);
 const old={...p.rows[0],source_id:'api:bet30:1001',source_file:'/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/el-duende-20261020/bet30-days/2026-10-20.json'};
 assert.equal(compare(p,[old]).length,1);
 assert.throws(()=>compare(p,[{...old,monto:'123.46'}]),/REPLAY_AMOUNT/);
 assert.throws(()=>compare(p,[{...old,source_file:'foreign-import'}]),/REPLAY_IDENTITY/);
});
test('PostgreSQL: historical replay, stable IDs, Argenbet precision enrichment and rollback',{skip:!process.env.CASINO_TEST_DATABASE_URL},async()=>{
 const u=new URL(process.env.CASINO_TEST_DATABASE_URL);assert.equal(u.hostname,'127.0.0.1');assert(['55432','55441'].includes(u.port));
 const cfg={host:u.hostname,port:Number(u.port),user:u.username,database:u.pathname.slice(1),ssl:false};
 const admin=new Client(cfg);await admin.connect();const name='duende_fixture_'+Date.now();let c;
 try{
  await admin.query('CREATE DATABASE "'+name+'"');c=new Client({...cfg,database:name});await c.connect();
  await c.query(`CREATE TABLE casino_transactions(id bigserial PRIMARY KEY,id_rec bigint,platform text,agente text,username text,tipo text,monto numeric(20,2),fecha date,fecha_hora_utc timestamptz,source_id text,source_file text,raw_detalles text,UNIQUE(platform,id_rec),UNIQUE(platform,source_id));
  CREATE TABLE casino_financial_source_records(platform text,source_id text,kind text,transaction_id bigint REFERENCES casino_transactions(id),agente text,username text,monto numeric(38,20),fecha date,fecha_hora_utc timestamptz,source_sha256 text,PRIMARY KEY(platform,source_id),UNIQUE(transaction_id));`);
  const p=payload();
  await c.query(`INSERT INTO casino_transactions(platform,id_rec,agente,username,tipo,monto,fecha,fecha_hora_utc,source_id,source_file,raw_detalles) VALUES('bet30',1001,'duendeverde','Player','carga',123.45,'2026-10-20','2026-10-20T12:34:56Z','api:bet30:1001',$1,'Carga')`,['/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/el-duende-20261020/bet30-days/2026-10-20.json']);
  assert.equal((await processDay(c,p,false)).wouldInsert,1);
  assert.equal((await processDay(c,p,true)).inserted,1);assert.equal((await processDay(c,p,true)).inserted,0);
  assert.deepEqual((await c.query("SELECT source_id FROM casino_transactions ORDER BY id_rec")).rows,[{source_id:'api:bet30:1001'},{source_id:'api:bet30:1002'}]);
  const r=normalizeRow({id:'00000000-0000-4000-8000-000000000001',createdAt:'2026-10-20T12:34:56.123456Z',operation:'INCOME',fromUserRole:'agent',toUserRole:'player',fromUsername:'DuendeVerde',toUsername:'Player',amount:'1.005000000001'},'argenbet','duendeverde');
  const meta={method:'visible report table, all pages',time_precision:'minute',amount_precision:'displayed 2 decimal places',source_agent_id:'913165',original_cells:['source audit retained']};
  await c.query(`INSERT INTO casino_transactions(platform,id_rec,agente,username,tipo,monto,fecha,fecha_hora_utc,source_id,source_file,raw_detalles) VALUES('argenbet',$1,'duendeverde','player','carga',1.01,'2026-10-20','2026-10-20T12:34:00Z',$2,$3,$4)`,[r.id_rec,r.source_id,'/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/el-duende-20261020/argenbet-dom-records.json',JSON.stringify(meta)]);
  const a={platform:'argenbet',agent:'duendeverde',day:'2026-10-20',partitionVerified:true,sourceHash:'a'.repeat(64),sourceIds:[r.source_id],rows:[r],excludedIds:[],unsupportedIds:[]};
  assert.equal((await processImportedDay(c,a,false)).precisionUpgrades,1);
  assert.equal((await c.query("SELECT count(*)::int n FROM casino_financial_source_records")).rows[0].n,0);
  await assert.rejects(processImportedDay(c,{...a,rows:[{...r,monto:'1.02',original_amount:'1.02'}]},true),/REPLAY_AMOUNT/);
  await assert.rejects(processImportedDay(c,{...a,rows:[{...r,fecha_hora_utc:'2026-10-20T12:35:00Z'}]},true),/REPLAY_TIMESTAMP/);
  const result=await processImportedDay(c,a,true);assert.equal(result.inserted,0);assert.equal(result.precisionUpgrades,1);
  const stored=(await c.query("SELECT t.monto::text cash,s.monto::text original,t.raw_detalles FROM casino_transactions t JOIN casino_financial_source_records s ON s.transaction_id=t.id")).rows[0];
  assert.equal(stored.cash,'1.01');assert.equal(stored.original,'1.00500000000100000000');assert.deepEqual(JSON.parse(stored.raw_detalles).historical_import,meta);
  assert.equal((await processImportedDay(c,a,true)).precisionUpgrades,0);
 }finally{if(c)await c.end();await admin.query('DROP DATABASE IF EXISTS "'+name+'"');await admin.end();}
});
