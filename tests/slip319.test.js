// v3.19 · Plan Detail (WH FG -> Dimension) shows the SAME Pallet Allocation Detail table as the Shipment Detail Slip,
//        and the Slip fits ONE A4 page (type size steps down only as far as the rows need).
// The mm figures in SLIP_FIT were measured in Chrome (print layout) and fit a straight line exactly; the print window re-checks the real layout (SLIP_FIT_JS).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.eval('SLIP_FX').on=false;   // v3.63: these tests cover the flowing Slip layout; the fixed one-page form is tested in slip361w.addEventListener('error',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
const $=id=>d.getElementById(id);const TH=/[฀-๿]/;
const part=(model,o)=>Object.assign({model,description:model,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:200},o||{});
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));
const rowsOf=t=>[...t.querySelectorAll('tbody tr')].map(r=>[...r.children].filter(c=>!c.classList.contains('ck')).map(c=>c.textContent.replace(/\s+/g,' ').trim()));
const headOf=t=>[...t.querySelectorAll('thead th')].filter(c=>!c.classList.contains('ckh')).map(c=>c.textContent.replace(/\s+/g,' ').trim());

setTimeout(async()=>{
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);
  w.parts=[part('A'),part('B'),part('C'),part('D')];
  w.models=[['A',450],['B',120],['C',90],['D',200]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
  $('shipType').value='40HC';w.syncContFromShipType();w.generateAllocations();
  const ia=w.allocations.findIndex(a=>a.shipmentModel==='A'&&Number(a.qtyPallet)===50);w.allocations[ia].mixGroup='';w.allocations[ia].skidNo='';   // A 50 pcs = Pallet เศษ
  const full=w.allocations.findIndex(a=>a.shipmentModel==='D');w.allocations[full].remark='Fragile';
  w.renderCalc();
  const p=w.makePlan();p.planId='PTM-261201-S-902';p.destination='PEC';p.port='KOSAI';p.shipBy='Sea';p.shipmentType='40HC';p.orderType='OEM';p.requestDate='2026-11-27';
  w.plans=[p];

  // ---------- 1. Plan Detail = the Slip's table
  w.planDetailOpen(p.planId);
  const pd=$('pdAlloc').querySelector('table.pat');
  const sl=w.slipHtml(p),sdoc=new w.DOMParser().parseFromString(sl,'text/html'),st=sdoc.querySelector('table.pat');
  ok($('pdAllocTitle').textContent==='Pallet Allocation Detail','Plan Detail: the section is called "Pallet Allocation Detail"');
  ok(!!pd&&!!st&&headOf(pd).join('|')===headOf(st).join('|'),'Plan Detail: same columns as the Slip ('+(pd?headOf(pd).join(' · '):'-')+')');
  ok(headOf(pd).join('|')==='No.|Type Model|Skid No.|Qty/ Pallet|Total Qty|Net kg /Pallet|Gross kg /Pallet|D × W × H (cm)|Stack รวมGross · D×W×H|Remark|1st|End','v3.55 columns: No. · Type Model · Skid No. 1st/End · Qty/Pallet · Total Qty · Net · Gross · D×W×H · Stack รวม · Remark (no Plan Qty)');
  ok(JSON.stringify(rowsOf(pd))===JSON.stringify(rowsOf(st))&&rowsOf(pd).length===w.eval('allocDisplayRows')(p),'Plan Detail rows are the Slip rows (identical consecutive pallets merged) ('+rowsOf(pd).length+')');
  const tf=[...pd.querySelectorAll('tfoot td')].map(c=>c.textContent.trim());
  ok(tf[0]==='TOTAL'&&tf.join('|').includes(w.eval('fmt')(p.summary.qty))&&tf.join('|').includes(w.eval('fmt')(p.summary.pallets)+' plt')&&tf.join('|').includes(w.eval('fmt')(p.summary.gross)),'TOTAL row: qty, pallets and gross equal the saved summary ('+tf.filter(Boolean).join(' · ')+')');
  ok(pd.querySelectorAll('.rk.rm').length===1&&pd.querySelector('.rk.rm').textContent==='Pallet เศษ'&&pd.querySelectorAll('.rk.mx').length>=1&&/Mix Pallet 1/.test(pd.textContent),'Remark in Plan Detail: Pallet เศษ and Mix Pallet 1 badges, same as the Slip');
  ok(/Fragile/.test(pd.textContent)&&!pd.querySelector('input,select,button'),'typed remark shown; the table is read-only');
  ok(!!pd.closest('.tablewrap')&&pd.closest('.tablewrap').style.maxHeight==='none','the table is not boxed in its own scroll area (the dialog scrolls)');
  ok(/#planModal table\.pat\{min-width:760px;font-size:13\.5px\}/.test(html)&&/id='allocCss'|id="allocCss"/.test(html)&&!!d.getElementById('allocCss')&&/table\.pat/.test(d.getElementById('allocCss').textContent),'the table styles are injected into the app once (ALLOC_CSS) - the same text the Slip carries');
  ok(sdoc.querySelector('style').textContent.includes(w.eval('ALLOC_CSS').trim().split('\n')[0]),'the Slip carries the same ALLOC_CSS');
  w.planDetailClose();

  // ---------- 2. Slip layout: Shipment Information in 2 rows
  const tiles=[...sdoc.querySelectorAll('.grid.g6 .c')].map(c=>c.querySelector('span').textContent.trim());
  ok(tiles.join('|')==='Request Date|ETD PTM|Delivery Time (UTC+7)|Order Type|Ship By|Shipment Type|Container|Destination-Port|Port','Shipment Information: 9 tiles on 2 rows (Plan ID is already the big code in the header) ('+tiles.length+')');

  // ---------- 3. one A4 page
  const F=w.eval('SLIP_FIT'),tier=w.slipFitTier,H=(t,m,n)=>F.base[t]+Math.max(0,m-F.mFree)*F.m[t]+n*F.a[t];
  ok(F.base.length===6&&F.m.length===6&&F.a.length===6&&F.base.every((b,i)=>b>0&&(i===0||(b<=F.base[i-1]&&F.m[i]<F.m[i-1]&&F.a[i]<F.a[i-1]))),'6 size steps, each smaller than the one before');
  let good=true,msg='';
  for(const m of [1,3,6,7,8,10,12])for(const n of [1,5,10,15,20,25,30,40,60]){
    const t=tier(m,n);
    if(t!==F.flow&&H(t,m,n)>F.page){good=false;msg+=' ('+m+','+n+')'}
    if(t>0&&H(t-1,m,n)<=F.page){good=false;msg+=' not the biggest ('+m+','+n+')'}
  }
  ok(good,'slipFitTier: the biggest step whose height fits in '+F.page+' mm is chosen for every size'+msg);
  ok(tier(7,12)<=4&&tier(3,5)===0&&tier(3,10)<=1,'v3.61 landscape + check columns: 3 Models / 5 rows at the biggest step 13 px, 3 / 10 at 12 px; 7 / 12 -> '+tier(7,12));
  ok(tier(12,20)<=4&&tier(8,45)===F.flow&&tier(10,200)===F.flow,'a plan too long for one page prints at step '+F.flow+' (11 px) and flows ('+tier(8,45)+', '+tier(10,200)+')');
  let mono=true;for(let m=1;m<=12;m++){let prev=0;for(let n=1;n<=60;n++){const k=H(F.last,m,n)>F.page?99:tier(m,n);if(k<prev)mono=false;prev=k}}
  ok(mono,'more pallet rows never give a bigger step (a plan too long for one page flows at step '+F.flow+')');
  const mk=(M,N)=>{const models=[],al=[];for(let i=0;i<M;i++)models.push({model:'NVF-0'+(100+i)+'ZS07/XNEU',planQty:100,actualQty:null,packingModel:'X'});
    for(let r=0;r<N;r++){const m=models[Math.floor(r*M/N)];al.push({shipmentModel:m.model,qtyPallet:96,palletD:110,palletW:110,palletH:122,grossLine:146.5+r*0.01,stack:'N',remark:''})}
    return Object.assign({},p,{models,allocations:al,manualStack:[],manualLayout:[],summary:Object.assign({},p.summary,{models:M,pallets:N})})};
  for(const [m,n] of [[7,20],[8,15],[12,30],[8,45]]){
    const s=w.slipHtml(mk(m,n)),cls=(/<main class="sheet slip f(\d)(?: fl)?">/.exec(s)||[])[1];
    ok(cls!==undefined&&Number(cls)===tier(m,n),m+' Models / '+n+' rows: the Slip is class "sheet slip f'+tier(m,n)+'" ('+cls+')');
  }
  const css=sl.match(/<style>([\s\S]*?)<\/style>/)[1];
  ok(/@media print\{[^]*\.sheet\.slip\{width:auto;padding:0;min-height:196mm\}/.test(css)&&/@page slipl\{size:A4 landscape;margin:7mm\}/.test(css)&&/@page\{size:A4;margin:9mm\}/.test(css)&&/\.sheet\.slip\{[^}]*page:slipl/.test(css),'print: the Slip is a landscape A4 page (named page, margin 7 mm, the sheet fills 196 mm) and the other documents stay portrait');
  ok([0,1,2,3,4,5].every(i=>new RegExp('\\.slip'+(i?'\\.f'+i:'')+'\\{--af:').test(css)),'CSS has the 6 step definitions f0 … f5 (row type 13 px -> 8 px)');
  const afs=[...css.matchAll(/--af:([\d.]+)px/g)].map(m=>Number(m[1]));
  ok(afs.join()==='13,12,11,10,9,8','row type sizes by step: '+afs.join(' / ')+' px');
  ok(/<script>\(function\(\)\{var s=document\.querySelector\("\.sheet\.slip"\)/.test(sl)&&/getBoundingClientRect\(\)\.height>lim-1/.test(sl)&&!TH.test(sl.match(/<script>\(function\(\)\{var s=document\.querySelector[^]*?<\/script>/)[0]),'the print window re-measures the real page and steps further down if a long Remark / Description wrapped');
  ok(!/min-height:12mm/.test(sl.match(/\.grid\.cmp[^}]*\}/)[0]),'tiles have no fixed minimum height');

  // ---------- 4. Carton plan: same table look, same steps
  {const cp=Object.assign({},p,{loadingType:'carton',summary:Object.assign({},p.summary,{loadingType:'carton',ctn:20,pallets:0})});
   const cs=w.slipHtml(cp),cd=new w.DOMParser().parseFromString(cs,'text/html');
   ok(/<main class="sheet slip f\d(?: fl)?">/.test(cs)&&!!cd.querySelector('table.pat')&&/<div class="sec big">Carton Allocation Detail/.test(cs)&&!/Pallet Allocation Detail/.test(cs.replace(/<style>[\s\S]*?<\/style>/,'')),'Carton plan: Carton Allocation Detail uses the same table style and size steps');}

  // ---------- 5. languages
  

  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
},300);
