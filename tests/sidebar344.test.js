// v3.44 · left sidebar menu with groups (wide screens); the same .navbtn buttons stay a top tab bar on narrow screens
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/',beforeParse(w){w.MutationObserver=class{observe(){}disconnect(){}takeRecords(){return[]}}}});
const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};
setTimeout(()=>{
  const css=[...d.querySelectorAll('style')].map(s=>s.textContent).join('\n');
  const grps=[...d.querySelectorAll('nav .ngrp')];
  ok(grps.length===4&&grps.map(g=>(g.querySelector('.nglab')||{textContent:''}).textContent).join('|')==='|Shipment · 5 ขั้น|จอคลัง · รายงาน|ข้อมูลหลัก','4 menu groups (v3.96): งานของฉัน · Shipment 5 ขั้น · จอคลัง/รายงาน · ข้อมูลหลัก');
  ok(grps.map(g=>[...g.querySelectorAll('.navbtn')].map(b=>b.dataset.page).join()).join(' / ')==='mywork / dashboard,calculate,dimension,schedule,booking,history / andon,mgmt / parts,dest,users','pages sit in the right group');
  ok(d.querySelectorAll('nav .navbtn').length===12&&d.querySelector('.topwrap nav'),'all 12 menu buttons kept (v3.86 + งานของฉัน, Andon), still inside .topwrap');
  ok(/@media\(min-width:1000px\)\{[\s\S]*nav\{position:fixed;top:0;left:0;bottom:0;width:var\(--sbw\)/.test(css),'wide screens: the menu is a fixed left sidebar');
  ok(/body \.top\{margin-left:var\(--sbw\)\}body \.layout\{padding-left:var\(--sbw\)\}/.test(css),'wide screens: header and page content start right of the sidebar');
  ok(/\.ngrp\{display:contents\}\.nglab,\.nbrand\{display:none\}/.test(css),'narrow screens: group labels hidden, buttons stay one tab bar');
  // permissions: a group whose pages are all hidden loses its label
  const set=(pages)=>{d.querySelectorAll('.navbtn').forEach(b=>b.style.display=pages.includes(b.dataset.page)?'':'none');w.navGroupsSync()};
  set(['dashboard','booking']);
  ok(grps.map(g=>g.classList.contains('nghide')).join()==='true,false,true,true','group with no allowed page is hidden (viewer with 2 Shipment pages)');
  set(['dashboard','parts']);
  ok(grps.map(g=>g.classList.contains('nghide')).join()==='true,false,true,false','group shows again when one of its pages is allowed');
  // clicking still switches pages
  w.showPage('history');
  ok(d.getElementById('history').classList.contains('active')&&d.querySelector('.navbtn[data-page="history"]').classList.contains('active'),'showPage still opens the page and marks its menu item active');
  ok(errs.length===0,'no script errors '+errs.join('|'));
  console.log(fail?'FAILED '+fail:'ALL PASSED');process.exit(fail?1:0);
},400);
