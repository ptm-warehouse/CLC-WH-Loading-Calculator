// v3.35 · cartons of exactly the same size (64 x 44.6 x 27.6: six Models) are packed as ONE class when that needs fewer layers, and the not-full remainder groups of one
// carton height are pooled when that needs fewer pallets. The 9 Dec screenshot order: 42 -> 41 pallets (= the warehouse's own Manual slip). Automatic: when the class
// packing saves nothing, every layer keeps one Model where it can (as before). Also: rejoining the pieces of a remainder keeps its carton count (it made a 151 cm pallet).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const A=(m,g)=>P(m,3,64,27.6,44.6,g,48,122.4,115);
const PARTS=()=>[P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8),A('AVH-0239ZS02/XNES',7.4),P('AVH-0259ZS02/XNES',4,57.2,26.9,48.1,7.9,48,92.7,94.8),A('AVH-0429ZS02/XNEU',7.4),A('AVH-0529ZS02/XNES',7.4),A('AVH-0529ZS03/XNCS',7.4),P('AVH-SZ600ZS/XNJP',1,27.2,18,21.8,2.1,120,112,252),A('NVF-0029ZS05/XNAU',7.2),A('NVF-0139ZS07/XNEU',7.2),P('NVF-0239ZS09/XNJP',4,57.2,26.9,48.1,8.6,64,92.7,94.8),P('NVF-0239ZS0A/XNJP',4,57.2,26.9,48.1,8.6,64,122,120),A('NVF-0639ZS07/XNWL',7.2)];
const BASE=[['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',380,null],['AVH-SZ600ZS/XNJP',1,null],['AVH-0149ZS05/XNJP',45,null],['AVH-0239ZS02/XNES',21,null],['AVH-0429ZS02/XNEU',24,null],['AVH-0529ZS02/XNES',240,null],['NVF-0639ZS07/XNWL',48,null],['NVF-0029ZS05/XNAU',132,null]];
const SHOT=BASE.concat([['AVH-0529ZS03/XNCS',78,null],['NVF-0139ZS07/XNEU',1092,null]]),EXCEL=BASE.concat([['AVH-0529ZS03/XNCS',78,60],['NVF-0139ZS07/XNEU',1092,1056]]);
const ZS0A=[['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',56,null],['NVF-0239ZS0A/XNJP',324,null]].concat(BASE.slice(2),[['AVH-0529ZS03/XNCS',78,null],['NVF-0139ZS07/XNEU',1092,null]]);
function setup(list){w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.parts=PARTS();w.models=list.map(([m,q,a])=>({model:m,planQty:q,actualQty:a,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc()}
const qtyOf=m=>w.allocations.filter(a=>a.shipmentModel===m).reduce((t,a)=>t+Number(a.qtyPallet),0);
const pallets=st=>st.pls.reduce((t,p)=>t+(p.units?2:1),0);
const T=(k,c)=>({key:k,model:k,w:64,d:44.6,h:27.6,count:c});
setTimeout(()=>{
  // 1. the packer: 4 Models of one carton size + a 5th size
  const pk=w.mixPackGroup([T('a',15),T('b',12),T('c',12),T('d',10),{key:'B',model:'B',w:68.8,d:40.2,h:27.6,count:15}]);
  ok(pk.stack.length===16&&!pk.unplaced.length,'64 cartons of 27.6 cm in 16 layers of 4 (was 17: the last layers 3 + 3 + 2): '+pk.stack.length);
  const cnt={};pk.stack.forEach(x=>x.layer.byModel.forEach(b=>cnt[b.model]=(cnt[b.model]||0)+b.count));
  ok(cnt.a===15&&cnt.b===12&&cnt.c===12&&cnt.d===10&&cnt.B===15,'every Model keeps its carton count '+JSON.stringify(cnt));
  ok(pk.stack.every(x=>x.layer.placements.every(p=>!String(p.model).startsWith('cls:'))),'the placed cartons carry the real Model names');
  // 2. automatic: nothing to save -> one Model per layer as before
  const one=w.mixPackGroup([T('a',8),T('b',8)]);
  ok(one.stack.every(x=>x.layer.byModel.length===1)&&!one.classMix,'8 + 8 cartons: no saving, each layer stays one Model');
  // 3. the screenshot order: 41 pallets
  setup(SHOT);let st=w.planStacking();
  ok(pallets(st)===41&&st.floorUsed===21,'screenshot order: 41 pallets (v3.34: 42), 21 positions ('+pallets(st)+' / '+st.floorUsed+')');
  const z=w.allocations.find(a=>a.shipmentModel==='AVH-0259ZS02/XNES'),z9=w.allocations.find(a=>a.shipmentModel==='NVF-0239ZS09/XNJP'&&w.isMixAllocation(a));
  ok(z&&z9&&z.mixGroup===z9.mixGroup,'AVH-0259ZS02 4 pcs ride with NVF-0239ZS09 (same carton size)');
  let lay=w.calculateMixPalletLayouts();
  ok(lay.every(g=>g.valid&&g.totalHeight<=130),'every Mix Pallet within 130 cm ('+lay.map(g=>Math.round(g.totalHeight)).join(', ')+')');
  ok(SHOT.every(([m,q])=>Math.abs(qtyOf(m)-q)<1e-9),'every Model keeps its quantity');
  ok(/ผสม Model ในชั้น/.test(d.getElementById('mixPalletResult')?d.getElementById('mixPalletResult').textContent:d.body.textContent),'the Mix card says Models were mixed in a layer');
  // 4. the ZS0A order: no 151 cm pallet any more (rejoined pieces keep their cartons)
  setup(ZS0A);st=w.planStacking();lay=w.calculateMixPalletLayouts();
  ok(lay.every(g=>g.valid&&g.totalHeight<=130),'ZS0A order: every Mix Pallet within 130 cm ('+lay.map(g=>Math.round(g.totalHeight)).join(', ')+')');
  ok(pallets(st)<=42&&ZS0A.every(([m,q])=>Math.abs(qtyOf(m)-q)<1e-9),'ZS0A order: '+pallets(st)+' pallets, quantities kept');
  ok(w.allocations.filter(a=>a.packStd>0).every(a=>Number(a.ctnNo)===Math.ceil(Number(a.qtyPallet)/Number(a.packStd)-1e-9)),'every row: cartons = Qty / pcs per carton');
  // 5. the Excel order is not worse
  setup(EXCEL);st=w.planStacking();
  ok(st.floorUsed===20&&pallets(st)===40,'Excel order stays 20 / 20 positions, 40 pallets');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
