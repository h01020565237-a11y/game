// Run: node qa/audit.mjs [index.html] [live-version.json]
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(process.argv[2]||'index.html','utf8');
const manifest=JSON.parse(fs.readFileSync(process.argv[3]||'live-version.json','utf8'));
let failures=0;
function check(name,ok,detail=''){console.log((ok?'PASS':'FAIL')+' '+name+' '+detail);if(!ok)failures++;}
const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
let errors=[];
for(const [i,m] of scripts.entries()){try{new vm.Script(m[2],{filename:'inline-'+(i+1)});}catch(e){errors.push(e.message);}}
check('Inline JavaScript syntax',errors.length===0,JSON.stringify(errors));
const meta=html.match(/<meta name="juyeop-live-version" content="([^"]+)"/)?.[1];
const updater=html.match(/const VERSION="([^"]+)"/)?.[1];
check('Version agreement',!!meta&&meta===updater&&meta===manifest.version,JSON.stringify({meta,updater,manifest:manifest.version}));
const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
const ids=[...markup.matchAll(/<[^>]+\sid=["']([^"']+)["']/g)].map(m=>m[1]);
const dup=[...new Set(ids.filter((id,i)=>ids.indexOf(id)!==i))];
check('Unique static DOM IDs',!dup.length,JSON.stringify(dup));
console.log('INFO lines='+html.split('\n').length+' scriptTags='+scripts.length+' emptyCatchBlocks='+([...html.matchAll(/catch\s*\([^)]*\)\s*\{\s*\}/g)].length));
console.log('NOTE: static audit only; no gameplay, device performance, or server-side verification.');
process.exitCode=failures?1:0;
