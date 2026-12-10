// v3.37 · when the container floor is NOT enough, the pallets left OUTSIDE (the last positions) are the Pallet เศษ / Mix ones - full pallets take the floor first.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(win){win.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const NAMES=Array.from({length:24},(_,i)=>'F'+String(i+1).padStart(2,'0')+'-X/XN');
function setup(list){w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  d.getElementById('stackPallet').checked=false;
  // every Model has ONE pallet (so Stack = Y is not set), the 4 pcs Models are Pallet เศษ
  w.parts=['R1-X/XN','R2-X/XN'].concat(NAMES).map(m=>P(m,3,64,27.6,44.6,7.4,48,122.4,115));
  w.models=list.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.generateAllocations();d.getElementById('stackPallet').checked=false;w.renderCalc()}   // 2-high stacking switched off AFTER the automatic step = the floor really is short
const outside=st=>st.positions.slice(st.cap).map(ps=>ps[0]);
setTimeout(()=>{
  const F=n=>NAMES.slice(0,n).map(m=>[m,48]);
  // A: a 4 pcs remainder FIRST (Pallet No. 1) + 22 full pallets = 23 pallets for a floor of 20
  setup([['R1-X/XN',4]].concat(F(22)));
  let st=w.planStacking(),out=st.positions.slice(st.cap).map(ps=>ps[0]);
  ok(st.floorUsed===23&&st.short===3,'23 pallets, floor 20: 3 positions short ('+st.floorUsed+' / '+st.short+')');
  ok(out.length===3&&out.some(p=>p.kind!=='full'),'the Pallet เศษ is OUTSIDE the container ('+out.map(p=>'#'+p.seq+':'+p.kind).join(', ')+')');
  ok(st.positions.slice(0,st.cap).every(ps=>ps[0].kind==='full'),'every position inside the container is a full pallet');
  // B: two remainders (they become ONE Mix pallet) + 21 full pallets, the Mix is Pallet No. 1
  setup([['R1-X/XN',4],['R2-X/XN',4]].concat(F(21)));
  st=w.planStacking();out=st.positions.slice(st.cap).map(ps=>ps[0]);
  ok(st.short===2&&out.some(p=>p.kind!=='full')&&st.positions.slice(0,st.cap).every(ps=>ps[0].kind==='full'),'Mix pallet outside, full pallets inside ('+out.map(p=>'#'+p.seq+':'+p.kind).join(', ')+')');
  // C: the floor is enough -> positions stay in Pallet No. order (nothing is moved)
  setup([['R1-X/XN',4]].concat(F(15)));
  st=w.planStacking();
  ok(st.short===0&&st.positions.map(ps=>ps[0].seq).join()===st.positions.map(ps=>ps[0].seq).slice().sort((a,b)=>a-b).join(),'floor enough: positions stay in Pallet No. order');
  // D: stacking ON (automatic pairing): the Pallet เศษ is never used as a stacking partner while full pallets can be
  setup([['R1-X/XN',4]].concat(F(22)));d.getElementById('stackPallet').checked=true;
  st=w.planStacking();
  ok(st.pairs.length>=3&&st.pairs.every(p=>p.bottom.kind==='full'&&p.top.kind==='full'),'automatic pairs are full pallets only ('+st.pairs.map(p=>p.bottom.kind+'/'+p.top.kind).join(', ')+')');
  const last=st.positions[st.positions.length-1];
  ok(st.short===0&&last.length===1&&last[0].kind!=='full','the Pallet เศษ is the last position (outermost)');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
