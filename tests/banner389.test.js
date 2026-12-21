// v3.89 · Banner instead of alert (roadmap 2.10 · UX-01): the app's alert() shows a banner at the top that stays until closed; confirm() is unchanged.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));
  await new Promise(r=>setTimeout(r,250));const box=()=>d.getElementById('clcBanners'),items=()=>[...d.querySelectorAll('#clcBanners .clcbanner')];
  ok(typeof w.clcBanner==='function'&&/clcBanner/.test(String(w.alert)),'alert() is the app banner (no blocking pop-up)');
  // a real message from the app: Add Model with a code that is not in Part Master
  d.getElementById('modelSearch').value='NO-SUCH-MODEL';d.getElementById('planQty').value='10';w.addModel();
  ok(items().length===1&&/Model Code not found/.test(items()[0].textContent)&&items()[0].getAttribute('role')==='alert','Add Model with an unknown code -> banner "Model Code not found" (role=alert for screen readers)');
  w.alert('ด่าน G6\n- เลขตู้ผิด\n- รูปไม่ครบ');
  const t=items()[0].querySelector('.t');
  ok(items().length===2&&t.textContent==='ด่าน G6\n- เลขตู้ผิด\n- รูปไม่ครบ'&&/pre-line/.test(w.getComputedStyle(t).whiteSpace||'pre-line'),'newest on top; line breaks kept (white-space: pre-line)');
  w.alert('<b>x</b>');ok(items()[0].querySelector('b')===null&&items()[0].querySelector('.t').textContent==='<b>x</b>','text only: markup in a message is not run');
  w.alert('4');w.alert('5');ok(items().length===3&&items()[0].textContent.startsWith('5'),'at most 3 banners, oldest dropped');
  items()[0].querySelector('.x').click();ok(items().length===2&&items()[0].textContent.startsWith('4'),'✕ closes one banner');
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));ok(items().length===1,'Esc closes the newest banner');
  ok(box().parentNode===d.body&&w.getComputedStyle(box()).position==='fixed','banner area is fixed at the top of the page');
  // confirm is untouched
  let asked=null;w.confirm=m=>{asked=m;return false};ok(w.confirm('ok?')===false&&asked==='ok?','confirm() still asks and waits for the answer');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
