// v3.74 · Order of 17 Dec 2026 (11 Models, 40HC): the warehouse loads it on 20 positions (Excel "1.FG1 Packing request sheet of DEC-26", sheet 21), CLC said 21.
// Two causes: 1) AVH-0149ZS95 (72.7 x 48.4 x 33.7): 3 cartons side by side = 121 cm = 11 cm over the pallet; with the 6 cm rule they need 2 layers, the pallet goes above
// 130 cm and one more pallet is needed. 2) the stacking greedy paired AVH-SZ600ZS with SDV-7098ZS and left two Mix Pallets without a bottom.
// Fix: overflow step 4 = ONE layer may overhang up to 12 cm (only while the container overflows, standing on full layers, never a bottom pallet, shown as "ตรวจหน้างาน");
// the pairing is planned again, most constrained pallet first, when the greedy falls short.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
// Part Master rows of production (read-only copy, 17 Dec 2026)
const R=[
['AVH-0059ZS/XNES',3,68.8,40.2,27.6,7.3,48,122.4,116.80,2.4333,2.4333],['AVH-0149ZS95/XNJP',2,72.7,48.4,33.7,7.7,24,113.1,92.4,1.87,3.85],
['AVH-0529ZS02/XNES',3,64,44.6,27.6,7.4,48,122.4,118.40,2.4667,2.4667],['AVH-0529ZS03/XNCS',3,64,44.6,27.6,7.4,48,122.4,118.40,2.4667,2.4667],
['AVH-SZ600ZS/XNJP',1,27.2,21.8,18,2.1,120,112,252.00,2.1,2.1],['NVF-0029ZS05/XNAU',3,64,44.6,27.6,7.2,48,122.4,115.20,2.4,2.4],
['NVF-0059ZS03/XNJP',3,68.8,40.2,27.6,7.2,48,122.4,115.20,2.4,2.4],['NVF-0239ZS09/XNJP',4,57.2,48.1,26.9,7.9,64,119.6,189.6,1.72,1.97],
['SDV-0019ZSS1/XNRB',2,33.4,26.3,29.8,3,48,129.2,72,0.46,1.5],['SDV-7008ZS/XNRB',12,52,48,27.5,13.1,192,122,209.60,1.0917,1.0917],
['SDV-7098ZS/XNRB',12,52,48,27.5,13.1,192,122,209.60,1.0917,1.0917]];
const parts=R.map(r=>({model:r[0],description:'',qtyCarton:r[1],cartonW:r[2],cartonD:r[3],cartonH:r[4],grossCarton:r[5],qtyPallet:r[6],palletW:110,palletD:110,palletH:r[7],grossPallet:r[8],netPC:r[9],netPallet:r[10]}));
const Q=[['AVH-0529ZS02/XNES',165],['AVH-0529ZS03/XNCS',600],['NVF-0029ZS05/XNAU',90],['NVF-0059ZS03/XNJP',258],['AVH-0059ZS/XNES',60],['SDV-0019ZSS1/XNRB',192],
  ['AVH-0149ZS95/XNJP',6],['AVH-SZ600ZS/XNJP',120],['SDV-7008ZS/XNRB',144],['SDV-7098ZS/XNRB',216],['NVF-0239ZS09/XNJP',544,512]];
