// v3.67 · Shipment Detail Slip of a Carton plan = the same fixed one-page A4 landscape form as Pallet (ref Pallet):
// Shipment Information + Summary (CARTONS), Model Detail 16 rows | Carton Allocation Detail 20 rows with Confirm Check (Carton · Pack STD), SOP + Remark, 3 signatures.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,i)=>({model:m,description:'DESC '+m,qtyCarton:[4,6,10,8,2,12][i%6],cartonD:[60,55,40,35,70,30][i%6],cartonW:[40,38,30,28,35,25][i%6],cartonH:[30,28,25,22,40,20][i%6],qtyPallet:200,palletD:110,palletW:110,palletH:113,netPC:1.5,grossCarton:9,grossPallet:290});
 const names=[...Array(17).keys()].map(i=>'CT-'+String(i+1).padStart(2,'0'));w.parts=names.map(part);
 const plan=k=>{w.models=names.slice(0,k).map((m,i)=>({model:m,planQty:[200,250,120,90,60,150][i%6],actualQty:null,packingModel:m}));w.allocations=[];w.CLIM={};
   $('containerType').value='40HC';w.setContainerType();$('loadingType').value='carton';$('cartonLayers').value='';w.renderCalc();
   const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='PTM-261216-S-9'+k;p.requestDate='2026-12-16';p.remark='ระวังกล่องเปียก';return p};
 let p=plan(6),sd=new JSDOM(w.slipHtml(p)).window.document;
 ok(p.loadingType==='carton'&&!!sd.querySelector('.sheet.slip.fx'),'Carton plan (6 Models) prints the fixed one-page form like Pallet');
 ok([...sd.querySelectorAll('.fx1 .grid .cell, .fx1 .grid > div')].length>=8&&/40HC · Carton/.test(sd.querySelector('.fx1').textContent),'Shipment Information: Container = "40HC · Carton"');
 const kp=[...sd.querySelectorAll('.kpw .kp span')].map(x=>x.textContent.trim());
 ok(kp.join('|')==='MODELS|TOTAL QTY|CARTONS|NET kg|GROSS kg|CBM m³','Summary: MODELS · TOTAL QTY · CARTONS · NET · GROSS · CBM');
 ok(sd.querySelectorAll('.kpw .kp b')[2].textContent.trim()===String(p.summary.ctn),'CARTONS = '+p.summary.ctn);
 const mh=[...sd.querySelectorAll('table.mt thead th')].map(x=>x.textContent.trim());
 ok(mh.join('|')==='No.|Model Code|Plan Qty|Ship Qty'&&sd.querySelectorAll('table.mt tbody tr').length===16,'Model Detail: same 4 columns and 16 rows as Pallet');
 ok(/Carton Allocation Detail/.test(sd.querySelector('.fx2').textContent)&&!/Pallet Allocation Detail/.test(sd.querySelector('.fx2').textContent),'right block = Carton Allocation Detail');
 const ch=[...sd.querySelectorAll('table.ctnfx thead th')].map(x=>x.textContent.trim().replace(/\s+/g,' '));
 ok(ch.join('|')==='No.|Model No.|Qty|Qty/ CTN|CTN|D × W × H (cm)|Net kg|Gross kg|CBM m³|Zone from headcm|Confirm Check|Carton|Pack STD','Carton table columns + Confirm Check = Carton · Pack STD ('+ch.join('|')+')');
 const body=[...sd.querySelectorAll('table.ctnfx tbody tr')];
 ok(body.length===20&&body.filter(tr=>tr.classList.contains('pd')).length===14,'20 rows: 6 Models + 14 blank rows to write on');
 ok(body.every(tr=>tr.children.length===12&&tr.querySelectorAll('td.ck').length===2)&&sd.querySelectorAll('table.ctnfx colgroup col').length===12,'every row: 10 cells + 2 check boxes; 12 column widths');
 const r1=[...body[0].children].map(x=>x.textContent.trim());
 ok(r1[1]==='CT-01'&&r1[2]==='200'&&r1[3]==='4'&&r1[4]==='50'&&/^60 × 40 × 30$/.test(r1[5])&&/→/.test(r1[9]),'row 1: CT-01 · 200 pcs · 4/CTN · 50 CTN · 60 × 40 × 30 · zone from the head ('+r1.join(' | ')+')');
 const ft=[...sd.querySelectorAll('table.ctnfx tfoot td')].map(x=>x.textContent.trim());
 ok(ft[0]==='TOTAL'&&ft[1]===w.eval('fmt')(p.summary.qty)&&ft[3]===w.eval('fmt')(p.summary.ctn)&&/ \/ 1,203$/.test(ft[8]),'TOTAL: Qty, CTN and the length used / container length ('+ft.join(' | ')+')');
 const sop=[...sd.querySelectorAll('.cau li')].map(x=>x.textContent.trim());
 ok(sop.length===4&&/กล่อง \( CTN \)/.test(sop[2])&&!/พาเลท/.test(sop.join()),'SOP: item 3 counts cartons (CTN), nothing about pallets');
 ok(/ระวังกล่องเปียก/.test(sd.querySelector('.rmk').textContent)&&sd.querySelectorAll('.sg2').length===3&&[...sd.querySelectorAll('.sg2 em')].every(e=>/Date/.test(e.textContent)),'Remark / Note + 3 signature boxes with Date');
 ok(/@page slipfx\{size:A4 landscape;margin:0\}/.test(w.slipHtml(p).replace(/\s+/g,' ').replace(/ \{/g,'{').replace(/; /g,';'))||/page:slipfx/.test(w.slipHtml(p)),'A4 landscape page, same as Pallet');
 // 17 Models: too many for 16 rows -> the flowing layout as before
 p=plan(17);sd=new JSDOM(w.slipHtml(p)).window.document;
 ok(!sd.querySelector('.slip.fx')&&/Carton Allocation Detail/.test(sd.body.textContent),'17 Models: flowing Carton layout (no rows lost)');
 // Combine: Inv. column + legend (rows carry inv from v3.66)
 const c=w.cartonCalc();const cc=JSON.parse(JSON.stringify(c));cc.rows=cc.rows.slice(0,3);cc.rows[0].inv='A';cc.rows[1].inv='A';cc.rows[2].inv='B';
 const pc={models:[{model:'CT-01',inv:'A'},{model:'CT-02',inv:'A'},{model:'CT-03',inv:'B'}],booking:{invoices:{A:'INV-201',B:'INV-202'}}};
 const xs=new JSDOM('<div>'+w.eval('cartonFixedSec')(cc,pc,17)+'</div>').window.document;
 const xh=[...xs.querySelectorAll('thead th')].map(x=>x.textContent.trim());
 ok(xh[1]==='Inv.'&&[...xs.querySelectorAll('tbody tr:not(.pd):not(.ivsep)')].map(tr=>tr.children[1].textContent.trim()).join()==='A,A,B'&&xs.querySelectorAll('tbody tr.ivsep').length===1&&[...xs.querySelectorAll('tbody tr:not(.ivsep)')].every(tr=>tr.children.length===13)&&xs.querySelector('tfoot td').getAttribute('colspan')==='3','Combine: Inv. column on every row (13 cells), TOTAL spans 3');
 ok(/Combine 2 Invoice · A = INV-201 · B = INV-202/.test(xs.body.textContent)&&xs.querySelectorAll('colgroup col').length===13,'Combine: legend with the Invoice Nos.; 13 column widths');
 // Pallet slip unchanged
 $('loadingType').value='pallet';w.models=[{model:'CT-01',planQty:200,actualQty:null,packingModel:'CT-01'}];w.allocations=[];w.generateAllocations();w.renderCalc();
 const pp=w.makePlan(),ps=new JSDOM(w.slipHtml(pp)).window.document;
 ok(!!ps.querySelector('.slip.fx')&&/Pallet Allocation Detail/.test(ps.body.textContent)&&[...ps.querySelectorAll('.kpw .kp span')].map(x=>x.textContent.trim())[2]==='PALLETS'&&/พาเลท/.test(ps.querySelector('.cau').textContent),'Pallet slip unchanged (PALLETS, Pallet Allocation Detail, SOP SET/PL)');
 // the Description style no longer shrinks Plan Qty / Model Code by position
 ok(!/\.slip table\.mt td:nth-child\(3\)/.test(html)&&/\.slip table\.mt td\.dsc\{/.test(html),'Description font rule is by class (td.dsc), not by column position');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
