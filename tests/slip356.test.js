// v3.56 · the Pallet Allocation Detail rows must not use a class that the app already styles (v3.55 used "top" = the app header -> red boxes in Plan Detail)
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));
 const part=(m,o)=>Object.assign({model:m,description:m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
 w.parts=['A','B','C','D'].map(m=>part(m));w.models=[['A',450],['B',120],['C',90],['D',200]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 d.getElementById('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.generateAllocations();
 w.allocations.forEach(a=>{if((a.shipmentModel==='B'||a.shipmentModel==='C')&&Number(a.qtyPallet)<200){a.mixGroup='Mix Pallet 1';a.skidNo='Mix Pallet 1'}});w.recalcDerived();w.renderCalc();
 const p=w.makePlan();p.manualStack=[{bottom:'solo:D#1',top:'mix:mix pallet 1'}];
 const doc=new w.DOMParser().parseFromString(w.slipHtml(p),'text/html');
 ok(doc.querySelectorAll('table.pat tbody tr').length>0&&doc.querySelectorAll('table.pat .stkc:not(.nil)').length>0,'the table has a Mix pallet and a stacked pair');
 const used=new Set();doc.querySelectorAll('table.pat *').forEach(e=>e.classList.forEach(c=>used.add(c)));
 ok(!used.has('top'),'no element of the table uses the app class "top" (app header)');
 // every class the table uses: no app rule outside .pat / .slip may style it on its own
 const appCss=[...d.querySelectorAll('style:not(#allocCss)')].map(s=>s.textContent).join('\n');
 const clash=[...used].filter(c=>new RegExp('(^|[}\\s,])\\.'+c.replace(/[-]/g,'\\-')+'(?![\\w-])\\s*[{,]').test(appCss.replace(/table\.pat[^{}]*\{[^}]*\}/g,'')));
 ok(clash.length===0,'table classes do not clash with a bare app rule ('+clash.join(',')+')');
 ok(errs.length===0,'no script errors');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