const models=Q.map(q=>({model:q[0],planQty:q[1],actualQty:q[2]||null,packingModel:q[0]}));
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id),E=w.eval;
  const run=(ps,ms,cont)=>{w.parts=JSON.parse(JSON.stringify(ps));w.models=JSON.parse(JSON.stringify(ms));w.allocations=[];w.manualStack=[];w.manualLayout=[];
    $('containerType').value=cont||'40HC';w.setContainerType();$('autoStackY').checked=true;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();return w.planStacking()};
  const st=run(parts,models);
  const qty={};w.allocations.forEach(a=>{qty[a.shipmentModel]=(qty[a.shipmentModel]||0)+(+a.qtyPallet||0)});
  ok(st.floorUsed===20&&st.cap===20,'17 Dec order fits the 40HC: 20 / 20 positions like the warehouse (v3.73: 21)');
  ok(models.every(m=>qty[m.model]===(m.actualQty||m.planQty)),'every Model complete (NVF-0239ZS09 = Actual WH 512)');
  ok(st.pls.reduce((t,p)=>t+(p.units?2:1),0)===40,'40 physical pallets, the same number as the warehouse');
  ok(st.pls.every(p=>p.units||p.h<=130+1e-6),'no pallet above 130 cm');
  ok(st.pairs.every(p=>p.bottom.h+p.top.h<=st.H+1e-6&&p.top.gross<=p.bottom.gross+1e-6&&p.bottom.canBottom),'every stacked pair within the container height, lighter pallet on top, flat bottom');
  const L=w.calculateMixPalletLayouts(),wide=L.filter(g=>g.wideOver>0);
  ok(wide.length===1&&wide[0].wideOver>6&&wide[0].wideOver<=12,'one Mix Pallet uses the wider overhang ('+wide.map(g=>g.group+' '+g.wideOver+' cm').join(', ')+')');
  const g=wide[0],wl=g?g.stack.findIndex(x=>Math.max(x.layer.overX||0,x.layer.overY||0)>6):-1;
  ok(g&&g.stack.filter(x=>Math.max(x.layer.overX||0,x.layer.overY||0)>6).length===1&&g.stack[wl].layer.byModel.every(b=>/0149ZS95/.test(b.model))&&g.stack[wl].layer.cartons===3,'only the AVH-0149ZS95 layer (3 cartons side by side) goes beyond 6 cm');
  ok(g&&g.stack.slice(0,wl).every(x=>!x.partial)&&wl>0,'the overhanging layer stands on FULL layers (the half-empty layer goes on top of it)');
  ok(g&&!st.pairs.some(p=>p.bottom.key==='mix:'+g.group.toLowerCase()),'that pallet is never the bottom of a stack');
  ok(/ยื่นเกิน Pallet ≤ 12 cm/.test($('floorStatus').textContent)&&/ตรวจหน้างาน/.test($('floorStatus').textContent),'the floor banner says the overhang was allowed because the container overflows');
  ok([...d.querySelectorAll('.mix-group-card')].some(c=>/ยื่นเกิน Pallet 11\.1 cm/.test(c.textContent)&&/ตรวจหน้างาน/.test(c.textContent)),'the Mix card marks it: "1 ชั้นยื่นเกิน Pallet 11.1 cm · ตรวจหน้างาน"');
  const plan=JSON.parse(JSON.stringify(w.makePlan()));
  ok(plan.allocations.some(a=>a.mixOver===12&&a.mixOverCm===11.1)&&plan.allocations.filter(a=>a.mixOver).every(a=>a.mixGroup&&a.mixGroup.toLowerCase()===g.group.toLowerCase()),'the plan keeps the permission only on the rows of that Mix Pallet (saved with the plan)');
  const slip=w.slipHtml(plan);ok(/ยื่น 11\.1 cm/.test(slip),'Slip Remark: "ยื่น 11.1 cm"');
  // the saved plan, drawn again (documents): the same pallet
  const again=E('withPlanCtx')(plan,()=>w.calculateMixPalletLayouts().filter(x=>x.wideOver>0).map(x=>x.group+':'+Math.round(x.totalHeight*10)/10));
  ok(again.length===1&&again[0]===g.group+':'+Math.round(g.totalHeight*10)/10,'a saved plan is drawn with the same overhanging pallet ('+again.join(',')+')');
  // no overflow -> the 6 cm rule, as before: AVH-0149ZS95 6 pcs alone in a 20 ft = 2 layers
  const st2=run(parts,[{model:'AVH-0149ZS95/XNJP',planQty:6,actualQty:null,packingModel:'AVH-0149ZS95/XNJP'},{model:'AVH-0059ZS/XNES',planQty:12,actualQty:null,packingModel:'AVH-0059ZS/XNES'}],'20FT');
  const L2=w.calculateMixPalletLayouts();
  ok(st2.floorUsed<=st2.cap&&L2.every(x=>!x.wideOver)&&w.allocations.every(a=>!a.mixOver)&&L2.some(x=>x.stack.filter(y=>y.layer.byModel.some(b=>/0149ZS95/.test(b.model))).length===2),'container not full: still 6 cm (AVH-0149ZS95 on 2 layers), no overhang permission');
  // the pairing alone (6 cm, no overhang): a full SZ600 and a full SDV-7098 must not take each other when two Mix Pallets then have no bottom
  ok(typeof E('wideOverhangOnOverflow')==='function','overflow step 4 exists');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
})();
