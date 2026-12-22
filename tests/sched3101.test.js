// v3.101 · จองเรือ · ยืนยันวันส่ง (design approved 22/12/2026): from Logistics · Schedule, Plan Detail shows the container figures and ONE step-3 panel:
// 1. ✉ สร้างข้อความจอง (Forwarder Booking Request), 2. the booking result fields, then ยืนยันวันส่ง (same draft + fwdCommit as the table row).
// Run: node tests/sched3101.test.js
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const part=(model,o)=>Object.assign({model,description:model+' desc',qtyCarton:4,cartonD:42.8,cartonW:61.9,cartonH:27.5,qtyPallet:64,palletD:110,palletW:110,palletH:125,netPC:1.71,grossCarton:8.7,grossPallet:260},o||{});
const NAMES=['AVH-1259ZY/XNJP','AVH-1969ZY/XNJP'];
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[],alerts=[];
  w.addEventListener('error',e=>errs.push(e.message));w.alert=m=>alerts.push(m);w.confirm=()=>true;w.scrollTo=()=>{};await tick(250);
  const $=id=>d.getElementById(id),day=w.localDay(),plus=k=>w.localDay(new Date(Date.now()+k*864e5));
  w.parts=NAMES.map(m=>part(m));
  w.models=NAMES.map((m,i)=>({model:m,planQty:[228,468][i],actualQty:null,packingModel:m}));
  w.generateAllocations();w.renderCalc();
  const p=w.makePlan();p.planId='PTM-261222-S-021';p.requestDate=plus(5);p.shipmentType='40HC';p.dimApproval={result:'ok'};p.updatedAt=new Date().toISOString();
  w.CLC_STATE.plans=[p];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();
  const box=()=>$('planModal').querySelector('.modalbox'),ord=id=>Number(w.getComputedStyle($(id)).order||0);
  // ---- 1. from Logistics · Schedule: the step-3 panel
  w.showPage('schedule');w.renderAll();d.querySelector('#schedTable tr.pdrow .plink').click();
  ok($('planModal').classList.contains('open')&&box().classList.contains('pd-sched')&&!box().classList.contains('pd-dim'),'opened from Logistics · Schedule: Plan Detail shows the จองเรือ · ยืนยันวันส่ง panel');
  ok(/จองเรือ · ยืนยันวันส่ง/.test($('pdTitle').textContent)&&/Plan Detail/.test($('pdTitle').textContent),'title says Plan Detail · จองเรือ · ยืนยันวันส่ง');
  ok($('pdKpis').style.display!=='none'&&$('pdSched').style.display!=='none'&&$('pdDim').style.display==='none','figures + step-3 panel shown, Dimension panel hidden');
  ok(ord('pdKpis')<ord('pdSched')&&ord('pdSched')<ord('pdCardAlloc'),'order: figures → step-3 panel → Pallet Allocation Detail → the rest');
  ok(/1\. ส่งคำขอจองถึง Forwarder/.test($('pdSched').textContent)&&/2\. ใส่ผลการจองที่ได้/.test($('pdSched').textContent),'two numbered parts: 1. send the request, 2. enter the result');
  ok(['confDate','confTime','carrier','bookingNo','invoiceNo','refNo'].every(k=>$('pdS_'+k)),'the same 6 fields as the Schedule table');
  ok(/OK · Approve/.test($('pdSched').textContent),'shows the Dimension result next to the schedule state');
  // ---- 2. ✉ opens the Forwarder Booking Request
  let fw=null;w.eval('fwdReqOpen=id=>{window.__fw=id}');$('pdSchedFwd').click();fw=w.__fw;
  ok(fw==='PTM-261222-S-021','"✉ สร้างข้อความจอง" opens the Forwarder Booking Request of this plan');
  // ---- 3. ยืนยันวันส่ง without a date -> same message as the table
  $('pdSchedOk').click();await tick(80);
  ok(alerts.some(a=>/ETD PTM Date/.test(a)),'no ETD PTM Date: asks for it (same rule as the table)');
  // ---- 4. with the result -> fwdCommit with these fields
  let got=null;const orig=w.fwdCommit;w.fwdCommit=async(pp,f)=>{got=f;return orig(pp,f)};
  const setv=(k,v)=>{const e=$('pdS_'+k);e.value=v;e.dispatchEvent(new w.Event('input'))};
  setv('confDate',plus(3));setv('confTime','09:30');setv('carrier','ONE');setv('bookingNo','onebkk123');
  ok(w.eval('SCHED').draft['PTM-261222-S-021']&&w.eval('SCHED').draft['PTM-261222-S-021'].carrier==='ONE','typing keeps the same draft as the table');
  $('pdSchedOk').click();await tick(200);
  ok(got&&got.confDate===plus(3)&&got.confTime==='09:30'&&got.carrier==='ONE'&&/onebkk123/i.test(got.bookingNo),'ยืนยันวันส่ง sends the panel fields to fwdCommit');
  ok(w.planDay(p)===plus(3),'the plan now has its ETD PTM date (Delivery Board moves with it)');
  ok($('planModal').classList.contains('open')&&$('pdSched').style.display!=='none'&&!/Draft/.test(String(w.eval('SCHED').draft['PTM-261222-S-021']||'')),'panel stays open and shows the saved result');
  w.fwdCommit=orig;w.planDetailClose();
  // ---- 5. read-only: fields disabled, no confirm button
  w.clcCan=x=>['plans.view','parts.view'].includes(x);w.renderAll();w.planDetailOpen('PTM-261222-S-021',{sched:true});
  ok(!$('pdSchedOk')&&$('pdS_confDate').disabled&&/ดูได้อย่างเดียว/.test($('pdSched').textContent),'a user who may not confirm the schedule sees the panel read-only');
  w.planDetailClose();delete w.clcCan;
  // ---- 6. other pages unchanged
  w.showPage('history');w.renderAll();w.planDetailOpen('PTM-261222-S-021');
  ok(!box().classList.contains('pd-sched')&&$('pdSched').style.display==='none'&&$('pdKpis').style.display==='none','from another page Plan Detail is unchanged');w.planDetailClose();
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
