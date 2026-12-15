// v3.54 · Pallet Dimension Calculation tables fit the card: headers and the Model & Orientation column wrap instead of forcing a sideways scroll
const fs=require('fs');const path=require('path');const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const rule=sel=>{const i=html.indexOf(sel+'{');return i<0?'':html.slice(i,html.indexOf('}',i)+1)};
ok(/white-space:normal/.test(rule('.mix-group-card th')),'level-table headers can wrap');
ok(/white-space:normal/.test(rule('.mix-group-card td:last-child'))&&/overflow-wrap:anywhere/.test(rule('.mix-group-card td:last-child')),'Model & Orientation column wraps long text');
ok(/white-space:normal/.test(rule('.mix-group-card td .chip')),'chips (Pinwheel / Mirrored / จำนวนคู่) wrap inside the cell');
ok(/max-height:none/.test(rule('.mix-group-card .tablewrap')),'the level table is not height-capped');
ok(/\.mixrow3\{display:flex/.test(html)&&/<div style="min-width:0;flex:1"><div class="tablewrap"/.test(html),'table column still shrinks beside the 3D pallet');
console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
