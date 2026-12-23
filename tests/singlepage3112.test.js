// v3.112 (user 23/12/2026 "Shipment Order ใช้รูปแบบเดิม"): Shipment Order Record opens as one page for everyone; the 3 steps are opt-in.
// The guide must describe that page (buttons that exist there).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.scrollTo=()=>{};
setTimeout(()=>{
  const $=id=>d.getElementById(id),pg=$('calculate');
  ok($('sorWizAllBtn').textContent==='ทำทีละขั้น','the button offers the 3 steps before anything is drawn');
  w.showPage('calculate');w.newPlan();
  ok(!pg.classList.contains('wz-on'),'new plan: one page');
  w.localStorage.setItem('clcSorAll','0');w.newPlan();ok(!pg.classList.contains('wz-on'),'a choice stored by v3.105 does not keep anyone on the steps');
  $('sorWizAllBtn').click();ok(pg.classList.contains('wz-on'),'ทำทีละขั้น still turns the steps on');
  $('sorWizAllBtn').click();ok(!pg.classList.contains('wz-on'),'and off again');
  w.showPage('guide');const t=$('guideView').textContent;
  ok(!/กด คำนวณจัดตู้|ตรวจผลจัดตู้ \(/.test(t)&&t.includes('Shipment Model Input')&&t.includes('Save Loading Plan'),'the guide describes the one-page screen');
  ok(errs.length===0,'no script errors ('+errs.join(' | ')+')');
  console.log(fail?('\n'+fail+' FAILED'):'\nALL PASSED');process.exit(fail?1:0);
},400);
