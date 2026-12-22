const fs=require('fs'), path=require('path');
const dest=path.join(__dirname,'r2-dist');fs.mkdirSync(dest,{recursive:true});
for(const n of ['r2.html','three.min.js','volley3d.js','THREE-LICENSE.txt'])fs.copyFileSync(path.join(__dirname,n),path.join(dest,n==='r2.html'?'index.html':n));
for(const n of ['models','art','motion'])fs.mkdirSync(path.join(dest,n),{recursive:true});
const root=path.resolve(__dirname,'../..');
for(const n of fs.readdirSync(path.join(root,'assets/raid/hd-v1')).filter(n=>n.endsWith('-idle.webp')))fs.copyFileSync(path.join(root,'assets/raid/hd-v1',n),path.join(dest,'art',n.replace('-idle','')));
for(const n of fs.readdirSync(path.join(root,'v29/assets/motion')).filter(n=>n.endsWith('.webp')))fs.copyFileSync(path.join(root,'v29/assets/motion',n),path.join(dest,'motion',n));
for(const n of fs.readdirSync(path.join(root,'v29/assets/hd2d/donggi-gait-r12')).filter(n=>n.startsWith('run-')))fs.copyFileSync(path.join(root,'v29/assets/hd2d/donggi-gait-r12',n),path.join(dest,'motion',n));
function pack(m){
 const decode=(str,T)=>{let b=Buffer.from(str,'base64');return new T(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
 const enc=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
 const v=decode(m.v,Float32Array),n=decode(m.n,Float32Array),uv=decode(m.uv,Float32Array),j=decode(m.j,Uint8Array),w=decode(m.w,Float32Array),f=decode(m.f,Uint32Array);let vv=[],nn=[],uu=[],jj=[],ww=[],indices=[],map=new Map(),old=new Map();
 const cl=(x,a,b)=>Math.max(a,Math.min(b,x));
 for(const ix of f){if(old.has(ix)){indices.push(old.get(ix));continue}let a=[...v.subarray(ix*3,ix*3+3)].map(x=>cl(Math.round(x*8192),-32767,32767)),b=[...n.subarray(ix*3,ix*3+3)].map(x=>cl(Math.round(x*127),-127,127)),c=[...uv.subarray(ix*2,ix*2+2)].map(x=>cl(Math.round(x*65535),0,65535)),d=[...j.subarray(ix*4,ix*4+4)],e=[...w.subarray(ix*4,ix*4+4)].map(x=>cl(Math.round(x*255),0,255));const key=[...a,...b,...c,...d,...e].join(',');let q=map.get(key);if(q===undefined){q=vv.length/3;map.set(key,q);vv.push(...a);nn.push(...b);uu.push(...c);jj.push(...d);ww.push(...e)}old.set(ix,q);indices.push(q)}
 return {packed:true,v:enc(Int16Array.from(vv)),n:enc(Int8Array.from(nn)),uv:enc(Uint16Array.from(uu)),j:enc(Uint8Array.from(jj)),w:enc(Uint8Array.from(ww)),f:enc(Uint16Array.from(indices)),tex:m.tex,scale:m.scale||1};
}
for(const id of ['donggi','hyeongon','eunsuk','giseop','sanghun','gyeongsu','jaehan','jeongyong','gyeongchan','jiyoung','daegeon','fallen','yungon']){
 const raw=fs.readFileSync(path.join(root,'v29/models',id+'.js'),'utf8');const match=raw.match(/window\.QAActors\s*\[[^\]]+\]\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);if(!match)throw Error('Cannot read '+id);
 const a=JSON.parse(match[1]);let frames={};for(const k of ['idle','walk','run','attack','skill_guard','skill_cast','skill_dash','skill_power','skill_cheer'])if(a.frames[k])frames[k]={b:a.frames[k].b};
 fs.writeFileSync(path.join(dest,'models',id+'.json'),JSON.stringify({height:a.height,mesh:pack(a.mesh),frames}));console.log(id,fs.statSync(path.join(dest,'models',id+'.json')).size);
}
