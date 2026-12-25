// v3.114 (user 25/12/2026, slip PTM-270104-S-001): Mix Pallet lines shaded yellow · "No Stack" written in the Stack cell ·
// a red line above and below a Skid with a Mix Pallet or a stack of different Models (not around a same-Model stack).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const M=['AVH-0849ZY/XNJP','AVH-0949ZY/XNJP','AVH-0959ZY/XNJP'];
 w.parts=M.map(m=>({model:m,description:'NAVIGATION',qtyCarton:4,cartonD:56,cartonW:38,cartonH:28,qtyPallet:64,palletD:110,palletW:110,palletH:122,netPC:2.2,grossCarton:8.7,grossPallet:146,netPallet:139,palletStack:'N'}));
 w.models=[[M[0],256],[M[1],68],[M[2],80]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.manualStack=[];w.manualLayout=[];
 $('containerType').value='40HC';w.setContainerType();$('autoStackY').checked=false;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();
 const pls=w.simPallets(),full=m=>pls.filter(p=>p.rows[0].shipmentModel===m&&p.kind==='full'),mix=pls.find(p=>p.kind==='mix');
 ok(!!mix&&full(M[0]).length===4,'case: 4 full pallets of one Model, a Mix Pallet, others');
 // Mix on a full pallet, and a same-Model stack
 const a=full(M[0]);w.manualStack=[{bottom:w.palRef(a[0]),top:w.palRef(mix)},{bottom:w.palRef(a[1]),top:w.palRef(a[2])}];w.renderCalc();
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='PTM-270104-S-003';
 for(const [name,doc] of [['Plan Detail',new JSDOM(w.allocDetailHtml(p,p.summary)).window.document],['Slip',new JSDOM(w.slipHtml(p)).window.document]]){
  const rows=[...doc.querySelectorAll('table.pat tbody tr:not(.pd):not(.ivsep)')];
  const info=rows.map(tr=>({m:tr.querySelector('td.mdl').textContent,mix:tr.classList.contains('mixr'),line:tr.classList.contains('grpt'),tag:tr.querySelector('td.stkc')?.textContent||''}));
  const nMix=w.allocations.filter(x=>w.eval('isMixAllocation')(x)).length;
  ok(info.filter(r=>r.mix).length===nMix&&nMix>0,name+': every Mix line is shaded ('+nMix+')');
  ok(info.some(r=>r.tag==='No Stack')&&![...doc.querySelectorAll('td.stkc')].some(td=>td.textContent.trim()==='–'),name+': a Skid without stacking reads "No Stack"');
  const i=info.findIndex(r=>r.mix),top=info.slice(0,i+1).map((r,k)=>[r,k]).filter(x=>x[0].tag).pop()[1];
  ok(info[top].line&&info[i].line===(top===i),name+': red line above the stack of the Mix, none inside it');
  let after=top+1;while(after<info.length&&!info[after].tag)after++;
  const below=after<info.length?info[after].line:!!doc.querySelector('table.pat tbody tr.pd.grpt, table.pat tfoot tr.grpt');
  ok(below,name+': red line below that stack');
  const same=info.findIndex((r,k)=>r.tag==='Stack ×2'&&k!==top&&!r.mix);
  ok(same>=0&&(info[same].line===(same>0&&info.slice(0,same).map(r=>r.tag).filter(Boolean).length>0&&same===after)),name+': no red line of its own around a same-Model stack');
 }
 ok(/tr\.mixr td\{background:rgba\(255,212,0,\.3\)/.test(html),'shade = yellow 30%');
 ok(/table\.pat tbody tr td,table\.pat tfoot tr td\{border:1px solid #9a9094\}/.test(html)&&/table\.pat td\.ck,[^{]*\{border:1px solid #9a9094/.test(html),'table lines = same as the Confirm Check cells');
 ok(errs.length===0,'no script errors ('+errs.join(' | ')+')');
 console.log(fail?('\n'+fail+' FAILED'):'\nALL PASSED');process.exit(fail?1:0);
})();
