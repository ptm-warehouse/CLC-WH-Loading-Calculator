// v3.76 · Phase 1 of the audit roadmap (docs/audit/06_roadmap_setup_plan.md): Poka-Yoke and correctness.
// Part Master gate, Actual >= 0, Buddhist year, payload + height block (Pallet mode), Stack = Y skids in tare / Physical Pallet,
// required Shipment Information, closed plans read-only, Cancel / Re-open reasons + history, DRAFT print, ETD basis, no 45HC, optimistic locking.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sbjs=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const part=(model,o)=>Object.assign({model,description:model,qtyCarton:10,cartonD:40,cartonW:30,cartonH:28,qtyPallet:200,palletD:110,palletW:110,palletH:125,netPC:1.2,netPallet:1.2,grossCarton:13,grossPallet:260},o||{});
const REQ=[['orderType','OEM'],['shipType','40HC'],['destination','D'],['port','P'],['shipBy','Sea']];
function req(d,skip){REQ.forEach(([id,v])=>{if(skip===id)return;const e=d.getElementById(id);e.innerHTML='<option value=""></option><option>'+v+'</option>';e.value=v});if(skip!=='reqDate')d.getElementById('reqDate').value=new Date().getFullYear()+'-12-01'}
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id);
  const alerts=[];w.alert=m=>alerts.push(String(m));w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const last=()=>alerts[alerts.length-1]||'';
  w.parts=[part('A'),part('ZERO',{qtyCarton:0,qtyPallet:0,cartonW:0,cartonD:0,cartonH:0,palletH:0,grossCarton:0,grossPallet:0}),part('TALL',{palletH:1150}),part('NET',{netPC:2,grossPallet:260})];

  // ---- 45HC: none at the site
  ok(![...$('containerType').options].some(o=>o.value==='45HC')&&w.contKeyOf('45HC')===''&&!w.eval('CONT_PROFILES')['45HC'],'45HC removed from the container list and profiles');

  // ---- Part Master gate (Add Model / Paste import)
  ok(w.partIssues(w.partFor('A')).length===0,'complete Part Master: no issue');
  ok(w.partIssues(w.partFor('ZERO')).length>=4&&w.partIssues(w.partFor('TALL')).some(x=>/สูงกว่าตู้/.test(x)),'empty record and Pallet H 1,150 cm are issues');
  w.models=[];w.allocations=[];$('modelSearch').value='ZERO';$('planQty').value='100';w.addModel();
  ok(!w.models.length&&/ZERO ไม่พร้อมคำนวณ/.test(last()),'Add Model refuses a Model whose Part Master cannot be calculated');
  const r=w.importModels('ZERO\t100\nA\t400');
  ok(w.models.length===1&&w.models[0].model==='A'&&r.blocked.length===1&&/ไม่พร้อมคำนวณ/.test($('pasteResult').textContent),'Paste import adds A and lists ZERO as not added');
  ok(w.partWarnings(w.partFor('NET')).some(x=>/Net\/PC × Qty\/Pallet/.test(x)),'Net/PC × Qty/Pallet above Gross/Pallet is a warning (not a block)');

  // ---- Actual >= 0
  w.models=[{model:'A',planQty:400,actualQty:null,packingModel:'A'}];w.generateAllocations();w.renderCalc();
  w.setActual(0,'-50');ok(w.models[0].actualQty===null&&/0 หรือมากกว่า/.test(last()),'Actual WH Qty -50 is refused');
  w.setActual(0,'0');ok(w.models[0].actualQty===0,'Actual 0 is accepted');w.setActual(0,'');

  // ---- dates
  const y=new Date().getFullYear();
  ok(w.dmyParse('21/12/'+(y+543))===y+'-12-21','Buddhist year '+(y+543)+' is read as '+y);
  ok(w.dmyParse('21/12/'+(y+5))===''&&w.dmyParse('21/12/1999')===''&&w.dmyParse('31/02/'+y)==='','years far from today and impossible days are refused');

  // ---- Stack = Y row with 2 pallets = 2 skids
  w.parts.push(part('S',{qtyPallet:100,grossPallet:150}));
  w.models=[{model:'S',planQty:200,actualQty:null,packingModel:'S'}];w.generateAllocations();
  w.allocations=[Object.assign(w.allocations[0],{qtyPallet:200,stack:'Y'})].concat(w.allocations.slice(1).filter(a=>a.shipmentModel!=='S'));w.recalcDerived();w.renderCalc();
  const a0=w.allocations[0];
  ok(w.isDoubled(a0)&&w.physicalPalletCount()===2,'Stack = Y row with 200 pcs (2 × 100) counts as 2 Physical Pallets');
  ok(Math.abs(a0.grossLine-(300+2*w.eval('PALLET_TARE_KG')))<1e-6&&w.makePlanBase().summary.tare===2*w.eval('PALLET_TARE_KG'),'tare 2 × 7 kg on the row and in the summary');

  // ---- payload and height (Pallet mode)
  w.parts.push(part('HEAVY',{grossPallet:1500}));
  w.models=[{model:'HEAVY',planQty:200*20,actualQty:null,packingModel:'HEAVY'}];$('containerType').value='40HC';w.setContainerType();w.generateAllocations();w.renderCalc();
  let fo=w.floorOver();ok(fo.over&&fo.pay&&/payload/.test(fo.msg)&&$('savePlanBtn').disabled,'Gross 30,140 kg > payload 28,600 kg (40HC) blocks the Save');
  w.parts.push(part('HI',{palletH:140}));
  w.models=[{model:'HI',planQty:400,actualQty:null,packingModel:'HI'}];w.generateAllocations();w.allocations=[Object.assign(w.allocations[0],{qtyPallet:400,stack:'Y'})];w.recalcDerived();w.renderCalc();
  fo=w.floorOver();ok(fo.over&&fo.tall===1&&/สูง/.test(fo.msg),'Stack = Y of 2 × 140 cm = 280 cm > 269 cm blocks the Save');

  // ---- required Shipment Information + quantity
  w.models=[{model:'A',planQty:400,actualQty:null,packingModel:'A'}];w.generateAllocations();w.renderCalc();
  $('planId').value='';req(d,'destination');
  ok(/กรอกให้ครบ.*Destination/.test(w.planSaveBlock()),'missing Destination is named');
  req(d);ok(w.planSaveBlock()==='','complete Shipment Information passes');
  $('reqDate').value=(y+3)+'-12-01';ok(/ผิดปกติ|กรอกให้ครบ.*Log Request/.test(w.planSaveBlock()),'request year 3 years ahead is refused (the date box does not accept it)');req(d);
  w.models[0].actualQty=0;w.generateAllocations();ok(/ไม่มีจำนวนชิ้นงาน/.test(w.planSaveBlock()),'nothing to ship (Actual 0) is refused');w.models[0].actualQty=null;w.generateAllocations();
  const nP=w.plans.length;alerts.length=0;$('destination').value='';w.savePlan();ok(w.plans.length===nP&&/กรอกให้ครบ/.test(last()),'Save refused with the missing field');

  // ---- DRAFT print + closed plan read-only
  const p0=w.makePlan();ok(/DRAFT · ยังไม่บันทึก/.test(w.draftMark(w.slipHtml(p0),p0)),'unsaved plan prints with a DRAFT watermark');
  w.plans.push({planId:'C1',requestDate:y+'-12-01',cancel:{reason:'x',at:'t'},models:[],allocations:[],summary:{},slides:[]});
  $('planId').value='C1';w.applyPlanAccess();
  ok(w.planClosed()==='Cancel'&&!w.planEditable()&&/ปิดงานแล้ว \(Cancel\)/.test($('planLockNote').innerHTML),'a Cancel plan is read-only in the calculator, with the reason shown');
  $('planId').value='';w.applyPlanAccess();ok(w.planEditable(),'new plan stays editable');

  // ---- Cancel / Re-open reasons and history
  let saved=null;w.savePlanRecord=async p=>{saved=JSON.parse(JSON.stringify(p));return true};
  w.plans.push({planId:'R1',requestDate:y+'-12-01',etd:y+'-12-02',deliveryTime:'09:00',models:[],allocations:[],summary:{pallets:1},slides:[]});
  w.openBooking('R1');$('bk_slideReason').value='';await w.cancelBooking();ok(!w.plans.find(x=>x.planId==='R1').cancel,'Cancel without a reason is refused');
  $('bk_slideReason').value='ลูกค้าเลื่อน Order';await w.cancelBooking();ok(saved&&saved.cancel&&saved.cancel.reason==='ลูกค้าเลื่อน Order','Cancel with a reason is saved');
  w.openBooking('R1');w.prompt=()=>'';await w.reopenBooking();ok(w.plans.find(x=>x.planId==='R1').cancel,'Re-open without a reason is refused');
  w.prompt=()=>'ลูกค้ายืนยันส่งตามเดิม';await w.reopenBooking();
  ok(!saved.cancel&&saved.cancelLog&&saved.cancelLog.length===1&&saved.cancelLog[0].cancel.reason==='ลูกค้าเลื่อน Order'&&saved.cancelLog[0].reopen.reason==='ลูกค้ายืนยันส่งตามเดิม','Re-open keeps the Cancel and its reason in cancelLog');

  // ---- Management Overview basis "ETD PTM" uses the confirmed ETD
  w.eval("DASH.basis='etd'");ok(w.dashDate({requestDate:y+'-12-01',etd:y+'-12-05'})===y+'-12-05'&&w.dashDate({requestDate:y+'-12-01'})===y+'-12-01','ETD basis: confirmed ETD, else the request date');w.eval("DASH.basis='requestDate'");

  // ---- cloud save: optimistic locking + delivery fields from the database
  {const dom2=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const v=dom2.window,e=v.document;
   const al=[],ups=[];let asked=0,answer=false;v.alert=m=>al.push(String(m));v.confirm=()=>{asked++;return answer};v.toast=()=>{};
   const row={updated_at:'2030-01-01T00:00:00.000Z',updated_by:'other',etd:'2026-12-09',delivery_time:'10:00',payload:{booking:{driver:'DB-driver'},fwd:[{round:1,carrier:'C'}]}};
   const q=t=>{const o={select(){return o},order(){return o},range(){return Promise.resolve({data:[],error:null})},eq(){return o},like(){return Promise.resolve({data:[],error:null})},
     maybeSingle(){return Promise.resolve({data:t==='shipment_plans'?row:{role:'admin'},error:null})},insert(){return Promise.resolve({error:null})},upsert(r){ups.push(r);return Promise.resolve({error:null})},delete(){return o},then(f){return Promise.resolve({data:[],error:null}).then(f)}};return o};
   v.supabase={createClient:()=>({from:q,rpc(){return Promise.resolve({data:[],error:null})},auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange(){},signOut:async()=>{}},channel(){const c={on(){return c},subscribe(){return c}};return c},removeChannel(){}})};
   await new Promise(r=>setTimeout(r,250));v.eval(sbjs);await new Promise(r=>setTimeout(r,150));
   v.parts=[part('A')];v.CLC_STATE.plans=[{planId:'PTM-261201-S-001',requestDate:y+'-12-01',orderType:'OEM',shipBy:'Sea',shipmentType:'40HC',destination:'D',port:'P',models:[{model:'A',planQty:400,actualQty:null,packingModel:'A'}],allocations:[],summary:{},slides:[],booking:{driver:'old'},updatedAt:'2029-12-31T00:00:00.000Z'}];
   v.loadPlan('PTM-261201-S-001');v.generateAllocations();v.renderCalc();req(e);
   await v.savePlan();ok(asked===1&&ups.length===0,'plan saved by someone else after it was opened: ask first, Cancel = nothing written');
   answer=true;await v.savePlan();
   ok(ups.length===1&&ups[0].payload.booking.driver==='DB-driver'&&ups[0].payload.fwd[0].carrier==='C'&&ups[0].etd==='2026-12-09','OK = saved; Booking / Forwarder / ETD come from the database, not the older copy on the screen');}

  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
})();
