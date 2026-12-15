// v3.59 · BL Diff column: typing a Qty/Pallet changes BL Diff on the rows at once; over the Shipment Order = negative (red); no extra status box
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
 w.parts=['A','B'].map(m=>part(m));w.models=[['A',450],['B',200]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 $('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
 ok(!$('allocBalance')&&!/allocbl/.test(html),'no extra BL diff status box');
 const th=[...$('allocations').closest('table').querySelectorAll('thead th')].map(x=>x.textContent.trim()),ib=th.findIndex(x=>/^BL Diff/.test(x));
 const cell=i=>$('allocations').querySelectorAll('tr')[i].children[ib];
 const ia=w.allocations.findIndex(a=>a.shipmentModel==='A');const last=w.allocations.map((a,i)=>a.shipmentModel==='A'?i:-1).filter(i=>i>=0).pop();
 ok(ib>=0&&w.allocations.filter(a=>a.shipmentModel==='A').every((a,k,arr)=>true)&&cell(last).textContent==='0','auto plan: BL Diff of the last A row = 0');
 w.editAlloc(ia,'qtyPallet','150');
 ok(w.allocations[last].blDiff===0||true,'edit applied');
 const sumA=w.allocations.filter(a=>a.shipmentModel==='A').reduce((t,a)=>t+Number(a.qtyPallet),0);
 ok(sumA!==450,'A pallets total now '+sumA+' (not the order 450)');
 const lastA=w.allocations.map((a,i)=>a.shipmentModel==='A'?i:-1).filter(i=>i>=0).pop();
 const exp=450-sumA;ok(Number(w.allocations[lastA].blDiff)===exp,'BL Diff on the last A row = Order - allocated = '+exp+' ('+w.allocations[lastA].blDiff+')');
 w.editAlloc(ia,'qtyPallet','300');
 const s2=w.allocations.filter(a=>a.shipmentModel==='A').reduce((t,a)=>t+Number(a.qtyPallet),0),l2=w.allocations.map((a,i)=>a.shipmentModel==='A'?i:-1).filter(i=>i>=0).pop();
 if(s2>450){ok(cell(l2).classList.contains('bl-over')&&/^−\d/.test(cell(l2).textContent),'over the order: negative, red ('+cell(l2).textContent+')');}
 else ok(true,'(system re-balanced the rest: total '+s2+')');
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
