// v3.96 · left menu by the 5 shipment steps (Stefan 22/12/2026: menu A on the left, can be hidden / shown) + clean theme.
// The menu still opens the existing pages; counts come from the same lists as "งานของฉัน".
// Run: node tests/menu396.test.js
process.env.TZ="Asia/Bangkok";
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const open=async(store)=>{const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){if(store)Object.entries(store).forEach(([k,v])=>w.localStorage.setItem(k,v))}});const w=dom.window;w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));return w};
(async()=>{
  const w=await open(),d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  // ---- 1. structure: งานของฉัน, the Shipment steps in order (old page names kept), จอคลัง/รายงาน, ข้อมูลหลัก
  const steps=[...d.querySelectorAll('nav .ntree .navbtn')];
  ok(steps.map(b=>b.dataset.page).join()==='calculate,dimension,schedule,booking,history','Shipment steps in order: 1 calculate · 2 dimension · 3 schedule · 4-5 booking · ส่งแล้ว history');
  ok(steps.map(b=>b.querySelector('i').textContent).join()==='1,2,3,4-5,✓','each step shows its number');
  ok(/Shipment Order Record/.test(steps[0].textContent)&&/WH FG/.test(steps[1].textContent)&&/Logistics · Schedule/.test(steps[2].textContent)&&/Delivery Booking/.test(steps[3].textContent)&&/Loading History/.test(steps[4].textContent),'the old page name stays under each step, so people still find their page');
  ok(d.querySelectorAll('nav .navbtn').length===14,'all 14 pages still in the menu (v3.110: + Master Config, คู่มือการใช้งาน)');
  // ---- 2. clicking a step opens the existing page (supabase.js init() wires every .navbtn the same way)
  d.querySelectorAll('.navbtn').forEach(b=>b.onclick=()=>w.showPage(b.dataset.page));
  for(const b of steps){b.click();ok($(b.dataset.page).classList.contains('active')&&b.classList.contains('active'),'menu step "'+b.querySelector('i').textContent+'" opens #'+b.dataset.page)}
  // ---- 3. counts = waiting work, same lists as งานของฉัน
  const now=new Date(),T=w.localDay(now);
  const R=(id,o)=>Object.assign({planId:id,requestDate:T,destination:'D',port:'P',shipmentType:'40HC',models:[],allocations:[],summary:{pallets:20},slides:[]},o);
  w.plans=[R('B1',{}),R('B2',{}),R('B3',{dimApproval:{result:'ok'}}),R('B4',{etd:T,deliveryTime:'23:59',dimApproval:{result:'ok'},prep:'ready'})];
  try{w.eval('plans=window.plans')}catch(e){}
  w.renderAll({calc:false});
  const L=w.myWorkLists(),by={};L.forEach(x=>by[x.w.k]=x.list.length);
  const num=id=>Number($(id).textContent||0);
  ok(num('ncDim')===by.dim&&by.dim>=2,'step 2 count = plans waiting for Dimension ('+num('ncDim')+')');
  ok(num('ncSched')===by.sched,'step 3 count = plans waiting for Confirm Schedule ('+num('ncSched')+')');
  ok(num('ncLoad')===(by.prep||0)+(by.deliver||0)&&num('ncLoad')>=1,'step 4-5 count = waiting to prepare + waiting to close ('+num('ncLoad')+')');
  ok(num('ncMy')===L.reduce((s,x)=>s+x.list.length,0),'งานของฉัน count = all work this user can do');
  w.plans=[];try{w.eval('plans=window.plans')}catch(e){}w.renderAll({calc:false});
  ok($('ncDim').style.display==='none'&&$('ncMy').style.display==='none','no waiting work: the counts are hidden (no "0" noise)');
  // ---- 4. roles: red ring on the steps this user may do, "＋ Shipment ใหม่" only for who may create
  const as=perms=>{w.clcCan=p=>perms.includes(p);w.navCounts()};
  as(['plans.view','parts.view','step.dim']);
  ok(steps.filter(b=>b.classList.contains('mine')).map(b=>b.dataset.page).join()==='dimension','WH FG (step.dim): only step 2 is marked as theirs');
  ok($('navNew').style.display==='none','viewer / WH FG without plans.create: no "＋ Shipment ใหม่"');
  as(['plans.view','parts.view','plans.create','step.sched']);
  ok(steps.filter(b=>b.classList.contains('mine')).map(b=>b.dataset.page).join()==='calculate,schedule','Logistics (plans.create + step.sched): steps 1 and 3 are theirs');
  ok($('navNew').style.display!=='none','Logistics sees "＋ Shipment ใหม่"');
  as(['plans.view','parts.view','plans.edit','step.prep','step.deliver']);
  ok(steps.filter(b=>b.classList.contains('mine')).map(b=>b.dataset.page).join()==='calculate,booking','warehouse (plans.edit + step.prep/deliver): steps 1 and 4-5 are theirs');
  delete w.clcCan;w.navCounts();
  $('navNew').click();ok($('calculate').classList.contains('active'),'"＋ Shipment ใหม่" opens a new plan on Shipment Order Record');
  // ---- 5. show / hide, remembered
  ok(!d.body.classList.contains('nav-off')&&$('navTog').getAttribute('aria-expanded')==='true','menu shown by default');
  $('navTog').click();
  ok(d.body.classList.contains('nav-off')&&$('navTog').getAttribute('aria-expanded')==='false'&&w.localStorage.getItem('clcNavOff')==='1','☰ hides the menu and remembers it');
  $('navTog').click();
  ok(!d.body.classList.contains('nav-off')&&w.localStorage.getItem('clcNavOff')==='0','☰ again shows it');
  const w2=await open({clcNavOff:'1'});
  ok(w2.document.body.classList.contains('nav-off'),'opening the app again keeps the menu hidden');
  ok(/body\.nav-off nav\{transform:translateX\(-100%\)\}/.test(css)&&/body\.nav-off \.top\{margin-left:0\}body\.nav-off \.layout\{padding-left:0\}/.test(css),'hidden menu: the page uses the full width');
  ok(d.querySelector('.topwrap header').firstElementChild===$('topLogo'),'the logo stays the first item of the header (☰ sits outside it)');
  // ---- 6. theme
  ok(/v3\.96 Clean theme/.test(css)&&/--brand:#A90533/.test(css),'clean theme layer is in (Pioneer red only for actions and the current item)');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.join(' | '):''));
  console.log(fail?'\n'+fail+' FAILED':'\nALL PASSED');process.exit(fail?1:0);
})();
