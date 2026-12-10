const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http');
const root=process.cwd(),out=path.join(root,'assets/summons/hyeongon/render3d');fs.mkdirSync(out,{recursive:true});
const three=path.dirname(require.resolve('three/package.json'));
const html='<!doctype html><meta charset="utf-8"><script src="/three/build/three.min.js"></script><script src="/three/examples/js/loaders/GLTFLoader.js"></script>';
const server=http.createServer((req,res)=>{try{const u=decodeURIComponent(new URL(req.url,'http://localhost').pathname);if(u==='/'){res.setHeader('Content-Type','text/html');return res.end(html);}const file=u.startsWith('/three/')?path.join(three,u.slice(7)):path.join(root,u.slice(1));if(!fs.existsSync(file)){res.statusCode=404;return res.end('not found');}res.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':u.endsWith('.glb')?'model/gltf-binary':'application/octet-stream');fs.createReadStream(file).pipe(res);}catch(e){res.statusCode=500;res.end(String(e))}});
const defs=[
 ['pikachu','Idle','Run','Jumping Ranged Attack',48],['charizard','Battle Idle',null,'Ranged Attack 1',68],['blastoise','Battle Idle',null,'Ranged Attack 1',64],['venusaur','Battle Idle',null,'Attack 1',60],['blissey','Battle Idle','Run','Happy',62]
];
(async()=>{await new Promise(ok=>server.listen(0,'127.0.0.1',ok));let browser;try{
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 const page=await browser.newPage();page.on('console',m=>console.log(m.text().slice(0,500)));page.on('pageerror',e=>console.error(e));await page.goto('http://127.0.0.1:'+server.address().port);
 for(const def of defs){
  const result=await page.evaluate(async(def)=>{
   const T=THREE,[id,idle,move,attack,size]=def, C=128;
   const model=await new Promise((ok,no)=>new T.GLTFLoader().load('/assets/summons/hyeongon/3d/'+id+'.glb',ok,undefined,no));
   const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(C,C,false);renderer.setClearColor(0,0);renderer.outputEncoding=T.sRGBEncoding;
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1.5,-.5,.1,100);
   camera.position.set(0,6.2,8.0);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
   scene.add(new T.HemisphereLight(0xf4f6ff,0x92929b,.65));const light=new T.DirectionalLight(0xfff4e5,.85);light.position.set(-4,7,5);scene.add(light);
   const fill=new T.DirectionalLight(0xd9e6ff,.20);fill.position.set(4,3,-5);scene.add(fill);
   const visual=model.scene,mixer=new T.AnimationMixer(visual),holder=new T.Group(),scaled=new T.Group();holder.add(scaled);scaled.add(visual);scene.add(holder);
   const clips=Object.fromEntries(model.animations.map(a=>[a.name,a]));
   function pose(name,t){const clip=clips[name];if(!clip)throw Error(id+': absent animation '+name);mixer.stopAllAction();const act=mixer.clipAction(clip);act.reset().setLoop(T.LoopOnce,1);act.clampWhenFinished=true;act.play();mixer.update(Math.min(clip.duration*.999,Math.max(0,t)));scene.updateMatrixWorld(true);}
   function bounds(){scene.updateMatrixWorld(true);const b=new T.Box3(),v=new T.Vector3();visual.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position)return;o.frustumCulled=false;const pos=o.geometry.attributes.position;if(o.isSkinnedMesh&&o.skeleton&&o.boneTransform){o.skeleton.update();for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i);o.boneTransform(i,v);v.applyMatrix4(o.matrixWorld);if(Number.isFinite(v.x+v.y+v.z))b.expandByPoint(v)}}else{if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();if(o.geometry.boundingBox)b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});if(b.isEmpty())throw Error('empty bounds '+id);return b;}
   pose(idle,0);const b=bounds(),c=b.getCenter(new T.Vector3()),h=b.getSize(new T.Vector3()).y;if(!Number.isFinite(h)||h<.0001)throw Error('invalid height '+id);scaled.scale.setScalar(1/h);scaled.position.set(-c.x/h,-b.min.y/h,-c.z/h);
   const states=[['idle',idle],['move',move||idle],['attack',attack]], nurse=id==='blissey';
   // Fit every sampled pose & direction without changing scale per frame.
   let ext=0;for(const [state,name] of states){for(let i=0;i<4;i++){holder.rotation.y=0;pose(name,clips[name].duration*(i+.18)/4);const box=bounds();for(const x of [box.min.x,box.max.x])for(const z of [box.min.z,box.max.z]){const radial=Math.hypot(x,z);ext=Math.max(ext,radial/.90,(box.max.y*.79+radial*.61)/1.38,(radial*.61-box.min.y*.79)/.43);}}}
   const zoom={pikachu:1.08,charizard:1.72,blastoise:1.43,venusaur:1.22,blissey:1.34}[id]; const span=Math.max(ext,.75)/zoom;camera.left=-span;camera.right=span;camera.top=1.5*span;camera.bottom=-.5*span;camera.updateProjectionMatrix();
   const files={}, stats=[];
   function frame(name,t,dir){holder.rotation.y=Math.PI-dir*Math.PI/4;pose(name,t);renderer.render(scene,camera);}
   for(const [state,name] of states){if(nurse&&state!=='attack')continue;const sheet=document.createElement('canvas');sheet.width=4*C;sheet.height=(nurse?1:8)*C;const ctx=sheet.getContext('2d');for(let d=0;d<(nurse?1:8);d++)for(let f=0;f<4;f++){const frac=(f+.18)/4;frame(name,clips[name].duration*frac,nurse?4:d);ctx.drawImage(renderer.domElement,f*C,d*C);const p=ctx.getImageData(f*C,d*C,C,C).data;let count=0,minx=C,miny=C,maxx=0,maxy=0;for(let k=3;k<p.length;k+=4)if(p[k]>20){const j=(k-3)/4,x=j%C,y=Math.floor(j/C);count++;minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);}if(count<200||minx<1||miny<1||maxx>=C-1||maxy>=C-1)throw Error(id+' '+state+' '+d+' '+f+' invalid alpha bounds '+[count,minx,miny,maxx,maxy]);stats.push([state,d,f,count,minx,miny,maxx,maxy]);}files[state]=sheet.toDataURL('image/png').split(',')[1];}
   frame(idle,0,3);const source=document.createElement('canvas');source.width=source.height=C;const sx=source.getContext('2d');sx.drawImage(renderer.domElement,0,0);const pixels=sx.getImageData(0,0,C,C).data;let x0=C,y0=C,x1=0,y1=0;for(let k=3;k<pixels.length;k+=4)if(pixels[k]>20){let j=(k-3)/4,x=j%C,y=Math.floor(j/C);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}const icon=document.createElement('canvas');icon.width=icon.height=C;const iw=x1-x0+1,ih=y1-y0+1,ik=108/Math.max(iw,ih);icon.getContext('2d').drawImage(source,x0,y0,iw,ih,(C-iw*ik)/2,(C-ih*ik)/2,iw*ik,ih*ik);files.icon=icon.toDataURL('image/png').split(',')[1];
   renderer.dispose();renderer.forceContextLoss();return {files,stats,clips:states,size,span};
  },def);
  for(const [kind,data] of Object.entries(result.files))fs.writeFileSync(path.join(out,def[0]+'_'+kind+'.png'),Buffer.from(data,'base64'));
  fs.writeFileSync(path.join(out,def[0]+'.json'),JSON.stringify({clips:result.clips,frames:result.stats,size:result.size,span:result.span},null,2));
  console.log('rendered '+def[0]+' '+result.stats.length+' verified frames');
 }
 }finally{await browser?.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1});
