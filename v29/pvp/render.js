(()=>{
function scaled(a,k){if(k&&k!==1)for(let i=0;i<a.length;i++)a[i]*=k;return a;}   // 색만 바꾼 무기(대검 등) 크기
// Offline CPU fallback. All output is drawn as 2D sprites, no external network.
let software=false;
async function cpuMesh(d){const img=await image(d.tex),cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;const cx=cv.getContext('2d');cx.drawImage(img,0,0);return {v:scaled(decode(d.v,Float32Array),d.scale),n:decode(d.n,Float32Array),uv:decode(d.uv,Float32Array),f:decode(d.f,Uint32Array),j:d.j?decode(d.j,Uint8Array):null,w:d.w?decode(d.w,Float32Array):null,tex:cx.getImageData(0,0,cv.width,cv.height).data,tw:cv.width,th:cv.height,source:img,looks:new Map()};}
function weaponLook36(state){const id=state.split('_')[0],item=window.weaponVisualItem36?.(id);return {id,g:item?.grade??-1,tint:window.WeaponRenew36?.tint(id)||null};}
function weaponSkin36(m,state){const v=weaponLook36(state);if(v.g<0&&!v.tint||!m.source)return m;const key=v.g+':'+(v.tint||'');if(m.looks.has(key))return m.looks.get(key);const cv=document.createElement('canvas');const ratio=Math.min(1,512/Math.max(m.source.naturalWidth,m.source.naturalHeight));cv.width=Math.max(1,Math.round(m.source.naturalWidth*ratio));cv.height=Math.max(1,Math.round(m.source.naturalHeight*ratio));const cx=cv.getContext('2d'),w=cv.width,h=cv.height;cx.filter=['saturate(.48) brightness(.75)','saturate(.85) brightness(.95)','saturate(1.12)','saturate(1.18) brightness(1.07)','saturate(1.22) brightness(1.12)','saturate(1.25) brightness(1.18)'][v.g]||'none';cx.drawImage(m.source,0,0,w,h);cx.filter='none';if(v.tint){cx.globalCompositeOperation='source-atop';cx.globalAlpha=.50;cx.fillStyle=v.tint;cx.fillRect(0,0,w,h);cx.globalAlpha=1;cx.globalCompositeOperation='source-over';}
if(v.g===0){cx.globalCompositeOperation='source-atop';cx.globalAlpha=.20;cx.strokeStyle='#47392d';cx.lineWidth=Math.max(1,w/160);for(let i=0;i<26;i++){let x=((i*73+31)%101)/101*w,y=((i*47+17)%97)/97*h;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+w*.035,y-h*.023);cx.stroke();}cx.globalAlpha=1;cx.globalCompositeOperation='source-over';}
let out;if(software){out={...m,tex:cx.getImageData(0,0,w,h).data,tw:w,th:h};}else{const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);out={...m,texture};}
m.looks.set(key,out);if(m.looks.size>10){const first=m.looks.keys().next().value;const old=m.looks.get(first);if(!software)gl.deleteTexture(old.texture);m.looks.delete(first);}return out;}
// 망치 2종은 두 손으로 자루 위·아래를 쥔 동작을 따로 쓴다 (hammer-grip36.js). 같은 동작을 빌려 쓰는 도끼는 그대로.
function gripHammers36(d){const clips={},states=['idle','run','attack','move'];for(const st of states)if(frameData['hammer_'+st])clips[st]=frameData['hammer_'+st];try{const held=d.j&&d.w&&window.HammerGrip36?.build(clips,Object.values(frameData).map(x=>x.b),{v:decode(d.v,Float32Array),j:decode(d.j,Uint8Array),w:decode(d.w,Float32Array)});if(held)for(const st of states)if(held[st])frameData['hammer_'+st]=frameData['lionhammer_'+st]=held[st];}catch(e){console.error('[망치 쥐기]',e);}}
function cpuSprite(state,dir,frame,pixels=false){const a=frameData[state],size=288;const cv=pixels?null:document.createElement('canvas');if(cv)cv.width=cv.height=size;const cx=cv?.getContext('2d'),im=cx?.createImageData(size,size),out=pixels?new Uint8ClampedArray(size*size*4):im.data,dep=new Float32Array(size*size);dep.fill(-1e10);const ang=dir*Math.PI/4,cs=Math.cos(ang),sn=Math.sin(ang),scale=64*size/224;
 function raster(m,mat){const v=m.v,n=m.n,N=v.length/3,p=new Float32Array(v.length),lit=new Float32Array(N);for(let i=0;i<N;i++){let k=i*3,x=v[k],y=v[k+1],z=v[k+2],nx=n[k],ny=n[k+1],nz=n[k+2],xx=0,yy=0,zz=0,nnx=0,nny=0,nnz=0;if(m.j){for(let q=0;q<4;q++){let w=m.w[i*4+q];if(w<1e-7)continue;let o=m.j[i*4+q]*16;xx+=w*(mat[o]*x+mat[o+4]*y+mat[o+8]*z+mat[o+12]);yy+=w*(mat[o+1]*x+mat[o+5]*y+mat[o+9]*z+mat[o+13]);zz+=w*(mat[o+2]*x+mat[o+6]*y+mat[o+10]*z+mat[o+14]);nnx+=w*(mat[o]*nx+mat[o+4]*ny+mat[o+8]*nz);nny+=w*(mat[o+1]*nx+mat[o+5]*ny+mat[o+9]*nz);nnz+=w*(mat[o+2]*nx+mat[o+6]*ny+mat[o+10]*nz);}}else{xx=mat[0]*x+mat[4]*y+mat[8]*z+mat[12];yy=mat[1]*x+mat[5]*y+mat[9]*z+mat[13];zz=mat[2]*x+mat[6]*y+mat[10]*z+mat[14];nnx=mat[0]*nx+mat[4]*ny+mat[8]*nz;nny=mat[1]*nx+mat[5]*ny+mat[9]*nz;nnz=mat[2]*nx+mat[6]*ny+mat[10]*nz;}let rx=cs*xx+sn*zz,rz=-sn*xx+cs*zz,lnx=cs*nnx+sn*nnz,lnz=-sn*nnx+cs*nnz;p[k]=112*size/224+rx*scale;p[k+1]=167*size/224-(yy*.8571673-rz*.5150381)*scale;p[k+2]=yy*.5150381+rz*.8571673;lit[i]=.9+.27*Math.max(0,(-.35*lnx+.8*nny+.48*lnz)/(Math.hypot(lnx,nny,lnz)||1));}
 const f=m.f,uv=m.uv,tex=m.tex,tw=m.tw,th=m.th;for(let fi=0;fi<f.length;fi+=3){let i=f[fi],j=f[fi+1],k=f[fi+2],ai=i*3,bi=j*3,ci=k*3,ax=p[ai],ay=p[ai+1],az=p[ai+2],bx=p[bi],by=p[bi+1],bz=p[bi+2],cx=p[ci],cy=p[ci+1],cz=p[ci+2],det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(det)<1e-7)continue;let xmin=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),xmax=Math.min(size-1,Math.floor(Math.max(ax,bx,cx)-.5)),ymin=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),ymax=Math.min(size-1,Math.floor(Math.max(ay,by,cy)-.5));if(xmin>xmax||ymin>ymax)continue;let iu=uv[i*2],iv=uv[i*2+1],ju=uv[j*2],jv=uv[j*2+1],ku=uv[k*2],kv=uv[k*2+1];for(let y=ymin;y<=ymax;y++)for(let x=xmin;x<=xmax;x++){let px=x+.5,py=y+.5,u=((by-cy)*(px-cx)+(cx-bx)*(py-cy))/det,w=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))/det,q=1-u-w;if(u<0||w<0||q<0)continue;let z=u*az+w*bz+q*cz,o=y*size+x;if(z<=dep[o])continue;dep[o]=z;let tx=Math.max(0,Math.min(tw-1,Math.floor((u*iu+w*ju+q*ku)*(tw-1)))),ty=Math.max(0,Math.min(th-1,Math.floor((u*iv+w*jv+q*kv)*(th-1)))),src=(ty*tw+tx)*4,l=u*lit[i]+w*lit[j]+q*lit[k];o*=4;out[o]=tex[src]*l+4;out[o+1]=tex[src+1]*l+4;out[o+2]=tex[src+2]*l+4;out[o+3]=255;}}}
 raster(rig,a.b.subarray(frame*384,(frame+1)*384));if(a.w){let ms=weaponMeshes[state.split('_')[0]]||[];for(let i=0;i<ms.length;i++){let o=(frame*ms.length+i)*16;raster(weaponSkin36(ms[i],state),a.w.subarray(o,o+16));}}if(pixels)return out;cx.putImageData(im,0,0);return cv;}

