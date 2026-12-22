// v3.95 · Mix Pallet Tag (user 22/12/2026): tags for Mix pallets only, 2 per A4, formal header + yellow band, Model + quantity in large type
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const alerts=[];w.alert=m=>alerts.push(m);w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  // a plan: Model A Stack = Y (2 skids on one floor position) + two small Models that go on one Mix pallet
  const P=(m,o)=>Object.assign({model:m,description:'Desc '+m,qtyCarton:5,cartonW:40,cartonH:30,cartonD:30,cartonCBM:0.036,grossCarton:6,qtyPallet:40,palletW:110,palletH:103,palletD:110,palletCBM:1.25,grossPallet:250,netPC:1,netPallet:40},o);
  w.parts=[P('AAA-1'),P('BBB-2',{qtyPallet:200}),P('CCC-3',{qtyPallet:200})];
  w.models=[{model:'AAA-1',planQty:70,actualQty:null,packingModel:'AAA-1'},{model:'BBB-2',planQty:20,actualQty:null,packingModel:'BBB-2'},{model:'CCC-3',planQty:15,actualQty:null,packingModel:'CCC-3'}];
  w.allocations=[];w.eval('manualStack=[];manualLayout=[];autoStackInfo=null');
  $('containerType').value='40HC';$('autoStackY').checked=true;$('stackPallet').checked=true;w.setContainerType();
  w.allocations=[];w.generateAllocations();
  // make AAA-1 one Stack = Y row of 70 pcs (= 2 skids: 40 + 30) and keep the Mix pallet for BBB-2 + CCC-3
  w.allocations=w.allocations.filter(a=>!(a.shipmentModel==='AAA-1'&&a.mixGroup!=='N'));const aa=w.allocations.find(a=>a.shipmentModel==='AAA-1');aa.stack='Y';aa.qtyPallet=70;aa.ctnNo=14;w.renderCalc();
  const L=w.palletLabels(null),qty=L.reduce((s,l)=>s+l.rows.reduce((t,r)=>t+r.qty,0),0),want=w.allocations.reduce((s,a)=>s+(+a.qtyPallet||0),0);
  ok(L.length===w.physicalPalletCount(),'one label per physical skid ('+L.length+' = physical pallet count)');
  ok(qty===want,'quantities on the labels add up to the allocation ('+qty+')');
  const AB=L.filter(l=>/[AB]$/.test(l.no));
  ok(AB.length>=2&&AB.some(l=>l.pos==='ใบล่าง')&&AB.some(l=>l.pos==='ใบบน'),'a Stack ×2 skid gives "nA" ใบล่าง + "nB" ใบบน');
  ok(AB.find(l=>/A$/.test(l.no)).rows[0].qty===40&&AB.find(l=>/B$/.test(l.no)).rows[0].qty===30&&AB.find(l=>/B$/.test(l.no)).rows[0].ctn===6,'bottom skid = one full pallet (40), top skid = the rest (30 pcs, 6 ctn)');
  const mix=L.find(l=>l.kind==='mix');ok(mix&&mix.rows.length===2&&mix.rows.reduce((s,r)=>s+r.qty,0)===35,'the Mix pallet label lists both Models (20 + 15)');
  const gross=L.reduce((s,l)=>s+l.gross,0),pg=w.planStacking().pls.reduce((s,pl)=>s+pl.gross,0);
  ok(Math.abs(gross-pg)<0.01,'gross weight on the labels = gross of the pallets');
  // document: Mix pallets only
  let doc='';w.openPrintDoc=h=>{doc=h;return {}};w.printPalletLabels();
  const D=new JSDOM(doc).window.document,secs=D.querySelectorAll('.lbl');
  ok(secs.length===2&&L.filter(l=>l.kind==='mix').length===1&&secs[0].textContent.replace(/Printed.*$/,'')===secs[1].textContent.replace(/Printed.*$/,''),'Mix pallets only, 2 identical tags per Mix pallet = 1 A4 (the Stack ×2 skids of AAA-1 get none)');
  ok(/@page lbl\{size:A4 portrait;margin:0\}/.test(doc)&&/\.lbl:nth-child\(2n\)\{break-after:page/.test(doc),'210 × 148.5 mm, 2 per A4 portrait');
  const t=secs[0];
  ok(t.querySelector('.lh img')&&/MIX PALLET TAG/.test(t.querySelector('.lh').textContent),'formal header: logo + "MIX PALLET TAG" over the red rule');
  ok(/#FFD400/.test(doc)&&/^MIX PALLET 1/.test(t.querySelector('.band').textContent)&&/2 MODEL/.test(t.querySelector('.band').textContent),'yellow band: MIX PALLET 1 · 2 MODEL');
  ok(/BBB-2.*DescBBB-2.*20PCS.*CCC-3.*DescCCC-3.*15PCS/.test(t.querySelector('.mx').textContent.replace(/\s/g,'')),'each Model with its description and quantity');
  ok(!/Plan ID|Destination|Invoice|Gross|Packed by|Checked by/.test(t.textContent),'no plan details, weights or signature lines');
  const fs_=x=>parseFloat(x.style.fontSize);ok(fs_(t.querySelector('.qt'))>=20&&fs_(t.querySelector('.md'))>=12,'large type: quantity ≥ 20 mm, Model ≥ 12 mm font for 2 Models');
  ok(/DRAFT/.test(doc),'an unsaved plan prints with the DRAFT watermark');
  ok(/Mix Pallet Tag · 1 Mix Pallet × 2 ใบ · 1 หน้า/.test(doc),'print bar tells how many Mix pallets and pages');
  w.plans=[Object.assign(w.makePlan(),{planId:'PTM-T-1'})];doc='';w.printPalletLabelsPlan('PTM-T-1');
  ok(new JSDOM(doc).window.document.querySelectorAll('.lbl').length===2&&!/clc-draft/.test(doc),'saved plan: same 2 tags, no DRAFT');
  // Print Slip & Sketch carries the tags at the end (after the slip and the sketch, on their own A4 portrait pages)
  doc='';w.printSlipSketchPlan('PTM-T-1');const S=new JSDOM(doc).window.document,lb=S.querySelector('.lbls');
  ok(S.querySelector('.slip.sheet')&&S.querySelector('.sk.sheet')&&lb&&lb.querySelectorAll('.lbl').length===2&&!S.querySelector('.lbls ~ .sheet'),'Print Slip & Sketch: slip + sketch + the Mix Pallet Tags at the end');
  ok(/\.lbls\{break-before:page/.test(doc)&&/@page lbl\{size:A4 portrait;margin:0\}/.test(doc)&&/\+ Mix Pallet Tag 1 หน้า/.test(S.querySelector('.bar').textContent),'tags start on a new A4 portrait page; the bar says "+ Mix Pallet Tag 1 หน้า"');
  const keep=w.allocations;w.allocations=keep.filter(a=>!w.isMixAllocation(a));const al0=[];w.alert=m=>al0.push(m);doc='';w.printPalletLabels();
  ok(!doc&&/ไม่มี Mix Pallet/.test(al0[0]||''),'a plan without Mix pallets: says so, prints nothing');
  doc='';w.printSlipSketch();ok(/class="sheet slip/.test(doc)&&!/class="lbls"/.test(doc),'…and its Slip & Sketch print has no tag pages');w.allocations=keep;w.alert=m=>alerts.push(m);
  ok($('printLabelBtn')&&$('pdLabel'),'buttons on Shipment Order Record and Plan Detail');
  w.allocations=[];alerts.length=0;w.printPalletLabels();ok(alerts.length===1,'no allocation: asks to generate it first');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
