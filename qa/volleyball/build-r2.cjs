const fs=require('fs'), path=require('path');
const dest=path.join(__dirname,'r2-dist');fs.mkdirSync(dest,{recursive:true});
for(const n of ['r2.html','three.min.js','volley3d.js','THREE-LICENSE.txt'])fs.copyFileSync(path.join(__dirname,n),path.join(dest,n==='r2.html'?'index.html':n));
for(const n of ['models','art','motion'])fs.mkdirSync(path.join(dest,n),{recursive:true});
const root=path.resolve(__dirname,'../..');
for(const n of fs.readdirSync(path.join(root,'assets/raid/hd-v1')).filter(n=>n.endsWith('-idle.webp')))fs.copyFileSync(path.join(root,'assets/raid/hd-v1',n),path.join(dest,'art',n.replace('-idle','')));
for(const n of fs.readdirSync(path.join(root,'v29/assets/motion')).filter(n=>n.endsWith('.webp')))fs.copyFileSync(path.join(root,'v29/assets/motion',n),path.join(dest,'motion',n));
for(const n of fs.readdirSync(path.join(root,'v29/assets/hd2d/donggi-gait-r12')).filter(n=>n.startsWith('run-')))fs.copyFileSync(path.join(root,'v29/assets/hd2d/donggi-gait-r12',n),path.join(dest,'motion',n));
for(const id of ['donggi','hyeongon','eunsuk','giseop','sanghun','gyeongsu','jaehan','jeongyong','gyeongchan','jiyoung','daegeon','fallen','yungon']){
 const raw=fs.readFileSync(path.join(root,'v29/models',id+'.js'),'utf8');const match=raw.match(/window\.QAActors\s*\[[^\]]+\]\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);if(!match)throw Error('Cannot read '+id);
 const a=JSON.parse(match[1]);let frames={};for(const k of ['idle','walk','run','attack','skill_guard','skill_cast','skill_dash','skill_power','skill_cheer'])if(a.frames[k])frames[k]={b:a.frames[k].b};
 fs.writeFileSync(path.join(dest,'models',id+'.json'),JSON.stringify({height:a.height,mesh:a.mesh,frames}));console.log(id,fs.statSync(path.join(dest,'models',id+'.json')).size);
}
