// v3.93 · with a 3rd tier (Stefan 22/12/2026) this order now fits: the one-carton Pallet เศษ goes on top of the full pallet + Mix stack.
// v3.37 · when the container floor is NOT enough, the pallets left OUTSIDE (the last positions) are the Pallet เศษ / Mix ones - full pallets take the floor first.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(win){win.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const Y=(m)=>Object.assign(P(m,3,64,27.6,44.6,7.4,48,122.4,115),{palletStack:'Y'});
setTimeout(()=>{
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();d.getElementById('stackPallet').checked=true;
  const Z=Array.from({length:19},(_,i)=>'Z'+String(i+1).padStart(2,'0')+'-X/XN');
  w.parts=Z.map(Y).concat(['G-X/XN','R2-X/XN','R3-X/XN'].map(m=>P(m,3,64,27.6,44.6,7.4,48,122.4,115)).concat([Object.assign(P('R1-X/XN',3,64,27.6,44.6,7.4,48,122.4,115),{palletStack:'Y'})]));
  // 19 Stack=Y units (2 pallets each) + 1 full pallet + a ONE-carton Pallet เศษ (R1) + a Mix of two remainders (R2 + R3)
  w.models=Z.map(m=>({model:m,planQty:96,actualQty:null,packingModel:m})).concat([['G-X/XN',48],['R1-X/XN',3],['R2-X/XN',12],['R3-X/XN',12]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m})));
  const build=mq=>{w.models.filter(m=>/^R[23]-/.test(m.model)).forEach(m=>m.planQty=mq);
  w.allocations=[];w.generateAllocations();w.allocations.filter(a=>a.shipmentModel==='R1-X/XN').forEach(a=>{a.mixGroup='N';a.mixLock=true;a.skidNo=a.skidNo&&!/Mix/.test(a.skidNo)?a.skidNo:'R1'});w.recalcDerived&&w.recalcDerived();d.getElementById('stackPallet').checked=true;w.renderCalc();return w.planStacking()};
  let st=build(12);const c3=st.positions.find(c=>c.length===3);
  ok(st.short===0&&!!c3&&c3[0].kind==='full'&&c3[2].kind==='rem'&&c3[2].rows[0].shipmentModel==='R1-X/XN'&&c3.reduce((t,x)=>t+x.h,0)<=st.H,'v3.93: everything fits; the one-carton Pallet เศษ is the 3rd tier on the full pallet + Mix ('+(c3?c3.map(x=>x.kind+' '+Math.round(x.h)).join(' / '):'none')+')');
  // a taller Mix (R2 + R3 = 24 + 24) leaves no room for a 3rd tier (full + Mix + Pallet เศษ > 269 cm): the v3.37 rule decides what stays outside
  st=build(24);const out=st.positions.slice(st.cap).map(ps=>ps[0]);
  console.log(st.positions.length,st.cap,out.map(p=>'#'+p.seq+':'+p.kind+':'+p.gross).join(' '),st.pairs.map(p=>p.bottom.kind+'/'+p.top.kind).join());
  ok(st.short===1&&out.length===1,'one position is left outside ('+st.short+')');
  ok(out[0]&&out[0].kind==='rem'&&out[0].rows[0].shipmentModel==='R1-X/XN','the outside pallet is the ONE-carton Pallet เศษ, not the heavier Mix');
  ok(st.pairs.length===1&&st.pairs[0].bottom.kind==='full','a full pallet is the one under the stack');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
