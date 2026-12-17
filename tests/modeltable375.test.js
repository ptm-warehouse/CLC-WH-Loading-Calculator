// v3.75 · Shipment Model Input: Description removed; Pack STD, Pallet STD and Bl diff (เศษ Pallet) added; the Invoice box/column shows only when
// "Combine หลาย Invoice" is ticked (or the plan already has Invoices). Order of 17 Dec 2026 (PTM-261221-S-001), Part Master values of production (read-only copy).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const R=[['AVH-0529ZS03/XNCS',3,48,600],['NVF-0029ZS05/XNAU',3,48,90],['SDV-0019ZSS1/XNRB',2,48,192],['NVF-0239ZS09/XNJP',4,64,544]];
const parts=R.map(r=>({model:r[0],description:'DESC '+r[0],qtyCarton:r[1],cartonW:60,cartonD:44,cartonH:27.6,grossCarton:7,qtyPallet:r[2],palletW:110,palletD:110,palletH:122.4,grossPallet:118,netPC:2.4,netPallet:2.4}));
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=m=>errs.push('alert: '+m);let conf=true;w.confirm=()=>conf;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id),E=w.eval;
  w.parts=JSON.parse(JSON.stringify(parts));w.models=R.map(r=>({model:r[0],planQty:r[3],actualQty:r[0]==='NVF-0239ZS09/XNJP'?520:null,packingModel:r[0]}));w.allocations=[];
  $('containerType').value='40HC';w.setContainerType();w.generateAllocations();w.renderCalc();
  const heads=()=>[...d.querySelectorAll('#sorModels thead th')].filter(th=>th.style.display!=='none').map(th=>th.textContent.trim());
  const rows=()=>[...d.querySelectorAll('#shipmentModels tr')].map(tr=>[...tr.children].map(td=>td.textContent.trim()));
  ok(!heads().includes('Description')&&!rows().some(r=>r.some(c=>/^DESC /.test(c))),'no Description column');
  ok(JSON.stringify(heads())===JSON.stringify(['Model Code','Pack STD','Pallet STD','Plan Qty','Actual WH Qty','WH Calculate Qty','Bl diff (เศษ Pallet)','']),'columns without Combine: '+heads().join(' | '));
  ok(!d.querySelector('#shipmentModels input.inv-input')&&$('invGroup').style.display==='none'&&!$('combineOn').checked,'not ticked: no Invoice box in the toolbar or the table');
  const r0=rows();
  ok(r0[0][1]==='3'&&r0[0][2]==='48','Pack STD 3 · Pallet STD 48 (AVH-0529ZS03)');
  ok(r0[0][6]==='24 (8 ctn)','Bl diff AVH-0529ZS03 600 / 48 → 24 pcs (8 ctn)');
  ok(r0[1][6]==='42 (14 ctn)','Bl diff NVF-0029ZS05 90 / 48 → 42 pcs (14 ctn)');
  ok(r0[2][6]==='0','Bl diff SDV-0019ZSS1 192 / 48 → 0');
  ok(r0[3][5]==='520'&&r0[3][6]==='8 (2 ctn)','Bl diff uses WH Calculate Qty: NVF-0239ZS09 520 / 64 → 8 pcs (2 ctn)');
  // Add Model while not ticked: an Invoice left in the hidden box is ignored
  w.parts.push({model:'AVH-0059ZS/XNES',description:'x',qtyCarton:3,cartonW:68.8,cartonD:40.2,cartonH:27.6,grossCarton:7.3,qtyPallet:48,palletW:110,palletD:110,palletH:122.4,grossPallet:116.8,netPC:2.43,netPallet:2.43});
  $('invGroup').value='B';$('modelSearch').value='AVH-0059ZS/XNES';$('planQty').value='60';w.addModel();
  ok(w.models.every(m=>!m.inv)&&!w.eval('isCombine')(),'Add Model with the box hidden: no Invoice is set');
  // tick Combine -> box + column appear, Invoice can be set per line
  $('combineOn').checked=true;w.toggleCombine(true);
  ok($('invGroup').style.display===''&&heads().includes('Invoice')&&d.querySelectorAll('#shipmentModels input.inv-input').length===w.models.length,'ticked: Invoice box in the toolbar and an Invoice column on every line');
  w.setInv(0,'a');w.setInv(1,'b');
  ok(w.models[0].inv==='A'&&w.models[1].inv==='B'&&$('combineOn').checked,'Invoices set; the tick box stays on');
  // a plan that already has Invoices shows them even if the box was never ticked (loaded plan)
  E('combineUI=false');w.renderCalc();
  ok($('combineOn').checked&&heads().includes('Invoice'),'a plan with Invoices always shows the Invoice column');
  // untick: confirm -> all Invoices cleared and recalculated
  conf=false;w.toggleCombine(false);
  ok(w.models[0].inv==='A'&&$('combineOn').checked,'untick + Cancel: nothing changes');
  conf=true;w.toggleCombine(false);
  ok(w.models.every(m=>!m.inv)&&w.allocations.every(a=>!a.inv)&&!$('combineOn').checked&&!heads().includes('Invoice'),'untick + OK: every Invoice cleared, column hidden, allocations recalculated');
  // untick blocked when one Model sits in two Invoices
  w.toggleCombine(true);w.models.push({model:'AVH-0529ZS03/XNCS',planQty:48,actualQty:null,packingModel:'AVH-0529ZS03/XNCS',inv:'B'});w.setInv(0,'A');
  const before=errs.length;w.toggleCombine(false);
  ok(errs.length===before+1&&/หลาย Invoice/.test(errs.at(-1))&&w.models.filter(m=>m.inv).length===2,'untick refused while one Model is in two Invoices');
  errs.splice(before,1);
  // new plan: unticked again
  w.newPlan();ok(!$('combineOn').checked&&$('invGroup').style.display==='none','New Plan: Combine unticked');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
})();
