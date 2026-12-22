// v3.91 · Rule table (roadmap 2.7): the 8 layout / weight rules come from public.rule_params (seeded with the code values); code values when unreadable.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),sb=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261221_rule_params.sql'),'utf8')+fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261222_rule_solo_h.sql'),'utf8');   // v3.109: + MIX_SOLO_H
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};await new Promise(r=>setTimeout(r,250));
  const CODE=JSON.parse(w.eval('JSON.stringify(RULE_CODE)')),vals=()=>JSON.parse(w.eval('JSON.stringify(ruleValues())'));
  ok(CODE.MIX_SOLO_H===150&&CODE.MIX_MAX_H===130&&CODE.MIX_TARGET_H===125&&CODE.MIX_BASE_H===13&&CODE.MIX_OVER_STD===6&&CODE.MIX_OVER_WIDE===12&&CODE.PALLET_TARE_KG===7&&CODE.MIX_SIM_CM===3&&CODE.MIX_SIM_PCT===0.08,'code values unchanged');
  ok(w.eval('CLC_RULES.source')==='code'&&d.querySelectorAll('#ruleParams tr.rulerow').length===11&&/ค่าในโปรแกรม/.test($('ruleParams').textContent),'before sign-in: code values, Master Config lists the 11 rules (v3.110: + STACK_CLEAR_CM, DOOR_CHECK)');
  // seeds in the migration = code values (no plan changes when the table is used)
  const seed={};for(const m of mig.matchAll(/\('([A-Z_]+)', ([0-9.]+), /g))seed[m[1]]=Number(m[2]);
  ok(Object.keys(CODE).length===11&&CODE.STACK_CLEAR_CM===0&&CODE.DOOR_CHECK===0&&Object.keys(CODE).filter(k=>k!=='STACK_CLEAR_CM'&&k!=='DOOR_CHECK').every(k=>seed[k]===CODE[k]),'migration seeds = the code values for the 9 seeded rules; the 2 new ones default to 0 without a row '+JSON.stringify(seed));
  ok(/enable row level security/.test(mig)&&/revoke insert, update, delete, truncate on public\.rule_params from anon, authenticated/.test(mig)&&!/for (insert|update|delete)/.test(mig),'read-only through the API: RLS, writes revoked, no write policy');
  ok(/from\('rule_params'\)\.select\('key,value,unit,label,version'\)[\s\S]{0,120}applyRuleParams\(rp\.data/.test(sb),'supabase.js reads rule_params after sign-in and applies it');
  // same values from the table
  const rows=Object.keys(CODE).map(k=>({key:k,value:CODE[k],unit:'cm',label:'L '+k,version:1}));
  let r=JSON.parse(w.eval('JSON.stringify(applyRuleParams('+JSON.stringify(rows)+'))'));
  ok(r.source==='db'&&r.stamp==='db:code-values'&&JSON.stringify(vals())===JSON.stringify(CODE),'table with the seed values: source db, every value unchanged');
  ok(w.makePlanBase().ruleStamp==='db:code-values'&&/ตาราง rule_params/.test($('ruleParams').textContent),'every saved plan carries the rule stamp; page says the values come from the table');
  // a changed value is used, and MIX_OVER follows MIX_OVER_STD
  r=JSON.parse(w.eval('JSON.stringify(applyRuleParams('+JSON.stringify(rows.map(x=>x.key==='MIX_MAX_H'?Object.assign({},x,{value:135}):x.key==='MIX_OVER_STD'?Object.assign({},x,{value:7}):x))+'))'));
  ok(w.eval('MIX_MAX_H')===135&&w.eval('MIX_OVER')===7&&w.eval('MIX_ENV')===117&&/MIX_MAX_H=135/.test(r.stamp)&&/ต่างจากค่าเดิม/.test($('ruleParams').textContent),'changed values are used (MIX_MAX_H 135, MIX_OVER 7 -> envelope 117) and marked on the page');
  // out of range ignored
  r=JSON.parse(w.eval('JSON.stringify(applyRuleParams([{key:"MIX_BASE_H",value:300},{key:"MIX_TARGET_H",value:150},{key:"NOT_A_RULE",value:1}]))'));
  ok(w.eval('MIX_BASE_H')===13&&w.eval('MIX_TARGET_H')===125&&r.ignored.length===2&&/ไม่ใช้ค่าที่ผิดช่วง/.test($('ruleParams').textContent),'out-of-range value (300) and target above the max are ignored and shown; unknown keys skipped');
  // back to the code values
  r=JSON.parse(w.eval('JSON.stringify(applyRuleParams([]))'));ok(r.source==='code'&&JSON.stringify(vals())===JSON.stringify(CODE)&&w.eval('MIX_OVER')===6,'unreadable / empty table: code values');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
