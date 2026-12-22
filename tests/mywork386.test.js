// v3.86 · "งานของฉัน" by step permission (landing page) + Andon board (roadmap 2.2 / 2.3 / 2.11)
process.env.TZ="Asia/Bangkok";   // the app reads delivery times as Bangkok time (+07:00); CI runs in UTC
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  ok($('mywork').classList.contains('active')&&d.querySelector('.navbtn.active').dataset.page==='mywork','"งานของฉัน" is the landing page');
  ok(!!d.querySelector('.navbtn[data-page="andon"]'),'Andon has its own page (can be opened as ?page=andon on the warehouse TV)');
  const now=new Date(),T=w.localDay(now),pad=v=>String(v).padStart(2,'0'),hm=ms=>{const x=new Date(now.getTime()+ms);return pad(x.getHours())+':'+pad(x.getMinutes())};
  const plus=n=>w.localDay(new Date(now.getTime()+n*864e5));
  const R=(id,o)=>Object.assign({planId:id,requestDate:T,destination:'D',port:'P',shipmentType:'40HC',models:[],allocations:[],summary:{pallets:20},slides:[]},o);
  const BK={containerNo:'ABCD1234567',sealNo:'S',loadingBy:'L',loadDate:T,loadTime:'08:00',invoiceNo:'I',driver:'D',subTruck:'T'};
  const late=hm(-3*3600e3),soon=hm(60*60e3),later=hm(5*3600e3);
  // keep the test stable near midnight: only use "later" when it is still today
  const laterOk=w.localDay(new Date(now.getTime()+5*3600e3))===T,lateOk=w.localDay(new Date(now.getTime()-3*3600e3))===T;
  w.plans=[
    R('A1',{etd:T,deliveryTime:lateOk?late:'00:00',dimApproval:{result:'ok'}}),                         // past its time today -> Delay (red)
    R('A2',{etd:T,deliveryTime:laterOk?later:'23:59'}),                                                 // no Dimension, < 24 h -> red
    R('A3',{etd:T,deliveryTime:laterOk?later:'23:59',dimApproval:{result:'ok'},prep:'short',prepShort:{reason:'ผลิตไม่ทัน'}}), // short -> red
    R('A4',{etd:T,deliveryTime:laterOk?soon:'23:59',dimApproval:{result:'ok'}}),                         // < 2 h, not prepared -> yellow (when "soon" is today)
    R('A5',{etd:T,deliveryTime:'23:59',dimApproval:{result:'ok'},prep:'ready'}),                         // ready -> green
    R('A6',{etd:T,deliveryTime:'07:00',dimApproval:{result:'ok'},prep:'ready',booking:BK}),             // delivered -> done
    R('A7',{etd:plus(-2),deliveryTime:'10:00',dimApproval:{result:'ok'}}),                             // open from 2 days ago -> on the board, red
    R('A8',{etd:plus(5),deliveryTime:'10:00'}),                                                         // later trip: not on today's Andon
    R('A9',{requestDate:plus(7)})];                                                                     // no schedule yet
  const trips=w.andonTrips(now),k=id=>(trips.find(x=>x.p.planId===id)||{a:{k:'-'}}).a.k;
  ok(trips.map(x=>x.p.planId).sort().join()==='A1,A2,A3,A4,A5,A6,A7','Andon = today\'s trips + open work from earlier days (not A8 later, not A9 unscheduled)');
  ok(k('A2')==='stop'&&k('A3')==='stop'&&k('A7')==='stop'&&(lateOk?k('A1')==='stop':true),'red: Delay · no Dimension within 24 h · ของไม่พอ · overdue from an earlier day');
  ok(laterOk?k('A4')==='warn':true,'yellow: ≤ 2 h left and not prepared');
  ok(k('A5')==='ok'&&k('A6')==='done','green = on plan and prepared · grey = delivered');
  ok(trips[0].a.k==='stop'&&trips[trips.length-1].a.k==='done','red first, closed last');
  w.showPage('andon');w.renderAndon();ok(w.eval('ANDON_T')!==null,'the 1-minute refresh runs while Andon is open');w.showPage('mywork');ok(w.eval('ANDON_T')===null,'...and stops when another page opens');
  const lamps=[...d.querySelectorAll('#andonView .lamp b')].map(b=>+b.textContent),cards=d.querySelectorAll('#andonView .atrip');
  ok(lamps.length===4&&lamps.reduce((a,b)=>a+b,0)===7&&cards.length===7&&d.querySelector('#andonView .lamp.stop.blink'),'Andon page: 4 lamps (count 7) + 7 trip cards, red lamp blinks');
  ok(/ผลิตไม่ทัน/.test($('andonView').textContent)&&d.querySelectorAll('#andonView .atrip.stop .astg b.on').length>0,'cards show the reason and the step chips');
  // My Work by permission
  const RP=w.CLC_ROLE_PERMS,as=perms=>{w.clcCan=x=>perms.includes(x)};
  as(RP.warehouse);w.renderMyWork();let t=$('myWork').textContent;
  const chips=()=>[...d.querySelectorAll('#myWork .mw-chips button[data-k]')].map(b=>b.dataset.k).join();
  ok(chips()==='dim,prep,deliver','warehouse sees Dimension, เตรียมของ, Delivered (v3.97: one chip per step)');
  const dimTasks=[...d.querySelectorAll('#myWork .mw-task[data-k="dim"]')];
  ok(dimTasks.length===3&&!dimTasks.some(x=>/A6/.test(x.textContent))&&/>3</.test(d.querySelector('#myWork .mw-chips button[data-k="dim"]').innerHTML),'Dimension jobs = open plans without Dimension (A2, A8, A9), closed plans left out');
  ok(/ต้องทำก่อน/.test(t)&&d.querySelectorAll('#myWork .mw-task.red').length>0&&d.querySelectorAll('#myWork .lamp').length===4,'urgent (red) jobs first under ต้องทำก่อน + mini Andon on top');
  as(RP.logistics);w.renderMyWork();t=$('myWork').textContent;
  ok(chips()==='sched','logistics sees Confirm Schedule only');
  as(RP.viewer);w.renderMyWork();ok(/ดูอย่างเดียว/.test($('myWork').textContent),'viewer: explains there is no step to do');
  as(RP.admin);w.renderMyWork();ok(chips()==='dim,sched,prep,deliver','admin sees all four steps');
  // access: the pages follow plan visibility
  ok(w.eval("PAGE_NEED.mywork===uCanPlans&&PAGE_NEED.andon===uCanPlans"),'งานของฉัน / Andon need plan visibility, like the board');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
