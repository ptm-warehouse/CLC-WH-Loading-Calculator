// Audit evidence (docs/audit): reproduce the worked examples and edge cases of 01_audit_report.md and 02_user_guide_wi.md
// with the REAL calculation engine (index.html) and MOCK Part Master rows (no customer data).
// Run from the repo root:   node docs/audit/evidence/run_examples.js
// Read-only: loads index.html in jsdom, changes nothing on disk, does not talk to Supabase.
const path = require('path');
const fs = require('fs');
const { JSDOM } = require('jsdom');

const html = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'index.html'), 'utf8');
const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://clc.test/' });
const w = dom.window;
const alerts = [];
w.alert = m => alerts.push(String(m));
w.confirm = () => true;
const n = v => Number(v) || 0;
const TARE = 7; // PALLET_TARE_KG, index.html:619

// Mock Part Master row. netPallet follows the production meaning (weight per PIECE, see README v3.69).
const part = (model, o) => Object.assign({ model, description: 'Mock ' + model, qtyCarton: 10, cartonD: 40, cartonW: 30, cartonH: 28, qtyPallet: 200, palletD: 110, palletW: 110, palletH: 125, netPC: 1.2, grossCarton: 13, grossPallet: 260, netPallet: 1.2 }, o || {});
const P2 = [
  part('MDL-B200', { qtyCarton: 10, cartonD: 55, cartonW: 36, cartonH: 28, qtyPallet: 240, palletH: 125, grossCarton: 12.5, grossPallet: 308, netPC: 1.15, netPallet: 1.15 }),
  part('MDL-C300', { qtyCarton: 20, cartonD: 40, cartonW: 30, cartonH: 28, qtyPallet: 360, palletH: 125, grossCarton: 14, grossPallet: 259, netPC: 0.62, netPallet: 0.62 }),
  part('MDL-D400', { qtyCarton: 6, cartonD: 52, cartonW: 36, cartonH: 30, qtyPallet: 144, palletH: 133, grossCarton: 16, grossPallet: 391, netPC: 2.4, netPallet: 2.4 }),
  part('MDL-E500', { qtyCarton: 4, cartonD: 72, cartonW: 48, cartonH: 35, qtyPallet: 48, palletH: 118, grossCarton: 21, grossPallet: 259, netPC: 4.8, netPallet: 4.8 })
];

function run(name, orders, parts, opt) {
  opt = opt || {};
  const d = w.document;
  w.parts = parts; w.allocations = []; w.manualStack = []; w.manualLayout = [];
  w.models = orders.map(([m, q, a]) => ({ model: m, planQty: q, actualQty: a == null ? null : a, packingModel: m }));
  d.getElementById('stackPallet').checked = opt.stackOn !== false;
  d.getElementById('autoStackY').checked = opt.autoY !== false;
  w.generateAllocations(); w.renderCalc();
  const st = w.planStacking(), fo = w.floorOver();
  const goods = w.allocations.reduce((s, a) => s + n(a.grossKgPallet), 0);
  const units = w.physicalPalletCount();
  const skids = (() => { const k = new Map(); w.allocations.forEach((a, i) => { const g = String(a.mixGroup || '').trim(); const mix = g && !['n', 'no'].includes(g.toLowerCase()); k.set(mix ? 'mix:' + g.toLowerCase() : 'row:' + i, mix ? 1 : (w.isDoubled(a) ? 2 : 1)); }); return [...k.values()].reduce((s, x) => s + x, 0); })();
  return {
    name,
    physicalPalletShown: units,
    realSkids: skids,
    floor: st.floorUsed + ' / ' + st.cap,
    pairs: st.pairs.length,
    saveBlocked: !!fo.over,
    netKg: +w.allocations.reduce((s, a) => s + n(a.netKg), 0).toFixed(1),
    grossKgSystem: +(goods + units * TARE).toFixed(1),
    grossKgRealSkids: +(goods + skids * TARE).toFixed(1),
    cbm: +w.calculateTotalCBM().toFixed(3),
    autoStack: w.autoStackInfo ? { models: w.autoStackInfo.models, before: w.autoStackInfo.before, after: w.autoStackInfo.after } : null,
    mix: w.calculateMixPalletLayouts().map(g => ({ group: g.group, height: g.totalHeight, layers: g.stack.map(x => x.layer.byModel.map(b => b.model + '×' + b.count).join(' + ')) })),
    rows: w.allocations.map(a => [a.shipmentModel, a.stack, a.mixGroup, n(a.qtyPallet), n(a.ctnNo), n(a.palletH)].join(' | '))
  };
}

setTimeout(() => {
  const out = [];
  out.push(run('4.3 normal', [['MDL-A100', 500]], [part('MDL-A100')]));
  out.push(run('4.4 mix + stack (Auto Stack = Y)', [['MDL-B200', 2050], ['MDL-C300', 2400], ['MDL-D400', 1180], ['MDL-E500', 300]], P2));
  out.push(run('4.4 variant (Auto Stack = Y off, 2-high pairs)', [['MDL-B200', 2050], ['MDL-C300', 2400], ['MDL-D400', 1180], ['MDL-E500', 300]], P2, { autoY: false }));
  out.push(run('4.5 over capacity', [['MDL-B200', 3600], ['MDL-C300', 4300], ['MDL-D400', 2100], ['MDL-E500', 520]], P2));
  out.push(run('edge: Qty/Pallet = 0', [['MDL-Z0', 105]], [part('MDL-Z0', { qtyPallet: 0 })]));
  out.push(run('edge: all packing data = 0', [['MDL-ZERO', 300]], [part('MDL-ZERO', { qtyCarton: 0, cartonD: 0, cartonW: 0, cartonH: 0, qtyPallet: 0, palletD: 0, palletW: 0, palletH: 0, netPC: 0, grossCarton: 0, grossPallet: 0, netPallet: 0 })]));
  out.push(run('edge: Actual Qty = -50', [['MDL-A100', 500, -50]], [part('MDL-A100')]));
  out.push(run('edge: Net Weight/Pallet typed as per-pallet 240', [['MDL-A100', 500]], [part('MDL-A100', { netPallet: 240 })]));
  out.push({ name: 'edge: dmyParse', buddhistYear: w.dmyParse('21/12/2569'), gregorian: w.dmyParse('21/12/2026'), invalidDate: w.dmyParse('31/02/2026') });
  console.log(JSON.stringify({ engine: 'index.html (v3.75.0)', results: out, alerts }, null, 1));
  process.exit(0);
}, 300);
