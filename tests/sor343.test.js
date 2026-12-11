// v3.43 · Shipment Order Record workspace: status pipeline, compact shipment bar, Summary beside Simulate; ids/functions unchanged
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
setTimeout(()=>{
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  const ids=['reqDate','orderType','shipBy','shipType','destination','port','shipRemark','planId','modelSearch','planQty','actualQty','allocations','mixCalcPanel','simLayout','sModels','sCtn','sPallet','savePlanBtn','loadingType','pasteBox'];
  ok(ids.every(i=>d.getElementById(i)),'all existing element ids are kept');
  const c=d.getElementById('calculate');
  ok([...c.querySelectorAll(':scope>.card')].map(x=>x.id).join()==='sorInfo,sorModels,sorAlloc,sorSummary,sorSim','5 cards in order: info, models, allocation, summary, simulate');
  ok(d.querySelectorAll('#sorPipe a').length===5,'status pipeline has 5 steps');
  ok(/#calculate\.active\{display:grid/.test(css)&&/#sorSummary\{grid-column:1\/span 5\}#sorSim\{grid-column:6\/span 7\}/.test(css),'wide screens: Container Summary sits beside Simulate Layout');
  ok(/#sorInfo \.row\{display:grid;grid-template-columns:repeat\(4/.test(css),'Shipment Information is a compact 4-column bar');
  const st=()=>[...d.querySelectorAll('#sorPipe a')].map(a=>a.classList.contains('done')?'D':a.classList.contains('cur')?'C':'-').join('');
  w.newPlan();ok(st()==='C----','empty plan: step 1 is current ('+st()+')');
  d.getElementById('destination').innerHTML='<option value="X">X</option>';d.getElementById('destination').value='X';
  d.getElementById('shipBy').innerHTML='<option value="S">S</option>';d.getElementById('shipBy').value='S';
  w.sorPipeSync();ok(st()==='DC---','shipment info filled: step 1 done, step 2 current ('+st()+')');
  d.getElementById('shipBy').dispatchEvent(new w.Event('change',{bubbles:true}));
  ok(typeof w.renderCalc==='function'&&typeof w.savePlan==='function'&&typeof w.recalculateAll==='function','core functions still exist');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
