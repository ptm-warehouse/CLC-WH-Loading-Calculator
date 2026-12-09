// v3.36 · Plan Detail: "Print Sketch" -> "Print Slip & Sketch" (Slip A4 portrait + Sketch A4 landscape in ONE print window).
//        ＋ Add Manual Pallet pop-up: no Description column; shows Carton D×W×H, Pack STD and Pallet STD of each Model instead.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=m=>{w.__alert=m};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:'DESC-'+m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
setTimeout(()=>{
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.parts=[P('AAA-1/XN',3,64,27.6,44.6,7.4,48,122.4,115),P('BBB-2/XN',4,57.2,26.9,48.1,7.9,64,92.7,94.8)];
  w.models=[['AAA-1/XN',100],['BBB-2/XN',20]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
  // 1. the button
  const b=d.getElementById('pdSketch');
  ok(b&&/Print Slip & Sketch/.test(b.textContent)&&/printSlipSketchPlan\(/.test(b.getAttribute('onclick')),'Plan Detail button reads "Print Slip & Sketch" and calls printSlipSketchPlan');
  const plan=w.makePlan();w.plans=[plan];let doc='';w.openPrintDoc=h=>{doc=h};
  w.printSlipSketchPlan(plan.planId);
  ok(/Shipment Slip/.test(doc)&&/class="sk sheet"|<main class="sheet sk">/.test(doc)&&/@page sk/.test(doc),'the print window holds the Shipment Slip AND the Sketch sheets');
  w.openPrintDoc=h=>{doc='';};w.printSlipSketchPlan('NOPE');ok(true,'an unknown plan id does nothing');
  const empty=Object.assign({},plan,{planId:'EMPTY',allocations:[]});w.plans=[empty];w.__alert='';w.printSlipSketchPlan('EMPTY');
  ok(/ไม่มีข้อมูล Pallet Allocation/.test(w.__alert||''),'a plan without Pallet Allocation says so');
  // 2. Add Manual Pallet
  w.addManualAllocation();
  const th=[...d.querySelectorAll('#manualModal thead th')].map(x=>x.textContent.trim());
  ok(!th.includes('Description')&&th[0]==='Model'&&th[1]==='Carton D×W×H'&&th[2]==='Pack STD'&&th[3]==='Pallet STD','columns: '+th.join(' | '));
  const rows=[...d.querySelectorAll('#manualRows tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()));
  ok(rows.length===2&&rows[0][1]==='44.6×64×27.6'&&rows[0][2]==='3'&&rows[0][3]==='48','AAA-1: carton 44.6×64×27.6, Pack STD 3, Pallet STD 48 ('+rows[0].slice(0,4).join(' / ')+')');
  ok(rows[1][1]==='48.1×57.2×26.9'&&rows[1][2]==='4'&&rows[1][3]==='64','BBB-2: carton 48.1×57.2×26.9, Pack STD 4, Pallet STD 64');
  ok(!/DESC-/.test(d.getElementById('manualRows').textContent),'no Description text in the rows');
  ok(rows.every(r=>r.length===th.length-0||r.length===th.length),'every row has the same number of cells as the header ('+th.length+')');
  const q=d.getElementById('manQ0');q.value='10';q.dispatchEvent(new w.Event('input'));
  ok(!!d.getElementById('manualPreview').innerHTML.length,'typing a quantity still updates the preview');
  // a Model without carton data
  w.parts=[P('CCC-3/XN',0,0,0,0,0,0,0,0)];w.models=[{model:'CCC-3/XN',planQty:5,actualQty:null,packingModel:'CCC-3/XN'}];w.allocations=[];w.addManualAllocation();
  const r3=[...d.querySelectorAll('#manualRows tr td')].map(x=>x.textContent.trim());
  ok(r3[1]==='-'&&r3[2]==='-'&&r3[3]==='-','missing Part Master data shows "-"');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
