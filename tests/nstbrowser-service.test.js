'use strict';
const fs=require('node:fs'),path=require('node:path');
const rt=require('../services/casino-exact-daily/nstbrowser-runtime.cjs');
const {agents}=require('../services/casino-exact-daily/schedule.cjs');
const {evidence,plist}=require('../scripts/casino-nstbrowser-service.cjs');
function proof(platform){return {mode:'verification',status:'verified',lockedScreenTestVerified:true,financialWrites:false,fingerprint:'current',finishedAt:new Date().toISOString(),platforms:{[platform]:{status:'verified',partitionVerified:true,preview:agents[platform].map(agent=>({agent,wouldInsert:0,precisionUpgrades:0,originalsWouldInsert:0}))}}};}
test('activation rejects partial agents, stale code, unlocked tests or a nonzero import preview',()=>{
 const docs={'run-ganamos.json':proof('ganamos'),'run-argenbet.json':proof('argenbet')};
 const names=jest.spyOn(fs,'readdirSync').mockReturnValue(Object.keys(docs)),read=jest.spyOn(fs,'readFileSync').mockImplementation(file=>JSON.stringify(docs[path.basename(file)])),hash=jest.spyOn(rt,'fingerprint').mockReturnValue('current');
 try{
  expect(Object.keys(evidence().proofs).sort()).toEqual(['argenbet','ganamos']);
  for(const change of [r=>r.platforms.ganamos.preview.pop(),r=>{r.fingerprint='old';},r=>{r.lockedScreenTestVerified=false;},r=>{r.platforms.ganamos.preview[0].wouldInsert=1;},r=>{r.finishedAt='2020-01-01T00:00:00Z';}]){
   docs['run-ganamos.json']=proof('ganamos');change(docs['run-ganamos.json']);expect(()=>evidence()).toThrow('BOTH_PLATFORMS_LOCKED_VALIDATION_REQUIRED');
  }
 }finally{names.mockRestore();read.mockRestore();hash.mockRestore();}
});
test('the service has one midnight schedule and no login or failure rerun',()=>{
 const xml=plist();expect(xml).toContain('<key>StartInterval</key><integer>30</integer>');expect(xml).toContain('casino-nstbrowser-clock.cjs');expect(xml).toContain('<key>RunAtLoad</key><false/>');expect(xml).toContain('<key>KeepAlive</key><false/>');expect(xml).not.toContain('StartCalendarInterval');
});
