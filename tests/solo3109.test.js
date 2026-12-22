// v3.109 · a plan with NOTHING stacked may have pallets up to MIX_SOLO_H (150 cm, user 22/12/2026) instead of 130 cm. Learnt from the warehouse's own plans:
// PTM-261215-X-002 put the last layer of a Model on top of its full pallet (3,840 pcs, 139.4 cm) so 20 single pallets filled the 40HC instead of 21 pallets
// with 3 stacked. Kept only when it saves a pallet and the plan then fits the floor with nothing stacked; otherwise the 130 cm rule and stacking as before.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261222_rule_solo_h.sql'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
// CD-1767-like carton: 46 x 29.7 x 31.6 cm, 120 pcs, 24 cartons = 3 layers of 8 on a full pallet (107 cm)
const part=(m,o)=>Object.assign({model:m,description:m,qtyCarton:120,cartonW:46,cartonD:29.7,cartonH:31.6,grossCarton:9,qtyPallet:2880,palletW:110,palletD:110,palletH:107,grossPallet:220,netPC:0.07,palletStack:'N'},o||{});
const FILL=part('F-1/A',{qtyCarton:10,cartonW:50,cartonD:40,cartonH:30,qtyPallet:100,palletH:103});
function run(list,cont){
  w.parts=[part('P-1/A'),part('B-2/A'),part('C-3/A'),FILL];
  $('containerType').value=cont||'40HC';w.eval('manualStack=[];manualLayout=[];autoStackInfo=null');$('stackPallet').checked=true;$('autoStackY').checked=true;w.setContainerType();
  w.models=list.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
  const st=w.planStacking();return {st,pallets:w.physicalPalletCount(),stackY:w.allocations.filter(a=>w.isDoubled(a)).length,top:w.allocations.find(a=>+a.soloTop>0)};
}
setTimeout(()=>{
  ok(w.eval('MIX_SOLO_H')===150&&w.eval('RULE_CODE.MIX_SOLO_H')===150&&/'MIX_SOLO_H', 150, 'cm'/.test(mig),'MIX_SOLO_H = 150 cm in the code and in the rule_params migration (same value: no plan changes when the table is read)');

  // 1) PTM-261215-X-002 in small: 18 filler pallets + 6,720 pcs = 2,880 + 2,880 + 960 (one layer) = 21 pallets for 20 positions
  let r=run([['F-1/A',1800],['P-1/A',6720]]);
  ok(r.pallets===20&&r.st.floorUsed===20&&r.st.pairs.length===0&&r.stackY===0,'21 pallets -> 20 single pallets, 20 / 20 positions, nothing stacked (pallets '+r.pallets+', floor '+r.st.floorUsed+', pairs '+r.st.pairs.length+', Stack ×2 '+r.stackY+')');
  ok(r.top&&r.top.shipmentModel==='P-1/A'&&+r.top.qtyPallet===3840&&+r.top.soloTop===960&&Math.abs(r.top.palletH-139.4)<0.05,'the last layer (960 pcs, 8 cartons) sits on its own full pallet: 3,840 pcs, 139.4 cm — what the warehouse did');
  ok(w.allocations.filter(a=>a.shipmentModel==='P-1/A').reduce((t,a)=>t+ +a.qtyPallet,0)===6720,'P-1/A still ships 6,720 pcs');
  ok(Math.abs(r.top.grossKgPallet-220/2880*3840)<1e-6,'weight follows the quantity on the pallet (220 kg × 3,840 / 2,880)');
  ok(/ไม่ต้องซ้อน → Pallet สูงได้ถึง 150 cm/.test(($('soloNote')||{}).textContent||'')&&/P-1\/A \+960 pcs สูง 139.4 cm/.test($('soloNote').textContent),'the floor status says what was done: '+(($('soloNote')||{}).textContent||'').slice(0,120));
  ok(w.soloOk()===true,'soloOk: no stacking, 20 pallets for 20 positions');

  // 2) the rule at 130 cm (rule_params) = the old behaviour: 21 pallets, stacking planned
  w.applyRuleParams([{key:'MIX_SOLO_H',value:130}]);
  r=run([['F-1/A',1800],['P-1/A',6720]]);
  ok(!r.top&&r.pallets>20&&(r.st.pairs.length>0||r.stackY>0)&&r.st.floorUsed<=20,'MIX_SOLO_H = 130 -> no top-up: '+r.pallets+' pallets with stacking ('+r.st.floorUsed+' positions)');
  w.applyRuleParams([]);
  w.applyRuleParams([{key:'MIX_SOLO_H',value:120}]);ok(w.eval('MIX_SOLO_H')===150&&w.eval('CLC_RULES.ignored').some(x=>/MIX_SOLO_H=120 < MIX_MAX_H/.test(x)),'a MIX_SOLO_H below MIX_MAX_H is ignored');w.applyRuleParams([]);

  // 3) still too many pallets after the top-up -> nothing changes, the 130 cm rule and stacking as before
  r=run([['F-1/A',1900],['P-1/A',6720]]);
  ok(!r.top&&!w.allocations.some(a=>a.soloFree)&&r.st.floorUsed<=20,'22 pallets: a top-up would still leave 21 > 20 -> undone, stacked as before ('+r.pallets+' pallets, '+r.st.floorUsed+' positions)');
  ok(w.calculateMixPalletLayouts().every(g=>g.totalHeight<=130+1e-6),'…and every Mix stays within 130 cm');

  // 4) two remainders that make ONE pallet of 139.4 cm (4 layers): 2 pallets at 130 cm, 1 pallet at 150 cm when nothing is stacked
  r=run([['F-1/A',1000],['B-2/A',5040],['C-3/A',960]]);
  const lay=w.calculateMixPalletLayouts(),big=lay.find(g=>g.totalHeight>130);
  ok(r.pallets===12&&r.st.pairs.length===0&&big&&big.soloFree&&Math.abs(big.totalHeight-139.4)<0.05&&big.inRange,'B-2 18 cartons + C-3 8 cartons: one Mix of 139.4 cm (soloFree, shown in range) -> 12 pallets instead of 13, nothing stacked');
  w.recalcDerived();ok(w.physicalPalletCount()===12&&w.calculateMixPalletLayouts().some(g=>g.soloFree&&g.totalHeight>130),'an edit (recalculation) keeps it: the plan still has nothing stacked');
  $('containerType').value='20FT';w.setContainerType();w.recalcDerived();
  ok(w.calculateMixPalletLayouts().every(g=>g.totalHeight<=130+1e-6)&&!w.allocations.some(a=>a.soloFree),'20FT (10 positions for 12 pallets): stacking needed -> the Mix is split back to 130 cm');

  // 4b) the same merge giving an ODD number of pallets is not kept: the left / right rule (v3.93) would stack one pallet, and a plan with stacking keeps 130 cm
  r=run([['F-1/A',1100],['B-2/A',5040],['C-3/A',960]]);
  ok(!w.allocations.some(a=>a.soloFree)&&w.calculateMixPalletLayouts().every(g=>g.totalHeight<=130+1e-6)&&r.pallets===14,'11 filler + 3 = 14 pallets: merging would give 13 (odd -> one pallet stacked) -> kept at 14 pallets, every Mix within 130 cm');
  // 5) hand-set rows are never used for a top-up
  w.parts=[part('P-1/A'),FILL];$('containerType').value='40HC';w.setContainerType();
  w.models=[{model:'F-1/A',planQty:1800,actualQty:null,packingModel:'F-1/A'},{model:'P-1/A',planQty:6720,actualQty:null,packingModel:'P-1/A'}];
  w.allocations=[Object.assign(w.makeAlloc(w.models[1],w.partFor('P-1/A'),1,2880,2880,'N','N',1),{manual:true}),Object.assign(w.makeAlloc(w.models[1],w.partFor('P-1/A'),2,2880,2880,'N','N',1),{manual:true})];
  w.generateAllocations();ok(w.allocations.filter(a=>a.manual).every(a=>+a.qtyPallet===2880&&!a.soloTop),'Manual full pallets keep their 2,880 pcs');

  // 6) lessons (v3.108): a hand plan with nothing stacked is now judged against 150 cm
  ok(w.lessonHandLimit({stacked:0})===150&&w.lessonHandLimit({stacked:2})===130,'hand plan limit: 150 cm when nothing stacked, 130 cm with stacking');
  ok(w.lessonVerdict({pallets:20,floor:20,stacked:0,maxH:139.4,over:false},{pallets:20,floor:20,stacked:0,maxH:139.4,over:false})==='same'&&w.lessonVerdict({pallets:11,floor:10,stacked:1,maxH:118,over:false},{pallets:10,floor:10,stacked:0,maxH:158,over:false})==='over','PTM-261215-X-002 now counts (same), PTM-261224-S-001 at 158 cm is still above the rule');
  ok(errs.length===0,'no script errors'+(errs.length?': '+errs[0]:''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
},250);
