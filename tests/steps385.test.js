// v3.85 · who does which Shipment step (roadmap 2.4) + reason codes and Pareto (roadmap 2.5).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const sbjs=fs.readFileSync(path.join(root,'supabase.js'),'utf8');
const mig=fs.readFileSync(path.join(root,'supabase','migrations','20261221_step_perms_reasons.sql'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const H=await import(path.join(root,'supabase','functions','users','handler.mjs'));
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const calls={alert:[],confirm:[]};let confirmAns=true;
  w.alert=m=>calls.alert.push(m);w.confirm=m=>{calls.confirm.push(m);return confirmAns};w.toast=()=>{};
  await new Promise(r=>setTimeout(r,250));
  const reset=()=>{calls.alert=[];calls.confirm=[]},day=v=>w.eval("localDay=()=>'"+v+"'"),tick=()=>new Promise(r=>setTimeout(r,5));
  const as=perms=>{w.clcCan=k=>perms.includes(k)};
  const RP=w.CLC_ROLE_PERMS,ALL=w.eval('ALL_PERMS');
  day('2026-12-21');

  // catalogue: app, Edge Function and SQL agree
  ok(RP.logistics.filter(k=>k.startsWith('step.')).join()==='step.sched'&&RP.warehouse.filter(k=>k.startsWith('step.')).join()==='step.dim,step.prep,step.deliver'&&ALL.length===19&&RP.admin.length===19,'templates: Logistics = Schedule · Warehouse = Dimension, เตรียมของ, Delivered · admin all 19');
  ok(JSON.stringify(H.ALL_PERMS)===JSON.stringify(ALL),'Edge Function "users" accepts the same 19 keys');
  const sqlArr=re=>(mig.match(re)||[,''])[1].match(/'[a-z_.]+'/g).map(x=>x.slice(1,-1));
  ok(JSON.stringify(sqlArr(/when 'logistics' then array\[([^\]]+)\]/))===JSON.stringify(RP.logistics)&&JSON.stringify(sqlArr(/when 'warehouse' then array\[([^\]]+)\]/))===JSON.stringify(RP.warehouse)&&JSON.stringify(sqlArr(/perms <@ array\[([^\]]+)\]/))===JSON.stringify(ALL),'SQL clc_role_perms + constraint = app templates');
  ok(/timestamptz '2027-01-04 00:00:00\+07'/.test(mig)&&w.eval('GATE_BLOCK_FROM')==='2027-01-04','database blocks from the same day the app does');
  ok(/'gateLog','prepShort'\]/.test(mig)&&/DELIVERY_KEYS_OPT=\[[^\]]*'gateLog','prepShort'\]/.test(sbjs),'Slide-only users (logistics) can save gateLog / prepShort (v3.84 gap)');

  // warn period: a step outside your role asks and is logged
  const P=o=>Object.assign({planId:'S1',requestDate:'2026-12-22',models:[],allocations:[],summary:{},slides:[]},o);
  as(RP.logistics);let p=P({});w.plans=[p];reset();
  ok(await w.dimCommit(p,'ok')&&p.dimApproval.result==='ok'&&p.gateLog.length===1&&p.gateLog[0].gate==='S'&&/Dimension/.test(calls.confirm[0])&&/WH FG/.test(calls.confirm[0]),'warn: Logistics confirming Dimension is asked, saved and logged');
  as(RP.warehouse);p=P({planId:'S2',dimApproval:{result:'ok'}});w.plans=[p];reset();confirmAns=false;
  ok(await w.fwdCommit(p,{confDate:'2026-12-23',carrier:'A',bookingNo:'B'})===false&&!p.fwd&&!p.gateLog,'warn: Warehouse confirming Schedule + No = nothing saved');
  confirmAns=true;as(RP.logistics);reset();
  ok(await w.fwdCommit(p,{confDate:'2026-12-23',carrier:'A',bookingNo:'B'})&&!calls.confirm.length&&!p.gateLog,'Logistics confirming Schedule: no question');
  as(RP.admin);ok(['dim','sched','prep','deliver'].every(k=>w.canStep(k)),'admin may do every step');
  // block period
  day('2027-01-04');as(RP.logistics);p=P({planId:'S3'});w.plans=[p];reset();
  ok(await w.dimCommit(p,'ok')===false&&!p.dimApproval&&calls.alert.length===1&&!calls.confirm.length,'block: Logistics cannot confirm Dimension');
  w.renderDimPage();const sel=d.querySelector('#dimTable select');
  ok(sel&&sel.disabled,'block: Dimension page is read-only for Logistics');
  as(RP.warehouse);w.renderDimPage();ok(!d.querySelector('#dimTable select').disabled,'block: Dimension page editable for Warehouse');
  day('2026-12-21');

  // Slide / Cancel reason codes in the Booking dialog
  as(RP.logistics);w.options=w.options.concat([{category:'Reason Slide',value:'ลูกค้าเลื่อน'},{category:'Reason Slide',value:'อื่น ๆ'},{category:'Reason Cancel',value:'ลูกค้ายกเลิก'}]);
  p=P({planId:'B1',etd:'2026-12-24',deliveryTime:'09:00'});w.plans=[p];w.openBooking('B1');
  const groups=[...$('bk_reasonCode').querySelectorAll('optgroup')].map(g=>g.label+':'+g.children.length);
  ok(groups.join()==='Slide:2,Cancel:1','codes come from the Dest/Options lists (Slide 2, Cancel 1)');
  $('bk_slideDate').value='2026-12-26';$('bk_slideTime').value='10:00';$('bk_reasonCode').value='ลูกค้าเลื่อน';$('bk_slideReason').value='PO เปลี่ยน';reset();
  await w.slideBooking();
  ok(p.slides.length===1&&p.slides[0].reasonCode==='ลูกค้าเลื่อน'&&p.slides[0].reason==='PO เปลี่ยน'&&!calls.confirm.length,'Slide stores the code and the detail');
  w.openBooking('B1');$('bk_slideDate').value='2026-12-28';$('bk_slideTime').value='10:00';$('bk_reasonCode').value='ลูกค้ายกเลิก';reset();
  await w.slideBooking();
  ok(p.slides.length===2&&!p.slides[1].reasonCode&&p.gateLog.some(x=>x.gate==='R')&&/รหัสเหตุผล Slide/.test(calls.confirm[0]),'a Cancel code is not a Slide code: warn + logged');
  p=P({planId:'B2',etd:'2026-12-24'});w.plans=[p];w.openBooking('B2');$('bk_reasonCode').value='ลูกค้ายกเลิก';reset();
  await w.cancelBooking();
  ok(p.cancel&&p.cancel.reasonCode==='ลูกค้ายกเลิก'&&p.cancel.reason==='ลูกค้ายกเลิก'&&calls.confirm.length===1,'Cancel with a code only: reason = code');
  p=P({planId:'B3',etd:'2026-12-24'});w.plans=[p];w.openBooking('B3');reset();await w.cancelBooking();
  ok(!p.cancel&&calls.alert.length===1,'Cancel without code and detail is refused');

  // Users page
  w.uaFill(RP.warehouse);ok($('ua_step_dim').checked&&$('ua_step_prep').checked&&$('ua_step_deliver').checked&&!$('ua_step_sched').checked,'Users page: step boxes follow the permissions');
  $('ua_step_sched').checked=true;ok(w.uaRead().includes('step.sched')&&w.uaRead().filter(k=>k.startsWith('step.')).length===4,'Users page: ticking a step adds its key');
  ok(/ขั้นตอน: 3 Schedule/.test(w.permChips(RP.logistics)),'Users list shows the steps of a user');

  // Pareto
  w.plans=[P({planId:'Q1',slides:[{at:'2026-03-01T00:00:00Z',reasonCode:'ลูกค้าเลื่อน'},{at:'2026-04-01T00:00:00Z',reasonCode:'ลูกค้าเลื่อน'},{at:'2026-05-01T00:00:00Z',reason:'เก่า'}],cancel:{at:'2026-06-01T00:00:00Z',reasonCode:'ลูกค้ายกเลิก'},dimApproval:{result:'ng',at:'2026-02-01T00:00:00Z',reasonCode:'น้ำหนักเกิน'},prepShort:{at:'2025-12-01T00:00:00Z',reasonCode:'ผลิตไม่ทัน'}})];
  const ev=w.reasonEvents('2026'),rows=w.paretoRows(ev.filter(e=>e.k==='slide'));
  ok(ev.length===5&&rows[0].c==='ลูกค้าเลื่อน'&&rows[0].n===2&&rows[0].cum===67&&rows[1].cum===100&&/ก่อน v3.85/.test(rows[1].c),'Pareto: counts per code, cumulative %, old reasons counted as "no code"; other years left out');
  w.eval('DASH.y=2026');w.renderReasonPareto();const t=$('mgmtReason').textContent;
  ok(/Pareto เหตุผล · 2026/.test(t)&&/Slide/.test(t)&&/Dimension NG/.test(t)&&/ของไม่พอ/.test(t),'Management Overview shows the four Pareto boxes');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
