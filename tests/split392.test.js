// v3.92 · แยกส่วนเกินไปตู้ใหม่ (roadmap 2.9): the user ticks the Models and quantities to move; they leave this plan and open as a new plan.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.toast=()=>{};let conf=true;w.confirm=()=>conf;await new Promise(r=>setTimeout(r,250));
  const part=(model)=>({model,description:model,qtyCarton:10,cartonD:40,cartonW:30,cartonH:28,cartonCBM:0.0336,qtyPallet:100,palletD:110,palletW:110,palletH:125,palletCBM:1.5125,netPC:1.2,grossCarton:13,grossPallet:130,netPallet:1.2});
  w.parts=[part('SPA'),part('SPB'),part('SPC')];
  w.models=[{model:'SPA',planQty:600,actualQty:null,packingModel:'SPA'},{model:'SPB',planQty:500,actualQty:null,packingModel:'SPB'},{model:'SPC',planQty:400,actualQty:null,packingModel:'SPC'}];
  $('containerType').value='20FT';w.setContainerType();$('reqDate').value='2026-12-24';$('shipRemark').value='R1';w.generateAllocations();w.renderCalc();
  const fo=w.floorOver();ok(fo.over&&fo.cap===10,'15 pallets on a 20FT floor of 10: over ('+fo.used+' / '+fo.cap+')');
  ok(!!$('splitBtn')&&/แยกส่วนเกินไปตู้ใหม่/.test($('splitBtn').textContent),'over capacity: "✂ แยกส่วนเกินไปตู้ใหม่" button under the floor status');
  w.splitOpen();ok($('splitModal').classList.contains('open')&&d.querySelectorAll('#splitBody tr.splitrow').length===3&&$('splitGo').disabled,'dialog lists the 3 Models; nothing ticked = button off');
  $('spOn2').checked=true;w.splitTick(2);ok($('spQty2').value==='400'&&!$('splitGo').disabled,'ticking a Model fills its whole quantity (400)');
  $('spOn1').checked=true;w.splitTick(1);$('spQty1').value='600';w.splitCheck();ok($('splitGo').disabled&&/จำนวนไม่ถูกต้อง/.test($('splitMsg').textContent),'more than the plan quantity (600 > 500) is refused');
  $('spQty1').value='100';w.splitCheck();ok(!$('splitGo').disabled&&/2 Model/.test($('splitGo').textContent)&&/500 pcs/.test($('splitMsg').textContent),'2 Models, 500 pcs to move');
  w.splitApply();
  const q=()=>w.models.map(m=>m.model+':'+m.planQty).join();
  ok(q()==='SPA:600,SPB:400'&&!w.floorOver().over&&w.floorOver().used===10,'this plan keeps SPA 600 + SPB 400 = 10 pallets, fits the floor ('+q()+')');
  ok(!$('splitModal').classList.contains('open')&&/แยกไว้รอเปิดตู้ใหม่ 2 Model/.test($('floorStatus').textContent)&&!$('splitBtn'),'floor status shows the 2 Models waiting for the new container');
  w.splitUndo();ok(q()==='SPA:600,SPB:500,SPC:400'&&w.floorOver().over&&!!$('splitBtn'),'ยกเลิกการแยก puts everything back');
  w.splitOpen();$('spOn2').checked=true;w.splitTick(2);$('spOn1').checked=true;w.splitTick(1);$('spQty1').value='100';w.splitCheck();w.splitApply();
  conf=false;w.splitOpenCarry();ok(q()==='SPA:600,SPB:400','"Cancel" on the save reminder keeps this plan');
  conf=true;w.splitOpenCarry();
  ok(q()==='SPB:100,SPC:400'&&$('containerType').value==='20FT'&&$('reqDate').value==='2026-12-24'&&/R1 · แยกจาก/.test($('shipRemark').value)&&!w.floorOver().over,'new plan: the moved Models (SPB 100, SPC 400), same container type / Request Date, remark "แยกจาก …"');
  ok(!/แยกไว้รอเปิดตู้ใหม่/.test($('floorStatus').textContent),'the waiting note is gone once the new plan is open');
  // moving everything is refused
  w.models=[{model:'SPA',planQty:100,actualQty:null,packingModel:'SPA'}];w.generateAllocations();w.renderCalc();w.splitOpen();$('spOn0').checked=true;w.splitTick(0);
  ok($('splitGo').disabled&&/ย้ายทุก Model/.test($('splitMsg').textContent),'moving every Model in full is refused (the plan would be empty)');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
