// v3.102 · เตรียมของ · โหลดตู้ (design approved 22/12/2026): the Booking dialog reads as step 4 (a tick list of the plan's pallets → ของไม่พอ / เตรียมครบ)
// and step 5 (container / seal / truck / photos → ปิดงาน). Steps 2-3 and Slide / Cancel are folded. Saving goes through savePrep / saveBooking as before.
// Run: node tests/booking3102.test.js
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const part=(model,o)=>Object.assign({model,description:model+' desc',qtyCarton:4,cartonD:42.8,cartonW:61.9,cartonH:27.5,qtyPallet:64,palletD:110,palletW:110,palletH:125,netPC:1.71,grossCarton:8.7,grossPallet:260},o||{});
const NAMES=['AVH-1259ZY/XNJP','AVH-1969ZY/XNJP','AVH-2369ZY/XNJP'];
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];
  w.addEventListener('error',e=>errs.push(e.message));let confirms=[];w.alert=()=>{};w.confirm=m=>{confirms.push(m);return true};w.scrollTo=()=>{};await tick(250);
  const $=id=>d.getElementById(id),day=w.localDay();
  w.parts=NAMES.map(m=>part(m));
  w.models=NAMES.map((m,i)=>({model:m,planQty:[228,468,202][i],actualQty:null,packingModel:m}));
  w.generateAllocations();w.renderCalc();
  const p=w.makePlan();p.planId='PTM-261222-S-010';p.requestDate=day;p.etd=w.eval('dayPlus(1)');p.shipmentType='40HC';p.dimApproval={result:'ok',at:new Date().toISOString()};p.updatedAt=new Date().toISOString();
  w.CLC_STATE.plans=[p];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();
  const box=()=>$('bookModal').querySelector('.modalbox');
  // ---- 1. layout
  w.openBooking(p.planId);
  ok(/เตรียมของ · โหลดตู้/.test($('bkTitle').textContent),'title: เตรียมของ · โหลดตู้ · Plan ID');
  ok($('bkSteps').querySelector('.mw-prog')&&/ขั้น 4 · เตรียมของ/.test($('bkSteps').textContent),'the 5-step bar says where the Shipment is (ขั้น 4 · เตรียมของ)');
  ok($('bkPrepCard')&&$('bkLoadCard')&&$('bkPrepCard').compareDocumentPosition($('bkLoadCard'))&4,'two step cards: 4 เตรียมของ above 5 โหลดตู้ · ปิดงาน');
  ok(box().classList.contains('bk-at4')&&!box().classList.contains('bk-at5'),'the card of the current step is marked');
  ok(!$('bkEarlier').open&&/Dimension ✓/.test($('bkEarlierSum').textContent)&&/จองเรือ ✓/.test($('bkEarlierSum').textContent),'steps 2-3 done: folded, with ✓ in the fold title');
  ok($('bkEarlier').contains($('bk_dim'))&&$('bkEarlier').contains($('bk_fwdConfDate')),'Dimension and Schedule fields are kept inside the fold');
  ok($('bkSlideBox').tagName==='DETAILS'&&!$('bkSlideBox').open&&$('bkSlideBox').contains($('bk_slideDate')),'Slide / Cancel is a fold of its own (closed)');
  ok($('bkLoadCard').contains($('bk_containerNo'))&&$('bkLoadCard').contains($('bkPhotos'))&&/ปิดงาน/.test($('bkLoadCard').querySelector('button[onclick^="saveBooking"]').textContent),'step 5 holds the loading fields, photos and the ปิดงาน button');
  // ---- 2. pallet tick list
  const items=w.prepItems(p),total=items.reduce((t,o)=>t+o.pal,0),phys=(p.allocations||[]).length?new Set([...w.palletSeqOf(p.allocations).values()]).size:0;
  const boxes=[...$('bkPrepList').querySelectorAll('input[type=checkbox]')];
  ok(items.length>0&&boxes.length===items.length,'one tick line per stack / pallet run / Mix ('+items.length+' lines)');
  ok(total===phys,'the lines cover every physical pallet ('+total+' = '+phys+')');
  ok(/0 จาก \d+/.test($('bkPrepSub').textContent)&&$('bkPrepBar').style.width==='0%','progress starts at 0');
  boxes[0].checked=true;boxes[0].dispatchEvent(new w.Event('change'));
  ok(new RegExp(items[0].pal+' จาก '+total).test($('bkPrepSub').textContent)&&$('bkPrepBar').style.width!=='0%','ticking a line moves the count and the bar');
  ok(JSON.parse(w.localStorage.getItem('clcPrepChk'))[p.planId].length===1,'ticks are remembered on this computer');
  w.closeModal('bookModal');w.openBooking(p.planId);ok($('bkPrepList').querySelector('input').checked,'ticks come back when the dialog opens again');
  ok(!p.prep,'ticking alone does not change the saved preparation status');
  // ---- 3. เตรียมครบ = savePrep('ready') (asks once when lines are still unticked)
  let called=null;const orig=w.savePrep;w.savePrep=async v=>{called=v;return orig(v)};confirms=[];
  await w.bkPrepSet('ready');await tick(80);
  ok(confirms.some(m=>/ยังไม่ได้ติ๊ก/.test(m)),'เตรียมครบ with unticked lines asks to confirm');
  ok(called==='ready'&&p.prep==='ready','เตรียมครบ calls savePrep("ready") → prep = ready');
  ok(/ขั้น 5 · โหลดตู้/.test($('bkSteps').textContent)&&box().classList.contains('bk-at5'),'after เตรียมครบ the dialog moves on to step 5');
  ok([...$('bkPrepList').querySelectorAll('input')].every(x=>x.checked&&x.disabled)&&/เตรียมครบแล้ว/.test($('bkPrepSub').textContent),'step 4 shows every line done');
  // ---- 4. ของไม่พอ = savePrep('short') with a reason
  p.prep='';w.closeModal('bookModal');w.openBooking(p.planId);called=null;
  const gr=w.gateReason;w.gateReason=async()=>({code:'',text:'ของไม่พอ'});
  await w.bkPrepSet('short');await tick(80);w.gateReason=gr;
  ok(called==='short'&&p.prep==='short'&&/แจ้งของไม่พอ/.test($('bkPrepSub').textContent),'ของไม่พอ calls savePrep("short") and step 4 says so');
  w.savePrep=orig;
  // ---- 5. container number check while typing
  $('bk_containerNo').value='CSQU3054383';$('bk_containerNo').dispatchEvent(new w.Event('input'));
  ok(/ถูกต้อง/.test($('bkIsoMsg').textContent),'a valid ISO 6346 container number shows ✓');
  $('bk_containerNo').value='CSQU3054384';$('bk_containerNo').dispatchEvent(new w.Event('input'));
  ok(/หลักสุดท้ายควรเป็น 3/.test($('bkIsoMsg').textContent),'a wrong check digit is shown while typing');
  // ---- 6. steps not done yet: the fold opens; closed plan: nothing to tick
  const q=JSON.parse(JSON.stringify(p));q.planId='PTM-261222-S-011';delete q.dimApproval;q.prep='';w.CLC_STATE.plans=[p,q];w.renderAll();
  w.closeModal('bookModal');w.openBooking(q.planId);ok($('bkEarlier').open&&/Dimension ยังไม่ยืนยัน/.test($('bkEarlierSum').textContent),'Dimension not confirmed: the steps 2-3 fold is open');
  w.closeModal('bookModal');q.cancel={at:new Date().toISOString(),reason:'x'};w.openBooking(q.planId);
  ok($('bkSlideBox').open&&$('bk_prepReadyBtn').disabled&&$('bk_prepShortBtn').disabled,'cancelled plan: Slide / Cancel fold open (Re-open), prep buttons off');
  // ---- 7. read-only (no Slide permission): buttons off
  w.closeModal('bookModal');delete q.cancel;w.clcCan=k=>k==='plans.view';w.openBooking(p.planId);
  ok($('bk_prepReadyBtn').disabled&&$('bk_prepShortBtn').disabled&&d.querySelector('#bookModal button[onclick^="saveBooking"]').disabled,'read-only user: เตรียมครบ / ของไม่พอ / ปิดงาน are off');
  ok(!errs.length,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
