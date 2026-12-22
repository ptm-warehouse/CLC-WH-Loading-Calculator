// v3.106 · Mix layers: (1) fuller layers lower, the emptiest on top; (2) a Pinwheel / Column of ONE Model is no longer beaten by 2 + 2 cartons of two Models side by side that overhang more,
// only because the bigger cartons cover 1-2 % more of the pallet (user photos 22/12/2026, Mix Pallet of NVF-0349ZS07 + NVF-0449ZS07).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window;w.alert=()=>{};await new Promise(r=>setTimeout(r,250));
  const T=(m,wd,d,h,c)=>({key:m,model:m,w:wd,d,h,count:c});
  const show=r=>r.stack.map(x=>x.layer.byModel.map(b=>b.model+'x'+b.count).join('+')).join(' | ');
  // Mix Pallet 2 of the photo: 8 cartons NVF-0349ZS07 (56.8 x 46.6) + 8 cartons NVF-0449ZS07 (68.6 x 39.4), all 27.6 cm high
  let r=w.mixPackGroup([T('NVF-0349',56.8,46.6,27.6,8),T('NVF-0449',68.6,39.4,27.6,8)],0);
  ok(r.stack.length===4&&r.stack.every(x=>x.layer.byModel.length===1),'photo pallet 2: 4 layers, ONE Model per layer ('+show(r)+')');
  ok(r.stack.every(x=>Math.max(+x.layer.overX||0,+x.layer.overY||0)<=w.eval('MIX_OVER_STD')+1e-6)&&r.stack.reduce((t,x)=>t+(+x.layer.overX||0)+(+x.layer.overY||0),0)<10,'…no layer over 6 cm, total overhang 7.2 cm (was 31.6 cm: 3 mixed layers 5.2 + 3.6 cm + a Pinwheel 5.2 cm)');
  ok(r.stack.filter(x=>x.layer.byModel[0].model==='NVF-0449').every(x=>(+x.layer.overX||0)+(+x.layer.overY||0)<1e-6),'…NVF-0449ZS07 goes in a Pinwheel inside the pallet (68.6 + 39.4 = 108 cm)');
  ok(Math.round(r.stack.reduce((t,x)=>t+x.h,0)+13)===123,'…same height as before (123 cm)');
  // Mix pallet 1 of the photo: 11 x NVF-0349ZS07 + 3 x NVF-0449ZS07 + 1 x NVF-0249ZS07 (same carton as 0349)
  r=w.mixPackGroup([T('NVF-0349',56.8,46.6,27.6,11),T('NVF-0449',68.6,39.4,27.6,3),T('NVF-0249',56.8,46.6,27.6,1)],0);
  const last=r.stack[r.stack.length-1].layer;
  ok(r.stack.length===4&&last.byModel.length===1&&last.byModel[0].model==='NVF-0449'&&last.cartons===3,'photo pallet 1: the 3 NVF-0449ZS07 cartons stay together on top ('+show(r)+')');
  ok(r.stack.slice(0,3).every(x=>!x.layer.byModel.some(b=>b.model==='NVF-0449')),'…no layer mixes NVF-0449 with the other carton size');
  ok(w.eval('MIX_AREA_TOL')===0.03,'tie band = 3 % of the pallet area (363 cm²)');
  // second photo (22/12/2026 17:34): fuller layers lower, the emptiest layer on top
  // the stacking order is applied to the finished packing (mixFillOrder, used by calculateMixPalletLayouts)
  r=w.mixPackGroup([T('AVH-0439',43,64.6,31,6),T('AVH-1139',43,64.6,31,2),T('AVH-0239',43,64.6,31,3)],0);w.mixFillOrder(r.stack);
  const f=r.stack.map(x=>Math.round(x.layer.fillPercent*100)/100);
  ok(f.join()==='91.83,91.83,68.87'&&r.stack[2].layer.cartons===3,'Mix Pallet 1 of the photo: 91.8 % · 91.8 % · 68.9 % (the 3-carton layer was in the middle)');
  r=w.mixPackGroup([T('AVH-0019',39.1,61.8,31.7,6),T('AVH-0819',39.1,61.8,31.7,4),T('AVH-0739',43,64.6,31,2)],0);w.mixFillOrder(r.stack);
  const g=r.stack.map(x=>Math.round(x.layer.fillPercent*100)/100);
  ok(g.join()==='85.85,79.88,79.88','Mix Pallet 2 of the photo: 85.9 % at the bottom, then 79.9 % · 79.9 % (85.9 % was on top)');
  ok(r.stack.every((x,i)=>!i||x.layer.fillPercent<=r.stack[i-1].layer.fillPercent+1),'every layer is at most 1 % fuller than the one under it');
  // through the app: a Mix group on the screen shows the fill order, and splitting tall groups keeps the packer's order (packStack)
  w.allocations=[['AVH-0439',6],['AVH-1139',2],['AVH-0239',3]].map(([m,c])=>({shipmentModel:m,packingModel:m,mixGroup:'Mix Pallet 1',skidNo:'Mix Pallet 1',ctnNo:c,qtyPallet:c*2,cartonW:43,cartonD:64.6,cartonH:31,palletH:106,stack:'N'}));
  const lay=w.calculateMixPalletLayouts()[0];
  ok(lay&&lay.stack.map(x=>Math.round(x.layer.fillPercent)).join()==='92,92,69'&&lay.packStack&&lay.packStack.length===3,'Mix card / 3D order: 92 % · 92 % · 69 % · the packer order is kept as packStack');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
