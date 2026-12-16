// v3.73 · Two pallets stacked on each other are listed one after the other with consecutive Skid No. (PTM-261207-S-003: Stack 1-22 and 21-23 were apart,
// Stack 19-20 was right). Causes: equal-weight Pallet เศษ were paired by list position (moving them changed the pairs) and the Mix Pallets moved to the end split a pair again.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);const adj=st=>w.eval('stackPairsAdjacent')(st);
 // orders like PTM-261207-S-003: the same carton for every Model (many Pallet เศษ of the same weight), many Stack = Y Models, a full 40HC
 const gen=seed=>{const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296},ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
   return ()=>{const nm=ri(6,12),qc=ri(2,6),qp=qc*ri(16,40),gp=ri(180,320),h=ri(100,126),ps=[],ms=[];
     for(let k=0;k<nm;k++){const m='AVH-'+(1000+k)+'ZY/XNJP';ps.push({model:m,description:m,qtyCarton:qc,cartonD:56,cartonW:38,cartonH:28,qtyPallet:qp,palletD:110,palletW:110,palletH:h,netPC:1.7,grossCarton:8.7,grossPallet:rnd()<.2?gp+ri(10,60):gp,netPallet:1.7,palletStack:rnd()<.7?'Y':'N'});
       ms.push({model:m,planQty:qp*ri(0,6)+(rnd()<.8?qp/2:ri(1,qp-1)),actualQty:null,packingModel:m})}return {ps,ms}}};
 const run=o=>{w.parts=JSON.parse(JSON.stringify(o.ps));w.models=JSON.parse(JSON.stringify(o.ms));w.allocations=[];w.manualStack=[];w.manualLayout=[];$('containerType').value='40HC';w.setContainerType();$('autoStackY').checked=true;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();return w.planStacking()};
 let withPairs=0,bad=[],firstPlan=null;
 for(const [s0,k] of [[373,4],[373,6],[8292,2],[16211,4],[24130,3]]){const g=gen(s0);let o;for(let i=0;i<=k;i++)o=g();const st=run(o);
   if(st.pairs.length)withPairs++;if(!adj(st))bad.push(s0+'.'+k+':'+st.pairs.map(p=>p.bottom.seq+'-'+p.top.seq).join(','));
   if(!firstPlan&&st.pairs.some(p=>p.top.kind!=='full'))firstPlan=JSON.parse(JSON.stringify(w.makePlan()))}
 ok(withPairs===5&&!bad.length,'5 orders that split pairs before (e.g. 22-1, 24-26/25-22): every stacked pair is now on two lines next to each other '+(bad.length?bad.join(' '):''));
 // render again (Mix Pallets to the end, Mix renumbering): the pairs stay together and nothing moves any more
 const before=JSON.stringify(w.allocations.map(a=>[a.shipmentModel,a.qtyPallet,a.mixGroup]));w.renderCalc();w.renderCalc();
 ok(adj(w.planStacking())&&JSON.stringify(w.allocations.map(a=>[a.shipmentModel,a.qtyPallet,a.mixGroup]))===before,'rendering again keeps the order (stable)');
 // the printed Slip: Stack a-b with b = a + 1 and the two lines next to each other
 const p=firstPlan;ok(!!p,'a plan with a stacked Pallet เศษ / Mix');
 const tagsOf=sd=>[...sd.querySelectorAll('table.pat .rk.st')].map(x=>x.textContent.trim()).filter(t=>/^Stack \d+-\d+$/.test(t));
 const sd=new JSDOM(w.slipHtml(p)).window.document,tags=tagsOf(sd);
 ok(tags.length>0&&tags.every(t=>{const m=t.match(/(\d+)-(\d+)/);return +m[2]===+m[1]+1}),'Slip: every "Stack a-b" has b = a + 1 ('+[...new Set(tags)].join(', ')+')');
 // a plan saved BEFORE v3.73 (a pair apart in the saved list) prints with the pair together too, and Slip / Stack tags / Skid No. agree
 const old=JSON.parse(JSON.stringify(p));const pi=w.palletInfoOf(old.allocations);const lastG=pi.groups[pi.groups.length-1];const moved=lastG.idx.map(i=>old.allocations[i]);old.allocations=old.allocations.filter((a,i)=>!lastG.idx.includes(i));old.allocations.splice(0,0,...moved);
 const so=new JSDOM(w.slipHtml(old)).window.document,to=tagsOf(so);
 ok(to.length>0&&to.every(t=>{const m=t.match(/(\d+)-(\d+)/);return +m[2]===+m[1]+1}),'old saved order: the Slip still shows every pair as a, a+1 ('+[...new Set(to)].join(', ')+')');
 const rng=sd2=>[...sd2.querySelectorAll('table.pat tbody tr')].filter(tr=>tr.querySelector('td.rng')).map(tr=>+tr.querySelectorAll('td.rng')[0].textContent);
 ok(rng(so).every((v,i,a)=>i===0||v>a[i-1]),'old saved order: Skid No. still run upwards line by line');
 ok(w.deliveryNoteHtml(old,null)===w.deliveryNoteHtml(w.eval('invViewPlan')(old),null),'ใบส่งงาน uses the same order as the Slip');
 // Combine: a pair across two Invoices is NOT pulled together (Invoice A first, then B — v3.68)
 const P=(m,g)=>({model:m,description:m,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:100,netPC:1,grossCarton:12,grossPallet:g,netPallet:1,palletStack:'N'});
 w.parts=[P('H',450),P('L',150)];w.models=[{model:'H',planQty:200,actualQty:null,packingModel:'H',inv:'A'},{model:'L',planQty:2000,actualQty:null,packingModel:'L',inv:'B'}];w.allocations=[];
 $('containerType').value='20FT';w.setContainerType();$('autoStackY').checked=false;w.generateAllocations();w.renderCalc();
 const st=w.planStacking();ok(st.pairs.length===1&&/^A+B+$/.test(w.allocations.map(a=>a.inv).join('')),'Combine: the A-on-B pair stays in its Invoice sections (A, then B)');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
