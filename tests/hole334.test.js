// v3.34 · a small carton that would sit alone in a layer of its own goes into the free centre of a Pinwheel layer when it fits (SZ600 27 x 22 cm in the 28.6 x 28.6 cm hole of 69 x 40 cm cartons)
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});
const w=dom.window,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const T=(k,wd,d,h,c)=>({key:k,model:k,w:wd,d,h,count:c});
setTimeout(()=>{
  const a=w.mixPackGroup([T('B',68.8,40.2,27.6,16),T('S',27.2,21.8,18,1)]);
  ok(a.stack.length===4&&!a.unplaced.length,'16 cartons + 1 small carton = 4 layers (was 5): '+a.stack.length);
  const L=a.stack.find(x=>x.layer.cartons===5);
  ok(!!L&&L.layer.placements.length===5&&L.layer.byModel.some(b=>b.model==='S'&&b.count===1),'the small carton sits in a layer of 4 big ones');
  if(L){const s=L.layer.placements.find(p=>p.key==='S'),others=L.layer.placements.filter(p=>p.key!=='S');
    const hit=others.some(o=>s.x<o.x+o.w-1e-6&&s.x+s.w>o.x+1e-6&&s.y<o.y+o.d-1e-6&&s.y+s.d>o.y+1e-6);
    ok(!hit&&s.x>=0&&s.y>=0&&s.x+s.w<=110+1e-6&&s.y+s.d<=110+1e-6,'it does not touch another carton and stays on the 110 x 110 pallet')}
  ok(a.stack.reduce((t,x)=>t+x.h,0)<=4*27.6+1e-6,'pallet load height = 4 layers = 110.4 cm (+13 = 123.4 cm)');
  // too big for the hole -> its own layer as before
  const b=w.mixPackGroup([T('B',68.8,40.2,27.6,16),T('C',57.2,48.1,26.9,1)]);
  ok(b.stack.length===5,'a 57 x 48 cm carton does not fit the hole: still its own layer ('+b.stack.length+' layers)');
  // taller than the layer -> not put in
  const c=w.mixPackGroup([T('B',68.8,40.2,27.6,16),T('S',27.2,21.8,40,1)]);
  ok(c.stack.length===5,'a carton taller than the layer is not put in the hole');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
