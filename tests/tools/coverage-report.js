#!/usr/bin/env node
// Phase 3 · 3.5 · coverage of the app code by the test suite, with no extra package: the tests run with NODE_V8_COVERAGE=<dir> (Node's own V8 coverage),
// then this script maps the raw counts back onto index.html's main <script> and supabase.js (jsdom reports them under the page address; they are matched here by their length).
// Usage: NODE_V8_COVERAGE=.coverage npm test ; node tests/tools/coverage-report.js .coverage [--md out.md]
// Prints % of code (non-blank characters) and % of named functions that ran at least once, and the largest functions never run.
const fs=require('fs'),path=require('path');
const dir=process.argv[2],mdOut=process.argv.indexOf('--md')>0?process.argv[process.argv.indexOf('--md')+1]:null;
if(!dir||!fs.existsSync(dir)){console.error('usage: coverage-report.js <NODE_V8_COVERAGE dir> [--md out.md]');process.exit(2)}
const root=path.join(__dirname,'..','..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const inline=[...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>m[1]).sort((a,b)=>b.length-a.length)[0];
const srcs=[{name:'index.html (main script)',text:inline},{name:'supabase.js',text:fs.readFileSync(path.join(root,'supabase.js'),'utf8')}]
  .map(s=>Object.assign(s,{hit:new Uint8Array(s.text.length),fns:new Map()}));
let files=0;
for(const f of fs.readdirSync(dir)){if(!f.endsWith('.json'))continue;files++;
  const j=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  for(const sc of j.result||[]){if(/^(node:|file:)/.test(sc.url)||!sc.functions.length)continue;   // the page's scripts carry the page address (or none), not a file
    const len=Math.max(...sc.functions.map(fn=>fn.ranges[0].endOffset)),s=srcs.find(x=>x.text.length===len);if(!s)continue;
    const cnt=new Int32Array(len).fill(-1);
    sc.functions.forEach(fn=>fn.ranges.forEach(r=>cnt.fill(r.count,r.startOffset,r.endOffset)));   // nested ranges come after their parent: the innermost count wins
    for(let i=0;i<len;i++)if(cnt[i]>0)s.hit[i]=1;
    sc.functions.forEach(fn=>{if(!fn.functionName)return;const k=fn.functionName+'@'+fn.ranges[0].startOffset,o=s.fns.get(k)||{name:fn.functionName,size:fn.ranges[0].endOffset-fn.ranges[0].startOffset,run:false};
      if(fn.ranges[0].count>0)o.run=true;s.fns.set(k,o)})}}
const lines=['## Coverage of the app code by `npm test`','',files+' coverage files','','| File | Code run | Named functions run |','|---|---|---|'],gaps=[];
for(const s of srcs){let all=0,hit=0;for(let i=0;i<s.text.length;i++){if(/\s/.test(s.text[i]))continue;all++;if(s.hit[i])hit++}
  const fns=[...s.fns.values()],fr=fns.filter(x=>x.run).length;
  lines.push('| '+s.name+' | '+(all?(100*hit/all).toFixed(1):'0')+' % | '+fr+' / '+fns.length+(fns.length?' ('+(100*fr/fns.length).toFixed(1)+' %)':'')+' |');
  fns.filter(x=>!x.run).sort((a,b)=>b.size-a.size).slice(0,12).forEach(x=>gaps.push('- '+s.name+': `'+x.name+'` ('+x.size+' chars)'))}
lines.push('','Largest functions no test runs:','',...(gaps.length?gaps:['- none']));
const md=lines.join('\n');console.log(md);if(mdOut)fs.writeFileSync(mdOut,md+'\n');
