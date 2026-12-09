// v3.32 · the Excel order of 9 Dec 2026 (the warehouse's own plan: 20 skids = 20 positions of a 40HC, 40 pallets): v3.31 left 21 positions because it cut the doubled remainder rows ONE AT A TIME
// and each cut alone changes nothing. NVF-0239ZS09 (380 pcs = 128 + 128 + 124) can take the 4 pcs of AVH-0259ZS02 on its last pallet (60 + 4 = 64 = a full pallet), and the 12 pcs left of
// AVH-0529ZS03 (60 = 48 + 12) + the 36 pcs of NVF-0029ZS05 fill another pallet. The cuts are now tried in combinations.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const A=(m,g)=>P(m,3,64,27.6,44.6,g,48,122.4,115);
const PARTS=()=>[P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8),A('AVH-0239ZS02/XNES',7.4),P('AVH-0259ZS02/XNES',4,57.2,26.9,48.1,7.9,48,92.7,94.8),A('AVH-0429ZS02/XNEU',7.4),A('AVH-0529ZS02/XNES',7.4),A('AVH-0529ZS03/XNCS',7.4),P('AVH-SZ600ZS/XNJP',1,27.2,18,21.8,2.1,120,112,252),A('NVF-0029ZS05/XNAU',7.2),A('NVF-0139ZS07/XNEU',7.2),P('NVF-0239ZS09/XNJP',4,57.2,26.9,48.1,7.9,64,92.7,189.6),P('NVF-0239ZS0A/XNJP',4,57.2,26.9,48.1,7.9,64,122,189.6),A('NVF-0639ZS07/XNWL',7.2)];
// [model, plan qty, actual WH qty]
const EXCEL=[['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',380,null],['AVH-SZ600ZS/XNJP',1,null],['AVH-0149ZS05/XNJP',45,null],['AVH-0239ZS02/XNES',21,null],['AVH-0429ZS02/XNEU',24,null],['AVH-0529ZS02/XNES',240,null],['NVF-0639ZS07/XNWL',48,null],['NVF-0029ZS05/XNAU',132,null],['AVH-0529ZS03/XNCS',78,60],['NVF-0139ZS07/XNEU',1092,1056]];
function setup(list){
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.parts=PARTS();w.models=list.map(([m,q,a])=>({model:m,planQty:q,actualQty:a,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
}
const qtyOf=m=>w.allocations.filter(a=>a.shipmentModel===m).reduce((t,a)=>t+Number(a.qtyPallet),0);
const grp=m=>w.allocations.filter(a=>a.shipmentModel===m&&w.isMixAllocation(a)).map(a=>a.mixGroup);
setTimeout(()=>{
  setup(EXCEL);
  const st=w.planStacking(),info=w.autoStackInfo;
  ok(st.floorUsed===20&&st.short===0,'Excel order: 20 / 20 positions, nothing outside the container (v3.31: 21)');
  ok(st.pls.reduce((t,p)=>t+(p.units?2:1),0)===40,'40 pallets in all = the 20 skids x 2-high of the warehouse sheet');
  ok(info&&info.fits===true&&(info.fill||[]).length===2,'the note says what moved: '+JSON.stringify(info&&info.fill));
  const zs09=w.allocations.find(a=>a.shipmentModel==='NVF-0239ZS09/XNJP'&&w.isMixAllocation(a)),zs02=w.allocations.find(a=>a.shipmentModel==='AVH-0259ZS02/XNES');
  ok(zs09&&zs02&&Number(zs09.qtyPallet)===60&&Number(zs02.qtyPallet)===4&&String(zs09.mixGroup)===String(zs02.mixGroup),'NVF-0239ZS09: the last 60 pcs share ONE pallet with the 4 pcs of AVH-0259ZS02 (60 + 4 = 64 = a full pallet)');
  const z3=w.allocations.find(a=>a.shipmentModel==='AVH-0529ZS03/XNCS'&&w.isMixAllocation(a)),z29=w.allocations.find(a=>a.shipmentModel==='NVF-0029ZS05/XNAU'&&w.isMixAllocation(a));
  ok(z3&&z29&&Number(z3.qtyPallet)===12&&Number(z29.qtyPallet)===36&&z3.mixGroup===z29.mixGroup,'AVH-0529ZS03 12 pcs + NVF-0029ZS05 36 pcs = one full pallet (48 pcs)');
  const act=Object.fromEntries(EXCEL.map(([m,q,a])=>[m,a===null?q:a]));
  ok(EXCEL.every(([m])=>Math.abs(qtyOf(m)-act[m])<1e-9),'every Model ships its Actual WH Qty exactly ('+EXCEL.map(([m])=>qtyOf(m)).join(',')+')');
  const lay=w.calculateMixPalletLayouts();
  ok(lay.every(g=>g.valid&&g.totalHeight<=130),'every Mix Pallet is within 130 cm ('+lay.map(g=>Math.round(g.totalHeight)).join(', ')+')');
  ok(/Pallet No\./.test(d.getElementById('simLayout').textContent)===false,'Simulate Layout: no "เกินความจุพื้นตู้" list any more');
  // the earlier order (ZS09 56 + ZS0A 324, Plan Qty of 78 / 1,092) is still the same: 21 positions is the least it can do
  setup([['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',56,null],['NVF-0239ZS0A/XNJP',324,null],['AVH-SZ600ZS/XNJP',1,null],['AVH-0149ZS05/XNJP',45,null],['AVH-0239ZS02/XNES',21,null],['AVH-0429ZS02/XNEU',24,null],['AVH-0529ZS02/XNES',240,null],['NVF-0639ZS07/XNWL',48,null],['NVF-0029ZS05/XNAU',132,null],['AVH-0529ZS03/XNCS',78,null],['NVF-0139ZS07/XNEU',1092,null]]);
  ok(w.planStacking().floorUsed===21,'the 9 Dec screenshot order (42 pallets) stays at its minimum of 21');
  // a plan that fits is never touched, and the switch off changes nothing
  setup([['NVF-0139ZS07/XNEU',200,null],['AVH-0529ZS02/XNES',100,null]]);
  const before=JSON.stringify(w.allocations);w.autoStackOnOverflow();
  ok(JSON.stringify(w.allocations)===before&&w.fillRemainderOnOverflow().length===0,'a plan that fits: nothing is moved');
  d.getElementById('autoStackY').checked=false;setup(EXCEL);
  ok(!w.autoStackInfo,'switch off: no automatic change');d.getElementById('autoStackY').checked=true;
  ok(errs.length===0,'no script errors ('+errs.join(';')+')');
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0)},500);
