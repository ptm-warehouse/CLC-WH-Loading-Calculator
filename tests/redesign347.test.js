// v3.47 · Delivery Booking status tiles + shared look for the remaining pages; behaviour unchanged
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
setTimeout(()=>{
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  ok(/v3\.47 Redesign/.test(css)&&/\.page>\.toolbar\{background:#fff/.test(css),'shared filter-bar / table look is present');
  ok(!!d.getElementById('bkKpis'),'Booking tile strip exists');
  w.eval("plans=[{planId:'P-1',destination:'X',port:'Y',models:[],allocations:[],summary:{}},{planId:'P-2',destination:'X',port:'Y',models:[],allocations:[],summary:{},cancel:true}]");
  w.renderBooking();
  const tiles=[...d.querySelectorAll('#bkKpis .skpi')];
  ok(tiles.map(t=>t.dataset.k).join()==='waiting,delivered,slided,cancelled,photo','5 tiles: waiting, delivered, slided, cancelled, photo');
  const n=k=>Number(tiles.find(t=>t.dataset.k===k).querySelector('b').textContent.replace(/,/g,''));
  ok(n('cancelled')===1,'cancelled plan is counted once ('+n('cancelled')+')');
  w.bkKpiPick('cancelled');
  ok(d.getElementById('bkStatus').value==='cancelled'&&d.querySelectorAll('#bookTable tr.pdrow, #bookTable tbody tr').length===1,'clicking a tile filters the table');
  w.bkKpiPick('cancelled');
  ok(d.getElementById('bkStatus').value==='','clicking again clears the filter');
  ok(typeof w.renderHistory==='function'&&typeof w.renderParts==='function'&&typeof w.renderDeliveryBoard==='function','other pages still render');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
