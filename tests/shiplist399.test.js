// v3.99 · Shipment list (design approved 22/12/2026): tabs by step with counts, search, 5-step bar, "ตอนนี้อยู่ที่", status pill;
// the daily Delivery Board stays one click away and the choice is remembered.
// Run: node tests/shiplist399.test.js
process.env.TZ="Asia/Bangkok";
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const open=async(store)=>{const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){if(store)Object.entries(store).forEach(([k,v])=>w.localStorage.setItem(k,v))}});const w=dom.window;w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));return w};
(async()=>{
  const w=await open(),d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  const now=new Date(),T=w.localDay(now),plus=k=>w.localDay(new Date(now.getTime()+k*864e5));
  const BK={containerNo:'MSKU1234565',sealNo:'S',loadingBy:'L',loadDate:T,loadTime:'08:00',invoiceNo:'I',driver:'D',subTruck:'T'};
  const R=(id,o)=>Object.assign({planId:id,requestDate:T,destination:'JAPAN',port:'YOKOHAMA',shipmentType:'40HC',models:[{model:'AVH-1969ZY/XNJP'}],allocations:[],summary:{pallets:38},slides:[]},o);
  w.plans=[R('S1',{requestDate:plus(3)}),R('S2',{requestDate:plus(4),dimApproval:{result:'ok'}}),R('S3',{etd:plus(1),deliveryTime:'10:00',dimApproval:{result:'ok'}}),
    R('S4',{etd:plus(2),deliveryTime:'09:00',dimApproval:{result:'ok'},prep:'ready',destination:'USA',port:'LONG BEACH'}),R('S5',{etd:plus(-1),deliveryTime:'07:00',dimApproval:{result:'ok'},prep:'ready',booking:BK}),
    R('S6',{requestDate:plus(5),cancel:{reason:'ลูกค้ายกเลิก',at:new Date().toISOString()}})];
  try{w.eval('plans=window.plans')}catch(e){}
  d.getElementById('authScreen').classList.add('auth-hidden');w.showPage('dashboard');w.renderAll({calc:false});
  // ---- 1. default view: the list, board hidden
  ok($('shipList').style.display!=='none'&&$('deliveryBoard').style.display==='none'&&$('slViewList').classList.contains('on'),'Shipment page opens on the list; the daily board is one click away');
  const tab=k=>d.querySelector('#shipList .sl-tabs button[data-k="'+k+'"]'),num=k=>Number(tab(k).querySelector('b').textContent);
  ok(['open','saved','dim_ok','firm','ready','delivered','cancelled'].every(k=>tab(k)),'tabs: ทั้งหมดที่ยังไม่ส่ง · 2 · 3 · 4 · 5 · ส่งแล้ว · ยกเลิก');
  ok(num('open')===4&&num('saved')===1&&num('dim_ok')===1&&num('firm')===1&&num('ready')===1&&num('delivered')===1&&num('cancelled')===1,'each tab counts its Shipments (open 4, one in each step, 1 sent, 1 cancelled)');
  const ids=()=>[...d.querySelectorAll('#shipList tbody tr .plink')].map(b=>b.textContent);
  ok(ids().join()==='S3,S4,S1,S2','"ทั้งหมดที่ยังไม่ส่ง" lists open Shipments by date (S3 tomorrow, S4, S1, S2)');
  // ---- 2. a row: 5-step bar + where it is now
  const row=id=>[...d.querySelectorAll('#shipList tbody tr')].find(r=>r.querySelector('.plink').textContent===id);
  ok(row('S4').querySelectorAll('.mw-prog b.d').length===4&&/ขั้น 5 · โหลดตู้ · ปิดงาน/.test(row('S4').textContent)&&/คลังสินค้า/.test(row('S4').textContent),'S4 (prepared): 4 steps done, now at ขั้น 5 โหลดตู้ · คลังสินค้า');
  ok(/USA · LONG BEACH/.test(row('S4').textContent)&&/40HC · 38 Pallet/.test(row('S4').textContent),'row shows destination · port and container · pallets');
  ok(/ขั้น 2 · ตรวจ Dimension/.test(row('S1').textContent)&&/WH FG/.test(row('S1').textContent),'S1 (saved): now at ขั้น 2 ตรวจ Dimension · WH FG');
  // ---- 3. tabs filter
  tab('firm').click();ok(ids().join()==='S3'&&tab('firm').classList.contains('on'),'tab "4 รอเตรียมของ" shows only S3');
  tab('delivered').click();ok(ids().join()==='S5'&&/ตรงเวลา|ส่งช้า/.test(row('S5').textContent),'tab "ส่งแล้ว" shows S5 with on time / late');
  tab('cancelled').click();ok(ids().join()==='S6'&&/ยกเลิก/.test(row('S6').textContent),'tab "ยกเลิก" shows S6');
  // ---- 4. search
  tab('open').click();w.slSearch('long beach');ok(ids().join()==='S4'&&num('open')===1,'search by destination / port narrows the list and the counts');
  w.slSearch('MSKU1234565');tab('delivered').click();ok(ids().join()==='S5','search finds a container number');
  w.slSearch('zzz');ok(/ไม่มี Shipment ในส่วนนี้/.test($('shipList').textContent),'nothing found: says so');
  w.slSearch('');tab('open').click();
  // ---- 5. Plan ID opens Plan Detail
  row('S3').querySelector('.plink').click();ok($('planModal').classList.contains('open')&&/S3/.test($('pdTitle').textContent),'Plan ID opens Plan Detail');w.planDetailClose();
  // ---- 6. the daily board one click away, remembered
  $('slViewBoard').click();
  ok($('deliveryBoard').style.display===''&&$('shipList').style.display==='none'&&d.querySelector('#deliveryBoard .daycard'),'"กระดานรายวัน" shows the daily Delivery Board as before');
  ok(w.localStorage.getItem('clcShipView')==='board','the choice is remembered');
  const w2=await open({clcShipView:'board'});
  ok(w2.document.getElementById('deliveryBoard').style.display===''&&w2.document.getElementById('shipList').style.display==='none','opening again keeps the daily board');
  $('slViewList').click();ok($('shipList').style.display===''&&w.localStorage.getItem('clcShipView')==='list','"รายการ Shipment" back to the list');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
