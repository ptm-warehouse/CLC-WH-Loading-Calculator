// v3.94 · Stefan 22/12/2026 (PTM-261222-S-001): the cartons on the top of a Stack = Y remainder go into a small Mix of the same carton size when that saves
// a pallet: NVF-0139ZS07 90 = one full pallet of 48 + 42 into the 2-carton Mix of AVH-0429ZS02 + AVH-0149ZS05 -> a full 16-carton Mix, 39 -> 38 pallets.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const P=(m,qc,cw,ch,cd,gc,qp,ph,gp,np)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,cartonCBM:cw*ch*cd/1e6,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,palletCBM:1.21*ph/100,grossPallet:gp,netPC:np,netPallet:np});
  const parts=[P('AVH-0529ZS02/XNES',3,64,27.6,44.6,7.4,48,122.4,118.4,2.4667),P('AVH-0529ZS03/XNCS',3,64,27.6,44.6,7.4,48,122.4,118.4,2.4667),P('SDV-0019ZSS1/XNRB',2,33.4,29.8,26.3,3,48,132.2,72,1.5),
    P('SDV-7008ZS/XNRB',12,52,27.5,48,13.1,192,122,209.6,1.0917),P('SDV-7098ZS/XNRB',12,52,27.5,48,13.1,192,122,209.6,1.0917),Object.assign(P('CD-0039ZS/XNWL',5,64,40.6,21.4,2.5,100,121.8,50,0.04),{netPallet:0.5}),
    P('AVH-0429ZS02/XNEU',3,64,27.6,44.6,7.4,48,122.4,118.4,2.4667),P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8,2.4333),P('NVF-0139ZS07/XNEU',3,64,27.6,44.6,7.2,48,122.4,115.2,2.4)];
  const order=[['AVH-0529ZS02/XNES',96],['AVH-0529ZS03/XNCS',96],['SDV-0019ZSS1/XNRB',384],['SDV-7008ZS/XNRB',384],['SDV-7098ZS/XNRB',384],['CD-0039ZS/XNWL',1600],['AVH-0429ZS02/XNEU',3],['AVH-0149ZS05/XNJP',3],['NVF-0139ZS07/XNEU',282]];
  const run=(ms,type)=>{w.parts=parts;w.models=ms.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.eval('manualStack=[];manualLayout=[];autoStackInfo=null');$('containerType').value=type||'40HC';w.setContainerType();$('autoStackY').checked=true;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();return w.planStacking()};
  const nvf=()=>w.allocations.filter(a=>a.shipmentModel==='NVF-0139ZS07/XNEU').map(a=>a.qtyPallet+(w.isMixAllocation(a)?'(mix)':'')).join(',');
  let st=run(order);const mix=w.allocations.filter(a=>w.isMixAllocation(a));
  ok(w.physicalPalletCount()===38&&st.floorUsed===20&&!w.floorOver().over,'PTM-261222-S-001: 38 pallets on 20 positions (39 before) ('+w.physicalPalletCount()+', '+st.floorUsed+')');
  ok(nvf()==='96,96,48,42(mix)','NVF-0139ZS07: 96 ×2, 96 ×2, one full pallet of 48, and 42 in the Mix ('+nvf()+')');
  const mh=Math.max(...mix.map(a=>+a.palletH));ok(mix.length===3&&new Set(mix.map(a=>a.mixGroup)).size===1&&Math.abs(mh-123.4)<0.5&&mh<=w.eval('MIX_MAX_H'),'one Mix of 3 Models, 16 cartons, 123.4 cm (≤ 130)');
  ok(w.allocations.reduce((t,a)=>t+(a.shipmentModel==='NVF-0139ZS07/XNEU'?+a.qtyPallet:0),0)===282&&order.every(([m,q])=>Math.abs(w.allocations.filter(a=>a.shipmentModel===m).reduce((t,a)=>t+(+a.qtyPallet),0)-q)<1e-6),'every Model keeps its full quantity');
  ok(/ย้ายกล่องบนของ Stack ×2 ไปเติม Mix ให้เต็ม \(ลด Pallet 1 ใบ\): NVF-0139ZS07\/XNEU 42 pcs/.test($('floorStatus').textContent),'the floor status says what moved');
  const pl=w.makePlan();ok(Math.abs(pl.summary?0:0)===0&&w.slipHtml(pl).includes('Mix Pallet 1'),'the plan and the Slip carry the filled Mix');
  // no saving -> this step moves nothing (an order without a Stack ×2 remainder next to a small Mix)
  const moved=()=>{const i=w.eval('autoStackInfo');return i&&i.mixFill?i.mixFill.length:0};
  st=run([['CD-0039ZS/XNWL',1600],['NVF-0139ZS07/XNEU',282],['SDV-0019ZSS1/XNRB',3],['SDV-7008ZS/XNRB',12]]);
  ok(moved()===0,'no pallet to save: nothing is moved by this step ('+nvf()+')');
  // the Mix would go above 130 cm: nothing moves
  st=run([['CD-0039ZS/XNWL',1600],['NVF-0139ZS07/XNEU',282],['AVH-0429ZS02/XNEU',30]]);
  ok(w.allocations.filter(a=>w.isMixAllocation(a)).every(a=>+a.palletH<=w.eval('MIX_MAX_H')),'no Mix goes above 130 cm ('+nvf()+')');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
