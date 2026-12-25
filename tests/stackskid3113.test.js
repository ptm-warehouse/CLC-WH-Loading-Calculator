// v3.113 (user 25/12/2026, slip PTM-270104-S-001): pallets stacked on each other are ONE skid. Skid No. = one number per floor position,
// the same on the Slip, Plan Detail, delivery note, calculator table, Sketch and 3D View. "PALLETS" still counts physical pallets.
const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
(async()=>{
 const dom=new JSDOM(html,{runScripts:'dangerously',pretendToBeVisual:true,url:'https://clc.test/'});const w=dom.window,d=w.document,errs=[];w.addEventListener('error',e=>errs.push(e.message));w.alert=()=>{};w.confirm=()=>true;w.toast=()=>{};
 await new Promise(r=>setTimeout(r,250));const $=id=>d.getElementById(id);
 const part=(m,o)=>Object.assign({model:m,description:'NAVIGATION',qtyCarton:4,cartonD:56,cartonW:38,cartonH:28,qtyPallet:128,palletD:110,palletW:110,palletH:122,netPC:2.2,grossCarton:8.7,grossPallet:278,netPallet:2.2,palletStack:'N'},o||{});
 const M=['AVH-0849ZY/XNJP','AVH-0949ZY/XNJP','AVH-0959ZY/XNJP','AVH-2759ZY/XNJP','AVH-2959ZY/XNJP'];
 w.parts=M.map(m=>part(m));w.models=[512,384,704,64,896].map((q,i)=>({model:M[i],planQty:q,actualQty:null,packingModel:M[i]}));w.allocations=[];w.manualStack=[];w.manualLayout=[];
 $('containerType').value='40HC';w.setContainerType();$('autoStackY').checked=false;$('stackPallet').checked=true;w.generateAllocations();w.renderCalc();
 // 21 physical pallets on 20 positions: one hand-made pair (as written on the user's slip), far apart in the list
 let pls=w.simPallets();w.manualStack=[{bottom:w.palRef(pls.find(x=>x.rows[0].shipmentModel===M[4])),top:w.palRef(pls[pls.length-1])}];w.renderCalc();
 let st=w.planStacking();const pr=st.pairs[0];
 ok(st.physical===21&&st.floorUsed===20&&st.pairs.length===1,'case: 21 pallets, 20 positions, 1 stacked pair');
 const nums=[...new Set(st.pls.map(p=>p.skidNum))].sort((a,b)=>a-b);
 ok(nums.length===20&&nums.every((v,i)=>v===i+1),'Skid No. = 1..20, one per floor position');
 ok(pr.bottom.skidNum===pr.top.skidNum&&pr.bottom.skidTag===pr.bottom.skidNum+'A'&&pr.top.skidTag===pr.top.skidNum+'B','the pair shares one number: A bottom, B top');
 const no=String(pr.bottom.skidNum);
 // calculator table
 const cell=seq=>d.querySelector('#allocations .skno[data-seq="'+seq+'"]').textContent;
 ok(cell(pr.bottom.seq)===no&&cell(pr.top.seq)===no,'calculator table: both pallets of the pair show Skid No. '+no);
 ok([...d.querySelectorAll('#allocations .stkpair')].filter(e=>e.textContent==='Stack ×2').length===2,'calculator table: chip "Stack ×2" on both');
 // Slip
 const p=JSON.parse(JSON.stringify(w.makePlan()));p.planId='PTM-270104-S-001';
 ok(p.summary.pallets===21,'PALLETS stays the physical count (21)');
 const firstEnd=doc=>[...doc.querySelectorAll('table.pat td.rng')].map(x=>+x.textContent);
 const sd=new JSDOM(w.slipHtml(p)).window.document,se=firstEnd(sd);
 ok(Math.max(...se)===20&&!sd.querySelector('table.pat .rk.st').textContent.includes('-'),'Slip: Skid No. ends at 20, Stack cell reads "Stack ×2"');
 const sk=w.slipStackData(p);ok(sk.no.size===21&&new Set(sk.no.values()).size===20,'Slip data: 21 pallets -> 20 numbers');
 const notes=w.noteItems(p),all=notes.map(r=>r.pallets).join(', ');ok(!/\b21\b/.test(all)&&/\b20\b/.test(all),'delivery note: Skid No. ranges stop at 20 ('+all+')');
 // Sketch and 3D labels
 const D=w.sketchData(p);ok(D.pairs.length===1&&D.pairs[0].no===pr.bottom.skidNum&&!/>21</.test(D.plan),'Sketch: the pair is one Skid in the floor plan and the stack list');
 const lab=w.eval('SIM3.scene').labels,pl=lab.find(l=>l.kind==='pair');
 ok(lab.length===20&&pl.lines[0].t===no&&pl.lines[1].t.startsWith('▲')&&pl.lines[2].t.startsWith('▼'),'3D: one label per skid; the stacked one reads '+no+' / ▲ / ▼');
 // two stacked pairs listed next to each other (slip rows 1-3 = Skid 1, rows 4-5 = Skid 2): one merged Skid No. cell per stack
 $('autoStackY').checked=false;w.manualStack=[];w.renderCalc();pls=w.simPallets();
 const of=m=>pls.filter(x=>x.rows[0].shipmentModel===m&&x.kind==='full');
 w.manualStack=[{bottom:w.palRef(of(M[0])[0]),top:w.palRef(of(M[0])[1])},{bottom:w.palRef(of(M[1])[0]),top:w.palRef(of(M[1])[1])}];w.renderCalc();st=w.planStacking();
 const p2=JSON.parse(JSON.stringify(w.makePlan()));p2.planId='PTM-270104-S-002';
 const html2=w.allocDetailHtml(p2,p2.summary),s2=new JSDOM(html2).window.document;
 const merged=[...s2.querySelectorAll('td.rng[rowspan="2"]')].map(x=>+x.textContent);
 const two=st.positions.filter(c=>c.length>1).map(c=>c[0].skidNum);
 ok(two.length>=2&&two.every(x=>merged.filter(v=>v===x).length===2),'Plan Detail: each stack has one 1st / End cell over its 2 lines ('+merged.join(',')+')');
 // the merged cells must not shift the columns: every table line has the same number of columns
 const width=t=>{const grid=[];[...t.tBodies[0].rows].forEach((tr,r)=>{grid[r]=grid[r]||[];let c=0;[...tr.cells].forEach(td=>{while(grid[r][c])c++;for(let i=0;i<td.rowSpan;i++)for(let j=0;j<td.colSpan;j++){grid[r+i]=grid[r+i]||[];grid[r+i][c+j]=1}c+=td.colSpan})});return [...new Set(grid.map(g=>g.length))]};
 ok(width(s2.querySelector('table.pat')).length===1,'table stays rectangular ('+width(s2.querySelector('table.pat')).join('/')+')');
 // Stack column between Skid No. and Qty · D×W×H of a stack = one cell with the summed height · light borders
 const head=[...s2.querySelectorAll('table.pat thead tr')][0];const hd=[...head.cells].map(c=>c.textContent);
 ok(/Skid No/.test(hd[2])&&hd[3]==='Stack'&&/Qty\/ Pallet/.test(hd[4]),'columns: Skid No. · Stack รวม · Qty/Pallet ('+hd.slice(0,6).join(' | ')+')');
 const tot=[...s2.querySelectorAll('table.pat td.dim.dsum')];
 ok(tot.length===st.positions.filter(c=>c.length>1).length&&tot.every(td=>td.rowSpan===2)&&tot.map(td=>td.textContent).sort().join()===st.positions.filter(c=>c.length>1).map(c=>'110 × 110 × '+Math.round(c.reduce((t,x)=>t+x.h,0))).sort().join(),'D×W×H of each stack: one cell with the summed height ('+tot.map(t=>t.textContent).join(' | ')+')');
 const gr=[...s2.querySelectorAll('table.pat td.r.dsum')].map(t=>t.textContent).sort().join();
 ok(gr===st.positions.filter(c=>c.length>1).map(c=>Math.round(c.reduce((t,x)=>t+x.gross,0)).toLocaleString('en-US')).sort().join(),'Gross kg of each stack: one cell with the summed weight ('+gr+')');
 ok(/table\.pat tbody tr td,table\.pat tfoot tr td\{border:1px solid/.test(html),'light border on every cell');
 ok(errs.length===0,'no script errors ('+errs.join(' | ')+')');
 console.log(fail?('\n'+fail+' FAILED'):'\nALL PASSED');process.exit(fail?1:0);
})();
