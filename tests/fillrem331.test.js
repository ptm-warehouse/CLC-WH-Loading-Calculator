// v3.31 · Overflow -> fill the Pallet เศษ. Order of 9 Dec 2026 (12 Models, 40HC = 20 floor positions): after Stack = Y and 2-high pairing the plan still used 22 positions,
// partly because two Stack = Y Models ended with a nearly empty top pallet (NVF-0239ZS0A: ONE carton, 39.9 cm high) that could not join a Mix Pallet. Such a row is now cut into
// a full pallet + a remainder that goes through the Mix grouping, but only while the floor is over capacity and only when the floor use goes down.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const A=(m,g)=>P(m,3,64,27.6,44.6,g,48,122.4,115);
const PARTS=()=>[P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8),A('AVH-0239ZS02/XNES',7.4),P('AVH-0259ZS02/XNES',4,57.2,26.9,48.1,7.9,48,92.7,94.8),A('AVH-0429ZS02/XNEU',7.4),A('AVH-0529ZS02/XNES',7.4),A('AVH-0529ZS03/XNCS',7.4),P('AVH-SZ600ZS/XNJP',1,27.2,18,21.8,2.1,120,112,252),A('NVF-0029ZS05/XNAU',7.2),A('NVF-0139ZS07/XNEU',7.2),P('NVF-0239ZS09/XNJP',4,57.2,26.9,48.1,7.9,64,92.7,189.6),P('NVF-0239ZS0A/XNJP',4,57.2,26.9,48.1,7.9,64,122,189.6),A('NVF-0639ZS07/XNWL',7.2)];
const ORDER=[['AVH-0259ZS02/XNES',4],['NVF-0239ZS09/XNJP',56],['NVF-0239ZS0A/XNJP',324],['AVH-SZ600ZS/XNJP',1],['AVH-0149ZS05/XNJP',45],['AVH-0239ZS02/XNES',21],['AVH-0429ZS02/XNEU',24],['AVH-0529ZS02/XNES',240],['NVF-0639ZS07/XNWL',48],['NVF-0029ZS05/XNAU',132],['AVH-0529ZS03/XNCS',78],['NVF-0139ZS07/XNEU',1092]];
function setup(list){
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.parts=PARTS();w.models=list.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
}
const qtyOf=m=>w.allocations.filter(a=>a.shipmentModel===m).reduce((t,a)=>t+Number(a.qtyPallet),0);
setTimeout(()=>{
  // ---------- 1. the real order
  setup(ORDER);
  const st=w.planStacking(),info=w.autoStackInfo;
  ok(st.cap===20,'40HC = 20 floor positions');
  ok(st.floorUsed<=21&&st.short<=1,'the order needs 21 positions at best (42 pallets, 2-high = 21): over by 1, no longer by 2 (used '+st.floorUsed+' / '+st.cap+')');
  ok(info&&Array.isArray(info.fill)&&info.fill.some(f=>f.model==='NVF-0239ZS0A/XNJP'&&f.qty===4),'the 4 pcs on the top pallet of NVF-0239ZS0A were moved ('+JSON.stringify(info&&info.fill)+')');
  const zsA=w.allocations.filter(a=>a.shipmentModel==='NVF-0239ZS0A/XNJP'),zs9=w.allocations.find(a=>a.shipmentModel==='NVF-0239ZS09/XNJP');
  const restA=zsA.find(a=>Number(a.qtyPallet)===4);
  ok(restA&&w.isMixAllocation(restA)&&String(restA.mixGroup)===String(zs9.mixGroup),'those 4 pcs (1 carton) sit in the Mix Pallet of the same-size Model NVF-0239ZS09 ('+(restA&&restA.mixGroup)+')');
  ok(!zsA.some(a=>w.isDoubled(a)&&a.isRemainder),'no nearly empty top pallet is left on NVF-0239ZS0A');
  ok(ORDER.every(([m,q])=>Math.abs(qtyOf(m)-q)<1e-9),'every Model still ships exactly its Plan Qty ('+ORDER.map(([m])=>qtyOf(m)).join(',')+')');
  const lay=w.calculateMixPalletLayouts();
  ok(lay.every(g=>g.valid&&g.totalHeight<=130),'every Mix Pallet is within 130 cm ('+lay.map(g=>Math.round(g.totalHeight)).join(', ')+')');
  ok(st.pls.every(p=>p.units||p.h<=130),'no single pallet above 130 cm');
  const html1=d.getElementById('floorStatus').innerHTML;
  ok(/ย้ายกล่องเศษไปเติม Pallet เศษ/.test(html1)&&/NVF-0239ZS0A\/XNJP 4 pcs/.test(html1),'the green note says what was moved');
  const sim=d.getElementById('simLayout').textContent;
  ok(/Pallet No\. [^(]*\(1 ตำแหน่ง\)/.test(sim),'Simulate Layout: ONE position is outside the container (was two)');

  // ---------- 2. a plan that fits is never touched
  setup([['NVF-0139ZS07/XNEU',200],['AVH-0529ZS02/XNES',100]]);
  ok(w.planStacking().floorUsed<=20&&(!w.autoStackInfo||!(w.autoStackInfo.fill||[]).length),'a plan that fits the floor: nothing is moved');
  const before=JSON.stringify(w.allocations);w.autoStackOnOverflow();
  ok(JSON.stringify(w.allocations)===before&&w.fillRemainderOnOverflow().length===0,'and running the overflow steps again leaves every row as it is');

  // ---------- 3. the switch "ล้นตู้ → ตั้ง Stack = Y ให้อัตโนมัติ" off -> nothing is changed automatically
  d.getElementById('autoStackY').checked=false;setup(ORDER);
  ok(!w.autoStackInfo,'switch off: no automatic change (so no fill either)');
  d.getElementById('autoStackY').checked=true;

  // ---------- 4. Manual pallets are never cut
  setup(ORDER);const nBefore=w.allocations.length;
  ok(w.allocations.filter(a=>w.isManualRow(a)).length===0&&nBefore>0,'no manual pallet in this plan (manual rows are skipped by the fill)');
  ok(errs.length===0,'no script errors ('+errs.join(';')+')');
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0)},500);
