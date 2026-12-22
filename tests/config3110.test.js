// v3.110 · Master Config & Rule Parameters: admin-only page, editable rule values with guards, history / revert, two new stacking rules (default 0 = no change).
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),sb=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261222_rule_admin_edit.sql'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  const alerts=[];w.alert=m=>alerts.push(String(m));w.confirm=()=>true;await new Promise(r=>setTimeout(r,250));
  const ev=x=>w.eval(x),J=x=>JSON.parse(ev('JSON.stringify('+x+')')),type=(id,v)=>{$(id).value=v;$(id).dispatchEvent(new w.Event($(id).tagName==='SELECT'?'change':'input'))};
  // access
  ok($('config')&&d.querySelector('#config #ruleParams')&&!d.querySelector('#users #ruleParams'),'rule table moved from the Users page to the Master Config page');
  d.body.dataset.role='warehouse';ok(ev('PAGE_NEED.config()')===false&&w.clcOpenPage('config')===false,'warehouse may not open the page (deep link included)');
  d.body.dataset.role='admin';ok(ev('PAGE_NEED.config()')===true,'admin may');
  w.showPage('config');
  ok(d.querySelectorAll('#ruleParams tr.rulerow').length===11&&d.querySelectorAll('#ruleParams tr.rulederived').length===1&&$('cfg_MIX_MAX_H').disabled,'11 values + derived tolerance row; without the cloud the inputs are read-only');
  ok(ev('STACK_CLEAR_CM')===0&&ev('DOOR_CHECK')===0,'new rules default to 0');
  // cloud stub: the database function is what really checks (tested on the database with a rolled-back transaction)
  const saved=[];let hist=[];
  w.clcRules={async reload(){},async history(){return hist},async save(ch,reason){saved.push({ch,reason});hist=ch.map((c,i)=>({id:i+1,key:c.key,old_value:c.key==='MIX_SIM_PCT'?0.08:null,new_value:c.value,reason,changed_email:'a@b.c',changed_at:'2026-12-22T10:00:00Z'}));
    w.applyRuleParams(ch.map(c=>({key:c.key,value:c.value,version:c.version+1})))}};
  w.renderConfig();await new Promise(r=>setTimeout(r,20));
  ok(!$('cfg_MIX_MAX_H').disabled&&$('cfgSaveBtn').disabled&&$('cfg_MIX_SIM_PCT').value==='8','admin: editable, nothing to save yet, box size % shown as 8');
  type('cfg_MIX_MAX_H','160');ok(/ต้องเรียง/.test($('cfgMsg').textContent),'max above the no-stack max: warned (160 > 150)');
  type('cfg_MIX_SOLO_H','170');ok($('cfgMsg').textContent===''&&/บันทึก 2 ค่า/.test($('cfgSaveBtn').textContent),'raising both together is accepted: 2 values');
  await w.cfgSave();ok(saved.length===0&&alerts.some(a=>/เหตุผล/.test(a)),'no reason: not saved');
  // a refresh from another screen keeps what was typed
  w.applyRuleParams([{key:'MIX_BASE_H',value:13,version:2}]);ok($('cfg_MIX_MAX_H').value==='160'&&$('cfg_MIX_SOLO_H').value==='170','typed values survive a rules refresh');
  type('cfg_MIX_SIM_PCT','10');type('cfgReason','ทดสอบ');await w.cfgSave();
  const got=Object.fromEntries(saved[0].ch.map(c=>[c.key,c]));
  ok(saved.length===1&&got.MIX_MAX_H.value===160&&got.MIX_SOLO_H.value===170&&got.MIX_SIM_PCT.value===0.1&&saved[0].reason==='ทดสอบ'&&Object.keys(got).length===3,'saved once with key / value / version; 10 % saved as 0.1');
  await new Promise(r=>setTimeout(r,20));
  ok(ev('MIX_MAX_H')===160&&d.querySelectorAll('#cfgHistory tbody tr').length===3&&$('cfgSaveBtn').disabled,'new value in use, history shown, form clean');
  const i=hist.findIndex(h=>h.key==='MIX_SIM_PCT');w.cfgRevert(i);ok($('cfg_MIX_SIM_PCT').value==='8'&&saved.length===1&&/ย้อนค่า/.test($('cfgReason').value),'revert fills the form with the old value and saves nothing by itself');
  type('cfg_MIX_BASE_H','300');await w.cfgSave();ok(saved.length===1&&/ช่วง/.test($('cfgMsg').textContent),'out of range: not saved');
  type('cfg_MIX_BASE_H','');await w.cfgSave();ok(saved.length===1&&/ตัวเลข/.test($('cfgMsg').textContent),'empty box: not saved');
  w.cfgUndo();ok($('cfg_MIX_BASE_H').value==='13'&&$('cfgSaveBtn').disabled,'cancel puts the values back');
  // stacking rules
  w.applyRuleParams([]);$('containerType').value='40HC';
  ok(ev('stackLimit(269)')===269,'defaults: a stack may use the whole 269 cm');
  w.applyRuleParams([{key:'DOOR_CHECK',value:1}]);ok(ev('stackLimit(269)')===259.7,'DOOR_CHECK 1: a 40HC stack must pass the 259.7 cm door');
  w.applyRuleParams([{key:'DOOR_CHECK',value:1},{key:'STACK_CLEAR_CM',value:10}]);ok(ev('stackLimit(269)')===249.7,'+ 10 cm clearance = 249.7');
  w.applyRuleParams([{key:'DOOR_CHECK',value:0.5}]);ok(ev('DOOR_CHECK')===0&&J('CLC_RULES.ignored').length===1,'DOOR_CHECK 0.5 ignored');
  // a real order: two pallets that stack at 0 cm clearance are not stacked when the limit is below their height
  w.applyRuleParams([]);
  ev("parts.push({model:'T110',description:'t',qtyPallet:8,qtyCarton:1,palletH:120,cartonW:55,cartonD:55,cartonH:26,netPC:1,grossPallet:100,netPallet:80,grossCarton:12})");
  $('autoStackY').checked=false;ev("models=[{model:'T110',packingModel:'T110',planQty:8*24,actualQty:null}]");w.generateAllocations();
  let st=J('(()=>{const s=planStacking();return {n:s.physical,used:s.floorUsed,H:s.H,limit:s.limit,h:s.pls[0].h,over:floorOver().over}})()');
  ok(st.n===24&&st.used===20&&st.H===269&&st.limit===269&&!st.over,'24 pallets of '+st.h+' cm on 40HC: 4 stacked, floor 20 '+JSON.stringify(st));
  w.applyRuleParams([{key:'STACK_CLEAR_CM',value:Math.min(50,Math.ceil(269-st.h*2+1))}]);
  st=J('(()=>{const s=planStacking();return {used:s.floorUsed,pairs:s.pairs.length,limit:s.limit,h:s.pls[0].h,o:floorOver()}})()');
  ok(st.h*2>st.limit&&st.pairs===0&&st.used===24&&st.o.over,'clearance above the pair height: no pair is made and Save is blocked '+JSON.stringify({limit:st.limit,h:st.h,used:st.used}));
  // Thai explanations (user 22/12/2026): every rule value and every Part Master field
  w.applyRuleParams([]);w.showPage('config');
  ok([...d.querySelectorAll('#ruleParams tr.rulerow, #ruleParams tr.rulederived')].every(r=>/[\u0E00-\u0E7F]{10,}/.test(r.cells[0].querySelector('.sub').textContent)),'every rule row explains itself in Thai');
  const keys=J('partFields.map(f=>f[0])'),help=J('partHelp()');ok(keys.length===18&&keys.every(k=>help[k]&&/[\u0E00-\u0E7F]/.test(help[k][0])),'all 18 Part Master fields have a Thai name');
  ok(help.palletH[1]==='รวม Pallet'&&/13 cm/.test(help.palletH[2])&&help.grossPallet[1]==='ไม่รวมน้ำหนัก Pallet'&&/7 kg/.test(help.grossPallet[2])&&/ต่อชิ้น/.test(help.netPallet[1]),'height includes the pallet, Gross/Pallet does not, Net Weight/Pallet is used per piece');
  w.showPage('parts');w.partHelpToggle();ok(d.querySelectorAll('#partHelp tbody tr').length===18,'help table on the Part Master page');
  w.openPart('T110');ok(d.querySelectorAll('#partForm label .sub').length===18&&d.querySelector('label[for="pf_palletH"]').textContent.includes('ความสูงรวม')&&d.querySelector('label[for="pf_palletH"]').textContent.startsWith('Pallet Height (cm)'),'Add / Edit dialog: English label kept (AS400 import) + Thai under it');
  // what the text says is what the program does
  const r=J("(()=>{const p=partFor('T110'),a=makeAlloc({model:'T110'},p,1,8,8,'N','',1),f=allocations;allocations=[a];models=[{model:'T110',packingModel:'T110',planQty:8}];recalcDerived();const x={g:a.grossLine,h:a.palletH};allocations=f;return x})()");
  ok(r.g===107&&r.h===120,'full pallet: Gross kg = Gross/Pallet 100 + tare 7; height = Part Master 120 '+JSON.stringify(r));
  // คู่มือการใช้งาน (user 22/12/2026)
  w.showPage('guide');{const g=d.getElementById('guideView'),t=g.textContent;
  ok(d.querySelector('.navbtn[data-page="guide"]')&&d.getElementById('guide').classList.contains('active'),'the menu opens the user guide page');
  ok(g.querySelectorAll('.gbox').length===5&&g.querySelectorAll('.gstepd').length===5&&g.querySelectorAll('.gstepd ol li').length===20,'flow of 5 steps, each with its 4 actions');
  ok(['Logistics','WH FG','Container No.','Seal No.','04/01/27','Slide','Cancel','Re-open','Andon','ISO 6346'].every(x=>t.includes(x)||x==='04/01/27'),'who does it, the fields, the exceptions');
  ok(J('gateMode()')==='block'||t.includes(J('dmy(GATE_BLOCK_FROM)')),'the date from which the gates block is shown');
  ok(J('guideSteps()').every(s=>d.getElementById(s.pg)),'every "open this page" button points at a real page');
  ok(J('typeof PAGE_NEED.guide')==='function','guide is listed in the page permissions');}
  // cloud code and database file
  ok(/rpc\('rule_params_set',\{p_changes:changes,p_reason:reason\}\)/.test(sb)&&/table:'rule_params'/.test(sb),'save goes through the database function; other screens follow by realtime');
  ok(/if coalesce\(public\.clc_role\(\), ''\) <> 'admin'/.test(mig)&&/set search_path = ''/.test(mig)&&/revoke all on function public\.rule_params_set\(jsonb, text\) from public, anon/.test(mig)&&!/for (insert|update|delete)/.test(mig)&&!/grant (insert|update|delete)/i.test(mig),'database: admin check inside, no write policy or table grant');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
