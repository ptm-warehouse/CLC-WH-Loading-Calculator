// v3.61 · Slip = A4 landscape with hand-check columns (Prep ✓ · Check ✓ · Count · Note, Actual · ✓ · Short), cautions, Q'ty summary; Plan Detail stays without them
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:m+' desc',qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
 w.parts=['A','B','C'].map(m=>part(m));w.models=[['A',450],['B',120],['C',90]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
 $('shipType').value='40HC';w.syncContFromShipType();w.manualLayout=[];w.manualStack=[];w.generateAllocations();w.renderCalc();
 const p=w.makePlan(),sl=w.slipHtml(p),doc=new w.DOMParser().parseFromString(sl,'text/html'),pt=doc.querySelector('table.pat'),mt=doc.querySelector('table.mt');
 const hd=[...pt.querySelectorAll('thead th')].map(x=>x.textContent.replace(/\s+/g,' ').trim());
 ok(['Prep✓','Check✓','นับ / Count','Note'].every(x=>hd.includes(x)),'Pallet table has Prep ✓ · Check ✓ · Count · Note columns ('+hd.slice(-6).join(' | ')+')');
 const rows=[...pt.querySelectorAll('tbody tr')],groups=rows.filter(r=>r.querySelector('td.ck'));
 ok(groups.length>0&&groups.every(r=>r.querySelectorAll('td.ck').length===4)&&pt.querySelectorAll('td.tly').length===groups.length,'every pallet line has its 4 blank hand-check cells ('+groups.length+' lines)');
 const mh=[...mt.querySelectorAll('thead th')].map(x=>x.textContent.trim());
 ok(['Actual','✓','Short'].every(x=>mh.includes(x))&&mt.querySelectorAll('tbody tr').length===3&&mt.querySelectorAll('td.ck').length===9,'Model Detail: Actual · ✓ · Short per Model ('+mh.join('|')+')');
 ok(/ข้อควรระวังในการจัดเตรียม/.test(sl)&&/SET\/BOX/.test(sl)&&/SET\/PL/.test(sl)&&/PACKING/.test(sl),'the 4 preparation cautions are printed');
 const qs=doc.querySelector('table.qs');ok(!!qs&&/Q'ty TTL/.test(qs.textContent)&&/Q'ty Short/.test(qs.textContent)&&/TTL Box/.test(qs.textContent)&&/Leader Check/.test(qs.textContent)&&qs.querySelector('b').textContent===w.eval('fmt')(p.summary.qty),"Q'ty TTL (= plan total) · Q'ty Short · TTL Box · Leader Check box");
 ok(/Prepared by/.test(doc.querySelector('.sign').textContent)&&/Checked by/.test(doc.querySelector('.sign').textContent)&&/Approved by/.test(doc.querySelector('.sign').textContent),'Prepared / Checked / Approved by sign-off');
 w.CLC_STATE.plans=[Object.assign(p,{planId:'PTM-261215-S-001',requestDate:w.localDay(),updatedAt:new Date().toISOString()})];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();w.planDetailOpen('PTM-261215-S-001');await new Promise(r=>setTimeout(r,60));
 ok(!!$('pdAlloc').querySelector('table.pat')&&!$('pdAlloc').querySelector('.ck,.ckh'),'Plan Detail (screen) has no check columns');
 ok(/@page slipl\{size:A4 landscape/.test(sl),'landscape named page');
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
