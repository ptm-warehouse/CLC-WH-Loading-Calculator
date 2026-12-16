// v3.55 · Skid No. without jumps: stacked pairs are listed one after the other. Before / after on 40 random orders (5 child processes x 8): nothing else may change.
const {spawn}=require('child_process');const fs=require('fs');const path=require('path');
const CHILD=process.env.SKID_CHILD,PER=8,KIDS=5;
if(CHILD!==undefined){
  const {JSDOM}=require('jsdom');
  const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
  const w=dom.window,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;
  let seed=355+Number(CHILD)*7919;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296};const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
  const mkPart=m=>{const per=ri(6,12);return {model:m,description:m,qtyCarton:per,cartonD:ri(34,46),cartonW:ri(26,34),cartonH:ri(20,30),qtyPallet:per*ri(8,14),palletD:110,palletW:110,palletH:ri(100,126),netPC:1.1,grossCarton:ri(8,16),grossPallet:ri(150,320),palletStack:rnd()<.1?'Y':'N'}};
  // realistic: 22-26 Models, about one full Pallet each (+ some partial ones) -> a little more pallets than the 20 floor positions, so stacking is needed
  const build=()=>{const nm=ri(22,26),ps=[],ms=[];for(let i=0;i<nm;i++){const p=mkPart('M'+i);ps.push(p);ms.push({model:p.model,planQty:p.qtyPallet+(rnd()<.4?ri(1,p.qtyPallet-1):0),actualQty:null,packingModel:p.model})}return {ps,ms}};
  const snapshot=()=>{const st=w.planStacking();return {al:w.allocations.map(a=>JSON.stringify([a.shipmentModel,a.packingModel,a.qtyPallet,a.palletH,a.skidNo,a.mixGroup])),st,sig:w.stackPairSig(st),maxH:Math.max(0,...st.pls.map(p=>p.h)),perModel:w.allocations.reduce((m,a)=>(m[a.shipmentModel]=(m[a.shipmentModel]||0)+Number(a.qtyPallet),m),{}),adj:st.pairs.map(p=>Math.abs(p.bottom.seq-p.top.seq))}};
  const run=(o,group)=>{w.parts=JSON.parse(JSON.stringify(o.ps));w.manualStack=[];w.manualLayout=[];w.allocations=[];w.models=JSON.parse(JSON.stringify(o.ms));
    const d=w.document;if(d.getElementById('autoStackY'))d.getElementById('autoStackY').checked=false;if(d.getElementById('stackPallet'))d.getElementById('stackPallet').checked=true;
    const real=w.groupStackPairs,pull=w.stackPullAdjacent;if(!group){w.groupStackPairs=()=>false;w.stackPullAdjacent=()=>{}}w.generateAllocations();w.renderCalc();w.groupStackPairs=real;w.stackPullAdjacent=pull;   // v3.73: 'before' = neither the v3.55 grouping nor the v3.73 pull
    const st=w.planStacking();return {al:w.allocations.map(a=>JSON.stringify([a.shipmentModel,a.packingModel,a.qtyPallet,a.palletH,a.skidNo,a.mixGroup])),st,sig:w.stackPairSig(st),
      maxH:Math.max(0,...st.pls.map(p=>p.h)),perModel:w.allocations.reduce((m,a)=>(m[a.shipmentModel]=(m[a.shipmentModel]||0)+Number(a.qtyPallet),m),{}),adj:st.pairs.map(p=>Math.abs(p.bottom.seq-p.top.seq))}};
  setTimeout(()=>{const r={orders:0,withPairs:0,bad:[],moved:0,jb:0,ja:0,errs:[],has:typeof w.groupStackPairs==='function'};
    for(let i=0;i<PER;i++){const o=build(),A=run(o,false);const snap=JSON.stringify(w.allocations);w.groupStackPairs();w.stackPullAdjacent();const B=snap&&snapshot();r.orders++;if(A.st.pairs.length)r.withPairs++;
      r.jb+=A.adj.filter(d=>d!==1).length;r.ja+=B.adj.filter(d=>d!==1).length;if(JSON.stringify(A.al)!==JSON.stringify(B.al))r.moved++;
      const same=[A.al.slice().sort().join('|')===B.al.slice().sort().join('|'),A.st.physical===B.st.physical,A.st.floorUsed===B.st.floorUsed,A.sig===B.sig,JSON.stringify(Object.entries(A.perModel).sort())===JSON.stringify(Object.entries(B.perModel).sort()),B.maxH<=Math.max(A.maxH,130)+1e-9];
      if(same.includes(false)){r.bad.push(CHILD+'.'+i+':'+same.map(x=>x?1:0).join('')+' phys '+A.st.physical+'/'+B.st.physical+' floor '+A.st.floorUsed+'/'+B.st.floorUsed+' pairsA '+A.st.pairs.length+' pairsB '+B.st.pairs.length)}if(B.adj.some(d=>d!==1))r.jumpOrders=(r.jumpOrders||[]).concat([CHILD+'.'+i+' adj '+B.adj.join(',')])}
    // a plan that is only opened keeps its numbers
    const o=build();run(o,true);const before=JSON.stringify(w.allocations);w.renderCalc();w.renderCalc();r.openKeeps=JSON.stringify(w.allocations)===before;r.errs=errs;
    console.log('RESULT'+JSON.stringify(r));process.exit(0)},300);
}else{
  let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
  const jobs=[...Array(KIDS).keys()].map(k=>new Promise(res=>{let out='';const c=spawn(process.execPath,['--max-old-space-size=1500',__filename],{env:Object.assign({},process.env,{SKID_CHILD:String(k)})});c.stdout.on('data',d=>out+=d);c.stderr.on('data',d=>out+=d);c.on('close',()=>{const m=out.match(/RESULT(\{.*\})/);res(m?JSON.parse(m[1]):{crash:out.slice(-300)})})}));
  Promise.all(jobs).then(rs=>{
    ok(rs.every(r=>!r.crash),'all child runs finished'+(rs.some(r=>r.crash)?' - '+rs.map(r=>r.crash||'').join(' '):''));
    if(rs.some(r=>r.crash)){process.exit(1)}
    const sum=k=>rs.reduce((t,r)=>t+r[k],0);
    ok(rs.every(r=>r.has),'groupStackPairs exists');
    ok(sum('orders')===40&&sum('withPairs')>=30,sum('orders')+' random orders, '+sum('withPairs')+' of them have stacked pairs');
    ok(rs.every(r=>r.bad.length===0),'every order: same pallet rows, same Physical Pallet, same floor use, same pairs (same Gross / height), same Qty per Model, no pallet taller than before / 130 cm'+(sum('bad')?'':'')+rs.map(r=>r.bad.join(',')).join(''));
    if(process.env.SKID_LOG)console.log(JSON.stringify(rs.map(r=>r.jumpOrders)));const jo=rs.reduce((n,r)=>n+(r.jumpOrders||[]).length,0);ok(sum('ja')<=sum('jb')*0.1&&jo<=4,'stacked pairs with a jump in Skid No.: before '+sum('jb')+' -> after '+sum('ja')+' ('+sum('moved')+' orders re-ordered; '+jo+' of 40 keep a jump because equal-weight pallets make the planner pick the other twin - those are left untouched)');
    ok(sum('jb')>0,'the random orders really contained jumps (so the test is meaningful)');
    ok(rs.every(r=>r.openKeeps),'renderCalc alone (opening a plan made by this version) never re-orders (v3.73: a plan saved earlier with a pair apart is put in order when opened / printed)');
    ok(rs.every(r=>r.errs.length===0),'no script errors');
    console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0)});
}
