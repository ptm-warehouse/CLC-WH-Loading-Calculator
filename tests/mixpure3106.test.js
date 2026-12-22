// v3.106 · Mix layers: a Pinwheel / Column of ONE Model is no longer beaten by 2 + 2 cartons of two Models side by side that overhang more,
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
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
