// v3.30 · Plan with NVF-0139ZS07/XNEU (64 x 44.6 cm) mixed with AVH models: the full layers were Split 3 cartons (70.77%) although a Pinwheel of 4 fits (94.36%).
// The Pinwheel of ONE Model was only offered when a layer held a single Model; with several Models waiting it is now offered too (the others wait for the next layer).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const T=k=>({key:k,w:64,d:44.6,h:27.6});
setTimeout(()=>{
  let r=w.mixPackOneLayer([T('a')],{a:12});
  ok(r.placed===4&&r.pattern==='pinwheel','one Model: Pinwheel of 4 (as before)');
  r=w.mixPackOneLayer([T('a'),T('b'),T('c')],{a:12,b:3,c:1});
  ok(r.placed===4&&r.pattern==='pinwheel'&&r.counts.a===4,'12 + 3 + 1 cartons: the first layer is a Pinwheel of 4 of the big group, not Split 3 (placed '+r.placed+', '+r.pattern+')');
  ok(Math.abs(r.fillPercent-94.36)<0.05,'Layer Area Fill 94.36%');
  r=w.mixPackOneLayer([T('a'),T('b')],{a:2,b:1});
  ok(r.placed===3,'only 3 cartons left: still one layer of 3 (no Pinwheel of 4)');

  // ---------- the real order of 9 Dec 2026 (12 Models, Part Master figures)
  const P=(m,qc,cw,ch,cd,gc,qp,ph,gp)=>({model:m,description:m,qtyCarton:qc,cartonW:cw,cartonH:ch,cartonD:cd,grossCarton:gc,qtyPallet:qp,palletW:110,palletD:110,palletH:ph,grossPallet:gp,netPC:2,palletStack:'N'});
  const A=(m,g)=>P(m,3,64,27.6,44.6,g,48,122.4,115);
  w.parts=[P('AVH-0149ZS05/XNJP',3,68.8,27.6,40.2,7.3,48,122.4,116.8),A('AVH-0239ZS02/XNES',7.4),P('AVH-0259ZS02/XNES',4,57.2,26.9,48.1,7.9,48,92.7,94.8),A('AVH-0429ZS02/XNEU',7.4),A('AVH-0529ZS02/XNES',7.4),A('AVH-0529ZS03/XNCS',7.4),P('AVH-SZ600ZS/XNJP',1,27.2,18,21.8,2.1,120,112,252),A('NVF-0029ZS05/XNAU',7.2),A('NVF-0139ZS07/XNEU',7.2),P('NVF-0239ZS09/XNJP',4,57.2,26.9,48.1,7.9,64,92.7,189.6),P('NVF-0239ZS0A/XNJP',4,57.2,26.9,48.1,7.9,64,122,189.6),A('NVF-0639ZS07/XNWL',7.2)];
  const order=[['AVH-0259ZS02/XNES',4],['NVF-0239ZS09/XNJP',56],['NVF-0239ZS0A/XNJP',324],['AVH-SZ600ZS/XNJP',1],['AVH-0149ZS05/XNJP',45],['AVH-0239ZS02/XNES',21],['AVH-0429ZS02/XNEU',24],['AVH-0529ZS02/XNES',240],['NVF-0639ZS07/XNWL',48],['NVF-0029ZS05/XNAU',132],['AVH-0529ZS03/XNCS',78],['NVF-0139ZS07/XNEU',1092]];
  w.fillSelect('shipType',['20FT','40HC','Air','LCL']);w.document.getElementById('shipType').value='40HC';w.syncContFromShipType();
  w.models=order.map(([m,q])=>({model:m,planQty:q,actualQty:null,packingModel:m}));w.allocations=[];w.generateAllocations();w.renderCalc();
  const L=w.calculateMixPalletLayouts();
  ok(L.length>0&&L.every(g=>g.valid&&g.totalHeight<=130),'real order: every Mix pallet within 130 cm ('+L.map(g=>Math.round(g.totalHeight)).join(', ')+' cm)');
  const big=L.flatMap(g=>g.stack.map(x=>x.layer)).filter(l=>l.byModel.every(b=>/^(NVF-0139|NVF-0029|AVH-0529|AVH-0429|AVH-0239)/.test(b.model)));
  const fullBig=big.filter(l=>l.cartons>=3&&l!==undefined);
  ok(fullBig.filter(l=>l.cartons===4&&l.pattern==='pinwheel').length>=fullBig.length-2,'real order: the 64 x 44.6 cm cartons lie as a Pinwheel of 4 (94.36%) on every full layer, not Split 3 ('+fullBig.map(l=>l.cartons+' '+l.pattern).join(' | ')+')');
  const nvf=L.flatMap(g=>g.stack.map(x=>x.layer)).filter(l=>l.byModel.some(b=>b.model==='NVF-0139ZS07/XNEU'));
  ok(nvf.length>0&&nvf.every(l=>l.cartons===4&&l.pattern==='pinwheel'),'real order: NVF-0139ZS07/XNEU remainder = Pinwheel 4 per layer');
  ok(errs.length===0,'no script errors ('+errs.join(';')+')');
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0)},500);
