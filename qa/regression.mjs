// Run from repository root: node qa/regression.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html=fs.readFileSync('index.html','utf8');
const claim=html.split('\n').find(s=>s.startsWith('function seasonClaimReward('));
const data={shards:1,gold:10,stones:3,mats:4,bag:[1],starterWeaponClaimed:false};
let save=false;
const fn=new Function('seasonData','ROSTER','seasonWrite','seasonFinalizeWaveItems',claim+';return seasonClaimReward')(data,{testMode:false},()=>save,()=>{});
const run={endless:true,gearReward:{gold:7,stones:2,mats:1,pendingItems:[2],starter:true}};
assert.equal(fn(run),false);assert.equal(data.gold,10);assert.equal(data.bag.length,1);assert.ok(!run.gearReward.claimed);
save=true;assert.equal(fn(run),true);assert.equal(data.gold,17);assert.equal(data.bag.length,2);
assert.equal(fn(run),false);assert.equal(data.gold,17);
assert.equal(fn({qaOnly:true,endless:true,gearReward:{gold:99}}),false);
console.log('PASS reward rollback/retry/duplicate/QA');
const maps=JSON.parse(html.match(/const WAVE_MAPS = (.*);/)[1]);
for(const m of Object.values(maps))for(const r of [16,34]){
 const step=8,cols=Math.ceil(m.width/step),rows=Math.ceil(m.height/step);
 const free=(x,y)=>x>=r+2&&y>=r+2&&x<=m.width-r-2&&y<=m.height-r-2&&!m.walls.some(([a,b,w,h])=>x+r>a&&x-r<a+w&&y+r>b&&y-r<b+h);
 for(const p of [m.playerSpawn,m.bossSpawn,...m.enemySpawns])assert.ok(free(...p),m.id+' blocked spawn '+p+' r='+r);
 const walk=new Uint8Array(cols*rows),seen=new Uint8Array(cols*rows);let total=0;
 for(let i=0;i<walk.length;i++)if(free((i%cols+.5)*step,(Math.floor(i/cols)+.5)*step)){walk[i]=1;total++}
 let start=Math.floor(m.playerSpawn[1]/step)*cols+Math.floor(m.playerSpawn[0]/step);if(!walk[start])start=walk.indexOf(1);
 const q=[start];seen[start]=1;
 for(let k=0;k<q.length;k++){const i=q[k];for(const j of [i%cols?i-1:-1,i%cols<cols-1?i+1:-1,i-cols,i+cols])if(j>=0&&walk[j]&&!seen[j]){seen[j]=1;q.push(j)}}
 console.log(m.id+' r='+r+' spawn PASS; reachable '+q.length+'/'+total+(q.length===total?' PASS':' WARNING isolated cells'));
}
console.log('Static wall geometry only; excludes dynamic boxes, water, AI movement and other game modes.');
