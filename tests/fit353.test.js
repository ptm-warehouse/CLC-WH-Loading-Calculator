// v3.53 · Fit: whole-screen scale to the window width + A- / Fit / A+ (saved per browser)
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
function boot(width,store){const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){Object.defineProperty(w,'innerWidth',{value:width,writable:true});if(store)w.localStorage.setItem('clcFit',store)}});const errs=[];dom.window.addEventListener('error',e=>errs.push(e.message));return {w:dom.window,d:dom.window.document,errs}}
setTimeout(()=>{
  let t=boot(1280);const z=()=>t.d.documentElement.style.zoom;
  ok(t.d.getElementById('fitBox')&&t.d.getElementById('fitMinus')&&t.d.getElementById('fitMode')&&t.d.getElementById('fitPlus'),'A- / Fit / A+ buttons are in the header');
  ok(z()==='0.85','1280 px window -> auto Fit scale 0.85 ('+z()+')');
  ok(/Fit 85%/.test(t.d.getElementById('fitMode').textContent),'button shows Fit 85%');
  t.d.getElementById('fitMinus').click();ok(z()==='0.8'&&/^80%/.test(t.d.getElementById('fitMode').textContent),'A- -> 80% (manual)');
  t.d.getElementById('fitPlus').click();t.d.getElementById('fitPlus').click();ok(z()==='0.9','A+ twice -> 90%');
  ok(JSON.parse(t.w.localStorage.getItem('clcFit')).auto===false,'manual size is saved');
  t.d.getElementById('fitMode').click();ok(z()==='0.85'&&JSON.parse(t.w.localStorage.getItem('clcFit')).auto===true,'Fit button -> back to automatic');
  ok(t.errs.length===0,'no script errors '+t.errs.join('|'));
  t=boot(1920);ok(z()==='','wide screen (1920 px) -> no scaling');
  t=boot(900);ok(z()==='0.7','very narrow window -> not smaller than 70% ('+z()+')');
  t=boot(1920,JSON.stringify({auto:false,z:.9}));ok(z()==='0.9','saved manual size is restored on load');
  t=boot(1280,'garbage');ok(z()==='0.85','corrupt saved value -> falls back to automatic');
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},300);
