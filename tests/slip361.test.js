// v3.63 · Shipment Detail Slip FIXED one-page form (A4 landscape, margin 0): Information 62% + KPI 38%; Model Detail 16 rows (30%) beside Pallet Allocation 20 rows (77%, Confirm Check = Carton/Pack STD/Pallet);
// bottom: SOP cautions + Remark/Note (40%), 3 signature boxes with date (60%). More than 16 Models / 20 lines (or Carton) -> the flowing layout.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:m+' desc',qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
 w.parts=['A','B','C'].map(m=>part(m));w.models=[['A',450],['B',120],['C',90]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 $('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
 const p=w.makePlan(),sl=w.slipHtml(p),doc=new w.DOMParser().parseFromString(sl,'text/html'),pt=doc.querySelector('table.pat'),mt=doc.querySelector('table.mt'),css=sl.match(/<style>([\s\S]*?)<\/style>/)[1];
 // 1 page
 ok(/<main class="sheet slip fx">/.test(sl)&&/@page slipfx\{size:A4 landscape;margin:0\}/.test(css)&&/\.sheet\.slip\.fx\{width:297mm;height:209\.6mm[^}]*overflow:hidden/.test(css)&&/print-color-adjust:exact/.test(css)&&/tabular-nums/.test(css),'one fixed A4 landscape page: 297 x 210 mm, margin 0, overflow hidden, exact colours, tabular numbers');
 // row 1
 const info=[...doc.querySelectorAll('.fx1 .grid .c span')].map(x=>x.textContent.trim()),kp=[...doc.querySelectorAll('.fx1 .kp span')].map(x=>x.textContent.trim());
 ok(info.join('|')==='Request Date|ETD PTM|Delivery Time (UTC+7)|Order Type|Shipment Type|Container|Destination-Port|Ship By / Port'&&/62fr 38fr/.test(css),'Row 1 left (62%): the 8 Shipment Information cells');
 ok(kp.join('|')==='MODELS|TOTAL QTY|PALLETS|NET kg|GROSS kg|CBM m³'&&/38fr/.test(css),'Row 1 right (38%): 6 KPI boxes in one line ('+kp.join(' · ')+')');
 // row 2 left
 const mh=[...mt.querySelectorAll('thead th')].map(x=>x.textContent.trim()),mb=[...mt.querySelectorAll('tbody tr')];
 ok(mh.join('|')==='No.|Model Code|Plan Qty|Ship Qty'&&mb.length===16&&mb.filter(r=>!r.classList.contains('pd')).length===3&&/23fr 77fr/.test(css),'Row 2 left (23%, no Description column): Shipment Model Detail, 16 rows (3 Models + 13 empty) ('+mb.length+')');
 const mf=[...mt.querySelectorAll('tfoot td')].map(x=>x.textContent.trim());ok(mf[0]==='TOTAL'&&mf[1]==='660'&&mf[2]==='660','its TOTAL row: Plan Qty 660 = Ship Qty 660 ('+mf.join('|')+')');
 // row 2 right
 const hd=[...pt.querySelectorAll('thead th')].map(x=>x.textContent.replace(/\s+/g,' ').trim()),rows=[...pt.querySelectorAll('tbody tr')];
 ok(hd.includes('Confirm Check')&&['Carton','Pack STD','Pallet'].every(x=>hd.includes(x))&&!['Count','Prep✓','Check✓','Note','นับ / Count'].some(x=>hd.includes(x)),'Pallet table: "Confirm Check" = Carton · Pack STD · Pallet (Count removed)');
 const lines=w.eval('allocDisplayRows')(p);ok(rows.filter(r=>!r.classList.contains('pd')).length<=lines&&rows.length===20&&pt.querySelectorAll('td.ck').length>=(20-lines)*3+3,'Pallet Allocation: padded to 20 lines (data '+lines+' lines, '+rows.length+' <tr> incl. Mix rowspans)');
 ok(rows.filter(r=>r.classList.contains('pd')).length===20-lines&&!!pt.querySelector('td[rowspan]')&&/Mix Pallet 1/.test(pt.textContent),'empty rows pad up to 20 lines; the Mix Pallet still uses rowspan');
 const tf=[...pt.querySelectorAll('tfoot td')].map(x=>x.textContent.trim());ok(tf[0]==='TOTAL'&&tf.join('|').includes(w.eval('fmt')(p.summary.qty)),'its TOTAL row');
 // bottom
 ok(/ข้อควรระวังในการจัดเตรียม/.test(sl)&&(sl.match(/<li>/g)||[]).length>=4&&/Shipment Remark \/ Note/.test(sl)&&!!doc.querySelector('.fx3l .cau')&&!!doc.querySelector('.fx3l .rmk')&&/40fr 60fr/.test(css),'Bottom left (40%): SOP cautions (4) + Shipment Remark / Note');
 const sg=[...doc.querySelectorAll('.fx3r .sg2')];ok(sg.length===3&&/Prepared by/.test(sg[0].textContent)&&/Warehouse/.test(sg[0].textContent)&&/Checked by/.test(sg[1].textContent)&&/Logistics/.test(sg[1].textContent)&&/Approved by/.test(sg[2].textContent)&&/Supervisor/.test(sg[2].textContent)&&sg.every(x=>/Date:/.test(x.textContent)),'Bottom right (60%): 3 signature boxes with a signing line and a date');
 ok(!/Q'ty Short|Leader Check|Final QC/.test(sl),'no Final QC / Leader Check / Q\'ty TTL box');
 ok(!/class="sheet slip f\d/.test(sl)&&/\\bfx\\b/.test(sl.match(/<script>\(function[^]*?<\/script>/)[0]),'the page-fit script leaves the fixed form alone');
 // fallback
 w.eval('SLIP_FX').on=true;
 const many=Object.assign({},p,{allocations:Array.from({length:21},(_,i)=>Object.assign({},p.allocations[0],{skidNo:String(i+1),skidSeq:i+1,grossLine:100+i,qtyPallet:100+i}))});
 const fb=w.slipHtml(many);ok(/<main class="sheet slip f\d/.test(fb)&&!/slip fx/.test(fb),'more than 20 pallet lines: the flowing layout is used (nothing is cut off)');
 const m17=Object.assign({},p,{models:Array.from({length:17},(_,i)=>({model:'M'+i,planQty:1,actualQty:null,packingModel:'M'+i}))});ok(!/slip fx/.test(w.slipHtml(m17)),'more than 16 Models: the flowing layout');
 // Plan Detail
 w.CLC_STATE.plans=[Object.assign(p,{planId:'PTM-261215-S-001',requestDate:w.localDay(),updatedAt:new Date().toISOString()})];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();w.planDetailOpen('PTM-261215-S-001');await new Promise(r=>setTimeout(r,60));
 ok(!!$('pdAlloc').querySelector('table.pat')&&!$('pdAlloc').querySelector('.ck,.ckh,.pd'),'Plan Detail (screen) has no check columns / padding rows');
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
