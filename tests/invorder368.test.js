// v3.68 · Combine: pallets listed and numbered Invoice by Invoice (all of A, then B) with ONE blank row between two Invoices on the Slip (Model Detail and
// Pallet / Carton Allocation Detail). Case of PTM-261215-X-002: before, B rows sat between A rows (A A A B A B …) and Skid No. jumped between Invoices.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,qp,h,g)=>({model:m,description:'DESC '+m,qtyCarton:qp/16,cartonD:36,cartonW:26,cartonH:20,qtyPallet:qp,palletD:110,palletW:110,palletH:h,netPC:0.068,grossCarton:12,grossPallet:g,netPallet:g-7,palletStack:'N'});
 w.parts=[part('CD-1627ZH/XNWL',800,105,127),part('CD-1927ZH/XNWL',5760,120,399),part('CD-6119ZH/XNWL',2880,105,249),part('GM-0068ZH/XNWL',96,60,40),part('CD-1767ZH/XNWL',2880,107,252)];
 $('containerType').value='40HC';w.setContainerType();
 const L=(m,q,inv)=>({model:m,planQty:q,actualQty:null,packingModel:m,inv});
 // the user's order of lines: A lines, then the B line; the Manual pallet of B is added later
 w.models=[L('CD-1627ZH/XNWL',4800,'A'),L('CD-1927ZH/XNWL',30720,'A'),L('CD-6119ZH/XNWL',4800,'A'),L('GM-0068ZH/XNWL',48,'A'),L('CD-1767ZH/XNWL',13440,'A'),L('CD-1767ZH/XNWL',6720,'B')];
 w.allocations=[];w.manualStack=[];w.manualLayout=[];w.generateAllocations();w.renderCalc();
 w.addManualAllocation();w.manSet(5,3840);w.manualConfirm();w.renderCalc();
 const inv=w.allocations.map(a=>a.inv).join('');
 ok(/^A+B+$/.test(inv),'calculator: every pallet of Invoice A first, then B ('+inv+')');
 const seq=w.palletSeqOf(w.allocations),sA=[],sB=[];w.allocations.forEach((a,i)=>(a.inv==='A'?sA:sB).push(seq.get(i)));
 ok(Math.max(...sA)<Math.min(...sB),'Skid No. (pallet sequence): Invoice A = '+Math.min(...sA)+'–'+Math.max(...sA)+', Invoice B = '+Math.min(...sB)+'–'+Math.max(...sB));
 const aRows=w.allocations.filter(a=>a.inv==='A'),mixAt=aRows.findIndex(a=>w.eval('isMixAllocation')(a));
 ok(mixAt>0&&aRows.slice(mixAt).every(a=>w.eval('isMixAllocation')(a)),'inside Invoice A: single pallets, then its Mix Pallets');
 // the printed Slip
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='PTM-261215-X-002';
 ok(/^A+B+$/.test(p.allocations.map(a=>a.inv).join('')),'saved plan keeps the Invoice order');
 const sd=new JSDOM(w.slipHtml(p)).window.document;
 ok(!!sd.querySelector('.slip.fx'),'fixed one-page form');
 const pr=[...sd.querySelectorAll('table.pat tbody tr')];const iv=pr.map(tr=>tr.classList.contains('ivsep')?'_':tr.classList.contains('pd')?'':tr.children[1].textContent.trim()).join('');
 ok(/^A+_B+$/.test(iv),'Pallet Allocation Detail: A rows, one blank row, B rows ('+iv+')');
 const sepTd=sd.querySelector('table.pat tr.ivsep td');ok(sepTd&&sepTd.getAttribute('colspan')==='15'&&sepTd.textContent==='','the blank row spans all 15 columns');
 const no=pr.filter(tr=>!tr.classList.contains('ivsep')&&!tr.classList.contains('pd')).map(tr=>+tr.children[0].textContent);ok(no.every((v,i)=>v===i+1),'No. runs 1…'+no.length+' without a gap (the blank row has no number)');
 ok(pr.length===20&&pr.filter(tr=>tr.classList.contains('pd')).length===20-no.length-1,'still 20 rows: '+no.length+' lines + 1 blank + '+(20-no.length-1)+' rows to write on');
 const sk=pr.filter(tr=>!tr.classList.contains('ivsep')&&!tr.classList.contains('pd')&&tr.querySelector('td.rng')).map(tr=>[tr.children[1].textContent.trim(),+tr.querySelectorAll('td.rng')[0].textContent,+tr.querySelectorAll('td.rng')[1].textContent]);
 {let mx=0;ok(sk.every(r=>{const fresh=r[1]===mx+1,again=r[1]<=mx&&r[1]===r[2];mx=Math.max(mx,r[2]);return fresh||again})&&sk[0][1]===1,'Skid No. 1st/End run on without jumping; a stack across two Invoices repeats its number ('+sk.map(r=>r[0]+':'+r[1]+'-'+r[2]).join(' ')+')')}
 const mr=[...sd.querySelectorAll('table.mt tbody tr')].map(tr=>tr.classList.contains('ivsep')?'_':tr.classList.contains('pd')?'':tr.children[1].textContent.trim()).join('');
 ok(/^A{5}_B$/.test(mr)&&sd.querySelectorAll('table.mt tbody tr').length===16,'Model Detail: 5 lines of A, one blank row, the line of B — still 16 rows ('+mr+')');
 // a plan saved BEFORE v3.68 (B rows between A rows) prints in the Invoice order too — Slip, ใบส่งงาน and Plan Detail agree
 const old=JSON.parse(JSON.stringify(p));const b0=old.allocations.findIndex(a=>a.inv==='B');const moved=old.allocations.splice(b0,1)[0];old.allocations.splice(2,0,moved);
 ok(!/^A+B+$/.test(old.allocations.map(a=>a.inv).join('')),'(old plan: '+old.allocations.map(a=>a.inv).join('')+')');
 const so=new JSDOM(w.slipHtml(old)).window.document,io=[...so.querySelectorAll('table.pat tbody tr')].map(tr=>tr.classList.contains('ivsep')?'_':tr.classList.contains('pd')?'':tr.children[1].textContent.trim()).join('');
 ok(/^A+_B+$/.test(io),'old plan: the Slip lists A, blank, B ('+io+')');
 const dnNew=w.deliveryNoteHtml(p,null),dnOld=w.deliveryNoteHtml(old,null);ok(dnNew===dnOld,'old plan: ใบส่งงาน has the same Pallet Nos. as a re-saved plan');
 // no Invoice groups: order exactly as before (Mix Pallets at the end), no blank row
 w.models.forEach(m=>delete m.inv);w.models.pop();w.allocations=[];w.generateAllocations();w.renderCalc();
 const p0=w.makePlan(),s0=new JSDOM(w.slipHtml(p0)).window.document;
 ok(!s0.querySelector('tr.ivsep')&&w.allocations.findIndex(a=>w.eval('isMixAllocation')(a))>=w.allocations.length-w.allocations.filter(a=>w.eval('isMixAllocation')(a)).length,'plan without Invoice groups: no blank row, Mix Pallets at the end as before');
 // groups come A, B, C even when the B line was typed first
 ok(w.eval('invGroupsOf')([{inv:'B'},{inv:''},{inv:'A'},{inv:'C'}]).join(',')==='A,B,C,','Invoice groups sort A, B, C (no group last)');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
