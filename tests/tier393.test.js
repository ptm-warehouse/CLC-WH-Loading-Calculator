// v3.93 · ซ้อน Pallet เกิน 2 ชั้น (roadmap 2.2, Stefan 22/12/2026): no per-pallet limit, only the container ceiling, the heavier pallet below,
// no top-load weight limit yet; mostly 2 tiers, so a 3rd tier is used only when pairs still leave the floor over capacity.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const part=(model,h,gp)=>({model,description:model,qtyCarton:5,cartonD:55,cartonW:36,cartonH:Math.round((h-13)/3),qtyPallet:10,palletD:110,palletW:110,palletH:h,netPC:1,grossCarton:gp/2,grossPallet:gp,netPallet:1,palletStack:'N'});
  const run=(ps,ms,type)=>{w.parts=ps;w.models=ms;w.allocations=[];w.manualStack=[];w.manualLayout=[];$('containerType').value=type||'40HC';w.setContainerType();$('autoStackY').checked=false;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();return w.planStacking()};
  const chainOk=st=>st.positions.every(c=>c.reduce((t,x)=>t+x.h,0)<=st.H+1e-6&&c.every((x,i)=>!i||x.gross<=c[i-1].gross+1e-9));
  // 1) 30 pallets of 85 cm in a 40HC (20 positions): pairs are enough -> 2 tiers only (as before)
  let st=run([part('LOW',85,200)],[{model:'LOW',planQty:300,actualQty:null,packingModel:'LOW'}]);
  ok(st.physical===30&&st.floorUsed<=20&&st.tiers===2,'30 pallets, 20 positions: 2 tiers are enough, no 3rd tier ('+st.floorUsed+' positions, '+st.tiers+' tiers)');
  ok(/ซ้อน Pallet 2 ชั้น \d+ คู่/.test($('floorStatus').textContent),'floor status keeps the 2-tier wording');
  // 2) 50 pallets of 85 cm: 25 pairs still leave 25 positions -> 5 pairs are moved up onto 10 others (3 x 85 = 255 <= 269 cm): the fewest 3-tier stacks
  st=run([part('LOW',85,200)],[{model:'LOW',planQty:500,actualQty:null,packingModel:'LOW'}]);
  const three=st.positions.filter(c=>c.length===3);
  ok(st.physical===50&&st.floorUsed===20&&!w.floorOver().over&&three.length===10&&st.tiers===3,'50 pallets fit 20 positions: 10 stacks of 2 and 10 stacks of 3, the fewest possible ('+st.positions.map(c=>c.length).join('')+')');
  ok(chainOk(st),'every stack stays under the 269 cm ceiling and the heavier pallet is below');
  ok(/ซ้อน Pallet \d+ กอง \(สูงสุด 3 ชั้น\)/.test($('floorStatus').textContent),'floor status: "ซ้อน Pallet N กอง (สูงสุด 3 ชั้น)"');
  ok(/▲ ชั้น 3/.test($('allocations').innerHTML+d.body.innerHTML),'stack table shows the pallet on tier 3');
  const c3=three[0],tag=w.chainTag(c3);ok(/^Stack \d+-\d+-\d+$/.test(tag)&&w.chainAdjacent(c3),'a 3-tier stack has one tag with consecutive Pallet No. ('+tag+')');
  const sc3=w.sceneOfPlan().sc;ok(sc3.placed.filter(ps=>ps.length===3).length===10,'3D scene places the 3-tier stacks');
  const pl=w.makePlan?w.makePlan():null;const sd=pl&&w.slipStackData(pl);
  ok(!!sd&&[...sd.by.values()].some(v=>v.role==='▲3')&&sd.pos.some(p=>p.up&&p.up.length===2),'Slip data: ▼ bottom, ▲2 / ▲3 above');
  // 3) the ceiling: 125 cm pallets cannot take a 3rd tier (375 > 269), the floor stays over and Save is blocked as before
  st=run([part('TALL',125,200)],[{model:'TALL',planQty:500,actualQty:null,packingModel:'TALL'}]);
  ok(st.tiers===2&&st.floorUsed===25&&w.floorOver().over,'125 cm pallets: no 3rd tier over the ceiling (25 positions, still over)');
  // 4) heavier below: a light pallet goes on top of a heavier stack, never the other way
  st=run([part('HVY',80,300),part('LIT',80,100)],[{model:'HVY',planQty:300,actualQty:null,packingModel:'HVY'},{model:'LIT',planQty:200,actualQty:null,packingModel:'LIT'}]);
  ok(st.floorUsed===20&&st.tiers===3&&chainOk(st),'mixed weights (30 × 300 kg, 20 × 100 kg): fits 20 positions, never a heavier pallet on a lighter one every stack is heaviest at the bottom ('+st.positions.filter(c=>c.length>2).map(c=>c.map(x=>Math.round(x.gross)).join('>')).slice(0,3).join(' ')+')');
  // 5) Stefan 22/12: pallets always stand left and right in pairs (no row with one position), to reduce accidents
  const shape=st=>st.positions.map(c=>c.length).join('');
  st=run([part('LOW',85,200)],[{model:'LOW',planQty:190,actualQty:null,packingModel:'LOW'}]);
  ok(st.physical===19&&st.floorUsed===18&&st.positions.filter(c=>c.length===2).length===1,'19 pallets on 20 positions: one pallet is stacked so every row has a left and a right ('+shape(st)+')');
  st=run([part('LOW',85,200)],[{model:'LOW',planQty:200,actualQty:null,packingModel:'LOW'}]);
  ok(st.floorUsed===20&&st.pairs.length===0,'20 pallets: nothing stacked (already even)');
  st=run([part('LOW',85,200)],[{model:'LOW',planQty:430,actualQty:null,packingModel:'LOW'}]);
  ok(st.floorUsed<=20&&st.floorUsed%2===0&&chainOk(st),'43 pallets: an even number of positions under the ceiling ('+shape(st)+')');
  st=run([part('TALL',125,200)],[{model:'TALL',planQty:190,actualQty:null,packingModel:'TALL'}],'20FT');
  ok(st.floorUsed%2===0||st.pairs.length===0,'20FT, 19 pallets of 125 cm (239 cm ceiling): no pallet can go up, the lone position stays ('+shape(st)+')');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
