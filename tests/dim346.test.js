// v3.46 · WH FG Dimension: status tiles (click to filter) + coloured row edge; table / approve logic unchanged
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
setTimeout(()=>{
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  ok(d.getElementById('dimKpis')&&d.querySelector('#dimension .skpis'),'tile strip exists on the Dimension page');
  ok(/\.skpi\.on\{/.test(css)&&/tr\.pdrow\.dk-ok>td:first-child/.test(css),'tile + row-edge styles present');
  w.eval("plans=[{planId:'P-1',destination:'X',port:'Y',models:[],allocations:[],summary:{}},{planId:'P-2',destination:'X',port:'Y',models:[],allocations:[],summary:{}}]");
  w.renderDimPage();
  const tiles=[...d.querySelectorAll('#dimKpis .skpi')];
  ok(tiles.map(t=>t.dataset.k).join()==='none,ok,ng','3 tiles: none, ok, ng');
  const total=tiles.reduce((n,t)=>n+Number(t.querySelector('b').textContent.replace(/,/g,'')),0);
  const rows=d.querySelectorAll('#dimTable tr.pdrow').length;
  ok(rows===2&&total===2,'tile counts add up to the plans shown ('+total+' / '+rows+' rows)');
  ok([...d.querySelectorAll('#dimTable tr.pdrow')].every(r=>/\bdk-(none|ok|ng)\b/.test(r.className)),'every row carries its status class');
  const k=tiles.find(t=>t.querySelector('b').textContent!=='0').dataset.k;
  w.dimKpiPick(k);
  ok(d.getElementById('dimStatus').value===k&&d.querySelector('#dimKpis .skpi.on'),'clicking a tile filters by that status');
  w.dimKpiPick(k);
  ok(d.getElementById('dimStatus').value==='','clicking again clears the filter');
  ok(typeof w.dimPageSet==='function'&&d.querySelectorAll('#dimTable select').length>=2,'Confirm Dimension selects still rendered');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
