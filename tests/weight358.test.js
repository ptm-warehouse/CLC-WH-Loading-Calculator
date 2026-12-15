// v3.58/v3.60 · Weights: a FULL pallet's Net kg = Part Master Gross Weight/Pallet, its Gross kg = that + the 7 kg pallet; partial / Mix rows unchanged (Net Weight/PC x Qty)
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:290,netPallet:230},o||{});
 w.parts=['A','B','C'].map(m=>part(m));w.models=[['A',450],['B',200],['C',90]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 $('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
 const A=w.allocations,near=(x,y)=>Math.abs(x-y)<0.01;
 const fullRows=A.filter(a=>a.shipmentModel!=='C'&&Number(a.qtyPallet)===200),part_=A.filter(a=>Number(a.qtyPallet)===50);
 ok(fullRows.length===3&&fullRows.every(a=>near(a.netKg,290)),'full pallets (A,A,B 200 pcs): Net kg = Master Gross Weight/Pallet 290 ('+fullRows.map(a=>a.netKg).join(',')+')');
 ok(fullRows.every(a=>near(a.grossLine,297)),'their Gross kg = 290 + 7 kg pallet = 297 ('+fullRows.map(a=>a.grossLine).join(',')+')');
 ok(part_.length===1&&near(part_[0].netKg,57.5)&&near(part_[0].grossLine,72.5+7),'v3.60 a partial pallet (A 50 pcs) = Master Net Weight/Pallet 230 / 200 x 50 = 57.5 (was Net/PC x Qty = 60); Gross unchanged 72.5 + 7 ('+part_[0].netKg+' / '+part_[0].grossLine+')');
 w.parts.forEach(p=>{delete p.netPallet});w.recalcDerived();ok(near(w.allocations.find(a=>Number(a.qtyPallet)===50).netKg,60),'no Net Weight/Pallet in the Master -> falls back to Net Weight/PC x Qty = 60');
 w.parts.forEach(p=>{p.netPallet=230});w.recalcDerived();
 const mx=w.allocations.filter(a=>w.eval('isMixAllocation')(a));ok(mx.length===0||mx.every(a=>near(a.netKg,230/200*Number(a.qtyPallet))),'Mix rows: Master Net Weight/Pallet / Qty per Pallet x Qty');
 // Stack = Y: one row of 2 pallets of the same Model
 w.setStack(A.findIndex(a=>a.shipmentModel==='B'),'Y');
 const rb=w.allocations.find(a=>a.shipmentModel==='B');
 ok(rb.stack==='Y'&&Number(rb.qtyPallet)===200&&rb.netFull===false,'Stack = Y with only 200 pcs is not a full 2-pallet row -> prorated Master Net Weight/Pallet ('+rb.netKg+')');
 ok(errs.length===0,'no script errors');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