const names={donggi:'동기 (v6 원본)',hyeongon:'현곤',jeongyong:'정용',giseop:'기섭',eunsuk:'은숙',fallen:'타락한 은숙',jiyoung:'지영',yungon:'윤곤',sanghun:'상훈',gyeongchan:'경찬',daegeon:'대건',gyeongsu:'경수',jaehan:'재한',jichan:'지찬 (레이드 보스 · 체형 QA)'};
let active='donggi',loading=false,rig=null,weaponMeshes={},gl,program,loc,renderCanvas,cache=new Map(),frameData={},loadedWeapons=false,cartoon=null,locations=new Map();
const select=document.getElementById('actor'),status=document.getElementById('actorStatus');for(const [k,v] of Object.entries(names)){let o=document.createElement('option');o.value=k;o.textContent=v;select.append(o)}
const decode=(s,T)=>{let b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return new T(a.buffer)};
const scripts=new Map();function script(path){if(!scripts.has(path))scripts.set(path,new Promise((res,rej)=>{const s=document.createElement('script');let timer;const fail=()=>{clearTimeout(timer);s.remove();scripts.delete(path);rej(Error('파일 로드 실패: '+path));};s.src=path;s.onload=()=>{clearTimeout(timer);res();};s.onerror=fail;timer=setTimeout(fail,15000);document.head.append(s)}));return scripts.get(path)}
function init(){if(gl||software)return;renderCanvas=document.createElement('canvas');renderCanvas.width=576;renderCanvas.height=576;gl=renderCanvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true});if(!gl){software=true;return;}
const vert=`#version 300 es
precision highp float;layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNormal;layout(location=2)in vec2 aUV;layout(location=3)in vec4 aJoint;layout(location=4)in vec4 aWeight;uniform mat4 bones[24];uniform mat4 model;uniform bool skinned;uniform float angle;uniform float scale;out vec3 normal;out vec2 uv;
void main(){mat4 m=model;if(skinned){m=bones[int(aJoint.x)]*aWeight.x+bones[int(aJoint.y)]*aWeight.y+bones[int(aJoint.z)]*aWeight.z+bones[int(aJoint.w)]*aWeight.w;}vec3 v=(m*vec4(aPos,1.)).xyz;vec3 n=mat3(m)*aNormal;float c=cos(angle),s=sin(angle);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);v=r*v;n=r*n;float x=v.x*scale;float y=(v.y*.8571673-v.z*.5150381)*scale;float z=v.y*.5150381+v.z*.8571673;gl_Position=vec4(x/112.,1.-(167.-y)/112.,-z*.4,1.);normal=n;uv=aUV;}`;
const frag=`#version 300 es
precision highp float;in vec3 normal;in vec2 uv;uniform sampler2D tex;out vec4 color;void main(){float lit=.90+.27*max(0.,dot(normalize(normal),vec3(-.35,.8,.48)));color=vec4(min(vec3(1.),texture(tex,uv).rgb*lit+vec3(4./255.)),1.);}`;
function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);loc={};for(const x of ['bones[0]','model','skinned','angle','scale','tex'])loc[x]=gl.getUniformLocation(program,x);gl.uniform1i(loc.tex,0);locations.set(program,loc);try{cartoon=window.JuyeopCartoon?.create(gl,vert)||null;}catch(e){cartoon=null;console.error('[카툰 렌더 사용 불가]',e);}gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);}
function image(src){return new Promise((res,rej)=>{let i=new Image();let timer;const fail=()=>{clearTimeout(timer);i.onload=i.onerror=null;rej(Error('텍스처 로딩 실패'));};i.onload=()=>{clearTimeout(timer);res(i);};i.onerror=fail;timer=setTimeout(fail,15000);i.src=src})}
async function mesh(d){if(software)return cpuMesh(d);const img=await image(d.tex);const vao=gl.createVertexArray(),buf=[];gl.bindVertexArray(vao);function attr(i,a,k,type){const b=gl.createBuffer();buf.push(b);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,k,type,false,0,0)}const pos=scaled(decode(d.v,Float32Array),d.scale);attr(0,pos,3,gl.FLOAT);attr(1,decode(d.n,Float32Array),3,gl.FLOAT);attr(2,decode(d.uv,Float32Array),2,gl.FLOAT);if(d.j){attr(3,decode(d.j,Uint8Array),4,gl.UNSIGNED_BYTE);attr(4,decode(d.w,Float32Array),4,gl.FLOAT)}const a=decode(d.f,Uint32Array),ib=gl.createBuffer();buf.push(ib);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,a,gl.STATIC_DRAW);const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.bindVertexArray(null);return {vao,buf,texture,count:a.length,source:img,probe:probe37(pos,d),looks:new Map()}}
// 자세마다 캐릭터가 화면에서 차지하는 칸 (카툰 렌더가 그 안만 계산). 몸은 정점을 띄엄띄엄, 무기는 상자 모서리 8개로 잰다
function probe37(pos,d){if(!d.j){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<pos.length;i++){const k=i%3;lo[k]=Math.min(lo[k],pos[i]);hi[k]=Math.max(hi[k],pos[i]);}return {v:Array.from({length:8},(_,i)=>[i&1?hi[0]:lo[0],i&2?hi[1]:lo[1],i&4?hi[2]:lo[2]])};}
const j=decode(d.j,Uint8Array),w=decode(d.w,Float32Array),n=pos.length/3,step=Math.max(1,Math.floor(n/2500)),q={v:[],j:[],w:[]};for(let i=0;i<n;i+=step){q.v.push([pos[i*3],pos[i*3+1],pos[i*3+2]]);q.j.push(j.subarray(i*4,i*4+4));q.w.push(w.subarray(i*4,i*4+4));}return q;}
function bounds37(state,dir,frame,size){const a=frameData[state],cs=Math.cos(dir*Math.PI/4),sn=Math.sin(dir*Math.PI/4),s=64*size,box=[1e9,1e9,-1e9,-1e9];
 const add=(q,mat)=>{for(let i=0;i<q.v.length;i++){const [x,y,z]=q.v[i];let X=0,Y=0,Z=0;for(let k=0;k<(q.j?4:1);k++){const w=q.j?q.w[i][k]:1;if(w<1e-7)continue;const o=q.j?q.j[i][k]*16:0;X+=w*(mat[o]*x+mat[o+4]*y+mat[o+8]*z+mat[o+12]);Y+=w*(mat[o+1]*x+mat[o+5]*y+mat[o+9]*z+mat[o+13]);Z+=w*(mat[o+2]*x+mat[o+6]*y+mat[o+10]*z+mat[o+14]);}const u=((cs*X+sn*Z)*s/112+1)/2,v=(2-(167-(Y*.8571673-(cs*Z-sn*X)*.5150381)*s)/112)/2;box[0]=Math.min(box[0],u);box[1]=Math.min(box[1],v);box[2]=Math.max(box[2],u);box[3]=Math.max(box[3],v);}};
 add(rig.probe,a.b.subarray(frame*384,(frame+1)*384));if(a.w){const ms=weaponMeshes[state.split('_')[0]]||[];for(let i=0;i<ms.length;i++){const o=(frame*ms.length+i)*16;add(ms[i].probe,a.w.subarray(o,o+16));}}return box.every(Number.isFinite)?box:null;}
