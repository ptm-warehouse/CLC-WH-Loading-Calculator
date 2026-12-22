// v3.20 · menu order, "WH Calculate" renamed "Shipment Order Record", Pallet Allocation weights: Net Weight kg/Pallet (product) + Gross Weight kg/Pallet (product + Pallet), "Gross incl. Tare" removed
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
const $=id=>d.getElementById(id);const TH=/[฀-๿]/;
const part=(model,o)=>Object.assign({model,description:model,qtyCarton:10,cartonD:40,cartonW:30,cartonH:25,qtyPallet:200,palletD:110,palletW:110,palletH:60,netPC:1.2,grossCarton:13,grossPallet:300},o||{});
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));
const txt=e=>e.textContent.replace(/\s+/g,' ').trim();

setTimeout(async()=>{
  // ---------- 1. menu order
  const nav=[...d.querySelectorAll('nav .navbtn')];
  ok(nav.map(b=>b.dataset.page).join()==='mywork,dashboard,calculate,dimension,schedule,booking,history,andon,mgmt,parts,dest,users,config,guide','menu order (v3.96: งานของฉัน, then the Shipment pages in the order of the 5 steps, then จอคลัง / รายงาน, then ข้อมูลหลัก)');
  ok(nav.map(txt).join(' | ')==='★ งานของฉัน | ▦ ทั้งหมดDelivery Board | 1แผนจัดตู้Shipment Order Record | 2ตรวจ DimensionWH FG | 3จองเรือ · ยืนยันวันส่งLogistics · Schedule | 4-5เตรียมของ · โหลดตู้Delivery Booking | ✓ส่งแล้วLoading History | 🚦 จอคลังAndon | ◈ ภาพรวมManagement Overview | ▣ Part & Packing Master | ⌖ Destination-Port | 👥 Users | ⚙ Master Config | 📖 คู่มือการใช้งานFlow Process','menu labels (v3.96: step names, the old page name kept underneath) ('+nav.map(txt).join(' | ')+')');
  ok(nav[0].classList.contains('active')&&nav[0].dataset.page==='mywork'&&nav.length===14,'v3.86: "งานของฉัน" is the first / opening page; no menu lost');
  ok(!!$('calculate')&&nav[2].dataset.page==='calculate','the page behind "Shipment Order Record" is still #calculate (links, plan loading and roles keep working)');

  // ---------- 2. rename: no "WH Calculate" left on screen (the "WH Calculate Qty" column is a different thing)
  const body=d.body.cloneNode(true);body.querySelectorAll('script,style').forEach(e=>e.remove());
  const left=(body.innerHTML.match(/WH Calculate(?! Qty)/g)||[]).length;
  ok(left===0,'no "WH Calculate" left in the pages, buttons or tooltips ('+left+')');
  ok(txt($('calculate').querySelector('h2'))==='Shipment Order Record','page heading = Shipment Order Record');
  ok(txt($('pdCalc'))==='เปิดใน Shipment Order Record'&&/Shipment Order Record/.test($('pdCalc').title),'Plan Detail button: "เปิดใน Shipment Order Record"');
  ok(/Saved Shipment Order Record plans/.test(txt($('history'))),'Loading History subtitle uses the new name');
  ok(/WH Calculate Qty/.test(txt($('calculate'))),'the "WH Calculate Qty" column (quantity the warehouse calculates) keeps its name');

  // ---------- 3. weights
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);
  w.parts=[part('A'),part('B'),part('C'),part('D')];
  w.models=[['A',450],['B',120],['C',90],['D',200]].map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));
  $('shipType').value='40HC';w.syncContFromShipType();w.generateAllocations();w.renderCalc();
  const tbl=$('allocations').closest('table'),ths=[...tbl.querySelectorAll('thead th')];
  const heads=ths.map(h=>txt(h));
  const iN=heads.findIndex(h=>/^Net Weight kg\/Pallet/.test(h)),iG=heads.findIndex(h=>/^Gross Weight kg\/Pallet/.test(h));
  ok(iN>0&&iG===iN+1,'columns: "Net Weight kg/Pallet" then "Gross Weight kg/Pallet" ('+heads.slice(iN-1,iG+2).join(' | ')+')');
  ok(heads[iN]==='Net Weight kg/Pallet น้ำหนักชิ้นงาน'&&heads[iG]==='Gross Weight kg/Pallet น้ำหนักชิ้นงาน+Pallet','headers carry their meaning: Net = น้ำหนักชิ้นงาน · Gross = น้ำหนักชิ้นงาน+Pallet');
  ok(!heads.some(h=>/Gross incl\. Tare/.test(h))&&!heads.some(h=>h==='Gross kg/Pallet'||h==='Net kg/Pallet')&&!/Gross incl\. Tare/.test(txt(d.body.cloneNode(true))),'"Gross incl. Tare" is gone (and the old short names)');
  const trs=[...$('allocations').querySelectorAll('tr')];
  ok(trs.length>=6&&trs.every(r=>r.children.length===ths.length),'every row has as many cells as the header ('+ths.length+')');
  const A=w.allocations,n=x=>parseFloat(String(x).replace(/,/g,'')),fmt=w.eval('fmt');
  // v3.28: a Mix pallet (several rows on one pallet) shows its TOTAL gross once, on its first row; the next rows of that pallet are blank. Net stays per row.
  const pi=w.palletInfoOf(A);
  ok(trs.every((r,i)=>{const g=pi.byRow.get(i),want=g.rows.length>1?(g.rows[0]===A[i]?fmt(g.rows.reduce((t,x)=>t+x.grossLine,0)):''):fmt(A[i].grossLine);return r.children[iN].textContent===fmt(A[i].netKg)&&r.children[iG].textContent===want}),'Net column = product weight (net/PC × qty); Gross column = product + Pallet, a Mix pallet shows its total once on the first row and blank on the next rows');
  ok(A.some(a=>a.grossLine-a.grossKgPallet===7)&&A.every(a=>a.grossLine-a.grossKgPallet===7||a.grossLine===a.grossKgPallet),'Pallet 7 kg is in the Gross column, once per physical pallet (a Mix Pallet counts it on its first row only)');
  ok(A.some(a=>a.grossLine===a.grossKgPallet),'... so the 2nd / 3rd row of a Mix Pallet carry no second Pallet');
  const sumG=A.reduce((s,a)=>s+a.grossLine,0),sumN=A.reduce((s,a)=>s+a.netKg,0);
  ok(Math.abs(sumG-n($('sGross').textContent))<1&&Math.abs(sumN-n($('sNet').textContent))<1,'the column totals are the Container Summary: Gross '+fmt(sumG)+' kg · Net '+fmt(sumN)+' kg (unchanged)');
  ok(n($('sTare').textContent)===7*w.eval('physicalPalletCount()'),'Tare Applied = 7 kg x physical pallets (unchanged)');
  ok(/น้ำหนักชิ้นงาน \+ Pallet/.test(ths[iG].title),'tooltip explains the Pallet 7 kg / Mix Pallet rule');

  // ---------- 4. languages
  

  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
},300);
