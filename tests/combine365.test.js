// v3.65 · Combine หลาย Invoice ใน 1 ตู้: an order line carries an Invoice group (A / B …). Pallets, Pallet เศษ and Mix Pallets stay inside one Invoice;
// 2-high stacking may put a pallet of one Invoice on a pallet of another. Slip = one sheet for the container with an Inv. column; Booking links group -> Invoice No.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:'DESC '+m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:113,netPC:1.2,grossCarton:13,grossPallet:290,netPallet:230,palletStack:'N'},o||{});
 const isMix=a=>w.eval('isMixAllocation')(a),invOf=a=>String(a.inv||'');
 w.parts=['A','B','C','D','E'].map(m=>part(m));
 $('containerType').value='40HC';w.setContainerType();w.manualLayout=[];w.manualStack=[];w.models=[];w.allocations=[];

 // ---------- 1. paste: Model · Qty · Invoice (3rd column); the same Model in two Invoices = two order lines
 const r=w.importModels('Model\tQty\tInvoice\nA\t450\ta\nA\t300\tB\nB\t90\tA\nC\t80\tB');
 ok(r.added===4&&w.models.length===4,'paste with a 3rd column: 4 order lines ('+w.models.map(m=>m.model+'/'+(m.inv||'-')+' '+m.planQty).join(', ')+')');
 ok(w.models.filter(m=>m.model==='A').map(m=>m.inv).join()==='A,B','Model A in Invoice A and in Invoice B (group typed "a" is upper-cased)');
 w.importModels('A\t500\tA');ok(w.models.find(m=>m.model==='A'&&m.inv==='A').planQty===500&&w.models.find(m=>m.model==='A'&&m.inv==='B').planQty===300,'re-paste updates only the line of the same Model + Invoice');
 w.importModels('A\t450\tA');
 const per={};w.allocations.forEach(a=>{const k=a.shipmentModel+'/'+invOf(a);per[k]=(per[k]||0)+Number(a.qtyPallet)});
 ok(per['A/A']===450&&per['A/B']===300&&per['B/A']===90&&per['C/B']===80,'every order line is allocated in full, per Invoice ('+JSON.stringify(per)+')');
 ok(w.allocations.every(a=>a.inv==='A'||a.inv==='B'),'every pallet row carries its Invoice');
 const aa=w.allocations.filter(a=>a.shipmentModel==='A'&&a.inv==='A').map(a=>Number(a.qtyPallet)).sort((x,y)=>y-x),ab=w.allocations.filter(a=>a.shipmentModel==='A'&&a.inv==='B').map(a=>Number(a.qtyPallet)).sort((x,y)=>y-x);
 ok(aa.join()==='200,200,50'&&ab.join()==='200,100','Model A: Invoice A = 200+200+50, Invoice B = 200+100 (not 750 = 200x3 + 150 as one order)');
 const mixInv=new Map();w.allocations.filter(isMix).forEach(a=>{const k=w.eval('mixKey')(a);if(!mixInv.has(k))mixInv.set(k,new Set());mixInv.get(k).add(invOf(a))});
 ok(mixInv.size>=1&&[...mixInv.values()].every(s=>s.size===1),'Mix Pallet / Pallet เศษ never holds two Invoices ('+[...mixInv.entries()].map(([k,s])=>k+':'+[...s].join('+')).join(', ')+')');
 ok(w.eval('invMixIssues')().length===0,'invMixIssues finds nothing');
 const labA=w.allocations.filter(a=>a.shipmentModel==='A'&&a.inv==='A'&&!isMix(a)).map(w.skidLabel),labB=w.allocations.filter(a=>a.shipmentModel==='A'&&a.inv==='B'&&!isMix(a)).map(w.skidLabel);
 ok(labA[0]==='1/'+labA[0].split('/')[1]&&labB[0]==='1/'+labB[0].split('/')[1],'Skid No./Total counted per Model + Invoice ('+labA.join(' ')+' | '+labB.join(' ')+')');
 ok(new Set(w.simPallets().map(w.palRef)).size===w.simPallets().length,'every physical pallet has its own reference (same Model + Skid No. in two Invoices do not clash)');
 w.renderCalc();
 ok([...d.querySelectorAll('#shipmentModels input.inv-input')].map(e=>e.value).join()==='A,B,A,B','Shipment Model table: an Invoice box on every line');
 ok(d.querySelectorAll('#allocations .chip.invc').length===w.allocations.length,'Pallet Allocation table: an INV chip on every row');
 // change the group of a line: its pallets follow
 w.setInv(3,'a');ok(w.models[3].inv==='A'&&w.allocations.filter(a=>a.shipmentModel==='C').every(a=>a.inv==='A'),'editing the Invoice of a line moves its pallets to that Invoice');
 w.setInv(0,'B');ok(w.models[0].inv==='A','the same Model cannot be twice in one Invoice (kept as it was)');
 w.setInv(3,'B');

 // ---------- 2. manual pallet: lines of two Invoices can never be ONE Mix Pallet
 w.addManualAllocation();w.manSet(2,30);w.manSet(3,20);
 ok(w.eval('MAN').mode==='sep'&&d.querySelector('#manualPreview input[name=manMode]').disabled,'Add Manual Pallet: picking lines of Invoice A and B -> "one Mix Pallet" is switched off');
 w.manMode('mix');w.manualConfirm();
 const man=w.allocations.filter(a=>w.isManualRow(a));
 ok(man.length===2&&man.every(a=>!isMix(a))&&man.map(a=>a.inv).sort().join()==='A,B','…and confirm makes two pallets, one per Invoice');
 w.allocations=w.allocations.filter(a=>!w.isManualRow(a));w.generateAllocations();

 // ---------- 3. stacking crosses Invoices: 20FT (10 positions), Invoice A = 1 heavy pallet, Invoice B = 10 light pallets
 w.parts.push(part('H',{grossPallet:450,palletH:100}),part('L',{grossPallet:150,palletH:100}));
 w.models=[{model:'H',planQty:200,actualQty:null,packingModel:'H',inv:'A'},{model:'L',planQty:2000,actualQty:null,packingModel:'L',inv:'B'}];w.allocations=[];
 $('containerType').value='20FT';w.setContainerType();$('autoStackY').checked=false;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();
 let st=w.planStacking();const cross=st.pairs.filter(p=>invOf(p.bottom.rows[0])!==invOf(p.top.rows[0]));
 ok(st.physical===11&&st.floorUsed===10&&cross.length===1,'11 pallets on 10 positions: the pallet of Invoice B stands on the pallet of Invoice A ('+st.pairs.map(p=>invOf(p.bottom.rows[0])+'▼/'+invOf(p.top.rows[0])+'▲').join(', ')+')');
 // a pair picked by hand across Invoices is kept too
 const pls=st.pls,lb=pls.filter(p=>invOf(p.rows[0])==='B');w.manualStack=[{bottom:w.palRef(lb[0]),top:w.palRef(pls.find(p=>invOf(p.rows[0])==='A'))}];
 st=w.planStacking();ok(st.pairs.some(p=>p.manual)&&st.stale.length===0,'Manual Stack across Invoices is accepted');
 w.manualStack=[];
 // the 40 random-order regression (no Invoice = same result as before) lives in the verification run of the PR (README v3.65)

 // ---------- 4. slip: one sheet for the container with an Inv. column; Booking links the groups to Invoice Nos.
 $('containerType').value='40HC';w.setContainerType();
 w.models=[{model:'A',planQty:450,actualQty:null,packingModel:'A',inv:'A'},{model:'A',planQty:300,actualQty:null,packingModel:'A',inv:'B'},{model:'B',planQty:90,actualQty:null,packingModel:'B',inv:'A'},{model:'C',planQty:80,actualQty:null,packingModel:'C',inv:'B'}];w.allocations=[];w.generateAllocations();w.renderCalc();
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='CMB-1';p.booking={invoices:{A:'INV-001',B:'INV-002'},invoiceNo:'INV-001, INV-002'};
 const sd=new JSDOM(w.slipHtml(p)).window.document;
 ok(!!sd.querySelector('.sheet.slip.fx'),'Combine plan prints the fixed one-page form');
 const mh=[...sd.querySelectorAll('table.mt thead th')].map(x=>x.textContent.trim());
 ok(mh.join('|')==='No.|Inv.|Model Code|Plan Qty|Ship Qty','Model Detail: No. | Inv. | Model Code | Plan Qty | Ship Qty');
 const mr=[...sd.querySelectorAll('table.mt tbody tr:not(.pd):not(.ivsep)')].map(tr=>[...tr.children].map(c=>c.textContent.trim()));
 ok(mr.map(x=>x[1]+':'+x[2]+':'+x[4]).join(' ')==='A:A:450 A:B:90 B:A:300 B:C:80','Model lines grouped by Invoice (A first, then B)');
 ok(sd.querySelectorAll('table.mt tbody tr.ivsep').length===1&&sd.querySelectorAll('table.mt tbody tr.pd').length===11&&[...sd.querySelectorAll('table.mt tbody tr.pd')].every(tr=>tr.children.length===5),'still 16 Model rows: 4 lines + 1 blank row between Invoices (v3.68) + 11 rows with 5 cells');
 const ph=[...sd.querySelectorAll('table.pat thead tr:first-child th')].map(x=>x.textContent.trim());
 ok(ph[1]==='Inv.'&&ph[2]==='Type Model','Pallet Allocation: Inv. column after No.');
 const prow=[...sd.querySelectorAll('table.pat tbody tr:not(.pd):not(.ivsep)')];
 ok(prow.length>0&&prow.every(tr=>/^[AB]$/.test(tr.children[1].textContent.trim())),'every pallet line shows its Invoice');
 ok(sd.querySelectorAll('table.pat colgroup col').length===15&&[...sd.querySelectorAll('table.pat tbody tr.pd')].every(tr=>tr.children.length===15),'column widths and blank rows include the Inv. column (12 + 3 Confirm Check)');
 ok(sd.querySelector('table.pat tfoot td').getAttribute('colspan')==='6','TOTAL label spans the Inv. column');
 ok(/Combine 2 Invoice · A = INV-001 · B = INV-002/.test(sd.querySelector('.ivl').textContent),'legend: Combine 2 Invoice · A = INV-001 · B = INV-002');
 const dn=w.deliveryNoteHtml(Object.assign({},p,{booking:Object.assign({containerNo:'ABCD1234567'},p.booking)}),null);
 ok(/INV INV-001/.test(dn)&&/INV INV-002/.test(dn),'ใบส่งงาน: the Invoice No. next to each Model');
 // a plan without groups: nothing changes
 w.models.forEach(m=>delete m.inv);w.models.splice(1,1);w.allocations=[];w.generateAllocations();
 const p0=w.makePlan(),sd0=new JSDOM(w.slipHtml(p0)).window.document;
 ok(![...sd0.querySelectorAll('th')].some(x=>x.textContent.trim()==='Inv.')&&!sd0.querySelector('.ivl')&&w.allocations.every(a=>!('inv' in a)),'plan without Invoice groups: no Inv. column, no inv field on pallets');

 // Booking: one Invoice No. per group
 let saved=null;w.savePlanRecord=async q=>{saved=JSON.parse(JSON.stringify(q));return true};
 const bp=Object.assign({},p,{planId:'CMB-2',booking:null,etd:'2026-12-16',deliveryTime:'09:00'});w.plans.push(bp);
 w.openBooking('CMB-2');
 ok($('bk_invField').style.display==='none'&&$('bk_inv_0')&&$('bk_inv_1')&&!$('bk_inv_2'),'Booking of a Combine plan: one Invoice No. box per group (A, B) instead of the single box');
 const set=(k,v)=>$('bk_'+k).value=v;
 set('containerNo','ABCD1234567');set('sealNo','S1');set('loadingBy','Somchai');set('loadDate','2026-12-16');set('loadTime','08:00');set('driver','D');set('subTruck','SUB-01');set('inv_0','INV-001');
 await w.saveBooking();ok(/Invoice No\./.test($('bkWarn').textContent)&&!saved,'one group without Invoice No. -> not Delivered Complete');
 set('inv_1','INV-002');await w.saveBooking();
 ok(saved&&saved.booking.invoices.A==='INV-001'&&saved.booking.invoices.B==='INV-002'&&saved.booking.invoiceNo==='INV-001, INV-002','saved: invoices {A,B} and Invoice No. "INV-001, INV-002" (Delivery Board / search / ใบส่งงาน)');
 w.plans.push(Object.assign({},bp,{planId:'P-1',models:[{model:'A',planQty:10,packingModel:'A'}]}));w.openBooking('P-1');
 ok($('bk_invField').style.display===''&&$('bk_invBox').style.display==='none','plan without groups keeps the single Invoice No. box');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
