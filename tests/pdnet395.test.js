// v3.95 · Plan Detail (WH FG → Dimension): the TOTAL row of Pallet Allocation Detail shows the real Net kg total (it showed 0 because the total was not passed in).
// Run: node tests/pdnet395.test.js
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const tick=(ms=40)=>new Promise(r=>setTimeout(r,ms));
const part=(model,o)=>Object.assign({model,description:model+' desc',qtyCarton:4,cartonD:42.8,cartonW:61.9,cartonH:27.5,qtyPallet:64,palletD:110,palletW:110,palletH:125,netPC:1.71,grossCarton:8.7,grossPallet:260},o||{});
const NAMES=['AVH-1259ZY/XNJP','AVH-1969ZY/XNJP','AVH-2369ZY/XNJP'];
const num=t=>Number(String(t).replace(/[^\d.]/g,''));
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];
  w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};await tick(250);
  const $=id=>d.getElementById(id),day=w.localDay();
  w.parts=NAMES.map(m=>part(m));
  w.models=NAMES.map((m,i)=>({model:m,planQty:[228,468,202][i],actualQty:null,packingModel:m}));
  w.generateAllocations();w.allocations.forEach((a,i)=>w.setStack(i,i===0?'Y':'N'));w.renderCalc();
  const p=w.makePlan();p.planId='PTM-261222-S-001';p.requestDate=day;p.updatedAt=new Date().toISOString();
  const netSum=p.allocations.reduce((s,a)=>s+Number(a.netKg||0),0),grossSum=p.allocations.reduce((s,a)=>s+Number(a.grossLine||0),0);
  w.CLC_STATE.plans=[p];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();
  w.planDetailOpen('PTM-261222-S-001');
  const foot=$('pdAlloc').querySelector('table.pat tfoot tr');
  ok(!!foot,'Plan Detail shows the Pallet Allocation Detail table with a TOTAL row');
  const cells=[...foot.querySelectorAll('td')].map(td=>td.textContent.trim());
  // TOTAL · Total Qty · Net · Gross · pallets/m3
  ok(cells[0]==='TOTAL','first cell is TOTAL');
  ok(num(cells[2])>0,'Net kg total is not 0 (got '+cells[2]+')');
  ok(Math.abs(num(cells[2])-Math.round(netSum))<=1,'Net kg total = sum of the Net kg of every row ('+cells[2]+' vs '+netSum.toFixed(1)+')');
  ok(num(cells[3])>=num(cells[2]),'Gross total is not below the Net total');
  ok(Math.abs(num(cells[1])-p.allocations.reduce((s,a)=>s+Number(a.qtyPallet||0),0))<1,'Total Qty is unchanged');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nAll passed');process.exit(fail?1:0);
})();
