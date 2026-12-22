#!/usr/bin/env node
// Measures every plan of an order set with one index.html and writes one JSON result.
// Usage:
//   node measure.js --html <index.html> --data <dir> --out <result.json> [--random 40] [--seed 20261221] [--container 40HC] [--only RND-13,RND-21]
// <dir>/manual.json (optional): plans the warehouse arranged BY HAND, as saved ([{planId, models, allocations, summary, manualStack, manualLayout}]).
// Each is measured as saved and set next to the program's own plan for the same order (fields manual / vsManual): the lessons the program has not learned yet.
// <dir> must hold plans.json (app format: [{planId, models:[{model,planQty,...}]}]) and parts.json (app format, fromPart()).
// Real order data stays outside the repo (see SKILL.md, step 1).
const fs = require('fs');
const path = require('path');

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
for (const k of ['html', 'data', 'out']) if (!args[k]) { console.error('missing --' + k); process.exit(2); }
const RANDOM = +(args.random ?? 40), SEED = +(args.seed ?? 20261221), CONTAINER = args.container || '40HC';

const repo = path.resolve(__dirname, '../../../..');
const { JSDOM } = require(path.join(repo, 'node_modules/jsdom'));
const html = fs.readFileSync(args.html, 'utf8');
const plans = JSON.parse(fs.readFileSync(path.join(args.data, 'plans.json')));
const parts = JSON.parse(fs.readFileSync(path.join(args.data, 'parts.json')));

function rnd(seed) { return () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }; }

