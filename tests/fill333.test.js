// v3.33 · Pallet เศษ (remainder pallets) are packed FULLER: the cartons of the under-filled remainder pallets go into the free layers of the others. A split Mix stack now fills the early pallets
// (full pallets + ONE short pallet) instead of balancing it into several half-empty ones, and two Mix groups that need no more pallets together than apart are merged when that packs fuller pallets.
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
const SHOT=[['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',380,null],['AVH-SZ600ZS/XNJP',1,null],['AVH-0149ZS05/XNJP',45,null],['AVH-0239ZS02/XNES',21,null],['AVH-0429ZS02/XNEU',24,null],['AVH-0529ZS02/XNES',240,null],['NVF-0639ZS07/XNWL',48,null],['NVF-0029ZS05/XNAU',132,null],['AVH-0529ZS03/XNCS',78,null],['NVF-0139ZS07/XNEU',1092,null]];
setTimeout(()=>{
  // 1. splitting a tall stack: full pallets first, ONE short pallet last
  const L=n=>Array.from({length:n},()=>({h:27.6}));
  const sp=w.mixSplitPallets(L(25)).map(p=>Math.round(p.h));
  ok(sp.length===7&&sp.filter(h=>h===123).length===6&&sp.filter(h=>h===41).length===1,'25 layers of 27.6 cm -> six pallets of 4 layers + one short pallet: '+sp.join(', ')+' (was 123,123,123,96,96,96,123)');
  ok(w.mixSplitPallets(L(8)).length===2&&w.mixSplitPallets(L(8)).every(p=>p.h<=130),'8 layers -> still the fewest pallets (2), all within 130 cm');
  // 2. the 9 Dec screenshot order (Plan Qty 78 / 1,092): 96 cartons of 27.6 cm + 2 odd cartons = 7 pallets is the least (6 x 16 + 2), so the count and the 21 positions stay
  setup(SHOT);
  const st=w.planStacking(),pallets=st.pls.reduce((t,p)=>t+(p.units?2:1),0);
  ok(pallets<=42&&st.floorUsed<=21,'screenshot order: '+pallets+' pallets, '+st.floorUsed+' positions (not worse than v3.32: 42 / 21)');
  ok(w.calculateMixPalletLayouts().every(g=>g.valid&&g.totalHeight<=130),'screenshot order: every Mix Pallet within 130 cm');
  ok(SHOT.every(([m,q])=>Math.abs(qtyOf(m)-q)<1e-9),'every Model keeps its quantity ('+SHOT.map(([m])=>qtyOf(m)).join(',')+')');
  // 3b. three half-empty same-size groups really are merged when that saves a pallet: 7 + 8 + 12 cartons (3 groups, 3 pallets) -> 27 cartons = 2 pallets
  const mk=(m,c)=>({shipmentModel:m,packingModel:m,cartonD:44.6,cartonW:64,cartonH:27.6,packStd:3,qtyPallet:c*3,ctnNo:c});
  const rows=[mk('AVH-0239ZS02/XNES',7),mk('AVH-0429ZS02/XNEU',8),mk('NVF-0139ZS07/XNEU',12)];
  const gs=w.mixSizeGroups(rows),cnt=gs.reduce((t,g)=>t+w.mixPalletCount(g),0);
  ok(cnt===2,'7 + 8 + 12 cartons of one size need 2 pallets, not 3 ('+gs.map(g=>g.length+' rows').join(' / ')+' -> '+cnt+')');
  // 3. the Excel order is not worse
  setup(EXCEL);
  const s2=w.planStacking();
  ok(s2.floorUsed===20&&s2.short===0&&s2.pls.reduce((t,p)=>t+(p.units?2:1),0)===40,'Excel order stays at 20 / 20 positions, 40 pallets');
  ok(EXCEL.every(([m,q,a])=>Math.abs(qtyOf(m)-(a===null?q:a))<1e-9),'Excel order: every Model ships its Actual WH Qty');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
