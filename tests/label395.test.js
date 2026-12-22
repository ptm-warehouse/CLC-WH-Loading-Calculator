// v3.95 · Skid / Pallet Detail label: one label per physical skid, 2 labels per A4, Code 128 barcode "<Plan ID>/P<no>"
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const alerts=[];w.alert=m=>alerts.push(m);w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  // Code 128: start B + data + checksum + stop, widths from the standard table (decoded with zxing-cpp during development)
  const C=w.eval('C128');ok(C.length===106&&C[104]==='211214'&&C[0]==='212222','Code 128 table: 106 symbols, Start B = 211214');
  const svg=w.code128Svg('AB',12),bars=(svg.match(/<rect /g)||[]).length;
  // "AB": Start B(104) + A(33) + B(34) + checksum (104+33*1+34*2)%103=102 + stop -> 4 symbols x 3 bars + stop 4 bars = 16
  ok(bars===16&&/aria-label="AB"/.test(svg),'"AB" encodes as Start B · A · B · checksum 102 · Stop (16 bars)');
  ok(C[102]==='411131','checksum symbol 102 has the right widths');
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
  // document
  let doc='';w.openPrintDoc=h=>{doc=h;return {}};w.printPalletLabels();
  const D=new JSDOM(doc).window.document,secs=D.querySelectorAll('.lbl');
  ok(secs.length===L.length&&/@page lbl\{size:A4 portrait;margin:0\}/.test(doc)&&/\.lbl:nth-child\(2n\)\{break-after:page/.test(doc),'print: '+secs.length+' labels of 210 × 148.5 mm, a page break after every second label');
  ok(/DRAFT/.test(doc),'an unsaved plan prints with the DRAFT watermark');
  ok(D.querySelector('.lbl .hero b')&&D.querySelector('.lbl table'),'single-Model skid: big Model name · Mix skid: table of Models');
  ok([...secs].every(s=>s.querySelector('svg.bc')&&/DRAFT\/P/.test(s.querySelector('.code small').textContent)),'every label has its barcode + readable code');
  ok(/ใบปะหน้า Pallet · \d+ ใบ · 2 ใบ \/ A4/.test(doc),'print bar tells how many labels and pages');
  // saved plan + buttons
  w.plans=[Object.assign(w.makePlan(),{planId:'PTM-T-1',etd:'2026-12-30',deliveryTime:'09:00',booking:{containerNo:'ABCU1234565',sealNo:'S9'}})];doc='';w.printPalletLabelsPlan('PTM-T-1');
  ok(/PTM-T-1\/P1/.test(doc)&&/ABCU1234565/.test(doc)&&/S9/.test(doc)&&!/clc-draft/.test(doc),'saved plan: Plan ID in the code, Container No. and Seal from Delivery Booking, no DRAFT');
  ok($('printLabelBtn')&&$('pdLabel'),'buttons on Shipment Order Record and Plan Detail');
  w.allocations=[];alerts.length=0;w.printPalletLabels();ok(alerts.length===1,'no allocation: asks to generate it first');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
