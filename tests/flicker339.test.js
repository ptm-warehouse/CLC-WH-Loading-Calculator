// v3.39 · no screen "blink": a cloud refresh that brings the same rows draws nothing; a plans change does not rebuild the calculator / 3D view.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const sbjs=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});const w=dom.window;w.alert=()=>{};w.confirm=()=>true;
  const plan={plan_id:'P-1',request_date:'2026-12-10',models:[],allocations:[],payload:{},created_at:'2026-12-10T00:00:00Z',updated_at:'2026-12-10T00:00:00Z'};
  const DB={part_master:[],shipment_options:[],destination_ports:[],shipment_plans:[plan]},handlers={};
  const q=t=>{const o={select(){return o},order(){return o},range(){return Promise.resolve({data:JSON.parse(JSON.stringify(DB[t]||[])),error:null})},eq(){return o},maybeSingle(){return Promise.resolve({data:{role:'admin'},error:null})},then(f){return Promise.resolve({data:[],error:null}).then(f)}};return o};
  w.supabase={createClient:()=>({from:q,rpc(){return Promise.resolve({data:[],error:null})},auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}}),onAuthStateChange(){},signOut:async()=>{}},channel(){const c={on(ev,f,cb){handlers[f.table]=cb;return c},subscribe(){return c}};return c}})};
  w.eval(sbjs);await sleep(300);
  let all=0,calc=0;const RA=w.renderAll,RS=w.renderSummary;w.renderAll=o=>{all++;return RA(o)};w.renderSummary=()=>{calc++;return RS()};
  ok(typeof handlers.shipment_plans==='function','realtime handler for shipment_plans is registered');
  handlers.shipment_plans();await sleep(700);
  ok(all===0&&calc===0,'realtime event, same rows -> nothing redrawn (renderAll '+all+')');
  DB.shipment_plans=[Object.assign({},plan,{remark:'changed',updated_at:'2026-12-10T01:00:00Z'})];
  handlers.shipment_plans();await sleep(700);
  ok(all===1&&calc===0,'plans changed -> pages redrawn once, calculator / 3D left alone (renderAll '+all+', renderSummary '+calc+')');
  ok(w.document.querySelector('#historyTable,#dimTable')!==null,'page tables still present');
  DB.part_master=[{model:'A',qty_carton:1,qty_pallet:10,carton_w:10,carton_d:10,carton_h:10,pallet_h:50}];
  handlers.part_master();await sleep(700);
  ok(all===2&&calc===1,'Part Master changed -> calculator recalculated (renderSummary '+calc+')');
  // the visibility refresh path uses the same function: same rows again -> nothing
  handlers.shipment_plans();handlers.shipment_options();await sleep(700);
  ok(all===2,'repeated refresh with unchanged data -> no redraw');
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
})();
