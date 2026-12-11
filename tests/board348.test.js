// v3.48 · Delivery Board + Management Overview tile polish; rendering/KPI logic unchanged
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
setTimeout(()=>{
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  ok(/v3\.48 Delivery Board/.test(css)&&/#dashKpis \.card\{border-left/.test(css)&&/\.daycard:hover/.test(css),'board / management tile styles present');
  w.eval("plans=[]");w.renderDeliveryBoard();
  ok(d.querySelectorAll('#deliveryBoard .daycard').length===15,'Delivery Board still draws the 15-day strip');
  w.eval("plans=[{planId:'P-1',destination:'X',port:'Y',models:[],allocations:[],summary:{}}]");w.renderDeliveryBoard();
  ok(d.querySelectorAll('#deliveryBoard .daycard').length===15,'Delivery Board renders with a plan');
  w.renderDashboard();
  ok(d.querySelectorAll('#dashKpis .card').length>=6&&/Shipments/.test(d.getElementById('dashKpis').textContent),'Management KPI tiles still rendered');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
