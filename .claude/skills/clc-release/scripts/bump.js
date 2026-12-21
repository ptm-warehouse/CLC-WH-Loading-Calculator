#!/usr/bin/env node
// Bumps the app version in every place CLAUDE.md rule 1 names, in one step.
// Usage: node bump.js <new-version> <tests/new.test.js> "<README heading title>"
//   e.g. node bump.js 3.84.0 tests/gates384.test.js "ด่าน G3-G5 ตามขั้นสถานะ"
// Changes: package.json (version + appends the test to the "test" script), sw.js (VERSION),
//          README.md (a new "### vX.Y · title" section above the newest one, with a TODO bullet to fill in).
// Refuses a version that is not greater than the current one, and a test file that does not exist yet.
const fs = require('fs');
const path = require('path');
const repo = path.resolve(__dirname, '../../../..');
const [, , ver, test, title] = process.argv;
if (!/^\d+\.\d+\.\d+$/.test(ver || '') || !test || !title) {
  console.error('usage: bump.js <X.Y.Z> <tests/file.test.js> "<title>"'); process.exit(2);
}
const rd = f => fs.readFileSync(path.join(repo, f), 'utf8'), wr = (f, s) => fs.writeFileSync(path.join(repo, f), s);
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };

const pkg = JSON.parse(rd('package.json'));
if (cmp(ver, pkg.version) <= 0) { console.error(`version ${ver} must be greater than ${pkg.version}`); process.exit(1); }
if (!fs.existsSync(path.join(repo, test))) { console.error(`${test} does not exist: write the test first`); process.exit(1); }

const testCmd = 'node ' + test.replace(/^\.\//, '');
let pkgText = rd('package.json').replace(/("version":\s*")[^"]+(")/, `$1${ver}$2`);
if (!pkg.scripts.test.includes(testCmd)) pkgText = pkgText.replace(/("test":\s*"[^"]*?)(")/, `$1 && ${testCmd}$2`);
wr('package.json', pkgText);

const sw = rd('sw.js');
if (!/const VERSION = '[^']+'/.test(sw)) { console.error('sw.js: VERSION line not found'); process.exit(1); }
wr('sw.js', sw.replace(/const VERSION = '[^']+'/, `const VERSION = '${ver}'`));

const short = ver.replace(/\.0$/, ''), readme = rd('README.md');
if (!readme.includes(`### v${short} `)) {
  const at = readme.search(/^### v\d+\.\d+/m);
  if (at < 0) { console.error('README.md: no "### vX.Y" heading to insert above'); process.exit(1); }
  wr('README.md', readme.slice(0, at) + `### v${short} · ${title}\n\n- TODO: สิ่งที่เปลี่ยน + ตัวเลขก่อน/หลัง + migration (ถ้ามี) · \`${test}\`\n\n` + readme.slice(at));
}
console.log(`bumped ${pkg.version} -> ${ver}: package.json, sw.js, README.md (fill in the TODO line)`);
