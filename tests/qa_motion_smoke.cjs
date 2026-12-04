const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
class Image {
  constructor(){this.complete=true;this.naturalWidth=160;this.naturalHeight=1280}
}
const c={Image};vm.createContext(c);vm.runInContext(fs.readFileSync('qa-motion.js','utf8'),c);
const m=c.JuyeopMotion;
for (const k of m.keys) {
 for(let d=0;d<8;d++){
  const a=m.sample(k,d,false,{});assert.equal(a.state,'idle');assert.equal(a.row,d);assert.equal(a.cols,1);
  const b=m.sample(k,d,true,{});assert.equal(b.state,'run');assert.equal(b.row,d);assert.equal(b.cols,8);
 }
}
assert.equal(m.direction(-1),7);assert.equal(m.direction(8),0);
assert.equal(m.sample('bear',0,false,{}).state,'legacy-idle');
let integrated=fs.readFileSync('integrated-qa.html','utf8');
if(integrated.includes('const patches=')){
  const raw=integrated.match(/const patches=(\[.*?\]);for\(const/s)[1];
  const lines=fs.readFileSync('index.html','utf8').replaceAll('localStorage','qaStorage').match(/[^\n]*\n|[^\n]+$/g);
  for(const [i,j,expected,replacement] of JSON.parse(raw).reverse()){assert.equal(lines.slice(i,j).join(''),expected);lines.splice(i,j-i,replacement);}
  integrated=lines.join('');
}
assert.ok(integrated.includes("juyeop.integratedQA01."));assert.ok(integrated.includes("QA: live server disabled"));
assert.ok(!integrated.includes("const VERSION=\"20261204-mission-ui-v1\""));
console.log('PASS: 192 direction/state cases, fallback, isolation guards');
// HD pair is enabled atomically; only the plaza sample uses it.
class HDImage {constructor(){this.complete=true}set src(v){this.naturalWidth=v.includes('hd-hyeongon/idle')?256:v.includes('hd-hyeongon/run')?512:160;this.naturalHeight=v.includes('hd-hyeongon')?2048:1280}}
const hd={Image:HDImage};vm.createContext(hd);vm.runInContext(fs.readFileSync('qa-motion.js','utf8'),hd);
assert.equal(hd.JuyeopMotion.hdReady(),true);
for(let d=0;d<8;d++){assert.equal(hd.JuyeopMotion.sample('summoner',d,false,{}).state,'hd-idle');assert.equal(hd.JuyeopMotion.sample('summoner',d,true,{}).cols,2)}
console.log('PASS: eight HD direction pairs');
