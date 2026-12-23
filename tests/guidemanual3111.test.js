// v3.111 · user guide: how to add a Manual Pallet. Every button / column / option the text names must be on the screen, and what it promises must be what happens.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));
const alerts=[];w.alert=m=>alerts.push(String(m));w.confirm=()=>true;w.scrollTo=()=>{};
const J=s=>JSON.parse(w.eval('JSON.stringify('+s+')'));
setTimeout(()=>{
  w.showPage('guide');
  const g=d.getElementById('gmanual'),steps=[...g.querySelectorAll('ol.gman li')].map(x=>x.textContent);
  ok(steps.length===6&&g.querySelectorAll('tbody tr').length===7,'6 steps and 7 things to know');
  ok(d.querySelector('#guideView a[href="#gmanual"]'),'the flow overview links to it');
  const t=g.textContent,screen=html.replace(g.innerHTML,'');
  ['＋ Add Manual Pallet Row','Qty บน Pallet นี้','รวมเป็น Mix Pallet เดียว','แยกเป็น Pallet ละ 1 Model','เพิ่ม Pallet','Recalculate from Master','Clear Manual Pallets','เปิดใน Shipment Order Record','BL Diff','Pallet Allocation','Shipment Model Input','Save Loading Plan']
    .forEach(x=>ok(t.includes(x)&&screen.split(x).length>2,'"'+x+'" is named in the guide and exists in the program'));
  // the pictures: every step has at least one, every file is in the repo with the size the page reserves, and nothing is left over
  const imgs=[...g.querySelectorAll('ol.gman img')],dir=path.join(__dirname,'..','guide');
  ok([...g.querySelectorAll('ol.gman li')].every(li=>li.querySelector('img')),'every step has a picture');
  ok(imgs.every(i=>{const f=path.join(__dirname,'..',i.getAttribute('src'));if(!fs.existsSync(f))return false;const h=fs.readFileSync(f);return Math.abs(h.readUInt32BE(16)/2-i.width)<=1&&Math.abs(h.readUInt32BE(20)/2-i.height)<=1&&i.alt}),imgs.length+' pictures exist, sized and captioned');
  ok(fs.readdirSync(dir).filter(x=>/\.png$/.test(x)).length===imgs.length,'no unused picture in guide/');
  imgs[0].click();ok(d.querySelector('#gzoom img').getAttribute('src')===imgs[0].getAttribute('src'),'tap opens the picture big');
  d.getElementById('gzoom').click();ok(!d.getElementById('gzoom'),'tap again closes it');
  // the promises
  w.eval(`parts.length=0;['A','B'].forEach(m=>parts.push({model:m,description:m,qtyCarton:10,cartonD:55,cartonW:55,cartonH:25,qtyPallet:160,palletD:110,palletW:110,palletH:113,netPC:1,grossCarton:12,grossPallet:200}));
    models=[{model:'A',packingModel:'A',planQty:400},{model:'B',packingModel:'B',planQty:200}];allocations=[];generateAllocations();renderCalc()`);
  const sum=m=>J('allocations').filter(a=>a.shipmentModel===m).reduce((s,a)=>s+a.qtyPallet,0),man=()=>J('allocations.filter(isManualRow).map(a=>[a.shipmentModel,a.qtyPallet])');
  w.addManualAllocation();w.manSet(0,500);ok(d.getElementById('manualOk').disabled,'more than the Shipment Qty cannot be added');
  w.manSet(0,30);w.manSet(1,20);w.manualConfirm();
  ok(JSON.stringify(man())==='[["A",30],["B",20]]'&&sum('A')===400&&sum('B')===200,'2 Models added as Manual, taken from the automatic rows, totals unchanged '+JSON.stringify(man()));
  w.recalculateAll();ok(JSON.stringify(man())==='[["A",30],["B",20]]'&&sum('A')===400,'Recalculate keeps the Manual quantities');
  w.removeAlloc(J('allocations').findIndex(a=>a.manual));ok(sum('A')===370,'× removes the row and its quantity is not placed yet');
  w.recalculateAll();ok(sum('A')===400,'Recalculate puts it back on pallets');
  w.clearManualPallets();ok(man().length===0&&sum('A')===400&&sum('B')===200,'Clear Manual Pallets: automatic again');
  ok(errs.length===0,'no script errors ('+errs.join(' | ')+')');
  console.log(fail?('\n'+fail+' FAILED'):'\nALL PASSED');process.exit(fail?1:0);
},400);
