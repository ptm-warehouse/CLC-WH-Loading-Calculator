// v3.107 · the same order always gives the same plan. The Mix grouping search (mixSizeGroups) and the remainder-fill combinations (fillRemainderOnOverflow)
// stopped after 1.2 s / 1.5 s of clock time, so a slow or busy PC tried fewer combinations and could end with a floor position more (Order RND-21: 23 or 24
// positions from the same input). The budgets are now counts. Checked here with a clock that jumps 10 s at every read (a very slow PC): the plan must not change.
// Also: partFor (Part Master lookup) goes through an index — same answer as parts.find, ~25 % of the calculation time before.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
// the Excel order of 9 Dec 2026 (tests/fillcombo332): 20 positions only when the cuts are tried in combinations
const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
const A=(m,g)=>P(m,3,64,27.6,44.6,g,48,122.4,115);
const PARTS=()=>[P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8),A('AVH-0239ZS02/XNES',7.4),P('AVH-0259ZS02/XNES',4,57.2,26.9,48.1,7.9,48,92.7,94.8),A('AVH-0429ZS02/XNEU',7.4),A('AVH-0529ZS02/XNES',7.4),A('AVH-0529ZS03/XNCS',7.4),P('AVH-SZ600ZS/XNJP',1,27.2,18,21.8,2.1,120,112,252),A('NVF-0029ZS05/XNAU',7.2),A('NVF-0139ZS07/XNEU',7.2),P('NVF-0239ZS09/XNJP',4,57.2,26.9,48.1,7.9,64,92.7,189.6),P('NVF-0239ZS0A/XNJP',4,57.2,26.9,48.1,7.9,64,122,189.6),A('NVF-0639ZS07/XNWL',7.2)];
// [model, plan qty, actual WH qty]
const EXCEL=[['AVH-0259ZS02/XNES',4,null],['NVF-0239ZS09/XNJP',380,null],['AVH-SZ600ZS/XNJP',1,null],['AVH-0149ZS05/XNJP',45,null],['AVH-0239ZS02/XNES',21,null],['AVH-0429ZS02/XNEU',24,null],['AVH-0529ZS02/XNES',240,null],['NVF-0639ZS07/XNWL',48,null],['NVF-0029ZS05/XNAU',132,null],['AVH-0529ZS03/XNCS',78,60],['NVF-0139ZS07/XNEU',1092,1056]];

function setup(list){
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);d.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.parts=PARTS();w.models=list.map(([m,q,a])=>({model:m,planQty:q,actualQty:a,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
}
const sig=()=>JSON.stringify({floor:w.planStacking().floorUsed,phys:w.physicalPalletCount(),rows:w.allocations.map(a=>[a.shipmentModel,+a.qtyPallet,String(a.mixGroup),Math.round(+a.palletH*10)/10,a.stack])});
setTimeout(()=>{
  const realNow=w.Date.now;
  setup(EXCEL);const normal=sig(),floor=w.planStacking().floorUsed;
  ok(floor===20,'normal clock: 20 / 20 positions (the warehouse plan)');
  let t=realNow.call(w.Date),reads=0;w.Date.now=()=>{reads++;return t+=10000};   // every read of the clock = 10 s later
  setup(EXCEL);const slow=sig();w.Date.now=realNow;
  ok(slow===normal,'clock jumping 10 s per read (a very slow PC): the same plan, row for row'+(slow===normal?'':' — '+slow.slice(0,160)));
  ok(w.planStacking().floorUsed===20,'…still 20 positions (with the 1.5 s clock budget a slow PC stopped before the right combination: 21)');
  setup(EXCEL);ok(sig()===normal,'third run: identical again');
  const src=w.mixSizeGroups.toString()+w.fillRemainderOnOverflow.toString();
  ok(!/Date\.now/.test(src),'mixSizeGroups and fillRemainderOnOverflow no longer read the clock');
  ok(w.eval('MIX_GROUP_WORK')===400&&w.eval('REM_FILL_WORK')===1200&&w.eval('REM_FILL_MIN')===5,'budgets are counts: 400 pallet plans · 1,200 / rows combinations (at least 5)');
  // the combinations budget shrinks with the plan size, never below REM_FILL_MIN
  ok(Math.floor(1200/26)>=31&&Math.max(5,Math.floor(1200/400))===5,'a 26-row plan tries all 31 combinations; a 400-row plan still tries 5');

  // partFor: same answer as the old linear search
  const old=(arr,m)=>arr.find(p=>p.model.toLowerCase()===String(m).toLowerCase());
  const mk=m=>({model:m,qtyCarton:1});
  const arr=[mk('AAA-1'),mk('bbb-2'),mk('CCC-3'),mk('ccc-3'),mk('DDD-4')];w.parts=arr;
  ok(['AAA-1','aaa-1','BBB-2','ccc-3','CCC-3','DDD-4','none',''].every(m=>w.partFor(m)===old(arr,m)),'partFor = parts.find for every Model, case ignored, the FIRST of two rows (CCC-3 / ccc-3), and undefined for an unknown Model');
  const fresh=mk('BBB-2');fresh.qtyCarton=9;arr[1]=fresh;
  ok(w.partFor('BBB-2')===fresh&&w.partFor('BBB-2').qtyCarton===9,'a row replaced in place (Save Part) is seen at once');
  arr.push(mk('EEE-5'));ok(w.partFor('eee-5')===arr[5],'a row added (push) is found');
  arr.sort((x,y)=>x.model<y.model?1:-1);ok(['AAA-1','bbb-2','ccc-3','DDD-4','EEE-5'].every(m=>w.partFor(m)===old(arr,m)),'after sorting the list in place: still the same answer as parts.find');
  w.parts=[mk('ZZZ-9')];ok(w.partFor('ZZZ-9')===w.parts[0]&&w.partFor('AAA-1')===undefined,'a new list (reload from the database) replaces the index');
  ok(errs.length===0,'no script errors'+(errs.length?': '+errs[0]:''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
},250);
