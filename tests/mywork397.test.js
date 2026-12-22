// v3.97 · งานของฉัน as one list of jobs (design approved 22/12/2026): urgent first, ONE main button per job that opens the right step, filter by step, 5-step bar.
// Run: node tests/mywork397.test.js
process.env.TZ="Asia/Bangkok";
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];
  w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const now=new Date(),T=w.localDay(now),plus=k=>w.localDay(new Date(now.getTime()+k*864e5));
  const R=(id,o)=>Object.assign({planId:id,requestDate:T,destination:'JAPAN',port:'YOKOHAMA',shipmentType:'40HC',models:[],allocations:[],summary:{pallets:38},slides:[]},o);
  w.plans=[
    R('C1',{requestDate:plus(6)}),                                                                      // waits for Dimension, later
    R('C2',{etd:T,deliveryTime:'23:59'}),                                                               // no Dimension, today -> red
    R('C3',{requestDate:plus(5),dimApproval:{result:'ok'}}),                                            // waits for Confirm Schedule
    R('C4',{etd:plus(1),deliveryTime:'10:00',dimApproval:{result:'ok'}}),                              // firm, prepare within 3 days
    R('C5',{etd:T,deliveryTime:'23:59',dimApproval:{result:'ok'},prep:'ready'})];                      // ready -> load and close
  try{w.eval('plans=window.plans')}catch(e){}
  d.getElementById('authScreen').classList.add('auth-hidden');
  w.renderMyWork();
  const tasks=()=>[...d.querySelectorAll('#myWork .mw-task')];
  ok(/งานของคุณวันนี้/.test($('myWork').textContent),'page title งานของคุณวันนี้');
  const L=w.myWorkLists(),total=L.reduce((a,x)=>a+x.list.length,0);
  ok(tasks().length===total&&new RegExp(total+' งานรอคุณ').test($('myWork').textContent),'one row per job, the count is shown on top ('+total+')');
  // ONE main button per job, named by the step
  const BTN={dim:'ตรวจ Dimension',sched:'ยืนยันวันส่ง',prep:'เตรียมของ',deliver:'โหลดตู้ · ปิดงาน'};
  ok(tasks().every(t=>t.querySelectorAll('button.btn').length===1&&t.querySelector('button.btn').textContent===BTN[t.dataset.k]),'each job has exactly ONE main button, named after its step');
  ok(tasks().every(t=>t.querySelectorAll('.mw-prog b').length===5),'each job shows the 5-step bar');
  const c5=tasks().find(t=>/C5/.test(t.textContent)&&t.dataset.k==='deliver');
  ok(c5&&c5.querySelectorAll('.mw-prog b.d').length===4&&c5.querySelectorAll('.mw-prog b.c').length===1,'C5 (prepared): 4 steps done, step 5 is next');
  ok(/JAPAN · YOKOHAMA · 40HC · 38 Pallet/.test(c5.textContent)&&/ขั้น 5 · โหลดตู้ · ปิดงาน/.test(c5.textContent),'row says where it goes, the container, pallets and the step');
  // urgent first
  const secs=[...d.querySelectorAll('#myWork .mw-sec h3')].map(h=>h.textContent);
  ok(secs.join()==='ต้องทำก่อน,งานถัดไป','two sections: ต้องทำก่อน, งานถัดไป');
  const first=d.querySelector('#myWork .mw-list .mw-task');
  ok(first&&first.classList.contains('red')&&/C2/.test(first.textContent),'red (Andon stop) job comes first: C2');
  const lists=[...d.querySelectorAll('#myWork .mw-list')];
  ok(lists.length===2&&/C1/.test(lists[1].textContent)&&!/C1/.test(lists[0].textContent),'a job due later (C1) is under งานถัดไป');
  // buttons open the right step
  const btn=(id,k)=>tasks().find(t=>t.dataset.k===k&&t.querySelector('.plink').textContent===id).querySelector('button.btn');
  btn('C1','dim').click();
  ok($('dimension').classList.contains('active')&&$('dimSearch').value==='C1'&&$('planModal').classList.contains('open')&&$('planModal').querySelector('.modalbox').classList.contains('pd-dim'),'"ตรวจ Dimension" opens WH FG · Dimension filtered to that plan, with the Dimension check of that plan open (v3.98)');w.planDetailClose();
  w.showPage('mywork');w.renderMyWork();btn('C3','sched').click();
  ok($('schedule').classList.contains('active')&&$('schedSearch').value==='C3'&&$('planModal').querySelector('.modalbox').classList.contains('pd-sched'),'"ยืนยันวันส่ง" opens Logistics · Schedule filtered to that plan, with its step-3 panel open (v3.101)');w.planDetailClose();
  let opened=null;w.eval('openBooking=id=>{window.__ob=id}');w.showPage('mywork');w.renderMyWork();btn('C5','deliver').click();opened=w.__ob;
  ok(opened==='C5','"โหลดตู้ · ปิดงาน" opens the Delivery Booking dialog of that plan');
  // filter by step
  w.mwSetFilter('sched');
  ok(tasks().length>0&&tasks().every(t=>t.dataset.k==='sched')&&d.querySelector('#myWork .mw-chips button.on').dataset.k==='sched','step chip shows only that step');
  w.mwSetFilter('all');ok(tasks().length===total,'"ทั้งหมด" shows every job again');
  // roles
  const RP=w.CLC_ROLE_PERMS;w.clcCan=x=>RP.viewer.includes(x);w.renderMyWork();
  ok(/ดูอย่างเดียว/.test($('myWork').textContent)&&tasks().length===0,'viewer: no jobs, says ดูอย่างเดียว');
  w.clcCan=x=>RP.logistics.includes(x);w.renderMyWork();
  ok(tasks().length>0&&tasks().every(t=>t.dataset.k==='sched'),'logistics: only Confirm Schedule jobs');
  delete w.clcCan;
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
