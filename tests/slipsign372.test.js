// v3.72 · One-page Slip: the signature boxes no longer run up over the table (PTM-261216-X-001). The 20-row table keeps its size; the bottom block is lower
// (19 mm, boxes = title + signing line only: no Warehouse / Logistics / Supervisor / Date) and every table line keeps one row height (a stacked pallet whose
// partner is not on the next line: Stack chip + kg on 2 short lines; Remark on one line).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=m=>({model:m,description:'NAVIGATION',qtyCarton:4,cartonD:56,cartonW:38,cartonH:28,qtyPallet:128,palletD:110,palletW:110,palletH:122,netPC:2.2,grossCarton:8.7,grossPallet:278,netPallet:2.2,palletStack:'N'});
 const M=['AVH-0849ZY/XNJP','AVH-0949ZY/XNJP','AVH-0959ZY/XNJP','AVH-2759ZY/XNJP','AVH-2959ZY/XNJP'];w.parts=M.map(part);
 w.models=[512,384,704,64,896].map((q,i)=>({model:M[i],planQty:q,actualQty:null,packingModel:M[i]}));w.allocations=[];w.manualStack=[];w.manualLayout=[];
 $('containerType').value='40HC';w.setContainerType();$('autoStackY').checked=false;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();
 // a stack pair whose two pallets are not on lines next to each other (as Stack 1-21 on the user's slip)
 const pls=w.simPallets();w.manualStack=[{bottom:w.palRef(pls.find(x=>x.rows[0].shipmentModel==='AVH-2959ZY/XNJP')),top:w.palRef(pls[pls.length-1])}];w.renderCalc();
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='PTM-261216-X-001';ok(p.summary.floorUsed===20&&p.summary.stackPairs===1&&p.summary.pallets===21,'case: 21 pallets on 20 positions, 1 stack pair');
 const sd=new JSDOM(w.slipHtml(p)).window.document;
 const sg=[...sd.querySelectorAll('.fx3r .sg2')];
 ok(sg.map(x=>x.textContent.trim()).join('|')==='Prepared by|Checked by|Approved by'&&!/Warehouse|Logistics|Supervisor|Date/.test(sd.querySelector('.fx3r').textContent),'signature boxes: Prepared by · Checked by · Approved by only');
 const css=[...sd.querySelectorAll('style')].map(s=>s.textContent).join('');
 ok(/\.fx3\{[^}]*margin-top:auto[^}]*height:19mm/.test(css),'bottom block 19 mm (was 25 mm) and kept at the bottom of the sheet');
 ok(/\.slip\.fx table\.pat tbody tr\{height:var\(--R\)\}/.test(css)&&/\.slip\.fx\{--R:5\.6mm\}/.test(css)&&sd.querySelectorAll('table.pat tbody tr').length===20,'the table keeps its size: 20 rows of 5.6 mm');
 const one=[...sd.querySelectorAll('td.stkc.st1')];
 ok(one.length===2&&one.every(td=>td.getAttribute('rowspan')==='1'&&td.querySelectorAll('.rk.st').length===1&&/^\d[\d,]* kg · H \d+$/.test(td.querySelector('.s1').textContent.trim())),'Stack 13-21 (lines apart): chip + "431 kg · H 219" — 2 short lines in one row ('+one.map(td=>td.textContent).join(' | ')+')');
 const rk=[...sd.querySelectorAll('td.rkc')].map(td=>td.innerHTML);ok(rk.some(h=>/Pallet เศษ<\/span> <span class="rkr">▲บน/.test(h))&&!rk.some(h=>/<br>/.test(h))&&/td\.rkc\{white-space:nowrap/.test(css),'Remark on one line: "Pallet เศษ ▲บน" (no line break)');
 // Plan Detail on screen is unchanged (role with a space, line break kept)
 const pd=w.allocDetailHtml(p,p.summary);ok(/▲ บน/.test(pd)&&!/stkc st1/.test(pd),'Plan Detail on screen keeps its layout');
 // flowing layout: no roles under the signatures either
 w.eval('SLIP_FX').on=false;const fl=new JSDOM(w.slipHtml(p)).window.document;w.eval('SLIP_FX').on=true;
 ok(fl.querySelector('.sign')&&!/Warehouse|Logistics|Supervisor/.test(fl.querySelector('.sign').textContent),'flowing layout: signatures without Warehouse / Logistics / Supervisor');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
