'use strict';
const exact=require('./exact.cjs');
const BONUS=/(?:^|[^\p{L}\p{M}\p{N}_])bonos?(?=$|[^\p{L}\p{M}\p{N}_])/iu;
function normalize(raw,platform,agent,day){
 const rows=[],excludedIds=[],unsupportedIds=[],nonPlayerRows=[];let creatorMismatch=0;
 const duende=platform==='zeus'&&agent==='facuadmin1'||platform==='bet30'&&agent==='duendeverde';
 for(const r of raw){
  if(duende&&/subagente/i.test(r.detalles||'')){exact.sourceId(r.id);exact.exactCents(r.valor);if(exact.timestamp(r.fecha,true).day!==day)throw Error('CAPITAL_DAY_INVALID');excludedIds.push(r.id);continue;}
  if(duende&&!/indirecto/i.test(r.detalles||'')&&r.creator_username?.trim().toLowerCase()!==agent)throw Error('SOURCE_AGENT_MISMATCH');
  if(platform==='bet30'&&duende&&r.detalles==='Bono'){
   const when=exact.timestamp(r.fecha,true);if(when.day!==day)throw Error('BONUS_DAY_INVALID');
   if(typeof r.username!=='string'||!r.username.trim()||r.username.length>100||r.username.trim().toLowerCase()===agent)throw Error('SOURCE_USERNAME_INVALID');
   rows.push({id_rec:exact.sourceId(r.id),platform,agente:agent,username:r.username.trim(),tipo:'carga',monto:exact.formatCents(exact.exactCents(r.valor,{allowNegative:false})),fecha:day,fecha_hora_utc:when.utc,raw_detalles:'Bono'});continue;
  }
  if(platform==='bet30'&&typeof r.detalles==='string'&&BONUS.test(r.detalles)&&!/(carga|retiro|indirecto)/i.test(r.detalles)){
   exact.sourceId(r.id);exact.exactCents(r.valor);if(exact.timestamp(r.fecha,true).day!==day)throw Error('BONUS_DAY_INVALID');unsupportedIds.push(r.id);continue;
  }
  const n=exact.normalizeRaw(r,{platform,agent,day});
  if(n.excluded){excludedIds.push(n.id);continue;}
  if(n.creatorMismatch&&!duende)creatorMismatch++;
  if(n.row.username.length>100)throw Error('PLAYER_NAME_TOO_LONG');
  if(n.row.username.toLowerCase()===agent.toLowerCase()){excludedIds.push(n.id);nonPlayerRows.push(n.row);continue;}
  rows.push({...n.row,platform});
 }
 return {rows,excludedIds,unsupportedIds,nonPlayerRows,creatorMismatch};
}
module.exports={normalize};
