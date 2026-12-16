// v3.70 · Part Master Import from AS400 (T21 Excel): only Models that are NOT in the system yet are added; Models already there are left out and never changed.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=m=>errs.push('alert '+m);
 // browser APIs that jsdom does not have (Chrome / Edge do)
 w.DecompressionStream=DecompressionStream;w.Response=Response;w.TextDecoder=TextDecoder;
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const P=(m,o)=>Object.assign({model:m,description:'OLD '+m,oem:'',rev:'',qtyCarton:240,cartonW:1,cartonH:1,cartonD:1,cartonCBM:0,grossCarton:16.8,qtyPallet:5760,palletW:110,palletH:120,palletD:110,palletCBM:0,grossPallet:391.68,netPC:0.07,netPallet:0.07},o||{});
 w.parts=[P('CDX-M9226ZT'),P('CD-1927ZH/XNWL')];const before=JSON.stringify(w.parts);
 // page
 ok(!!$('partImpBtn')&&/Import AS400/.test($('partImpBtn').textContent)&&$('partImpFile').accept.includes('.xlsx'),'Part Master page: "⬆ Import AS400 (Excel)" button + file picker (.xlsx / .csv)');
 // 1. read the Excel file (zip + XML, no extra library)
 const buf=fs.readFileSync(path.join(__dirname,'fixtures','as400_t21_sample.xlsx'));
 const rows=await w.readXlsxRows(new Uint8Array(buf).buffer);
 ok(rows.length===9&&rows[0][0]==='Q41MODL'&&rows[0][17]==='Q41NTWTP','reads the sheet: header Q41MODL … Q41NTWTP + 8 rows');
 ok(rows[2][0]==='AVH-0039ZS99/XNJP'&&rows[2][1]==='COLOR MONITOR W/TUNER AMP FOR CAR'&&rows[2][6]===64.7&&rows[2][13]===1.44474,'text (shared strings) and numbers come through exactly');
 // 2. compare with the system
 const r=w.masterImportParse(rows,'as400_t21_sample.xlsx');
 ok(r.cols===18,'all 18 AS400 columns recognised');
 ok(r.total===7&&r.existing===2&&r.dup===1,'7 Models in the file: 2 already in the system (" CDX-M9226ZT" with a leading space, "cd-1927zh/xnwl" in lower case), 1 repeated in the file ('+JSON.stringify({t:r.total,e:r.existing,d:r.dup})+')');
 ok(r.fresh.map(x=>x.p.model).join()==='AVH-0039ZS99/XNJP,CPP4233-/XN,FH-P4100ZF/XN/NEW,NVF-0749ZS08/XNJP','new Parts only: '+r.fresh.map(x=>x.p.model).join(', '));
 const a=r.fresh[0].p;
 ok(a.description==='COLOR MONITOR W/TUNER AMP FOR CAR'&&a.rev==='Y'&&a.qtyCarton===2&&a.qtyPallet===24&&a.cartonW===64.7&&a.palletW===110&&a.cartonH===35.8&&a.palletH===119.4&&a.cartonD===48.4&&a.palletD===110&&a.cartonCBM===0.1121&&a.palletCBM===1.44474&&a.grossCarton===7&&a.grossPallet===84&&a.netPC===1.75&&a.netPallet===3.5,'AS400 column -> Part Master field, values as in the file (weights too): Q41CTN→Qty/Carton, Q41CTNP→Qty/Pallet, Q41DIMW/H/D(P)→W/H/D, Q41M3(P)→CBM, Q41GSWT(P)→Gross, Q41NTWT→Net/PC, Q41NTWTP→Net/Pallet');
 ok(r.fresh[0].on&&!r.fresh[2].on&&r.fresh[2].warn.length===5,'a new Model with no data at all (FH-P4100ZF/XN/NEW) is listed but not ticked, with its gaps shown');
 // 3. preview
 w.MIMP=r;w.eval('MIMP=window.MIMP');w.masterImportShow();
 const body=$('masterImpBody').textContent;
 ok($('masterImpModal').classList.contains('open')&&/มีในระบบแล้ว \(ข้าม ไม่แก้\) 2/.test(body)&&/Part ใหม่ 4/.test(body)&&$('masterImpBody').querySelectorAll('tbody tr').length===4,'preview: "มีในระบบแล้ว (ข้าม ไม่แก้) 2" · "Part ใหม่ 4" · 4 lines');
 ok($('masterImpGo').textContent==='เพิ่ม 3 Part ใหม่เข้าระบบ','button counts the ticked lines: 3');
 w.masterImportOn(1,false);ok($('masterImpGo').textContent==='เพิ่ม 2 Part ใหม่เข้าระบบ','untick a line -> 2');w.masterImportOn(1,true);
 // 4. add: only the ticked new Parts; Parts already in the system untouched
 w.confirm=()=>true;let sent=null;const local=w.masterImportInsert;w.masterImportInsert=async rows=>{sent=rows.map(p=>p.model);return local(rows)};
 await w.masterImportCommit();
 ok(sent&&sent.join()==='AVH-0039ZS99/XNJP,CPP4233-/XN,NVF-0749ZS08/XNJP','sent to the database: the 3 ticked new Parts only');
 ok(w.parts.length===5&&JSON.stringify(w.parts.slice(0,2))===before,'Part Master: 2 + 3 = 5 records; the 2 records already there are exactly as before');
 ok(!$('masterImpModal').classList.contains('open')&&/AVH-0039ZS99\/XNJP/.test($('partTable').textContent)&&/AVH-0039ZS99\/XNJP/.test($('modelList').innerHTML),'pop-up closes; the new Part is in the Part Master list and the Model picker');
 // import the same file again: nothing new
 const r2=w.masterImportParse(rows,'again');ok(r2.existing===5&&r2.fresh.length===1&&r2.fresh[0].p.model==='FH-P4100ZF/XN/NEW','same file again: 5 already in the system, only the unticked empty one is still new');
 // CSV and Part Master labels (the CLC template) work too
 const csv='Model Code,Description,Qty/Carton (PCS),Carton CBM (m3)\n"NEW-1, X",Item,10,0.05\nCDX-M9226ZT,dup,1,1\n';
 const r3=w.masterImportParse(w.readCsvRows(csv),'x.csv');ok(r3.fresh.length===1&&r3.fresh[0].p.model==='NEW-1, X'&&r3.fresh[0].p.qtyCarton===10&&r3.fresh[0].p.cartonCBM===0.05&&r3.existing===1,'CSV with the Part Master labels (Model Code, Qty/Carton (PCS), Carton CBM (m3)) also works');
 ok(w.masterImportParse([['A','B'],['x','y']],'bad').error,'a file without a Model column is refused with a message');
 let msg='';try{w.zipOpen(new Uint8Array([1,2,3,4]).buffer)}catch(e){msg=e.message}ok(/\.xlsx/.test(msg),'a file that is not .xlsx -> "Save As .xlsx" message');
 // cloud: INSERT only, existing Models are never updated
 const sb=fs.readFileSync(path.join(__dirname,'..','supabase.js'),'utf8'),fn=(sb.match(/window\.masterImportInsert=async function[\s\S]*?return out\};/)||[''])[0];
 ok(/upsert\(chunk\.map\(toPart\),\{onConflict:'model',ignoreDuplicates:true\}\)/.test(fn)&&!/\.update\(/.test(fn)&&/need\('parts'\)/.test(fn),'cloud: INSERT … ON CONFLICT (model) DO NOTHING (ignoreDuplicates), needs the Part Master edit right, no update');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
