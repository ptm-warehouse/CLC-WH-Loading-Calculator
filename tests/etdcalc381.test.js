// v3.81 · calcVersion stamped in every saved plan + note for plans of an older calculator; payload keeps only what has no column of its own
// (etd / delivery_time are written by the database trigger of 20261221_plan_etd_sync.sql).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sbjs=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const pkg=JSON.parse(fs.readFileSync(path.join(__dirname,'..','package.json'),'utf8')),sw=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261221_plan_etd_sync.sql'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const part=(model,o)=>Object.assign({model,description:model,qtyCarton:10,cartonD:40,cartonW:30,cartonH:28,qtyPallet:200,palletD:110,palletW:110,palletH:125,netPC:1.2,netPallet:1.2,grossCarton:13,grossPallet:260},o||{});
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const V=w.eval('CLC_CALC_VERSION');
  const sv=x=>x.split('.').map(Number),le=(a,b)=>{a=sv(a);b=sv(b);for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]<b[i]}return true};
  ok(/^\d+\.\d+\.\d+$/.test(V)&&le(V,pkg.version)&&sw.includes("const VERSION = '"+pkg.version+"'"),'CLC_CALC_VERSION '+V+' ≤ app '+pkg.version+' (= sw.js) · it changes only when the calculation changes');
  w.parts=[part('A')];w.models=[{model:'A',planQty:400,actualQty:null,packingModel:'A'}];w.generateAllocations();w.renderCalc();
  ok(w.makePlanBase().calcVersion===V,'every plan built for saving carries calcVersion');
  w.plans.push({planId:'OLD1',requestDate:'2026-12-01',models:[{model:'A',planQty:400,actualQty:null,packingModel:'A'}],allocations:[],summary:{},slides:[]});
  w.loadPlan('OLD1');ok($('calcVerNote').style.display===''&&/ก่อน 3\.81/.test($('calcVerNote').textContent),'a plan without calcVersion shows the note');
  w.recalculateAll();ok($('calcVerNote').style.display==='none','↻ Recalculate from Master hides the note');
  w.plans.push({planId:'NEW1',calcVersion:V,requestDate:'2026-12-01',models:[],allocations:[],summary:{},slides:[]});w.loadPlan('NEW1');ok($('calcVerNote').style.display==='none','a plan of the current version: no note');
  w.plans.push({planId:'OLD2',calcVersion:'3.80.0',requestDate:'2026-12-01',models:[],allocations:[],summary:{},slides:[]});w.loadPlan('OLD2');ok(/3\.80\.0/.test($('calcVerNote').textContent),'older version is named');
  w.newPlan();ok($('calcVerNote').style.display==='none','New plan: no note');
  // payload without the column data
  const dom2=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const v=dom2.window;v.alert=()=>{};
  const ups=[];let rows=[];
  const q=t=>{const o={select(){return o},order(){return o},range(){return Promise.resolve({data:t==='shipment_plans'?rows:[],error:null})},eq(){return o},maybeSingle(){return Promise.resolve({data:{role:'admin'},error:null})},upsert(r){ups.push(r);return Promise.resolve({error:null})},then(f){return Promise.resolve({data:[],error:null}).then(f)}};return o};
  v.supabase={createClient:()=>({from:q,rpc(){return Promise.resolve({data:[],error:null})},auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange(){},signOut:async()=>{}},channel(){const c={on(){return c},subscribe(){return c}};return c},removeChannel(){}})};
  await new Promise(r=>setTimeout(r,250));v.eval(sbjs);await new Promise(r=>setTimeout(r,200));
  const p={planId:'P1',requestDate:'2026-12-01',orderType:'OEM',shipBy:'Sea',shipmentType:'40HC',destination:'D',port:'P',remark:'r',models:[{model:'A'}],allocations:[{x:1}],summary:{pallets:1},booking:{driver:'x'},fwd:[{round:1,confDate:'2026-12-05',confTime:'09:00'}],calcVersion:V};
  await v.savePlanRecord(p);const row=ups[0]||{payload:{}};
  ok(row.models&&row.models.length===1&&!('models' in row.payload)&&!('allocations' in row.payload)&&!('summary' in row.payload)&&!('planId' in row.payload)&&row.payload.booking.driver==='x'&&row.payload.fwd.length===1&&row.payload.calcVersion===V,'payload keeps Booking / Forwarder / calcVersion only (no models / allocations / summary / columns)');
  rows=[Object.assign({},row,{created_at:'c',updated_at:'u'})];await v.refreshData();const back=v.CLC_STATE.plans.find(x=>x.planId==='P1')||{};
  ok((back.models||[]).length===1&&(back.allocations||[]).length===1&&back.summary&&back.summary.pallets===1&&back.booking&&back.booking.driver==='x'&&back.destination==='D'&&back.calcVersion===V,'loading puts columns and payload back together');
  // migration = the app rule: first Forwarder round, ignored when slid before it
  ok(/payload -> 'fwd' -> 0/.test(mig)&&/'confDate'/.test(mig)&&/'confTime'/.test(mig)&&/slides/.test(mig)&&/before insert or update/.test(mig)&&/disable trigger shipment_plans_updated_at/.test(mig),'migration writes etd from fwd[0] with the Slide rule, on every save, without touching updated_at');
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
