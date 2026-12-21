// v3.83 · one Shipment status (5 steps + Cancel) shown in Plan Detail with the history from shipment_events; the database derives the same status.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sbjs=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261221_shipment_status.sql'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const BK={containerNo:'ABCD1234567',sealNo:'S',loadingBy:'L',loadDate:'2026-12-20',loadTime:'08:00',invoiceNo:'I',driver:'D',subTruck:'T'};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const S=w.shipStatus,base={planId:'X',requestDate:'2026-12-01',models:[],allocations:[],summary:{},slides:[]},P=o=>Object.assign({},base,o);
  ok(S(P({}))==='saved','new plan = 1 บันทึกแผนแล้ว');
  ok(S(P({dimApproval:{result:'ok'}}))==='dim_ok'&&S(P({dimApproval:{result:'ng'}}))==='saved','Dimension OK = 2 · NG stays 1');
  ok(S(P({dimApproval:{result:'ok'},fwd:[{round:1,confDate:'2026-12-05',confTime:'09:00'}]}))==='firm','confirmed Forwarder ETD = 3 Schedule ยืนยัน');
  ok(S(P({prep:'ready'}))==='ready'&&S(P({prep:'short'}))==='saved','prep ready = 4 · short is not ready');
  ok(S(P({booking:BK,prep:'ready'}))==='delivered'&&S(P({booking:Object.assign({},BK,{sealNo:''})}))!=='delivered','8 booking fields = 5 ส่งแล้ว (all 8 needed)');
  ok(S(P({cancel:{reason:'x'},booking:BK}))==='cancelled','Cancel wins');
  // the SQL rule lists the same 8 Booking fields and the same order
  ok(w.eval('REQ_BK').every(k=>mig.includes("'"+k+"'"))&&/'cancelled'[\s\S]*'delivered'[\s\S]*'ready'[\s\S]*'firm'[\s\S]*'dim_ok'[\s\S]*'saved'/.test(mig.slice(mig.indexOf('clc_plan_status(p jsonb'))),'database rule: same Booking fields and the same order as shipStatus()');
  ok(/revoke insert, update, delete, truncate on public\.shipment_events from anon, authenticated/.test(mig)&&/security definer/.test(mig)&&!/create policy[^;]*shipment_events[^;]*for (insert|update|delete)/i.test(mig),'shipment_events is append-only (written by triggers only)');
  ok(/disable trigger shipment_plans_updated_at/.test(mig)&&/shipment_plans_zstatus/.test(mig),'backfill keeps updated_at; status trigger runs after the ETD trigger');
  // Plan Detail: timeline + history
  w.plans=[P({planId:'PD1',dimApproval:{result:'ok'}})];w.parts=[];
  w.clcPlanEvents=async()=>[{at:'2026-12-21T01:00:00Z',kind:'baseline',to_status:'saved'},{at:'2026-12-21T02:00:00Z',kind:'status',from_status:'saved',to_status:'dim_ok'},{at:'2026-12-21T03:00:00Z',kind:'cancel',from_status:'dim_ok',to_status:'cancelled',reason:'ลูกค้าเลื่อน'}];
  w.planDetailOpen('PD1');await new Promise(r=>setTimeout(r,50));
  const tl=d.querySelector('#pdHead .shiptl');
  ok(tl&&tl.querySelectorAll('.stp').length===5&&tl.querySelector('.stp.cur').textContent.includes('Dimension')&&tl.querySelectorAll('.stp.done').length===1,'Plan Detail shows the 5 steps, step 2 current');
  const ev=$('pdEvents').textContent;ok(/1 บันทึกแผนแล้ว → 2 Dimension อนุมัติ/.test(ev)&&/Cancel/.test(ev)&&/ลูกค้าเลื่อน/.test(ev),'history lists the changes with the Cancel reason');
  // cloud: status read from the column, never sent in payload
  const dom2=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const v=dom2.window;v.alert=()=>{};const ups=[];let rows=[],evq=null;
  const q=t=>{const o={select(){return o},order(){if(t==='shipment_events')return Promise.resolve({data:[{plan_id:'P1',at:'2026-12-21T01:00:00Z',kind:'created',to_status:'saved',by:'u1'}],error:null});return o},range(){return Promise.resolve({data:t==='shipment_plans'?rows:[],error:null})},eq(c,val){if(t==='shipment_events')evq=val;return o},maybeSingle(){return Promise.resolve({data:{role:'admin'},error:null})},upsert(r){ups.push(r);return Promise.resolve({error:null})},then(f){return Promise.resolve({data:[],error:null}).then(f)}};return o};
  v.supabase={createClient:()=>({from:q,rpc(){return Promise.resolve({data:[{user_id:'u1',email:'a@b.c'}],error:null})},auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange(){},signOut:async()=>{}},channel(){const c={on(){return c},subscribe(){return c}};return c},removeChannel(){}})};
  await new Promise(r=>setTimeout(r,250));v.eval(sbjs);await new Promise(r=>setTimeout(r,200));
  rows=[{plan_id:'P1',status:'firm',models:[],allocations:[],summary:{},payload:{slides:[]},created_at:'c',updated_at:'u'}];await v.refreshData();
  const p1=v.CLC_STATE.plans.find(x=>x.planId==='P1');ok(p1&&p1.status==='firm','status comes from the database column');
  await v.savePlanRecord(p1);ok(ups.length===1&&!('status' in ups[0])&&!('status' in ups[0].payload),'the app never writes status (the database derives it)');
  const ev2=await v.clcPlanEvents('P1');ok(evq==='P1'&&ev2.length===1&&ev2[0].kind==='created','clcPlanEvents reads shipment_events of that plan');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
