// Phase 3 · 3.5 · property test: 60 seeded random orders (made-up Part Master, no customer data) go through the whole calculation, and the rules that
// must ALWAYS hold are checked on every one: quantities complete, stacks under the ceiling, the heavier pallet below, flat tops under a load,
// wood pallet counted per pallet (13 cm / 7 kg), Net <= Gross, the same input gives the same result, and recalculating changes nothing.
// A failure prints the seed and the order, so it can be replayed.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const SEED=+(process.env.CLC_PROP_SEED||394),N=+(process.env.CLC_PROP_N||60);
let fail=0;const bad=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const rnd=s=>()=>{s=(s*1664525+1013904223)%4294967296;return s/4294967296};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  const r=rnd(SEED),ri=(a,b)=>a+Math.floor(r()*(b-a+1)),pick=a=>a[Math.floor(r()*a.length)];
  // a made-up Part Master: cartons stacked in whole layers on a 110 x 110 pallet (13 cm wood pallet included in Pallet H)
  const parts=[];for(let i=0;i<120;i++){const qc=pick([1,2,3,4,6,8,10]),cw=ri(25,65),cd=ri(25,60),ch=ri(15,45)+pick([0,.5]),per=Math.max(1,Math.floor(110/cw)*Math.floor(110/cd)),layers=ri(2,Math.max(2,Math.floor(170/ch))),
    gc=Math.round((2+r()*12)*10)/10,qp=qc*per*layers,m='PRP-'+String(1000+i)+'/XN';
    parts.push({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonD:cd,cartonH:ch,cartonCBM:cw*cd*ch/1e6,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:Math.round((13+layers*ch)*10)/10,palletCBM:1.21*(13+layers*ch)/100,
      grossPallet:Math.round(gc*per*layers*10)/10,netPC:Math.round(gc/qc*0.85*1000)/1000,netPallet:Math.round(gc/qc*0.85*1000)/1000,palletStack:r()<.3?'Y':'N'})}
  parts.sort((a,b)=>a.model<b.model?-1:1);w.parts=parts;
  const TARE=w.eval('PALLET_TARE_KG'),BASE=w.eval('MIX_BASE_H');
  const run=o=>{w.models=JSON.parse(JSON.stringify(o.ms));w.allocations=[];w.eval('manualStack=[];manualLayout=[];autoStackInfo=null');$('containerType').value=o.type;w.setContainerType();
    $('autoStackY').checked=o.autoY;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();return w.planStacking()};
  const sig=()=>JSON.stringify(w.allocations.map(a=>[a.shipmentModel,a.qtyPallet,a.mixGroup||'',a.skidNo||'',Math.round(n(a.palletH)*10)]));const n=v=>+v||0;
  for(let i=0;i<N;i++){
    const k=ri(1,9),ms=[];for(let j=0;j<k;j++){const p=pick(parts);if(ms.some(m=>m.model===p.model))continue;ms.push({model:p.model,planQty:Math.max(1,Math.round(p.qtyPallet*(0.1+r()*5))),actualQty:r()<.15?null:null,packingModel:p.model})}
    const o={id:'PROP-'+(i+1),ms,type:pick(['20FT','40FT','40HC','40HC']),autoY:r()<.5};
    const e0=errs.length,st=run(o),s1=sig(),pos1=JSON.stringify(st.positions.map(c=>c.map(x=>x.seq)));
    const why=[];
    // quantities complete
    o.ms.forEach(m=>{const got=w.allocations.filter(a=>a.shipmentModel===m.model).reduce((t,a)=>t+n(a.qtyPallet),0);if(Math.abs(got-m.planQty)>1e-6)why.push(m.model+' qty '+got+' != '+m.planQty)});
    // stacks: under the ceiling, heavier below, flat top under a load, doubled pallets never carry or ride
    st.positions.forEach(c=>{const h=c.reduce((t,x)=>t+n(x.h),0);
      if(c.length>1&&h>st.H+1e-6)why.push('stack '+c.map(x=>x.seq).join('-')+' '+h+' cm > '+st.H);
      c.forEach((x,j)=>{if(!j)return;const b=c[j-1],man=st.pairs.some(p=>p.manual&&p.bottom===b&&p.top===x);
        if(!man&&x.gross>b.gross+1e-6)why.push('#'+x.seq+' '+x.gross+' kg on lighter #'+b.seq+' '+b.gross+' kg');
        if(!man&&!b.flat)why.push('#'+b.seq+' carries a load without a flat top');
        if(b.units||x.units)why.push('a Stack = Y pallet is in a stack')})});
    // every physical pallet carries its own wood pallet: 7 kg each in the pallet Gross, 13 cm at least in its height
    st.pls.forEach(pl=>{const g=pl.rows.reduce((t,a)=>t+n(a.grossKgPallet),0)+TARE*(pl.units?2:1);if(Math.abs(g-pl.gross)>0.01)why.push('#'+pl.seq+' gross '+pl.gross+' != goods + '+TARE+' kg per pallet ('+g+')');
      if(n(pl.h)<BASE+1)why.push('#'+pl.seq+' height '+pl.h+' has no wood pallet')});
    w.allocations.forEach(a=>{if(n(a.netKg)>n(a.grossKgPallet)+0.01)why.push(a.shipmentModel+' Net '+a.netKg+' > Gross '+a.grossKgPallet)});
    // floor: positions = physical pallets - pallets carried by another
    if(st.floorUsed!==st.pls.length-st.pairs.length)why.push('floor '+st.floorUsed+' != pallets '+st.pls.length+' - carried '+st.pairs.length);
    // same input -> same result; recalculating the result changes nothing
    run(o);if(sig()!==s1||JSON.stringify(w.planStacking().positions.map(c=>c.map(x=>x.seq)))!==pos1)why.push('a second run gives another result');
    w.recalcDerived();w.renderCalc();if(sig()!==s1)why.push('recalculating changes the plan');
    if(errs.length>e0)why.push('script error: '+errs.slice(e0).join(' | '));
    if(why.length)bad.push(o.id+' '+o.type+(o.autoY?' autoY':'')+' '+JSON.stringify(o.ms.map(m=>[m.model,m.planQty]))+'\n    '+why.slice(0,4).join('\n    '));
  }
  console.log(bad.join('\n'));
  ok(!bad.length,N+' random orders (seed '+SEED+'): every rule holds'+(bad.length?' · '+bad.length+' orders break one':''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