(async () => {
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'https://clc.test/' });
  const w = dom.window, d = w.document, errs = [];
  w.addEventListener('error', e => errs.push(e.message));
  w.alert = m => errs.push('alert: ' + m); w.confirm = () => true; w.toast = () => {};
  await new Promise(r => setTimeout(r, 250));
  const $ = id => d.getElementById(id);
  w.parts = parts;
  const MAX_H = w.eval('typeof MIX_MAX_H!=="undefined"?MIX_MAX_H:130');
  const SOLO_H = w.eval('typeof MIX_SOLO_H!=="undefined"?MIX_SOLO_H:MIX_MAX_H');   // v3.109: no stacking -> this height

  // Random orders: always picked from the SAME sorted part list, so the set does not depend on DB row order.
  const good = parts.filter(p => p.qtyCarton > 0 && p.qtyPallet > 0 && p.cartonW > 0 && p.cartonH > 0 && p.cartonD > 0 &&
    p.palletH > 13 && p.palletH <= 200 && p.grossPallet > 0 && p.palletW >= 60).sort((a, b) => a.model < b.model ? -1 : 1);
  const r = rnd(SEED), orders = [];
  for (let i = 0; i < RANDOM; i++) {
    const k = 3 + Math.floor(r() * 10), ms = [];
    for (let j = 0; j < k; j++) {
      const p = good[Math.floor(r() * good.length)];
      if (ms.some(m => m.model === p.model)) continue;
      ms.push({ model: p.model, planQty: Math.max(1, Math.round(p.qtyPallet * (0.3 + r() * 4.7))), actualQty: null, packingModel: p.model });
    }
    orders.push({ planId: 'RND-' + String(i + 1).padStart(2, '0'), models: ms });
  }
  const all = plans.map(p => ({ planId: p.planId, real: true, models: (p.models || []).map(m => {
    const x = { model: m.model, planQty: m.planQty, actualQty: m.actualQty ?? null, packingModel: m.packingModel || m.model };
    if (m.inv) x.inv = m.inv; return x; }) })).concat(orders)
    .filter(o => !args.only || args.only.split(',').includes(o.planId));   // --only: a few orders, for quick checks while working

  const out = [];
  for (const o of all) {
    const before = errs.length;
    w.models = JSON.parse(JSON.stringify(o.models)); w.allocations = [];
    w.eval('manualStack=[];manualLayout=[];autoStackInfo=null');
    $('containerType').value = CONTAINER; $('autoStackY').checked = true; $('stackPallet').checked = true;
    w.setContainerType(); w.generateAllocations(); w.renderCalc();
    const b = w.makePlanBase(), fo = w.floorOver(), st = w.planStacking();
    const posH = st.positions.map(ps => ps.reduce((h, pl) => h + (+pl.h || 0), 0));
    // the 130 cm rule is for pallets standing on the floor (Layer 1). A Mix put back together on TOP of a stacked pair (topFree, relaxTopMixGroups)
    // may be taller: it only has to stay under the container ceiling with the pallet below it (README: Layer 2 is not levelled) -> counted apart, and the
    // ceiling itself is checked on every position (tooHigh).
    const mixRows = b.allocations.filter(a => a.mixGroup && a.mixGroup !== 'N'), floorMix = mixRows.filter(a => !a.topFree), mixH = floorMix.map(a => +a.palletH || 0);
    const contH = w.contHeight(), topRows = mixRows.filter(a => a.topFree && +a.palletH > MAX_H);
    // v3.109: a plan with NOTHING stacked (pallets = floor positions) may have pallets up to MIX_SOLO_H; with any stacking the floor pallets keep MAX_H.
    // A one-layer top-up of a full pallet (soloTop) is a single-Model pallet above its Part Master quantity: checked against the same limit.
    const pal = b.summary.pallets, limH = pal - st.floorUsed > 0 ? MAX_H : SOLO_H;
    const tallTop = b.allocations.filter(a => +a.soloTop > 0 && +a.palletH > limH + 1e-6);
    // layer quality of the Mix pallets: layers that mix Models, and how far cartons stand over the pallet edge (cm, X + Y)
    const mixL = w.calculateMixPalletLayouts().flatMap(g => g.stack || []);
    const mixedLayers = mixL.filter(x => (x.layer.byModel || []).length > 1).length;
    // a layer more than 1 % fuller standing on a layer of the same height (the emptier layer should be higher)
    const fillInv = w.calculateMixPalletLayouts().reduce((t, g) => t + (g.stack || []).reduce((u, x, i, a) => u + (i && !x.partial && !a[i - 1].partial && Math.abs(x.h - a[i - 1].h) <= 0.5 && x.layer.fillPercent > a[i - 1].layer.fillPercent + 1 ? 1 : 0), 0), 0);
    const overSum = Math.round(mixL.reduce((t, x) => t + (+x.layer.overX || 0) + (+x.layer.overY || 0), 0) * 10) / 10;
    const want = {}, got = {};
    o.models.forEach(m => { want[m.model] = (want[m.model] || 0) + (+(m.actualQty ?? m.planQty) || 0); });  // actualQty overrides planQty, as in the app
    b.allocations.forEach(a => { got[a.shipmentModel] = (got[a.shipmentModel] || 0) + (+a.qtyPallet || 0); });
    const qtyMissing = Object.keys(want).filter(k => Math.abs((got[k] || 0) - want[k]) > 1e-6).map(k => `${k}: ${got[k] || 0}/${want[k]}`);
    out.push({
      id: o.planId, real: !!o.real, models: o.models.length, qty: b.summary.qty,
      floor: st.floorUsed, physical: st.physical, pallets: b.summary.pallets, skids: b.summary.skids,
      gross: Math.round(b.summary.gross * 10) / 10, net: Math.round(b.summary.net * 10) / 10,
      maxStackH: Math.max(0, ...posH), maxMixH: Math.max(0, ...mixH), mixOver130: mixH.filter(h => h > limH + 1e-6).length + tallTop.length, heightLimit: limH,
      mixOverRows: floorMix.filter(a => +a.palletH > limH + 1e-6).concat(tallTop).map(a => `${a.mixGroup} ${a.shipmentModel} ${Math.round(a.palletH * 10) / 10}cm`),
      topOver130: topRows.map(a => `${a.mixGroup} ${a.shipmentModel} ${Math.round(a.palletH * 10) / 10}cm (top of a pair)`),
      tooHigh: posH.filter(h => h > contH + 1e-6).length,
      mixLayers: mixL.length, mixedLayers, overSum, fillInv,
      over: !!fo.over, overMsg: fo.over ? String(fo.msg).split('\n')[0] : '', qtyMissing,
      errors: errs.slice(before).filter(e => !/^alert/.test(e))
    });
  }
  // Hand-arranged plans: the saved plan measured as it is (withPlanCtx = the app's own read-only view of a saved plan) against the program's plan above.
  // Order of what counts: fits the container > fewer pallets > fewer pallets stacked (pallets - positions) > fewer floor positions. A hand plan that breaks the height rule the
  // program must keep (130 cm; v3.109+: MIX_SOLO_H when nothing is stacked) is not counted as a loss: it is listed as "manual-over-rule".
  const manualF = path.join(args.data, 'manual.json');
  const manual = fs.existsSync(manualF) ? JSON.parse(fs.readFileSync(manualF)) : [];
  for (const mp of manual) {
    const o = out.find(x => x.id === mp.planId); if (!o) continue;
    const m = w.withPlanCtx({ models: mp.models, allocations: mp.allocations, manualStack: mp.manualStack, manualLayout: mp.manualLayout, summary: mp.summary, shipmentType: (mp.summary || {}).containerType }, () => {
      const st = w.planStacking(), posH = st.positions.map(ps => ps.reduce((h, pl) => h + (+pl.h || 0), 0));
      const floorH = st.pls.filter(pl => !pl.doubled && !st.pairs.some(x => x.top === pl)).map(pl => +pl.h || 0);   // single pallets standing on the floor (a Stack = Y row is 2 Part Master pallets)
      const pallets = w.physicalPalletCount();
      return { pallets, floor: st.floorUsed, stacked: Math.max(0, pallets - st.floorUsed), maxH: Math.round(Math.max(0, ...floorH) * 10) / 10,
        over: !!w.floorOver().over, tooHigh: posH.filter(h => h > w.contHeight() + 1e-6).length };
    });
    const limit = m.stacked ? MAX_H : SOLO_H, key = x => [x.over ? 1 : 0, x.pallets, x.stacked, x.floor];
    const a = { over: o.over, pallets: o.pallets, stacked: Math.max(0, o.pallets - o.floor), floor: o.floor }, ka = key(a), km = key(m);
    const cmp = ka.findIndex((v, i) => v !== km[i]), sign = cmp < 0 ? 0 : Math.sign(ka[cmp] - km[cmp]);
    o.manual = m; o.gapPallets = o.pallets - m.pallets;
    o.vsManual = m.maxH > limit + 1e-6 || m.tooHigh ? 'manual-over-rule' : sign < 0 ? 'better' : sign > 0 ? 'worse' : 'same';
  }
  fs.writeFileSync(args.out, JSON.stringify({ html: path.resolve(args.html), seed: SEED, random: RANDOM, out }, null, 1));
  manual.forEach(mp => { const o = out.find(x => x.id === mp.planId); if (o && o.manual) console.log(`  hand plan ${o.id}: program ${o.pallets} pallets / ${o.floor} positions / ${Math.max(0, o.pallets - o.floor)} stacked · warehouse ${o.manual.pallets} / ${o.manual.floor} / ${o.manual.stacked} (max ${o.manual.maxH} cm) -> ${o.vsManual}`); });
  const bad = out.filter(x => x.qtyMissing.length || x.mixOver130 || x.tooHigh || x.errors.length);
  console.log(`measured ${out.length} orders (${plans.length} real + ${RANDOM} random) -> ${args.out}; problem orders: ${bad.length}`);
})();
