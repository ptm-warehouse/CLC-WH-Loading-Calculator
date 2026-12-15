// v3.65 · Combine: several Plans (one Invoice each) share ONE container - link, per-Invoice Model table & totals, combined slip, Booking dialog, Delivery Board / delivery note invoices
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m)=>({model:m,description:m+' desc',qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200});
 w.parts=['A','B','C','D'].map(part);
 const mk=(id,ms,inv,dest)=>{w.models=ms.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));$('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
  const p=w.makePlan();p.planId=id;p.requestDate=w.localDay();p.destination=dest;p.port='KOSAI';p.updatedAt=new Date().toISOString();p.booking={invoiceNo:inv};return p};
 const p1=mk('PTM-261215-S-001',[['A',400],['B',100]],'INV-111','PEC'),p2=mk('PTM-261215-S-002',[['C',200],['D',60]],'INV-222','PEC'),p3=mk('PTM-261215-S-003',[['A',50]],'INV-333','PEC');
 w.CLC_STATE.plans=[p1,p2,p3];d.getElementById('authScreen').classList.add('auth-hidden');w.persistPlan=async()=>true;w.renderAll();
 const E=x=>w.eval(x);
 ok(E('combineIds')(p1).length===0&&E('combineGroup')(p1).length===1&&E('combineInvoices')(p1)==='INV-111','a Plan alone: no group, its own Invoice');
 // Booking dialog: pick Plan 2 -> save
 w.openBooking(p1.planId);await new Promise(r=>setTimeout(r,60));
 const boxes=[...d.querySelectorAll('#bk_combine .bkcmb')];ok(boxes.length===2&&boxes.every(b=>/INV-/.test(b.parentNode.textContent)),'Booking dialog lists the other Plans with their Invoice');
 boxes.find(b=>b.value===p2.planId).checked=true;await w.bkSaveCombine();
 ok(E('combineIds')(p1).join()===[p1.planId,p2.planId].join()&&E('combineIds')(p2).join()===E('combineIds')(p1).join()&&!p3.combine,'saved on BOTH Plans; the third stays alone');
 ok(E('combineInvoices')(p1)==='INV-111, INV-222','Booking shows several Invoice numbers: '+E('combineInvoices')(p1));
 // totals
 const t=E('combineTotals')(E('combineGroup')(p1));ok(t.qty===760&&t.models===4&&t.pallets===p1.summary.pallets+p2.summary.pallets&&t.floor===p1.summary.floorUsed+p2.summary.floorUsed,'combined totals: qty 760, 4 Models, pallets/floor are the sums ('+t.pallets+' plt, floor '+t.floor+')');
 // Plan already in a group is not offered to another
 w.openBooking(p3.planId);await new Promise(r=>setTimeout(r,60));ok(![...d.querySelectorAll('#bk_combine .bkcmb')].some(b=>b.value===p1.planId||b.value===p2.planId),'a Plan that is already combined is not offered to another group');
 // combined slip
 const sl=w.combinedSlipHtml(p1),doc=new w.DOMParser().parseFromString(sl,'text/html'),rows=[...doc.querySelector('main').querySelectorAll('table.t tbody tr')].map(r=>r.textContent.replace(/\s+/g,' ').trim());
 ok(/COMBINE SHIPMENT SUMMARY/.test(sl)&&rows.length===6,'combined slip: Invoice/Model table (4 Models + 2 Invoice subtotals)');
 ok(/INV-111/.test(rows[0])&&/INV-222/.test(rows[3])&&/รวม Invoice INV-111/.test(rows[2])&&/500/.test(rows[2])&&/รวม Invoice INV-222/.test(rows[5])&&/260/.test(rows[5]),'Models grouped by Invoice with a subtotal per Invoice (500 / 260)');
 ok(/TOTAL 2 Invoice/.test(sl)&&/760/.test(doc.querySelector('table.t tfoot').textContent),'grand TOTAL row: 2 Invoice, 760 PCS, floor used / cap');
 ok((sl.match(/SHIPMENT DETAIL SLIP/g)||[]).length===2&&sl.includes(p1.planId)&&sl.includes(p2.planId),'then one normal Shipment Detail Slip per Plan (no Mix across Plans)');
 // single plan unaffected
 ok(!/COMBINE SHIPMENT/.test(w.slipHtml(p3)),'a normal Slip is unchanged');
 // delivery note + board
 p1.booking=Object.assign({},p1.booking,{containerNo:'ABCD1234567',sealNo:'S1'});p2.booking=Object.assign({},p2.booking,{containerNo:'ABCD1234567',sealNo:'S1'});
 w.renderBooking();ok(/INV-111, INV-222/.test(d.body.textContent),'Delivery Board Invoice column shows both Invoices');
 // un-combine
 w.openBooking(p1.planId);await new Promise(r=>setTimeout(r,60));[...d.querySelectorAll('#bk_combine .bkcmb')].forEach(b=>b.checked=false);await w.bkSaveCombine();
 ok(!p1.combine&&!p2.combine&&E('combineInvoices')(p1)==='INV-111','un-combine clears both Plans');
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
