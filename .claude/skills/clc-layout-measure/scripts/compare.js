#!/usr/bin/env node
// Compares two measure.js results and decides whether a layout change may be called "better".
// Usage: node compare.js <before.json> <after.json> [--md <report.md>]
// Exit code: 0 = no regression, 1 = regression found (the change must not ship as is), 2 = bad input.
const fs = require('fs');
const [, , a, b, flag, mdPath] = process.argv;
if (!a || !b) { console.error('usage: compare.js before.json after.json [--md report.md]'); process.exit(2); }
const A = JSON.parse(fs.readFileSync(a)).out, B = JSON.parse(fs.readFileSync(b)).out;
const byId = Object.fromEntries(A.map(x => [x.id, x]));
if (A.length !== B.length || B.some(x => !byId[x.id])) { console.error('order sets differ: same data, seed and --random are required'); process.exit(2); }

const KEYS = ['floor', 'physical', 'pallets', 'gross', 'maxStackH', 'maxMixH', 'mixLayers', 'mixedLayers', 'overSum', 'fillInv'];
const rows = [], regress = [];
let better = 0, same = 0;
for (const y of B) {
  const x = byId[y.id], diff = KEYS.filter(k => x[k] !== y[k]);
  const why = [];
  if (y.qtyMissing.length && y.qtyMissing.join() !== x.qtyMissing.join()) why.push('ยอดไม่ครบ ' + y.qtyMissing.join(', '));
  if (y.mixOver130 > x.mixOver130) why.push(`Mix Pallet เกิน 130 cm ${y.mixOver130}`);
  if (y.errors.length > x.errors.length) why.push('error ' + y.errors[0]);
  // what counts, in this order (user 22/12/2026, from the warehouse's own plans): fits the container > fewer pallets > fewer pallets stacked > fewer floor positions.
  // More floor positions is fine when it saves a pallet or a stacked pallet (PTM-261215-X-002: 21 pallets / 18 positions with 3 stacked -> 20 / 20, nothing stacked).
  const key = o => [o.over ? 1 : 0, o.pallets, Math.max(0, o.pallets - o.floor), o.floor], kx = key(x), ky = key(y), at = ky.findIndex((v, i) => v !== kx[i]);
  if (at >= 0 && ky[at] > kx[at]) why.push(['เกินตู้', 'Pallet ' + x.pallets + '→' + y.pallets, 'ซ้อน ' + kx[2] + '→' + ky[2], 'พื้น ' + x.floor + '→' + y.floor][at]);
  if ((y.tooHigh || 0) > (x.tooHigh || 0)) why.push(`สูงเกินเพดานตู้ ${y.tooHigh} ตำแหน่ง`);
  // more Mix layers for the SAME cartons = worse packing. When the order saves a position or a pallet, cartons from that pallet now sit in a Mix,
  // so the Mix layer count may rise: that is not a regression.
  const saved = y.floor < x.floor || y.physical < x.physical || y.pallets < x.pallets;
  if ((y.mixLayers || 0) > (x.mixLayers || 0) && !saved) why.push(`ชั้น Mix ${x.mixLayers}→${y.mixLayers}`);
  if (y.over && !x.over) why.push('เกินตู้ ' + y.overMsg);
  // hand-arranged plans (manual.json): the program must not fall further behind the warehouse
  const RANK = { better: 0, same: 1, 'manual-over-rule': 1, worse: 2 };
  if (y.vsManual && x.vsManual && (RANK[y.vsManual] > RANK[x.vsManual] || (y.vsManual === 'worse' && x.vsManual === 'worse' && y.gapPallets > x.gapPallets)))
    why.push(`แพ้แผนคลังมากขึ้น (${x.vsManual} → ${y.vsManual}, Pallet ${y.pallets} vs คลัง ${y.manual.pallets})`);
  if (why.length) regress.push({ id: y.id, why });
  else if (diff.length) better++; else same++;
  if (diff.length || why.length) rows.push(`| ${y.id} | ${KEYS.map(k => x[k] === y[k] ? x[k] : `${x[k]}→**${y[k]}**`).join(' | ')} | ${why.join('; ') || 'ok'} |`);
}
const head = `| Order | ${KEYS.join(' | ')} | ผล |\n|---|${KEYS.map(() => '---').join('|')}|---|`;
const tot = (L, k) => Math.round(L.reduce((t, o) => t + (+o[k] || 0), 0) * 10) / 10;
const summary = `orders ${B.length} (real ${B.filter(x => x.real).length}) · ไม่เปลี่ยน ${same} · เปลี่ยนโดยไม่แย่ลง ${better} · แย่ลง/ผิดกฎ ${regress.length} · ชั้นที่ผสม Model ${tot(A, 'mixedLayers')}→${tot(B, 'mixedLayers')} · ล้นขอบรวม ${tot(A, 'overSum')}→${tot(B, 'overSum')} cm · ชั้นเต็มกว่าวางบนชั้นที่ว่างกว่า ${tot(A, 'fillInv')}→${tot(B, 'fillInv')}`;
const md = `${summary}\n\n${rows.length ? head + '\n' + rows.join('\n') : 'ไม่มี Order ที่ผลเปลี่ยน'}\n`;
if (flag === '--md' && mdPath) fs.writeFileSync(mdPath, md);
console.log(summary);
const hand = B.filter(y => y.vsManual);
if (hand.length) {
  const TH = { better: 'ดีกว่าคลัง', same: 'เท่าคลัง', worse: 'แพ้คลัง', 'manual-over-rule': 'คลังเกินกฎความสูง' };
  console.log('แผนที่คลังจัดเอง ' + hand.length + ': ' + hand.map(y => `${y.id} ${TH[y.vsManual]} (โปรแกรม ${y.pallets} / คลัง ${y.manual.pallets} Pallet)`).join(' · '));
}
regress.slice(0, 20).forEach(r => console.log('  REGRESSION', r.id, '-', r.why.join('; ')));
process.exit(regress.length ? 1 : 0);
