// v3.66 · Combine หลาย Invoice ใน 1 ตู้ — Carton loading (no pallet): one carton row per order line (Model + Invoice), a part carton is never shared
// between two Invoices, a stack never holds two order lines, and every Carton table / Slip / ใบส่งงาน / 3D label carries the Invoice.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const PA={model:'CTN-A',description:'Model A',qtyCarton:10,cartonD:40,cartonW:60,cartonH:30,qtyPallet:240,palletD:110,palletW:110,palletH:125,netPC:1,grossCarton:12,grossPallet:2900};
const PB={model:'CTN-B',description:'Model B',qtyCarton:5,cartonD:50,cartonW:50,cartonH:50,qtyPallet:100,palletD:110,palletW:110,palletH:125,netPC:2,grossCarton:11,grossPallet:1200};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 w.parts=[Object.assign({},PA),Object.assign({},PB)];$('containerType').value='40HC';w.setContainerType();
 const line=(m,q,inv)=>Object.assign({model:m,planQty:q,actualQty:null,packingModel:m},inv?{inv}:{});
 // CTN-A 455 pcs in Invoice A + 305 pcs in Invoice B = 46 + 31 = 77 cartons (one order of 760 would be 76: the part cartons stay apart)
 w.models=[line('CTN-A',455,'A'),line('CTN-B',90,'B'),line('CTN-A',305,'B')];w.allocations=[];w.manualStack=[];w.manualLayout=[];
 $('loadingType').value='carton';$('cartonLayers').value='';w.CLIM={};w.renderCalc();
 let c=w.cartonCalc();
 ok(c.rows.length===3&&c.rows.map(r=>r.model+'/'+r.inv+' '+r.ctn).join(', ')==='CTN-A/A 46, CTN-B/B 18, CTN-A/B 31','one carton row per order line, grouped by Invoice ('+c.rows.map(r=>r.model+'/'+r.inv+' '+r.ctn).join(', ')+')');
 ok(c.ctn===95&&c.qty===850,'totals: 95 CTN (46 + 31 + 18), 850 pcs — the part carton of each Invoice is its own carton');
 const per={};c.auto.blocks.forEach(b=>{per[b.row]=(per[b.row]||0)+b.cartons});
 ok(c.auto.blocks.length>0&&c.rows.every((r,i)=>per[i]===r.fitCtn&&r.fitCtn===r.ctn)&&!c.over,'every block (stack wall) belongs to ONE order line and all cartons are placed: '+c.rows.map((r,i)=>r.model+'/'+r.inv+'='+per[i]).join(', '));
 // calculator table
 const hd=[...$('cartonHead').querySelectorAll('th')].map(x=>x.textContent.trim());
 ok(hd[0]==='Shipment Model'&&hd[1]==='Invoice','Carton Allocation table: Invoice column after the Model');
 const tr=[...$('cartonAlloc').querySelectorAll('tr')];
 ok(tr.slice(0,3).map(x=>x.children[1].textContent.trim()).join()==='A,B,B'&&tr[3].children[0].getAttribute('colspan')==='3','each line shows its Invoice; Total spans 3 columns');
 ok(/INV A/.test($('autoResult').innerHTML)&&/INV B/.test($('autoResult').innerHTML),'Loading order from the head: INV chip on every Model');
 // 3D labels
 w.renderSimLayout();const lab=(w.eval('SIM3.scene')||{}).labels||[];
 ok(lab.length===3&&lab.every(l=>/^INV [AB] · \d+ ctn$/.test(l.lines[1].t)),'3D: each label says INV A / INV B · N ctn ('+lab.map(l=>l.lines[0].t+' '+l.lines[1].t).join(' | ')+')');
 // slip + ใบส่งงาน
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='CMB-C1';p.booking={invoices:{A:'INV-101',B:'INV-102'},invoiceNo:'INV-101, INV-102',containerNo:'ABCD1234567'};
 const sd=new JSDOM(w.slipHtml(p)).window.document;
 ok(p.loadingType==='carton'&&!!sd.querySelector('.slip.fx'),'Carton plan prints the one-page form (v3.67)');
 const mh=[...sd.querySelectorAll('table.mt thead th')].map(x=>x.textContent.trim());
 ok(mh[1]==='Inv.'&&mh[2]==='Model Code','Model Detail: Inv. column');
 const mr=[...sd.querySelectorAll('table.mt tbody tr:not(.pd):not(.ivsep)')].map(r=>[...r.children].map(x=>x.textContent.trim()));
 ok(mr.length===3&&mr.map(x=>x[1]+':'+x[2]+':'+x[x.length-1]).join(' ')==='A:CTN-A:455 B:CTN-B:90 B:CTN-A:305','Model Detail: one line per Model + Invoice ('+mr.map(x=>x[1]+':'+x[2]+':'+x[x.length-1]).join(' ')+')');
 const ni=w.noteItems(p).map(r=>r.inv+':'+r.model+':'+r.pallets).join(' ');ok(ni==='A:CTN-A:46 ctn B:CTN-B:18 ctn B:CTN-A:31 ctn','each line counts the cartons of its own Invoice ('+ni+')');
 const ch=[...sd.querySelectorAll('table.pat thead th')].map(x=>x.textContent.trim());
 ok(ch[1]==='Inv.'&&ch[2]==='Model No.','Carton Allocation Detail: Inv. column');
 const cr=[...sd.querySelectorAll('table.pat tbody tr:not(.pd):not(.ivsep)')].map(r=>r.children[1].textContent.trim()+':'+r.children[2].textContent.trim()+':'+r.children[5].textContent.trim());
 ok(cr.join(' ')==='A:CTN-A:46 B:CTN-B:18 B:CTN-A:31'&&sd.querySelector('table.pat tfoot td').getAttribute('colspan')==='3'&&sd.querySelectorAll('table.pat tbody tr.ivsep').length===1&&sd.querySelectorAll('table.mt tbody tr.ivsep').length===1,'Carton Allocation Detail rows per Invoice, one blank row between A and B (v3.68); TOTAL spans 3 ('+cr.join(' ')+')');
 ok(/Combine 2 Invoice · A = INV-101 · B = INV-102/.test(sd.body.textContent),'legend: Combine 2 Invoice · A = INV-101 · B = INV-102');
 const dn=w.deliveryNoteHtml(p,null);
 ok(/INV INV-101/.test(dn)&&/INV INV-102/.test(dn)&&/46 ctn/.test(dn)&&/31 ctn/.test(dn),'ใบส่งงาน: Invoice No. and the cartons of each line');
 // Plan Detail screen uses the same Carton table
 ok(/<th>Invoice<\/th>/.test(w.cartonTableHtml(w.withPlanCtx(p,w.cartonCalc))),'Plan Detail: Carton table with the Invoice column');
 // without groups: nothing changes
 w.models=[line('CTN-A',455),line('CTN-B',90)];w.renderCalc();c=w.cartonCalc();
 ok(c.rows.every(r=>r.inv==='')&&![...$('cartonHead').querySelectorAll('th')].some(x=>x.textContent.trim()==='Invoice')&&!/INV /.test($('autoResult').innerHTML),'Carton plan without Invoice groups: no Invoice column, no INV chips');
 const s0=new JSDOM(w.slipHtml(w.makePlan())).window.document;
 ok(![...s0.querySelectorAll('th')].some(x=>x.textContent.trim()==='Inv.'),'…and no Inv. column on the Slip');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
