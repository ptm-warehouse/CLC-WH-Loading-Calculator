// v3.98 · ตรวจ Dimension (design approved 22/12/2026): from WH FG · Dimension, Plan Detail shows container figures → Pallet Allocation Detail → layout picture
// → ONE answer (ตรงแผน · อนุมัติ / ไม่ตรง · ส่งกลับแก้) using the same dimCommit as the page's select. From other pages Plan Detail stays as before.
// Run: node tests/dimcheck398.test.js
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const part=(model,o)=>Object.assign({model,description:model+' desc',qtyCarton:4,cartonD:42.8,cartonW:61.9,cartonH:27.5,qtyPallet:64,palletD:110,palletW:110,palletH:125,netPC:1.71,grossCarton:8.7,grossPallet:260},o||{});
const NAMES=['AVH-1259ZY/XNJP','AVH-1969ZY/XNJP','AVH-2369ZY/XNJP'];
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];
  w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};await tick(250);
  const $=id=>d.getElementById(id),day=w.localDay();
  w.parts=NAMES.map(m=>part(m));
  w.models=NAMES.map((m,i)=>({model:m,planQty:[228,468,202][i],actualQty:null,packingModel:m}));
  w.generateAllocations();w.renderCalc();
  const p=w.makePlan();p.planId='PTM-261222-S-009';p.requestDate=day;p.shipmentType='40HC';p.updatedAt=new Date().toISOString();
  w.CLC_STATE.plans=[p];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();
  const box=()=>$('planModal').querySelector('.modalbox'),ord=id=>Number(w.getComputedStyle($(id)).order||0);
  // ---- 1. from WH FG · Dimension: dimension mode
  w.showPage('dimension');w.renderAll();
  d.querySelector('#dimTable tr.pdrow .plink').click();
  ok($('planModal').classList.contains('open')&&box().classList.contains('pd-dim'),'opened from WH FG · Dimension: Plan Detail is in Dimension-check mode');
  ok(/ตรวจ Dimension/.test($('pdTitle').textContent),'title says ตรวจ Dimension');
  const tiles=[...$('pdKpis').querySelectorAll('div')].map(x=>x.querySelector('small').textContent);
  ok($('pdKpis').style.display!=='none'&&tiles.join()==='ตู้,Pallet,พื้นตู้,น้ำหนักรวม','4 figures on top: ตู้ · Pallet · พื้นตู้ · น้ำหนักรวม');
  ok(/40HC/.test($('pdKpis').textContent)&&/\d+ \/ \d+/.test($('pdKpis').textContent)&&/kg/.test($('pdKpis').textContent),'figures are filled (container, floor used / capacity, gross kg)');
  ok(ord('pdKpis')<ord('pdCardAlloc')&&ord('pdCardAlloc')<ord('pdCardSim')&&ord('pdCardSim')<ord('pdDim')&&ord('pdDim')<ord('pdCardSum'),'order: figures → Pallet Allocation Detail → layout picture → answer → the rest');
  ok($('pdAlloc').querySelector('table.pat tfoot')&&/Skid No\./.test($('pdAlloc').textContent),'Pallet Allocation Detail is the same table as before (Model · Skid No. · Qty)');
  ok($('pdDimOk')&&$('pdDimNg')&&$('pdDimOk').textContent==='ตรงแผน · อนุมัติ'&&$('pdDimNg').textContent==='ไม่ตรง · ส่งกลับแก้','one place to answer: ตรงแผน · อนุมัติ / ไม่ตรง · ส่งกลับแก้');
  ok(/ยังไม่ยืนยัน/.test($('pdDim').textContent),'shows the current result (ยังไม่ยืนยัน)');
  // ---- 2. approve = the same dimCommit as the page's select
  let called=null;const orig=w.dimCommit;w.dimCommit=async(pp,v)=>{called=[pp.planId,v];return orig(pp,v)};
  $('pdDimOk').click();await tick(120);
  ok(called&&called[0]==='PTM-261222-S-009'&&called[1]==='ok','ตรงแผน · อนุมัติ calls dimCommit(plan,"ok")');
  ok(p.dimApproval&&p.dimApproval.result==='ok','the plan is approved (dimApproval = ok)');
  ok($('planModal').classList.contains('open')&&/OK · Approve/.test($('pdDim').textContent)&&$('pdDimOk').disabled,'after approving, the panel shows OK · Approve and the approve button is greyed out');
  ok(/OK · Approve/.test([...d.querySelectorAll('#dimTable select')].map(s=>s.options[s.selectedIndex].text).join()),'the WH FG · Dimension table shows the same result');
  w.dimCommit=orig;w.planDetailClose();
  // ---- 3. read-only user: no buttons
  w.clcCan=x=>['plans.view','parts.view'].includes(x);w.renderAll();
  w.planDetailOpen('PTM-261222-S-009',{dim:true});
  ok(!$('pdDimOk')&&/ดูได้อย่างเดียว/.test($('pdDim').textContent),'a user who may not confirm Dimension sees the result but no buttons');
  w.planDetailClose();delete w.clcCan;
  // ---- 4. from another page Plan Detail stays as before
  w.showPage('history');w.renderAll();w.planDetailOpen('PTM-261222-S-009');
  ok(!box().classList.contains('pd-dim')&&$('pdKpis').style.display==='none'&&$('pdDim').style.display==='none'&&/^Plan Detail · PTM-261222-S-009$/.test($('pdTitle').textContent),'from another page (Loading History) Plan Detail is unchanged (v3.101: Logistics · Schedule opens its own step panel)');
  w.planDetailClose();
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
