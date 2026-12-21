// v3.87 · สุขภาพข้อมูล Part Master (roadmap 2.13, read only) + AS400 Import lists the numbers that differ for Models already in the system (still never changes them)
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=m=>errs.push('alert '+m);
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const P=(m,o)=>Object.assign({model:m,description:'D',oem:'',rev:'',qtyCarton:4,cartonW:61.9,cartonH:27.5,cartonD:42.8,cartonCBM:0.07285,grossCarton:8.7,qtyPallet:64,palletW:110,palletH:123,palletD:110,palletCBM:1.4883,grossPallet:139.2,netPC:2.175,netPallet:2.175},o||{});
 const Z=m=>P(m,{qtyCarton:0,cartonW:0,cartonH:0,cartonD:0,cartonCBM:0,grossCarton:0,qtyPallet:0,palletW:0,palletH:0,palletD:0,palletCBM:0,grossPallet:0,netPC:0,netPallet:0});
 w.parts=[
  P('GOOD-1'),                                                                  // 16 cartons, 4 layers x 27.5 + 13 = 123: clean
  P('GROSS-1',{grossPallet:104.4}),                                             // 12 cartons' weight on a 16-carton pallet
  P('NETPAL-1',{netPallet:8}),                                                  // the app multiplies Net Weight/Pallet by the pieces
  P('LAYER-1',{palletH:100,palletCBM:0}),                                       // 3.2 layers with the base, 3.6 without; CBM 0
  P('QTY-1',{qtyPallet:50,grossPallet:108.75}),                                // 12.5 cartons
  P('NET-1',{netPC:2.5,netPallet:2.5}),                                         // 4 x 2.5 = 10 > 8.7 gross per carton
  P('P99-1',{cartonW:99,cartonD:99,cartonH:99,qtyCarton:6,qtyPallet:6,palletW:99,palletD:99,palletH:99,cartonCBM:0.9703,palletCBM:0.9703,grossCarton:99,grossPallet:99,netPC:99,netPallet:99}),
  P('BIG-1',{palletD:1101,palletCBM:16.71}),                                    // 110 typed as 1101
  P('LOOSE-1',{qtyCarton:12,qtyPallet:12,palletW:61.9,palletD:42.8,palletH:27.5,palletCBM:0.07285,grossPallet:8.7,netPC:0.7,netPallet:0.7}), // one carton = no pallet: no pallet checks
  Z('DUP-1/XN/ES'),P('DUP-1/XNES'),Z('EMPTY-1')];
 w.plans=[{planId:'PL1',models:[{model:'GROSS-1',packingModel:'GROSS-1',planQty:64}],allocations:[{packingModel:'NETPAL-1'}]}];
 const before=JSON.stringify(w.parts);
 const h=w.masterHealth(w.parts,w.pmhUsedModels()),by=m=>(h.rows.find(r=>r.p.model===m)||{issues:[]}),ks=m=>by(m).issues.map(x=>x.k).sort().join();
 ok(!h.rows.find(r=>r.p.model==='GOOD-1')&&!h.rows.find(r=>r.p.model==='LOOSE-1'),'clean rows (a 16-carton pallet of 4 whole layers, a loose-carton record) are not listed');
 ok(ks('GROSS-1').includes('gross')&&/ควรราว 139\.2/.test((by('GROSS-1').issues.find(x=>x.k==='gross')||{}).t),'Gross/Pallet 104.4 on 16 cartons x 8.7 -> "ควรราว 139.2"');
 ok(ks('NETPAL-1')==='netgross,netgross,netpal'||ks('NETPAL-1')==='netpal','Net Weight/Pallet 8 vs Net/PC 2.175 is flagged ('+ks('NETPAL-1')+')');
 ok(ks('LAYER-1')==='cbm,layer','Pallet H 100 = not whole layers + Pallet CBM 0 ('+ks('LAYER-1')+')');
 ok(ks('QTY-1')==='qty','Qty/Pallet 50 / Qty/Carton 4 = 12.5 cartons');
 ok(ks('NET-1').split(',').every(k=>k==='netgross'),'Net/PC x Qty/Carton > Gross/Carton');
 ok(ks('P99-1').includes('ph99'),'99 x 99 x 99 placeholder');
 ok(ks('BIG-1').includes('big'),'a side over 300 cm (1101)');
 ok(ks('DUP-1/XN/ES').includes('dup')&&ks('DUP-1/XNES').includes('dup')&&ks('DUP-1/XN/ES').includes('empty'),'two codes that differ only by "/" are both flagged; the empty one is also "ไม่พร้อมคำนวณ"');
 ok(ks('EMPTY-1')==='empty','an all-zero row gets only "ไม่พร้อมคำนวณ" (no noise from the other checks)');
 ok(h.rows[0].used&&h.rows[1].used&&!h.rows[2].used&&h.usedBad===2&&['GROSS-1','NETPAL-1'].includes(h.rows[0].p.model),'Models a plan uses (models[] and allocations[]) come first: '+h.usedBad);
 ok(h.counts.gross===1&&h.counts.dup===2&&h.counts.empty===2,'counts per check '+JSON.stringify(h.counts));
 // page
 w.showPage('parts');ok($('partHealthBtn')&&$('partHealth').style.display==='none','Part Master page: "🩺 สุขภาพข้อมูล" button, panel closed at first');
 w.pmhToggle();const box=$('partHealth');
 ok(box.style.display===''&&/ตรวจ 12 Model/.test(box.textContent)&&/แผนใช้อยู่ 2 Model/.test(box.textContent)&&box.querySelectorAll('tr.pmhrow').length===h.rows.length,'panel: summary + one line per suspect row ('+box.querySelectorAll('tr.pmhrow').length+')');
 ok(/ใช้ในแผน/.test(box.querySelector('tr.pmhrow').textContent)&&/ดูอย่างเดียว/.test(box.textContent),'used rows marked "ใช้ในแผน"; the panel says it is read only');
 w.pmhPick('gross');ok(box.querySelectorAll('tr.pmhrow').length===1&&/GROSS-1/.test(box.textContent),'a check button filters the list');w.pmhPick('gross');
 w.eval('PMH.used=true');w.renderPartHealth();ok(box.querySelectorAll('tr.pmhrow').length===2,'"เฉพาะที่แผนใช้" -> 2 rows');w.eval('PMH.used=false');w.renderPartHealth();
 ok(box.querySelectorAll('button').length>=h.rows.length,'Edit button per row (opens the normal Part dialog)');
 w.clcCan=p=>p!=='parts.edit';w.renderPartHealth();ok(![...box.querySelectorAll('tr.pmhrow button')].length,'no parts.edit right -> no Edit buttons');delete w.clcCan;
 const csv=w.pmhCsv(w.masterHealth(w.parts,w.pmhUsedModels())).replace(/^\ufeff/,'').split('\n');
 ok(csv.length===h.rows.length+1&&/^Model,ใช้ในแผน,ปัญหา,รายละเอียด,qtyCarton/.test(csv[0])&&/^GROSS-1,ใช่,|^NETPAL-1,ใช่,/.test(csv[1]),'Export CSV: header + one line per row, used first');
 w.renderParts();ok(box.style.display===''&&box.querySelectorAll('tr.pmhrow').length===h.rows.length,'the panel stays in step when the Part list is redrawn');
 w.pmhToggle();ok(box.style.display==='none','button closes the panel');
 ok(JSON.stringify(w.parts)===before,'Part Master unchanged (read only)');
 // AS400 Import: differences for Models already in the system (read only)
 const rows=[['Q41MODL','Q41CTN','Q41DIMHP','Q41GSWTP','Q41DIMW'],['GOOD-1',4,123,139.2,61.9],['GROSS-1',4,123,139.2,''],['LAYER-1',4,123,139.2,61.9],['NEW-9',10,100,50,30]];
 const r=w.masterImportParse(rows,'t21.xlsx');
 const ch=Object.fromEntries((r.changed||[]).map(x=>[x.model,x.diffs.map(dd=>dd.k+':'+dd.sys+'>'+dd.file).join()]));
 ok(r.existing===3&&r.fresh.length===1,'existing 3, new 1 (as before)');
 ok(!ch['GOOD-1']&&ch['GROSS-1']==='grossPallet:104.4>139.2'&&ch['LAYER-1']==='palletH:100>123','differences listed: GROSS-1 Gross/Pallet 104.4 -> 139.2, LAYER-1 Pallet H 100 -> 123; an empty cell in the file is not a difference');
 w.eval('MIMP=null');w.MIMP=r;w.eval('MIMP=window.MIMP');w.masterImportShow();
 const df=$('masterImpDiff').textContent;
 ok(/ต่างจาก AS400 2 Model/.test(df)&&/ระบบ 104.4 → AS400 139.2/.test(df)&&/ระบบไม่แก้ให้/.test(df)&&$('masterImpBody').querySelectorAll('tbody tr').length===1,'preview shows "ต่างจาก AS400 2 Model" in its own box; the new-Part table keeps 1 line');
 ok(JSON.stringify(w.parts)===before,'the Import does not change Models already in the system');
 ok(errs.length===0,'no script errors'+(errs.length?' '+errs.join(' | '):''));
 console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0)})();
