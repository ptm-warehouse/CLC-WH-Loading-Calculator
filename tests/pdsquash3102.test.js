// v3.102 · Plan Detail opened from ตรวจ Dimension / จองเรือ: the dialog is a scrolling flex column (max-height 90vh).
// Its sections must not shrink to fit the box: in Chrome every card was squeezed to ~50 px and its header cut in half
// (measured with Chrome on plan PTM-270108-S-001: card heights 46-109 px for 224-676 px of content; after the fix = full height).
const fs=require('fs');const path=require('path');
const html=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++};
ok(/\.modalbox\.pd-dim\{display:flex;flex-direction:column\}/.test(html)&&/\.modalbox\.pd-sched\{display:flex;flex-direction:column\}/.test(html),'both step views make the dialog a flex column (the reason the cards could shrink)');
ok(/\.modalbox\.pd-dim>\*,\.modalbox\.pd-sched>\*\{flex-shrink:0\}/.test(html),'every section of the dialog keeps its full height (flex-shrink:0), the dialog scrolls instead');
console.log(fail?fail+' FAILED':'ALL PASSED');process.exit(fail?1:0);
