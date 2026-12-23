// v3.105 · Shipment Order Record as 3 steps (design approved 22/12/2026): 1 ข้อมูลการส่ง → 2 รุ่นและจำนวน → 3 ตรวจผลจัดตู้ (figures + checks,
// then layout, Pallet Allocation, Container Summary). Only which cards show changes.
// v3.112: the long single page is the default again; "ทำทีละขั้น" turns the steps on.
// Run: node tests/sorwiz3105.test.js
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const part=(model,o)=>Object.assign({model,description:model+' desc',qtyCarton:4,cartonD:42.8,cartonW:61.9,cartonH:27.5,qtyPallet:64,palletD:110,palletW:110,palletH:125,netPC:1.71,grossCarton:8.7,grossPallet:260},o||{});
const NAMES=['AVH-1259ZY/XNJP','AVH-1969ZY/XNJP','AVH-2369ZY/XNJP'];
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];
  w.addEventListener('error',e=>errs.push(e.message));let alerts=[];w.alert=m=>alerts.push(m);w.confirm=()=>true;w.scrollTo=()=>{};await tick(250);
  const $=id=>d.getElementById(id),pg=$('calculate'),css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  const steps=()=>[...d.querySelectorAll('#sorWizSteps button')].map(b=>b.classList.contains('on')?'C':b.classList.contains('done')?'D':'-').join('');
  w.showPage('calculate');w.newPlan();
  // ---- 0. v3.112: the single page is the default, also for someone who had a choice stored under the old key
  ok(!pg.classList.contains('wz-on')&&$('sorWizAllBtn').textContent==='ทำทีละขั้น','new plan: single page by default');
  ok(/#calculate:not\(\.wz-on\) #sorWizSteps\{display:none\}/.test(css),'no step bar on the single page');
  w.localStorage.setItem('clcSorAll','0');w.newPlan();ok(!pg.classList.contains('wz-on'),'an old stored choice does not bring the steps back');
  $('sorWizAllBtn').click();ok(w.localStorage.getItem('clcSorWiz')==='1','ทำทีละขั้น is remembered on this computer');
  // ---- 1. step mode starts at step 1
  ok(pg.classList.contains('wz-on')&&pg.classList.contains('wz-1'),'new plan: wizard on, step 1');
  ok([...d.querySelectorAll('#sorWizSteps button')].map(b=>b.textContent.replace(/^\d/,'')).join()==='ข้อมูลการส่ง,รุ่นและจำนวน,ตรวจผลจัดตู้','3 steps: ข้อมูลการส่ง · รุ่นและจำนวน · ตรวจผลจัดตู้');
  ok(/#calculate\.wz-1 #sorModels,#calculate\.wz-1 #sorAlloc,#calculate\.wz-1 #sorSummary,#calculate\.wz-1 #sorSim,#calculate\.wz-1 #sorCheck\{display:none\}/.test(css),'step 1 shows only Shipment Information');
  ok(/#calculate\.wz-2 #sorInfo,#calculate\.wz-2 #sorAlloc/.test(css)&&/#calculate\.wz-3 #sorInfo,#calculate\.wz-3 #sorModels\{display:none\}/.test(css),'step 2 shows only models; step 3 hides info and models');
  ok(/#calculate\.wz-on #sorPipe\{display:none\}/.test(css),'the old 5-dot pipeline is hidden while the wizard is on');
  ok(/ยังไม่ได้กรอก/.test($('sorWizFoot').textContent)&&$('sorWizFoot').querySelector('button').textContent==='ถัดไป','step 1 footer: what is still missing + ถัดไป');
  ok([...pg.querySelectorAll(':scope>.card')].map(x=>x.id).join()==='sorInfo,sorModels,sorAlloc,sorSummary,sorSim','the 5 cards and their order are unchanged (permissions use them)');
  // ---- 2. step 2: คำนวณจัดตู้ needs a model
  $('sorWizFoot').querySelector('button').click();ok(pg.classList.contains('wz-2')&&steps()==='-C-','ถัดไป → step 2');
  w.sorWizCalc();ok(pg.classList.contains('wz-2')&&alerts.some(m=>/เพิ่ม Model/.test(m)),'คำนวณจัดตู้ with no model: asks for a model, stays on step 2');
  w.parts=NAMES.map(m=>part(m));
  w.models=NAMES.map((m,i)=>({model:m,planQty:[228,468,202][i],actualQty:null,packingModel:m}));w.generateAllocations();
  $('sorWizCalc').click();
  ok(pg.classList.contains('wz-3')&&/ย้อนกลับ/.test($('sorWizFoot').textContent)&&$('sorWizSave'),'คำนวณจัดตู้ → step 3 with ย้อนกลับ and บันทึกแผน');
  // ---- 3. step 3 figures and checks
  const fo=w.floorOver(),txt=$('sorCheck').textContent;
  ok([...$('sorCheck').querySelectorAll('.sor-kpis small')].map(x=>x.textContent).join()==='ตู้,Pallet,พื้นตู้,น้ำหนักรวม','4 figures: ตู้ · Pallet · พื้นตู้ · น้ำหนักรวม');
  ok(txt.includes(fo.used+' / '+fo.cap)&&new RegExp('Pallet'+fo.physical).test(txt.replace(/\s/g,'')),'figures match floorOver (floor '+fo.used+' / '+fo.cap+', pallets '+fo.physical+')');
  ok(/พื้นตู้พอ/.test(txt)&&/ไม่เกินเพดานและน้ำหนักตู้/.test(txt),'checks: floor fits, not over ceiling / payload');
  ok(/กรอกให้ครบก่อนบันทึก/.test(txt)&&$('sorCheck').querySelector('.ic.bad'),'missing Shipment Information shows as a ! line (same message savePlan gives)');
  ok(/#calculate\.wz-3>#sorSummary,#calculate\.wz-3>#sorSim\{order:1\}#calculate\.wz-3>#sorAlloc\{order:2\}/.test(css),'step 3 order: checks → Summary beside the layout picture → Pallet Allocation');
  ok($('sorWizSave').getAttribute('onclick')==='savePlan()','บันทึกแผน is the same savePlan as the page header button');
  // ---- 4. the step bar jumps; open plan starts at step 3
  d.querySelector('#sorWizSteps button[data-s="1"]').click();ok(pg.classList.contains('wz-1')&&steps()==='C'+'D'+'-','the step bar jumps back to step 1; step 2 shows done');
  const p=w.makePlan();p.planId='PTM-261222-S-012';w.CLC_STATE.plans=[p];w.newPlan();ok(pg.classList.contains('wz-1'),'New → step 1');
  w.loadPlan('PTM-261222-S-012');ok(pg.classList.contains('wz-3'),'opening a saved plan → step 3 (ตรวจผลจัดตู้)');
  // ---- 5. back to the single page
  $('sorWizAllBtn').click();ok(!pg.classList.contains('wz-on')&&!pg.classList.contains('wz-3')&&$('sorWizAllBtn').textContent==='ทำทีละขั้น','แสดงทั้งหมดในหน้าเดียว → the long page as before');
  ok(w.localStorage.getItem('clcSorWiz')==='0'&&/#calculate:not\(\.wz-on\) #sorCheck,#calculate:not\(\.wz-on\) #sorWizFoot\{display:none\}/.test(css),'remembered on this computer; the step panels hide on the long page');
  w.newPlan();ok(!pg.classList.contains('wz-on'),'stays on the long page for the next plan');
  $('sorWizAllBtn').click();ok(pg.classList.contains('wz-on')&&pg.classList.contains('wz-1'),'ทำทีละขั้น → back to the steps');
  // ---- 6. locked plan: บันทึกแผน follows the header button
  w.sorWizGo(3);$('savePlanBtn').disabled=true;$('savePlanBtn').title='แผนปิดงานแล้ว';w.sorWizFoot();ok($('sorWizSave').disabled,'when the header Save is locked, บันทึกแผน is locked too');
  ok(!errs.length,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
