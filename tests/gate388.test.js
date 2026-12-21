// v3.88 · G6 Delivered Complete (roadmap 2.6): ISO 6346 check digit for full containers + the 5 photos when the customer wants them.
// Same warn-then-block switch as G3-G5 (warn until 03/01/2027, block from GATE_BLOCK_FROM).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  const calls={alert:[],confirm:[]};let confirmAns=true;
  w.alert=m=>calls.alert.push(m);w.confirm=m=>{calls.confirm.push(m);return confirmAns};w.toast=()=>{};
  await new Promise(r=>setTimeout(r,250));
  const reset=()=>{calls.alert=[];calls.confirm=[]};const day=v=>w.eval("localDay=()=>'"+v+"'");day('2026-12-22');
  // 1. check digit
  ok(w.iso6346Digit('CSQU3054383')===3&&w.iso6346Digit('csqu305438')===3,'ISO 6346 check digit: CSQU305438 -> 3 (the standard example)');
  ok(w.iso6346Digit('ABC1234567')===null,'not 4 letters + 6 digits -> no digit');
  const F=o=>Object.assign({planId:'X',shipmentType:'40HC'},o);
  ok(w.gateG6(F(),{containerNo:'CSQU3054383'}).length===0,'40HC + valid number: passes');
  const m1=w.gateG6(F(),{containerNo:'CSQU3054384'});ok(m1.length===1&&/ควรเป็น 3/.test(m1[0]),'40HC + wrong last digit: "ควรเป็น 3"');
  const m2=w.gateG6(F({shipmentType:'20FT'}),{containerNo:'ABCD1234567'});ok(m2.length===1&&/ISO 6346/.test(m2[0]),'20FT + "ABCD1234567" (4th letter is not U / J / Z / R): format message');
  ok(w.gateG6(F({shipmentType:'Air'}),{containerNo:'ABC1234567'}).length===0&&w.gateG6(F({shipmentType:'LCL'}),{containerNo:'-'}).length===0&&w.gateG6(F({shipmentType:''}),{containerNo:'X'}).length===0,'Air / LCL / no type: Container No. is not checked');
  // 2. photos (only when the photo index has been read)
  w.eval("PH.loaded=true;PH.cnt={P5:4,P6:5}");
  ok(/4 \/ 5/.test(w.gateG6(F({planId:'P5',photoReq:true}),{containerNo:'CSQU3054383'})[0]||''),'customer wants photos, 4 of 5 uploaded: message');
  ok(w.gateG6(F({planId:'P6',photoReq:true}),{containerNo:'CSQU3054383'}).length===0&&w.gateG6(F({planId:'P5'}),{containerNo:'CSQU3054383'}).length===0,'5 of 5, or no photos wanted: passes');
  w.eval("PH.loaded=false");ok(w.gateG6(F({planId:'P5',photoReq:true}),{containerNo:'CSQU3054383'}).length===0,'photo index not read (offline): no photo message');w.eval("PH.loaded=true");
  // 3. Save · Delivered Complete
  let saved=null;w.savePlanRecord=async p=>{saved=JSON.parse(JSON.stringify(p));return true};
  const mk=(id,o)=>Object.assign({planId:id,requestDate:'2026-12-22',etd:'2026-12-22',deliveryTime:'10:00',destination:'X',port:'Y',shipBy:'Sea',shipmentType:'40HC',models:[],allocations:[],summary:{pallets:2,gross:500,cbm:3},slides:[]},o||{});
  w.plans=[mk('C1'),mk('C2'),mk('C3'),mk('C4',{shipmentType:'Air'})];
  const fill=(id,c)=>{w.openBooking(id);const set=(k,v)=>$('bk_'+k).value=v;set('containerNo',c);set('sealNo','S1');set('loadingBy','Somchai');set('invoiceNo','INV-1');set('loadDate','2026-12-22');set('loadTime','08:00');set('driver','D');set('subTruck','SUB-01')};
  fill('C1','CSQU3054384');reset();confirmAns=false;saved=null;await w.saveBooking();
  const c1=w.plans.find(p=>p.planId==='C1');
  ok(!saved&&!c1.booking&&!c1.gateLog&&calls.confirm.length===1&&/G6/.test(calls.confirm[0])&&/ควรเป็น 3/.test(calls.confirm[0]),'warn: wrong check digit + "No" -> nothing saved, no log');
  reset();confirmAns=true;await w.saveBooking();
  ok(saved&&saved.planId==='C1'&&saved.booking.containerNo==='CSQU3054384'&&saved.gateLog.length===1&&saved.gateLog[0].gate==='G6','warn: "Yes" -> saved with the G6 override in gateLog');
  fill('C2','csqu 3054383');reset();saved=null;await w.saveBooking();
  ok(saved&&saved.booking.containerNo==='CSQU3054383'&&!calls.confirm.length&&!saved.gateLog,'valid number (typed in lower case with a space): saved without a question');
  fill('C4','ABC1234567');reset();saved=null;await w.saveBooking();
  ok(saved&&saved.planId==='C4'&&!calls.confirm.length,'Air: any Container No. saves without a question');
  day('2027-01-04');fill('C3','CSQU3054384');reset();saved=null;await w.saveBooking();
  ok(!saved&&!w.plans.find(p=>p.planId==='C3').booking&&calls.alert.length===1&&/G6/.test(calls.alert[0])&&!calls.confirm.length,'block mode (from 04/01/2027): wrong check digit is refused');
  day('2026-12-22');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
