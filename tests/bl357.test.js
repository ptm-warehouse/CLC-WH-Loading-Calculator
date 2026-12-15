// v3.57 · BL diff: a hand-typed quantity in "3 Pallet Allocation" shows the difference to the Shipment Order at once
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
 w.parts=['A','B'].map(m=>part(m));w.models=[['A',450],['B',200]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 $('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
 ok($('allocBalance').innerHTML==='','auto plan, nothing typed: no BL diff panel');
 const ia=w.allocations.findIndex(a=>a.shipmentModel==='A'&&Number(a.qtyPallet)===200);
 w.editAlloc(ia,'qtyPallet','150');
 let t=$('allocBalance').textContent;
 ok(/BL diff/.test(t)&&/A/.test(t)&&/−50/.test(t)&&$('allocBalance').querySelector('.allocbl.bad'),'A typed 200 -> 150: panel shows A short by −50 ('+t.replace(/\s+/g,' ').slice(0,120)+')');
 ok(!/B\b.*[+−]\d/.test($('allocBalance').querySelector('tbody').textContent.replace(/A/,'')),'only the Model that differs is listed');
 w.editAlloc(ia,'qtyPallet','230');t=$('allocBalance').textContent;
 ok(/\+30/.test(t),'typed 230: shows +30 over');
 w.editAlloc(ia,'qtyPallet','200');t=$('allocBalance').textContent;
 ok(!$('allocBalance').querySelector('.allocbl.bad'),'typed back to 200: no red panel ('+t.replace(/\s+/g,' ').slice(0,80)+')');
 w.clearManualPallets&&w.clearManualPallets();w.renderCalc();
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
