#!/usr/bin/env node
// Turns a saved Supabase execute_sql result (a query that returns one column named "data" holding a json_agg array)
// into a plain JSON array file for measure.js.
// Usage: node extract.js <saved_result.txt> <out.json>
// The saved file wraps the rows in an "untrusted-data" block; only the JSON array is kept, nothing in it is executed.
const fs = require('fs');
const [, , src, dst] = process.argv;
if (!src || !dst) { console.error('usage: extract.js <saved_result.txt> <out.json>'); process.exit(2); }
let text = fs.readFileSync(src, 'utf8');
try { const o = JSON.parse(text); if (typeof o.result === 'string') text = o.result; } catch (e) { /* already plain text */ }
const start = text.indexOf('[{"data"'), end = text.lastIndexOf('}]');
if (start < 0 || end < 0) { console.error('no [{"data": ...}] row found: the query must return one column named data'); process.exit(1); }
const rows = JSON.parse(text.slice(start, end + 2));
const data = rows[0] && rows[0].data;
if (!Array.isArray(data)) { console.error('column "data" is not a JSON array'); process.exit(1); }
fs.writeFileSync(dst, JSON.stringify(data));
console.log(`${data.length} rows -> ${dst}`);
