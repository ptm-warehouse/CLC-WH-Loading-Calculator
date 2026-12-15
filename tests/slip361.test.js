// v3.61/v3.62 · Slip = A4 landscape, reference form: Confirm Check (Count · Carton · Pack STD · Pallet); 20 rows on one page; Plan Detail stays without them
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
 ok(hd.includes('Confirm Check')&&['Count','Carton','Pack STD','Pallet'].every(x=>hd.includes(x))&&!hd.includes('Note'),'Pallet table: "Confirm Check" group = Count · Carton · Pack STD · Pallet ('+hd.slice(-7).join(' | ')+')');
 const rows=[...pt.querySelectorAll('tbody tr')],groups=rows.filter(r=>r.querySelector('td.ck'));
 ok(groups.length>0&&groups.every(r=>r.querySelectorAll('td.ck').length===4)&&pt.querySelector('th.ckg').colSpan===4,'every pallet line has its 4 blank Confirm Check cells ('+groups.length+' lines)');
 const mh=[...mt.querySelectorAll('thead th')].map(x=>x.textContent.trim());
 ok(mh.join('|')==='No.|Model Code|Description|Plan Qty|Shipment Qty'&&!mt.querySelector('.ck'),'Model Detail: No. · Model Code · Description · Plan Qty · Shipment Qty (as the reference form)');
 ok(!/ข้อควรระวัง/.test(sl)&&!doc.querySelector('table.qs'),'no extra cautions / Q\'ty box (not in the reference form)');
 ok(/Prepared by/.test(doc.querySelector('.sign').textContent)&&/Checked by/.test(doc.querySelector('.sign').textContent)&&/Approved by/.test(doc.querySelector('.sign').textContent),'Prepared / Checked / Approved by sign-off');
 // 20 pallet lines (a full 40HC floor) and up to 12 Models fit ONE page without flowing
 const T=w.slipFitTier,F=w.eval('SLIP_FIT');ok(T(7,20)<=F.last&&T(12,20)<=F.last&&w.slipFits(12,20)&&w.slipFits(7,20),'20 rows with 7 or 12 Models: one page (step '+T(7,20)+' / '+T(12,20)+' = '+[13,12,11,10,9][T(12,20)]+' px)');
 w.CLC_STATE.plans=[Object.assign(p,{planId:'PTM-261215-S-001',requestDate:w.localDay(),updatedAt:new Date().toISOString()})];d.getElementById('authScreen').classList.add('auth-hidden');w.renderAll();w.planDetailOpen('PTM-261215-S-001');await new Promise(r=>setTimeout(r,60));
 ok(!!$('pdAlloc').querySelector('table.pat')&&!$('pdAlloc').querySelector('.ck,.ckh'),'Plan Detail (screen) has no check columns');
 ok(/@page slipl\{size:A4 landscape/.test(sl),'landscape named page');
 ok(errs.length===0,'no script errors ('+errs.join('|')+')');
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
