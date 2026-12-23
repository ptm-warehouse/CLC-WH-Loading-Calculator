// Pictures of the Manual Pallet steps in the user guide (guide/manual-*.png), taken from the real screen with SAMPLE data only.
// Run again after those screens change:  node docs/guide-shots.js   (needs playwright + chromium; then shrink, see the end of the file)
const path = require('path'), root = path.join(__dirname, '..');
let pw; try { pw = require('playwright'); } catch (e) { pw = require(require('child_process').execSync('npm root -g').toString().trim() + '/playwright'); }
(async () => {
  const b = await pw.chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/*', r => r.request().url().startsWith('file:') ? r.continue() : r.abort());
  await p.route('**/supabase.js*', r => r.fulfill({ body: '', contentType: 'application/javascript' }));
  await p.goto('file://' + path.join(root, 'index.html')); await p.waitForTimeout(600);
  await p.evaluate(() => {
    const a = document.getElementById('authScreen'); if (a) a.classList.add('auth-hidden');
    document.querySelector('.layout').style.display = ''; document.body.dataset.role = 'admin'; window.confirm = () => true;
    parts.length = 0;
    [['DEMO-A', 'ตัวอย่าง A'], ['DEMO-B', 'ตัวอย่าง B']].forEach(([m, d]) => parts.push({ model: m, description: d, qtyCarton: 10, cartonD: 55, cartonW: 55, cartonH: 25, qtyPallet: 160, palletD: 110, palletW: 110, palletH: 113, netPC: 1, grossCarton: 12, grossPallet: 200, palletStack: 'N' }));
    showPage('calculate');
    document.getElementById('destination').value = 'ตัวอย่าง'; document.getElementById('shipBy').value = 'Sea';
    models = [{ model: 'DEMO-A', packingModel: 'DEMO-A', planQty: 400 }, { model: 'DEMO-B', packingModel: 'DEMO-B', planQty: 200 }];
    allocations = []; generateAllocations(); renderCalc(); sorWizGo(3);
    const st = document.createElement('style'); st.textContent = '.toast,#toast,.toasts{display:none!important}'; document.head.appendChild(st);
  });
  await p.waitForTimeout(500);
  // ring(targets) draws a red ring with the step number around each target; shot(name, context) crops the picture to the context
  const clear = () => p.evaluate(() => document.querySelectorAll('.shotring').forEach(e => e.remove()));
  const ring = (targets, no) => p.evaluate(([targets, no]) => targets.forEach(sel => {
    const els = [...document.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width); if (!els.length) throw new Error('no target ' + sel);
    const rs = els.map(e => e.getBoundingClientRect()), l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top)), rr = Math.max(...rs.map(r => r.right)), bt = Math.max(...rs.map(r => r.bottom));
    const host = els[0].closest('.modal') || document.body, hr = host === document.body ? { left: -scrollX, top: -scrollY } : { left: -host.scrollLeft, top: -host.scrollTop };
    const d = document.createElement('div'); d.className = 'shotring'; d.style.cssText = 'position:absolute;width:100px'; host.appendChild(d);
    const z = d.getBoundingClientRect().width / 100;   // the page is shown zoomed out: CSS px are not screen px
    d.style.cssText = 'position:absolute;box-sizing:border-box;z-index:99999;pointer-events:none;border:' + 3 / z + 'px solid #e5091f;border-radius:' + 12 / z + 'px;box-shadow:0 0 0 2px #fff;left:' + (l - 6 - hr.left) / z + 'px;top:' + (t - 6 - hr.top) / z + 'px;width:' + (rr - l + 12) / z + 'px;height:' + (bt - t + 12) / z + 'px';
    d.innerHTML = '<span style="position:absolute;left:-13px;top:-15px;width:26px;height:26px;border-radius:50%;background:#e5091f;color:#fff;font:700 15px/26px sans-serif;text-align:center;box-shadow:0 0 0 2px #fff">' + no + '</span>';
    d.firstChild.style.zoom = 1 / z;
  }), [targets, no]);
  const shot = async (name, context, pad = 26) => {
    await p.evaluate(sel => document.querySelector(sel).scrollIntoView({ block: 'center' }), context[0]); await p.waitForTimeout(150);
    const c = await p.evaluate(context => { const rs = context.flatMap(s => [...document.querySelectorAll(s)]).map(e => e.getBoundingClientRect()).filter(r => r.width);
      return { l: Math.min(...rs.map(r => r.left)), t: Math.min(...rs.map(r => r.top)), r: Math.max(...rs.map(r => r.right)), b: Math.max(...rs.map(r => r.bottom)) }; }, context);
    const x = Math.max(0, c.l - pad), y = Math.max(0, c.t - pad);
    await p.screenshot({ path: path.join(root, 'guide', name + '.png'), clip: { x, y, width: Math.min(1100 - x, c.r - c.l + pad * 2), height: Math.min(900 - y, c.b - c.t + pad * 2) } });
  };
  const step = async (name, no, targets, context, pad) => { await clear(); await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), context[0]); await p.waitForTimeout(150); await ring(targets, no); await shot(name, context, pad); };

  await step('manual-1a', 1, ['#sorWizSteps button[data-s="3"]'], ['#sorWizSteps']);
  await step('manual-2', 2, ['#palletPane button[onclick="addManualAllocation()"]'], ['#sorAlloc .section', '#palletPane .toolbar']);
  await p.evaluate(() => addManualAllocation()); await p.waitForTimeout(300);
  await p.evaluate(() => { manSet(0, 30); manFill(1); manSet(1, 20); document.getElementById('manQ0').value = 30; document.getElementById('manQ1').value = 20; });
  await step('manual-3', 3, ['#manQ0', '#manualRows tr:first-child button'], ['#manualModal .modalhead', '#manualModal .tablewrap'], 14);
  await step('manual-4', 4, ['#manualPreview label'], ['#manualModal .tablewrap', '#manualPreview .row'], 24);
  await step('manual-5', 5, ['#manualOk'], ['#manualPreview', '#manualOk'], 16);
  await clear(); await p.evaluate(() => manualConfirm()); await p.waitForTimeout(500);
  await p.evaluate(() => { const w = document.getElementById('allocationWrap'); w.scrollLeft = w.scrollWidth; }); await p.waitForTimeout(200);
  const col = await p.evaluate(() => { const ths = [...document.querySelectorAll('#allocationWrap thead th')]; const i = ths.findIndex(t => /BL/i.test(t.textContent)); ths[i].id = 'shotBL'; [...document.querySelectorAll('#allocations tr')].forEach(tr => tr.children[i] && tr.children[i].classList.add('shotBLc')); return i; });
  if (col < 0) throw new Error('no BL column');
  await p.evaluate(() => { const ths = [...document.querySelectorAll('#allocationWrap thead th')]; const i = ths.findIndex(t => /Pallet D/i.test(t.textContent)); ths[i].id = 'shotH'; [...document.querySelectorAll('#allocations tr')].forEach(tr => tr.children[i] && tr.children[i].classList.add('shotHc')); });
  await clear(); await p.evaluate(() => document.getElementById('allocationWrap').scrollIntoView({ block: 'center' })); await p.waitForTimeout(150);
  await ring(['#shotBL, .shotBLc'], 6); await ring(['#shotH, .shotHc'], 6); await shot('manual-6a', ['#allocationWrap'], 14);
  await step('manual-6b', 6, ['#sorWizSave'], ['#sorWizFoot'], 20);
  // the saved-plan way: Plan Detail -> open in Shipment Order Record
  await clear(); await p.evaluate(() => { plans.push(Object.assign(makePlan(), { planId: 'PTM-DEMO-S-001', requestDate: '2030-01-15', etdPTM: '2030-01-15' })); showPage('dashboard'); planDetailOpen('PTM-DEMO-S-001'); });
  await p.waitForTimeout(500);
  await step('manual-1b', 1, ['#pdCalc'], ['#pdTools'], 60);
  console.log('page errors:', errs.length ? errs : 'none');
  await b.close();
})();
// shrink: python3 -c "from PIL import Image;import glob
// for f in glob.glob('guide/*.png'): im=Image.open(f).convert('RGB'); im.thumbnail((1200,2400)); im.quantize(128).save(f,optimize=True)"
