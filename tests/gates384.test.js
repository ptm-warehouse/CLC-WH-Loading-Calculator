// v3.84 · Decision Gates G3-G5: warn (with an override log) until GATE_BLOCK_FROM, block from that day.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const calls={alert:[],confirm:[],prompt:[]};let confirmAns=true,promptAns='';
  w.alert=m=>calls.alert.push(m);w.confirm=m=>{calls.confirm.push(m);return confirmAns};w.prompt=m=>{calls.prompt.push(m);return promptAns};w.toast=()=>{};
  await new Promise(r=>setTimeout(r,250));
  const reset=()=>{calls.alert=[];calls.confirm=[];calls.prompt=[]};
  // v3.85: reasons come from the reason picker (code + detail) instead of prompt()
  const tick=()=>new Promise(r=>setTimeout(r,5));
  const answer=async(pr,a)=>{await tick();if(a==='skip')w.reasonClose({skip:true});else if(a===null)w.reasonClose(null);else{$('rsCode').value=a.code;$('rsText').value=a.text||'';w.reasonOk()}return await pr};
  const day=v=>w.eval("localDay=()=>'"+v+"'");
  const P=o=>Object.assign({planId:'G1',requestDate:'2026-12-22',models:[],allocations:[],summary:{},slides:[]},o);
  day('2026-12-21');
  ok(w.eval('GATE_BLOCK_FROM')==='2027-01-04'&&w.eval('gateMode()')==='warn','warn mode for 2 weeks (blocks from 04/01/2027)');
  day('2027-01-04');ok(w.eval('gateMode()')==='block','block mode from GATE_BLOCK_FROM');day('2026-12-21');

  // G4 rules
  const good={confDate:'2026-12-23',confTime:'09:00',carrier:'ONE',bookingNo:'BK1'};
  ok(w.gateG4(P({dimApproval:{result:'ok'}}),good,'').length===0,'G4: Dimension + future ETD + Carrier + Booking No. passes');
  ok(w.gateG4(P({dimApproval:{result:'ng',reason:'x'}}),good,'').length===0,'G4: Dimension NG → Approved counts as confirmed (shop flow)');
  const m=w.gateG4(P({}),{confDate:'2026-12-20'},'');
  ok(m.length===5&&/Dimension/.test(m[0])&&/ผ่านมาแล้ว/.test(m[1])&&/Request Date/.test(m[2])&&/Carrier/.test(m[3])&&/Booking/.test(m[4]),'G4: no Dimension, past date, before Request Date, no Carrier, no Booking No.');
  ok(!w.gateG4(P({dimApproval:{result:'ok'},requestDate:''}),{confDate:'2026-12-20',carrier:'A',bookingNo:'B'},'2026-12-20').length,'G4: an old round keeping its old date is not re-checked against today');
  ok(!w.gateG4(P({}),{carrier:'A'},'').length,'G4: a round still waiting for the Forwarder (no ETD date) is not checked');

  // fwdCommit · warn: cancel keeps everything, OK saves and logs the override
  let p=P({});w.plans=[p];reset();confirmAns=false;
  ok(await w.fwdCommit(p,{confDate:'2026-12-23'})===false&&!p.fwd&&!p.gateLog&&calls.confirm.length===1&&/G4/.test(calls.confirm[0]),'warn: answering No saves nothing');
  reset();confirmAns=true;const res=await w.fwdCommit(p,{confDate:'2026-12-23'});
  ok(res&&p.fwd.length===1&&p.gateLog.length===1&&p.gateLog[0].gate==='G4'&&p.gateLog[0].msgs.length===3,'warn: answering Yes saves the round and logs the override (3 messages)');
  // clean round: no question at all
  p=P({planId:'G2',dimApproval:{result:'ok'}});w.plans=[p];reset();
  ok(await w.fwdCommit(p,good)&&!calls.confirm.length&&!p.gateLog,'a round that meets G4 saves without any question');
  // block
  day('2027-01-04');p=P({planId:'G3',requestDate:'2027-01-01'});w.plans=[p];reset();
  ok(await w.fwdCommit(p,{confDate:'2027-01-05'})===false&&!p.fwd&&calls.alert.length===1&&!calls.confirm.length,'block: alert and nothing saved');
  day('2026-12-21');

  // G3 · Dimension NG needs a reason
  p=P({planId:'D1'});w.plans=[p];reset();
  ok(await answer(w.dimCommit(p,'ng'),{code:'Pallet สูงเกิน',text:'ชั้นบน'})&&p.dimApproval.result==='ng'&&p.dimApproval.reason==='Pallet สูงเกิน · ชั้นบน'&&p.dimApproval.reasonCode==='Pallet สูงเกิน'&&!p.gateLog,'G3: NG stores code + reason (the database logs it as dim_ng)');
  p=P({planId:'D2'});w.plans=[p];reset();
  ok(await answer(w.dimCommit(p,'ng'),null)===false&&!p.dimApproval,'G3: closing the reason picker = not saved');
  reset();
  ok(await answer(w.dimCommit(p,'ng'),'skip')&&p.dimApproval.result==='ng'&&!p.dimApproval.reason&&p.gateLog[0].gate==='G3','G3 warn: skip = saved without a code, override logged');
  p=P({planId:'D3'});w.plans=[p];reset();
  ok(await w.dimCommit(p,'ok')&&!calls.prompt.length,'G3: OK asks no reason');
  day('2027-01-04');p=P({planId:'D4'});w.plans=[p];reset();
  const pr4=w.dimCommit(p,'ng');await tick();const skipShown=$('rsSkip').style.display!=='none';$('rsCode').value='';w.reasonOk();const errShown=/เลือกรหัส/.test($('rsErr').textContent);w.reasonClose(null);
  ok(await pr4===false&&!p.dimApproval&&!skipShown&&errShown,'G3 block: no skip button, a code is required');
  day('2026-12-21');

  // G5 · ready needs steps 2 and 3, short needs a reason
  const prep=async(pl,v)=>{w.plans=[pl];$('bookModal').dataset.plan=pl.planId;await w.savePrep(v)};
  p=P({planId:'R1'});reset();confirmAns=false;await prep(p,'ready');
  ok(!p.prep&&$('bk_prep').value===''&&/Dimension/.test(calls.confirm[0])&&/Schedule/.test(calls.confirm[0]),'G5 warn: ready without Dimension / Schedule + No = not saved');
  p=P({planId:'R2',dimApproval:{result:'ok'},fwd:[{round:1,confDate:'2026-12-23',carrier:'A',bookingNo:'B'}]});reset();await prep(p,'ready');
  ok(p.prep==='ready'&&!calls.confirm.length,'G5: ready after Dimension + Schedule saves without a question');
  p=P({planId:'R3'});reset();await answer(prep(p,'short'),{code:'อื่น ๆ',text:'ขาด 2 Pallet รอผลิต'});
  ok(p.prep==='short'&&p.prepShort.reason==='อื่น ๆ · ขาด 2 Pallet รอผลิต'&&p.prepShort.reasonCode==='อื่น ๆ','G5: short stores code + detail');
  day('2027-01-04');p=P({planId:'R4'});reset();await prep(p,'ready');
  ok(!p.prep&&calls.alert.length===1,'G5 block: ready without steps 2-3 is refused');
  day('2026-12-21');

  // a failed cloud save rolls the override log back
  p=P({planId:'F1'});w.plans=[p];reset();confirmAns=true;w.savePlanRecord=async()=>false;
  ok(await w.fwdCommit(p,{confDate:'2026-12-23'})===false&&!p.fwd&&!p.gateLog,'failed save: round and override log are rolled back');
  delete w.savePlanRecord;
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