function destroy(m){if(!m||software)return;gl.deleteVertexArray(m.vao);m.buf.forEach(b=>gl.deleteBuffer(b));gl.deleteTexture(m.texture)}
async function loadRig(id){init();if(!loadedWeapons){for(let n=0;n<16;n+=4)await Promise.all([0,1,2,3].map(i=>script('models/wp-part-'+String(n+i).padStart(2,'0')+'.js')));await script('models/weapons29.js');Object.assign(window.QAWeapons,window.QAWeapons29);delete window.QAWeapons29;try{await script('models/weapons30.js');for(const [k,ps] of Object.entries(window.QAWeapons30||{}))window.QAWeapons[k]=ps.map(d=>d.ref?{...(window.QAWeapons[d.ref]||window.QAWeapons30[d.ref])[d.i],tex:d.tex,scale:d.scale}:d);delete window.QAWeapons30;}catch(e){console.error('[무기30]',e)}try{await script('models/axe36.js?v=texture36b');}catch(e){console.error('[도끼 모델]',e);}for(const [k,v] of Object.entries(window.QAWeapons)){if(k!==window.pvpWeapon&&k!==window.WeaponRenew36?.variants?.[window.pvpWeapon]?.base)continue;try{weaponMeshes[k]=await Promise.all(v.map(mesh));}catch(e){console.error('[무기 모델 로드 실패: '+k+']',e);}}for(const [id,v] of Object.entries(window.WeaponRenew36?.variants||{}))if(weaponMeshes[v.base])weaponMeshes[id]=weaponMeshes[v.base];loadedWeapons=true;delete window.QAWeapons;}await script('models/'+id+'.js');let a=window.QAActors[id];if(!a)throw Error('모델 데이터 없음');let next=await mesh(a.mesh);destroy(rig);rig=next;frameData={};for(let [k,v] of Object.entries(a.frames))frameData[k]={b:decode(v.b,Float32Array),w:v.w?decode(v.w,Float32Array):null};for(const [w,alias] of Object.entries({lionhammer:'hammer',shurikenOld:'dagger',shurikenSmooth:'dagger',shurikenFire:'dagger',ladle:'sword',...Object.fromEntries((window.WEAPONS30||[]).map(x=>[x.id,x.anim]))})){for(const st of ['idle','run','attack','move'])if(frameData[alias+'_'+st])frameData[w+'_'+st]=frameData[alias+'_'+st];}gripHammers36(a.mesh);stopPainter();startPainter();}
// 동기는 맨손·걷기·달리기를 카툰 시트로 그리고, 무기를 들면 다른 캐릭터처럼 3D 모델(models/donggi.js)을 그린다.
// 무기를 처음 들 때 한 번 불러온다. 불러오는 동안과 실패했을 때는 기존 그림을 쓴다.
// loading 은 스킬·대시를 막으므로 쓰지 않고, 불러오는 동안 캐릭터 바꾸기만 막는다.
let armFailed=false,arming=null;
function armDonggi(){if(active!=='donggi'||rig||loading||armFailed||!window.JuyeopCartoon?.enabled('donggi'))return Promise.resolve(!!rig);if(arming)return arming;init();select.disabled=true;
 arming=loadRig('donggi').then(()=>{cache.clear();return true;},e=>{armFailed=true;destroy(rig);rig=null;frameData={};console.error('[동기 무기 모델 불러오기 실패]',e);return false;}).finally(()=>{arming=null;select.disabled=false;});return arming;}
