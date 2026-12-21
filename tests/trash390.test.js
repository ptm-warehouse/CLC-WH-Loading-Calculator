// v3.90 · Soft delete + ถังขยะ (roadmap 2.8 · migration 20261221_plan_trash.sql): delete moves a plan to the trash; restore / permanent delete from Loading History.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),sb=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8');
const mig=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261221_plan_trash.sql'),'utf8'),rb=fs.readFileSync(path.join(__dirname,'..','supabase','migrations','20261221_plan_trash_rollback.sql'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
  // database
  ok(/add column if not exists deleted_at timestamptz/.test(mig)&&/using \(deleted_at is null and \(/.test(mig),'migration: deleted_at column; the read policy hides trashed plans');
  ok(/function public\.plan_trash\(p_plan_id text\)[\s\S]*clc_can\('plans\.delete'\)[\s\S]*clc_can\('plans\.delete_own'\) and r\.created_by/.test(mig)&&/function public\.plan_restore/.test(mig)&&/function public\.plan_trash_list/.test(mig),'plan_trash / plan_restore / plan_trash_list check plans.delete or plans.delete_own (own plans) inside');
  ok(/revoke all on function public\.plan_trash\(text\), public\.plan_restore\(text\), public\.plan_trash_list\(\) from public, anon/.test(mig),'not callable without signing in');
  ok(/'restore' else 'trash'/.test(mig),'trash and restore are written to shipment_events');
  ok(/drop column if exists deleted_at/.test(rb)&&!/deleted_at is null and/.test(rb)&&!/'trash'/.test(rb),'rollback file puts the old read policy and event trigger back');
  // supabase.js
  const del=(sb.match(/window\.deletePlan=async function[\s\S]*?\};/)||[''])[0];
  ok(/cloud\.rpc\('plan_trash',\{p_plan_id:id\}\)/.test(del)&&!/\.delete\(\)/.test(del)&&!/purge/.test(del),'Delete in the app = plan_trash (no DELETE, photos kept)');
  const tr=(sb.match(/window\.clcTrash=\{[\s\S]*?return true\}\};/)||[''])[0];
  ok(/rpc\('plan_trash_list'\)/.test(tr)&&/rpc\('plan_restore'/.test(tr),'trash list + restore through the functions');
  ok(/purge:async[\s\S]*can\('plans\.delete'\)[\s\S]*plan_restore[\s\S]*clcPhotos\.call\('purge'[\s\S]*\.delete\(\)\.eq\('plan_id',id\)/.test(tr),'permanent delete: plans.delete only, restore, purge photos, then DELETE');
  ok(/const back=async\(\)=>\{await cloud\.rpc\('plan_trash'/.test(tr),'a failed permanent delete puts the plan back in the trash');
  // page
  const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,$=id=>d.getElementById(id),errs=[];w.addEventListener('error',e=>errs.push(e.message));
  w.alert=()=>{};w.toast=()=>{};await new Promise(r=>setTimeout(r,250));
  ok(!!$('trashBtn')&&/ถังขยะ/.test($('trashBtn').textContent)&&!!$('trashModal'),'Loading History: "🗑 ถังขยะ" button + dialog');
  await w.openTrash();ok($('trashModal').classList.contains('open')&&/เข้าสู่ระบบ/.test($('trashBody').textContent),'offline (no cloud): the dialog says the trash needs the database');
  const calls=[];w.clcTrash={list:async()=>[{plan_id:'PTM-1',deleted_at:'2026-12-21T10:00:00Z',deleted_by_email:'a@b.c',request_date:'2026-12-22',destination:'D',shipment_type:'40HC',status:'saved',models:3,photos:2},{plan_id:'PTM-2',deleted_at:'2026-12-20T10:00:00Z',request_date:'2026-12-23',status:'cancelled',models:1,photos:0}],
    restore:async id=>{calls.push('restore:'+id);return true},purge:async(id,ph)=>{calls.push('purge:'+id+':'+ph);return true}};
  await w.openTrash();const rows=d.querySelectorAll('#trashBody tr.trashrow');
  ok(rows.length===2&&/PTM-1/.test(rows[0].textContent)&&/a@b\.c/.test(rows[0].textContent)&&rows[0].querySelectorAll('button').length===2,'2 trashed plans listed with who deleted them; กู้คืน + ลบถาวร');
  rows[0].querySelector('button').click();await new Promise(r=>setTimeout(r,20));ok(calls.includes('restore:PTM-1'),'กู้คืน -> restore');
  let asked='';w.confirm=m=>{asked=m;return false};d.querySelectorAll('#trashBody tr.trashrow')[0].querySelectorAll('button')[1].click();await new Promise(r=>setTimeout(r,20));
  ok(/ถาวร/.test(asked)&&/2 รูป/.test(asked)&&!calls.some(c=>/^purge/.test(c)),'ลบถาวร asks first (mentions the 2 photos); No = nothing deleted');
  w.confirm=()=>true;d.querySelectorAll('#trashBody tr.trashrow')[0].querySelectorAll('button')[1].click();await new Promise(r=>setTimeout(r,20));ok(calls.includes('purge:PTM-1:2'),'Yes -> permanent delete with the photo count');
  w.clcCan=p=>p!=='plans.delete';w.renderTrash(await w.clcTrash.list());ok(d.querySelectorAll('#trashBody tr.trashrow')[0].querySelectorAll('button').length===1,'without plans.delete: only กู้คืน');delete w.clcCan;
  w.renderTrash([]);ok(/ถังขยะว่าง/.test($('trashBody').textContent),'empty trash message');
  ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
  console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
