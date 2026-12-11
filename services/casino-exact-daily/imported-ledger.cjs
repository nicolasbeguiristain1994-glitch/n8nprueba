'use strict';
const {agentIds,identity,decimal}=require('./paginated.cjs');
const {timestamp,exactCents}=require('./exact.cjs');
const {validDay,closedDay,FLOOR}=require('./schedule.cjs');
const fail=code=>{throw Error(code)};
function validate(p){
 if(!agentIds[p.platform]?.[p.agent]||!validDay(p.day)||p.day<FLOOR||p.day>closedDay()||p.partitionVerified!==true||!/^\w{64}$/.test(p.sourceHash))fail('SCOPE_INVALID');
 const ids=new Set(p.sourceIds),accounted=new Set();if(ids.size!==p.sourceIds.length)fail('SOURCE_ID_DUPLICATE');
 for(const row of p.rows){
  if(row.platform!==p.platform||row.agente!==p.agent||row.fecha!==p.day||timestamp(row.fecha_hora_utc).day!==p.day||identity(row.source_id)!==row.id_rec||row.excluded||!['carga','retiro'].includes(row.tipo)||typeof row.username!=='string'||!row.username.trim()||row.username!==row.username.trim()||row.username.length>100||row.username.toLowerCase()===p.agent||typeof row.raw_detalles!=='string')fail('ROW_INVALID');
  exactCents(row.monto,{allowNegative:false});if(p.platform==='argenbet'&&decimal(row.original_amount).rounded!==row.monto)fail('ORIGINAL_AMOUNT_MISMATCH');
  if(!ids.has(row.source_id)||accounted.has(row.source_id))fail('ROW_ID_INVALID');accounted.add(row.source_id);
 }
 for(const id of p.excludedIds){identity(id);if(!ids.has(id)||accounted.has(id))fail('EXCLUSION_INVALID');accounted.add(id);}
 if(accounted.size!==ids.size)fail('SOURCE_UNACCOUNTED');
}
function historicalPrecisionUpgrade(a,b){
 if(a.platform!=='argenbet'||a.agente!=='duendeverde'||b.agente!=='duendeverde'||a.fecha<'2026-07-23'||a.fecha>'2026-10-20'||a.source_file!=='/Users/trabajo/Developer/whatsapp-automation-platform/.local-tools/el-duende-20261020/argenbet-dom-records.json')return false;
 let meta;try{meta=JSON.parse(a.raw_detalles);}catch{return false;}
 if(meta.method!=='visible report table, all pages'||meta.time_precision!=='minute'||meta.amount_precision!=='displayed 2 decimal places'||meta.source_agent_id!=='913165')return false;
 const old=BigInt(timestamp(a.fecha_hora_utc).micros),fresh=BigInt(timestamp(b.fecha_hora_utc).micros);
 // The source UUID and all financial identity fields are checked by compareRow.
 // Enrich only this known import, within the exact stored minute and same cents.
 if(old%60000000n||fresh<old||fresh>=old+60000000n)fail('REPLAY_TIMESTAMP_MISMATCH');
 return true;
}
function compareRow(a,b){
 if(a.platform!==b.platform||a.id_rec!==b.id_rec||a.source_id!==b.source_id||a.agente!==b.agente||a.username.toLowerCase()!==b.username.toLowerCase()||a.tipo!==b.tipo||a.fecha!==b.fecha)fail('REPLAY_IDENTITY_MISMATCH');
 const upgrade=historicalPrecisionUpgrade(a,b);
 if(!upgrade&&timestamp(a.fecha_hora_utc).micros!==timestamp(b.fecha_hora_utc).micros)fail('REPLAY_TIMESTAMP_MISMATCH');
 if(exactCents(a.monto,{allowNegative:false})!==exactCents(b.monto,{allowNegative:false}))fail('REPLAY_AMOUNT_MISMATCH');
 if(upgrade)return true;
 if(b.platform==='argenbet'){
  let meta;try{meta=JSON.parse(a.raw_detalles);}catch{fail('REPLAY_ORIGINAL_MISSING');}
  const incoming=JSON.parse(b.raw_detalles);
  if(meta.operation!==incoming.operation||meta.rounding_policy!=='HALF_UP_2DP'||decimal(meta.amount_original).units!==decimal(b.original_amount).units)fail('REPLAY_ORIGINAL_MISMATCH');
 }else if(a.raw_detalles!==b.raw_detalles)fail('REPLAY_FIELDS_DIFFER');
}
async function processImportedDay(c,p,apply=false){
 validate(p);await c.query((apply?'BEGIN':'BEGIN READ ONLY')+";SET LOCAL statement_timeout='90s';SET LOCAL lock_timeout='5s';");
 try{
  if(apply){const r=await c.query("SELECT pg_try_advisory_xact_lock(7125,hashtext('casino_sync:daily_worker')) AND pg_try_advisory_xact_lock(7125,hashtext($1)) AND pg_try_advisory_xact_lock(hashtext('casino-excel-import')) locked",['casino_sync:'+p.platform]);if(!r.rows[0].locked)fail('WRITER_BUSY');await c.query('LOCK TABLE casino_transactions,casino_financial_source_records IN SHARE ROW EXCLUSIVE MODE');
   if(p.platform==='argenbet'&&!(await c.query("SELECT EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid='casino_financial_source_records'::regclass AND attname='monto' AND format_type(atttypid,atttypmod)='numeric(38,20)') ok")).rows[0].ok)fail('ORIGINAL_PRECISION_SCHEMA_REQUIRED');}
  const ids=p.rows.map(r=>r.id_rec),sourceIds=p.rows.map(r=>r.source_id);
  const legacy=await c.query('SELECT EXISTS(SELECT 1 FROM casino_transactions WHERE platform IS NULL AND (id_rec=ANY($1::bigint[]) OR (fecha=$2 AND lower(agente)=lower($3)))) conflict',[ids,p.day,p.agent]);if(legacy.rows[0].conflict)fail('LEGACY_RANGE_UNCLASSIFIED');
  const stored=(await c.query(`SELECT id::text,id_rec::text,source_id,source_file,platform,agente,username,tipo,monto::text,fecha::text,to_char(fecha_hora_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') fecha_hora_utc,raw_detalles FROM casino_transactions WHERE platform=$1 AND (id_rec=ANY($2::bigint[]) OR source_id=ANY($3::text[]) OR (agente=$4 AND fecha=$5))`,[p.platform,ids,sourceIds,p.agent,p.day])).rows;
  const bySource=new Map(p.rows.map(r=>[r.source_id,r])),seen=new Set(),upgrades=[];
  for(const row of stored){const b=bySource.get(row.source_id);if(!b||seen.has(row.source_id))fail('REPLAY_SOURCE_MISMATCH');if(compareRow(row,b))upgrades.push({...b,raw_detalles:JSON.stringify({...JSON.parse(b.raw_detalles),historical_import:JSON.parse(row.raw_detalles)})});seen.add(row.source_id);}
  if(apply&&upgrades.length){
   const enriched=await c.query(`UPDATE casino_transactions t SET fecha_hora_utc=s.fecha_hora_utc,raw_detalles=s.raw_detalles
    FROM jsonb_to_recordset($1::jsonb) AS s(source_id text,fecha_hora_utc timestamptz,raw_detalles text)
    WHERE t.platform='argenbet' AND t.agente='duendeverde' AND t.source_id=s.source_id RETURNING t.id`,[JSON.stringify(upgrades)]);
   if(enriched.rowCount!==upgrades.length)fail('PRECISION_UPGRADE_COUNT_MISMATCH');
  }
  const missing=p.rows.filter(r=>!seen.has(r.source_id));
  if(apply&&missing.length){
   const inserted=await c.query(`INSERT INTO casino_transactions(platform,id_rec,source_id,agente,username,tipo,monto,fecha,fecha_hora_utc,raw_detalles,source_file)
    SELECT platform,id_rec,source_id,agente,username,tipo,monto,fecha,fecha_hora_utc,raw_detalles,'casino-exact-daily-v2' FROM jsonb_to_recordset($1::jsonb) AS s(platform text,id_rec bigint,source_id text,agente text,username text,tipo text,monto numeric,fecha date,fecha_hora_utc timestamptz,raw_detalles text) RETURNING id::text,source_id`,[JSON.stringify(missing)]);
   if(inserted.rowCount!==missing.length)fail('INSERT_COUNT_MISMATCH');stored.push(...inserted.rows);
  }
  let originalsInserted=0;
  if(p.platform==='argenbet'){
   const txIds=new Map(stored.map(r=>[r.source_id,r.id]));
   const originals=(await c.query(`SELECT source_id,kind,transaction_id::text,agente,username,monto::text,fecha::text,to_char(fecha_hora_utc AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') fecha_hora_utc FROM casino_financial_source_records WHERE platform=$1 AND (source_id=ANY($2::text[]) OR transaction_id=ANY($3::bigint[]))`,[p.platform,sourceIds,[...txIds.values()]])).rows;
   const found=new Set();
   for(const s of originals){const row=bySource.get(s.source_id);if(!row||found.has(s.source_id)||s.kind!=='importe_original'||s.transaction_id!==txIds.get(s.source_id)||s.agente!==p.agent||s.username.toLowerCase()!==row.username.toLowerCase()||s.fecha!==p.day||timestamp(s.fecha_hora_utc).micros!==timestamp(row.fecha_hora_utc).micros||decimal(s.monto).units!==decimal(row.original_amount).units)fail('ORIGINAL_REPLAY_MISMATCH');found.add(s.source_id);}
   const add=p.rows.filter(r=>!found.has(r.source_id));originalsInserted=add.length;
   if(apply&&add.length){const result=await c.query(`INSERT INTO casino_financial_source_records(platform,source_id,kind,transaction_id,agente,username,monto,fecha,fecha_hora_utc,source_sha256)
    SELECT $2,source_id,'importe_original',transaction_id,agente,username,monto,fecha,fecha_hora_utc,$3 FROM jsonb_to_recordset($1::jsonb) AS s(source_id text,transaction_id bigint,agente text,username text,monto numeric,fecha date,fecha_hora_utc timestamptz)`,[JSON.stringify(add.map(r=>({...r,monto:r.original_amount,transaction_id:txIds.get(r.source_id)}))),p.platform,p.sourceHash]);if(result.rowCount!==add.length)fail('ORIGINAL_INSERT_MISMATCH');}
  }
  // Read back both ledgers in the same transaction: no cursor can certify a
  // range whose cash identity or original provider precision was not stored.
  if(apply){const check=await c.query(`SELECT count(*)::int n FROM casino_transactions WHERE platform=$1 AND source_id=ANY($2::text[])`,[p.platform,sourceIds]);if(check.rows[0].n!==p.rows.length)fail('PERSISTENCE_INCOMPLETE');
   if(p.platform==='argenbet'){
    const exact=await c.query(`SELECT count(*)::int n FROM jsonb_to_recordset($1::jsonb) AS r(source_id text,original_amount numeric) JOIN casino_financial_source_records s ON s.platform=$2 AND s.source_id=r.source_id AND s.monto=r.original_amount`,[JSON.stringify(p.rows),p.platform]);if(exact.rows[0].n!==p.rows.length)fail('ORIGINAL_PERSISTENCE_INCOMPLETE');
   }
  }
  await c.query(apply?'COMMIT':'ROLLBACK');return {precisionUpgrades:upgrades.length,sourceRows:p.sourceIds.length,financialRows:p.rows.length,existing:p.rows.length-missing.length,[apply?'inserted':'wouldInsert']:missing.length,originalsInserted:apply?originalsInserted:0,originalsWouldInsert:originalsInserted};
 }catch(e){await c.query('ROLLBACK');throw e;}
}
module.exports={validate,compareRow,processImportedDay};