async function change(id){if(loading||arming||!names[id])return false;if(id===active)return true;loading=true;select.disabled=true;status.textContent='캐릭터 로딩 중…';try{if(id!=='donggi')await loadRig(id);else{destroy(rig);rig=null;frameData={}}cache.clear();active=id;status.textContent=id==='donggi'?'기존 v6 스프라이트 · 원본 유지':(software?'원본 모델 · 2D 캔버스 렌더':'원본 모델 · 8방향 도트 렌더');select.value=id;window.qaActorOnChange?.();return true;}catch(e){console.error(e);status.textContent='전환 실패: '+e.message;select.value=active;return false;}finally{loading=false;select.disabled=false;select.blur();}}
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);function drawMesh(m){gl.bindTexture(gl.TEXTURE_2D,m.texture);gl.bindVertexArray(m.vao);gl.drawElements(gl.TRIANGLES,m.count,gl.UNSIGNED_INT,0)}
// 자세 행렬을 넣고 몸과 무기를 그린다. 기본 화풍과 카툰 화풍이 함께 쓴다.
function locate(p){if(!locations.has(p)){const l={};for(const x of ['bones[0]','model','skinned','angle','scale','tex'])l[x]=gl.getUniformLocation(p,x);locations.set(p,l);}return locations.get(p);}
function drawScene(p,state,dir,frame,size=1){const a=frameData[state],l=locate(p);gl.uniform1i(l.tex,0);gl.uniform1f(l.angle,dir*Math.PI/4);gl.uniform1f(l.scale,64*size);gl.uniformMatrix4fv(l.model,false,identity);gl.uniform1i(l.skinned,1);gl.uniformMatrix4fv(l['bones[0]'],false,a.b.subarray(frame*384,(frame+1)*384));drawMesh(rig);if(a.w){const ms=weaponMeshes[state.split('_')[0]]||[];gl.uniform1i(l.skinned,0);for(let i=0;i<ms.length;i++){let o=(frame*ms.length+i)*16;gl.uniformMatrix4fv(l.model,false,a.w.subarray(o,o+16));drawMesh(weaponSkin36(ms[i],state))}}}
function remember(key,cv,limit){cache.set(key,cv);if(cache.size>limit)cache.delete(cache.keys().next().value);return cv;}
const isCartoon=()=>!!(rig&&!software&&cartoon&&window.JuyeopCartoon.enabled(active));
function renderPose(state,dir,frame){if(!rig||!frameData[state])return null;const key=(isCartoon()?'c:':'')+state+':'+dir+':'+frame+':'+weaponLook36(state).g;if(cache.has(key)){const im=cache.get(key);cache.delete(key);cache.set(key,im);return im;}if(software){let cv=cpuSprite(state,dir,frame);cache.set(key,cv);if(cache.size>44)cache.delete(cache.keys().next().value);return cv;}if(isCartoon())return remember(key,cartoon(p=>drawScene(p,state,dir,frame,window.JuyeopCartoon.bodyScale),bounds37(state,dir,frame,window.JuyeopCartoon.bodyScale)),42);if(renderCanvas.width!==576)renderCanvas.width=renderCanvas.height=576;gl.viewport(0,0,576,576);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);drawScene(program,state,dir,frame);const cv=document.createElement('canvas');cv.width=cv.height=288;const cx=cv.getContext('2d');cx.imageSmoothingEnabled=true;cx.drawImage(renderCanvas,0,0,288,288);let pixels=cx.getImageData(0,0,288,288);for(let i=3;i<pixels.data.length;i+=4)pixels.data[i]=pixels.data[i]>=112?255:0;cx.putImageData(pixels,0,0);return remember(key,cv,44);}
// Loaded inside the PvP renderer closure. Keep one outstanding CPU job per unit.
let painter, lastImage, pendingKey, queued, failed=false
function stopPainter(){
 painter?.terminate()
 painter=lastImage=pendingKey=queued=null
}
function startPainter(){
 if(!software||failed||typeof Worker!=='function')return
 const src=`
 const weaponSkin36=m=>m
 let rig,frameData,weaponMeshes
 ${cpuSprite.toString()}
 onmessage=({data:d})=>{
  if(d.rig){rig=d.rig;weaponMeshes=d.weapons;return}
  frameData={[d.state]:d.clip}
  const rgba=cpuSprite(d.state,d.dir,d.frame,true)
  postMessage({key:d.key,rgba},[rgba.buffer])
 }`
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 try{
  painter=new Worker(url)
  const raw=({source,looks,...mesh})=>mesh
  const weapons={},id=window.pvpWeapon
  for(const k of new Set([id,window.WeaponRenew36?.variants?.[id]?.base])){
   if(weaponMeshes[k])weapons[k]=weaponMeshes[k].map(m=>raw(weaponSkin36(m,k+'_idle')))
  }
  painter.onerror=()=>{failed=true;stopPainter()}
  painter.onmessage=({data})=>{
   if(data.key!==pendingKey)return
   const cv=document.createElement('canvas');cv.width=cv.height=288
   const ctx=cv.getContext('2d'),im=ctx.createImageData(288,288)
   im.data.set(data.rgba);ctx.putImageData(im,0,0)
   lastImage=remember(data.key,cv,44)
   pendingKey=null
   const next=queued;queued=null
   if(next&&!cache.has(next.key))requestPose(next)
  }
  painter.postMessage({rig:raw(rig),weapons})
 }catch(e){failed=true;stopPainter()}
 finally{URL.revokeObjectURL(url)}
}
function requestPose(job){
 if(pendingKey){queued=job.key===pendingKey?null:job;return}
 pendingKey=job.key
 painter.postMessage({...job,clip:frameData[job.state]})
}
// WebGL work is spread over animation frames. Never defer an actor's first image.
function sprite(state,dir,frame){
 if(!rig||!frameData[state])return null
 const key=(isCartoon()?'c:':'')+state+':'+dir+':'+frame+':'+weaponLook36(state).g
 if(cache.has(key)){queued=null;return lastImage=renderPose(state,dir,frame)}
 if(lastImage&&painter){requestPose({state,dir,frame,key});return lastImage}
 if(lastImage&&!software&&parent.pvpBudget&&!parent.pvpBudget(window))return lastImage
 return lastImage=renderPose(state,dir,frame)
}

select.onchange=()=>change(select.value);window.QAActor={get active(){return active},get loading(){return loading},get cartoon(){return isCartoon()},change,sprite,names,armDonggi};
})();
