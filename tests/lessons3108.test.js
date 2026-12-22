// v3.108 · lessons from hand-arranged plans: a plan saved with hand settings keeps what the program itself would have done (autoRef), the plan as saved
// (manualRef) and what was set by hand (manualMarks). Management Overview lists them against today's program, and lists Part Master rows the warehouse
// packs differently (never edits the Master).
// The case is PTM-261215-X-002 in small: 6,720 pcs of a Model with 2,880 / pallet (24 cartons, 107 cm). The program makes 2,880 + 2,880 + 960 (a one-layer
// remainder of 8 cartons) = 3 pallets; the warehouse put 3,840 (32 cartons, 139.4 cm) on one pallet + 2,880 = 2 pallets, and later made a Packing Model
// with 3,840 / pallet.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sb=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const part=(m,qp,ph)=>({model:m,description:m,qtyCarton:120,cartonW:46,cartonD:29.7,cartonH:31.6,grossCarton:9,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:220,netPC:0.07,palletStack:'N'});
setTimeout(()=>{
  w.eval('MIX_SOLO_H=MIX_MAX_H');   // v3.109 would do what the warehouse did (3,840 on one pallet, tests/solo3109); this file tests the record of a difference
  w.parts=[part('P-1/A',2880,107),part('P-1/A1',3840,139.4),part('Q-9/B',2880,107)];
  d.getElementById('containerType').value='40HC';w.setContainerType();
  w.models=[{model:'P-1/A',planQty:6720,actualQty:null,packingModel:'P-1/A'}];w.allocations=[];w.generateAllocations();
  ok(w.physicalPalletCount()===3,'the program: 2,880 + 2,880 + 960 = 3 pallets ('+w.allocations.map(a=>a.qtyPallet).join(' + ')+')');
  ok(JSON.stringify(w.lessonFields())==='{}','a plan with nothing set by hand keeps no lesson fields');

  // the warehouse: 3,840 on ONE pallet by hand, the program fills the rest
  const p=w.partFor('P-1/A'),m=w.models[0];
  w.allocations=[Object.assign(w.makeAlloc(m,p,1,3840,3840,'N','N',1),{manual:true})];w.generateAllocations();
  ok(w.physicalPalletCount()===2&&w.allocations.some(a=>a.manual&&+a.qtyPallet===3840),'hand plan: 3,840 (Manual) + 2,880 = 2 pallets');
  const before=JSON.stringify(w.allocations),info=w.eval('autoStackInfo');
  const f=w.lessonFields();
  ok(f.manualMarks&&f.manualMarks.rows===1&&f.manualMarks.mixLock===0,'manualMarks: 1 Manual Pallet row');
  ok(f.manualRef&&f.manualRef.pallets===2&&f.manualRef.floor===2&&Math.abs(f.manualRef.maxH-139.4)<0.05,'manualRef = the plan as saved: 2 pallets, 2 positions, tallest 139.4 cm');
  ok(f.autoRef&&f.autoRef.pallets===3&&f.autoRef.calcVersion===w.eval('CLC_CALC_VERSION')&&/^\d{4}-/.test(f.autoRef.at),'autoRef = the program on the same order: 3 pallets, with the calculation version and time');
  ok(JSON.stringify(w.allocations)===before&&w.eval('autoStackInfo')===info,'working out autoRef changes nothing on the screen');
  const saved=Object.assign(w.makePlan(),f);
  ok(saved.autoRef&&saved.manualRef&&saved.manualMarks,'the saved plan carries the three fields (they go to payload: not plan columns)');
  ok(/let p=Object\.assign\(makePlan\(\),lessonFields\(\)\)/.test(w.savePlan.toString())&&/Object\.assign\(p,lessonFields\(\)\)/.test(sb),'both save paths add them (local + Supabase)');

  // the program against the warehouse
  const S=(pal,fl,mx)=>({pallets:pal,floor:fl,stacked:pal-fl,maxH:mx,over:false});
  ok(w.lessonVerdict(f.autoRef,f.manualRef)==='over','139.4 cm is above the 130 cm rule: not counted as a loss of the program');
  ok(w.lessonVerdict(S(2,2,120),S(3,3,120))==='better'&&w.lessonVerdict(S(3,3,120),S(3,3,120))==='same'&&w.lessonVerdict(S(4,3,120),S(3,3,120))==='worse','fewer pallets wins');
  ok(w.lessonVerdict(S(3,2,120),S(3,3,120))==='worse','same pallets: fewer stacked wins (the warehouse did not stack)');
  ok(w.lessonVerdict(Object.assign(S(2,2,120),{over:true}),S(3,3,120))==='worse','a plan that does not fit the container always loses');

  // Management Overview card
  w.eval('plans='+JSON.stringify([Object.assign({planId:'PTM-X-1',etd:'2026-12-29',summary:{containerType:'40HC'}},JSON.parse(JSON.stringify(saved)),{planId:'PTM-X-1'}),
    {planId:'PTM-X-2',etd:'2026-12-29',models:w.models,allocations:JSON.parse(before),summary:{containerType:'40HC'}},
    {planId:'PTM-X-3',etd:'2026-12-29',models:[{model:'Q-9/B',planQty:2880}],allocations:[],summary:{containerType:'40HC'}}]));
  w.renderLessons();
  const rows=[...d.querySelectorAll('#lessonTable tbody tr')].map(r=>[...r.children].map(c=>c.textContent));
  ok(rows.length===2&&rows.every(r=>/PTM-X-[12]/.test(r[0])),'the card lists the 2 plans with hand settings (not the plain one)');
  const r1=rows.find(r=>/PTM-X-1/.test(r[0]));
  ok(r1&&/3,840 pcs บน Pallet เดียว \(Master 2,880\) สูง 139.4 cm/.test(r1[1]),'what the warehouse did, in words: '+(r1&&r1[1]));
  ok(r1&&/^3 Pallet/.test(r1[3])&&/^2 Pallet/.test(r1[2]),'program at save time 3 pallets · warehouse 2 pallets');
  ok(/บันทึกก่อน v3\.108/.test(rows.find(r=>/PTM-X-2/.test(r[0]))[3]),'a plan saved before v3.108 says so');
  w.lessonCheckToday();
  const after=[...d.querySelectorAll('#lessonTable tbody tr')].map(r=>[...r.children].map(c=>c.textContent));
  ok(after.every(r=>/^3 Pallet/.test(r[4])&&/เกินกฎ 130 cm/.test(r[5])),'▶ เทียบกับโปรแกรมวันนี้: today 3 pallets, the hand plan is above the rule');
  ok(/แผนที่คลังจัดเอง 2 · เรียนแล้ว 0 · ยังแพ้คลัง 0 · คลังเกินกฎ 2/.test(d.getElementById('lessonSum').textContent),'summary line: '+d.getElementById('lessonSum').textContent);
  const ph=[...d.querySelectorAll('#lessonParts tbody tr')].map(r=>[...r.children].map(c=>c.textContent));
  ok(ph.length===1&&ph[0][0]==='P-1/A'&&/2,880 pcs · 24 ลัง · สูง 107 cm/.test(ph[0][1])&&/3,840 pcs · 32 ลัง · สูง 139.4 cm/.test(ph[0][2])&&ph[0][4]==='P-1/A1','Part Master hint: P-1/A packed 3,840 / 32 cartons by hand, P-1/A1 already holds 3,840 ('+(ph[0]||[]).join(' | ')+')');
  ok(w.parts.find(x=>x.model==='P-1/A').qtyPallet===2880,'the Part Master is not changed');
  ok(errs.length===0,'no script errors'+(errs.length?': '+errs[0]:''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
},250);
