/* Original Juyeop 3D character data, GPU skinning, independent arcade court. */
window.Volley3D = (() => {
'use strict';
const T=window.THREE;
function create(host){
 if(!T)throw Error('Three.js not loaded');
 const renderer=new T.WebGLRenderer({canvas:host,antialias:true,alpha:false,powerPreference:'high-performance'});
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));renderer.setClearColor(0x101e35);renderer.outputColorSpace=T.SRGBColorSpace;
 const scene=new T.Scene();scene.background=new T.Color(0x14253c);scene.fog=new T.Fog(0x14253c,28,52);
 const cam=new T.PerspectiveCamera(44,1,.1,85);cam.position.set(0,5.7,15.6);cam.lookAt(0,1.1,-1.6);
 const color=(n)=>new T.MeshStandardMaterial({color:n,roughness:.85});
 const basic=(n,opacity=1)=>new T.MeshBasicMaterial({color:n,transparent:opacity<1,opacity,depthWrite:opacity===1});
 function box(w,h,d,x,y,z,m){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);return o}
 const floorMat=color(0x28627e),wood=color(0xd99d55),endMat=color(0x244657),white=basic(0xf9ecd3),blue=basic(0x39d3ff),red=basic(0xff7a71);
 scene.add(new T.HemisphereLight(0xeaf7ff,0x2a3348,2.0));const sunlight=new T.DirectionalLight(0xffe6c7,2.3);sunlight.position.set(-6,12,7);scene.add(sunlight);
 const rim=new T.DirectionalLight(0x90d6ff,1.1);rim.position.set(5,8,-12);scene.add(rim);
 box(24,.25,36,0,-.18,0,floorMat);box(9,.10,18,0,-.045,0,wood);
 // fine hardwood plank seams and warm central court
 const seams=basic(0xa67648,.21);
 for(let x=-4.35;x<=4.4;x+=.45)box(.015,.007,18,x,.008,0,seams);
 for(let z=-8.5;z<9;z+=1.1)box(9,.007,.013,0,.009,z,seams);
 for(let x of [-4.5,4.5])box(.065,.014,18.1,x,.024,0,white);
 for(let z of [-9,-3,0,3,9])box(9.1,.014,.065,0,.024,z,white);
 // Arena architecture, original school sports hall
 const wall=color(0x21374c),dark=color(0x14293c),step=color(0x38566d),seat=color(0x284b68);
 box(25,8,.45,0,3.8,-16.7,wall);
 for(let s of [-1,1])box(.45,8,34,s*12,3.8,0,wall);
 const band=basic(0x65cde1,.7);box(24,.12,.06,0,5.1,-16.43,band);
 for(let side of [-1,1]){for(let r=0;r<4;r++){box(1.35,.35+r*.42,26,side*(6.7+r*1.18),(.35+r*.42)/2,-1,step);box(.95,.2,25.5,side*(6.7+r*1.18),.45+r*.42,-1,seat)}}
 for(let r=0;r<4;r++){box(18,.32+r*.5,1.1,0,(.32+r*.5)/2,-11.5-r*1.18,step);box(18,.16,.80,0,.43+r*.5,-11.5-r*1.18,seat)}
 // compact instanced spectator silhouettes
 const people=new T.InstancedMesh(new T.SphereGeometry(.17,6,5),color(0xffffff),4*2*24+4*25);
 const dummy=new T.Object3D(),palette=[0x6c8dad,0x4e9b9c,0xc4a167,0x8f688a,0x794f6a,0x65818e];let n=0;
 function spectator(x,y,z){dummy.position.set(x,y,z);dummy.scale.set(.85,1.4,1);dummy.updateMatrix();people.setMatrixAt(n,dummy.matrix);people.setColorAt(n,new T.Color(palette[(n*7+Math.floor(n/3))%palette.length]));n++}
 for(let r=0;r<4;r++){for(let s of [-1,1])for(let i=0;i<24;i++)spectator(s*(6.7+r*1.18),.85+r*.42,-12+i*1.05);for(let i=0;i<25;i++)spectator(-8.4+i*.7,.85+r*.50,-11.5-r*1.18)}
 people.count=n;scene.add(people);
 for(let i=0;i<7;i++){box(2.4,.16,.3,-9+i*3,7.5,-15.9,basic(0xffeccf));box(2.0,2.4,.04,-9+i*3,5.9,-16.4,basic(0x45677c));}
 // own stadium sign
 const sign=document.createElement('canvas');sign.width=512;sign.height=128;let sc=sign.getContext('2d');sc.fillStyle='#1b3349';sc.fillRect(0,0,512,128);sc.strokeStyle='#74c7d7';sc.lineWidth=6;sc.strokeRect(3,3,506,122);sc.fillStyle='#f2ebda';sc.font='900 42px sans-serif';sc.textAlign='center';sc.fillText('JUYEOP GYM',256,58);sc.font='600 22px sans-serif';sc.fillText('주엽공고 배구 코트',256,93);
 const st=new T.CanvasTexture(sign);st.colorSpace=T.SRGBColorSpace;let signObj=new T.Mesh(new T.PlaneGeometry(5.7,1.4),new T.MeshBasicMaterial({map:st}));signObj.position.set(0,5.5,-16.12);scene.add(signObj);
 // physical net: all posts, mesh lines and top tape in world coordinates
 const pole=color(0x315572),padding=color(0x2489a0);
 for(let x of [-4.82,4.82]){box(.09,2.75,.09,x,1.375,0,pole);box(.28,.95,.28,x,.475,0,padding);box(.035,.72,.035,x,2.65,0,white)}
 const vv=[];for(let x=-4.55;x<=4.56;x+=.17)vv.push(x,.96,0,x,2.3,0);for(let h=.96;h<=2.31;h+=.16)vv.push(-4.55,h,0,4.55,h,0);
 const ng=new T.BufferGeometry();ng.setAttribute('position',new T.Float32BufferAttribute(vv,3));scene.add(new T.LineSegments(ng,new T.LineBasicMaterial({color:0x153b4c,transparent:true,opacity:.84})));
 box(9.2,.07,.055,0,2.3,0,white);box(9.15,.045,.045,0,.96,0,white);
 // Volleyball, custom panel art
 const bc=document.createElement('canvas');bc.width=512;bc.height=256;const bctx=bc.getContext('2d');bctx.fillStyle='#f9edd1';bctx.fillRect(0,0,512,256);bctx.lineWidth=35;bctx.strokeStyle='#2863c8';for(let i=-1;i<5;i++){bctx.beginPath();bctx.moveTo(i*128-20,0);bctx.bezierCurveTo(i*128-40,75,i*128+115,140,i*128+65,256);bctx.stroke()}bctx.strokeStyle='#f7b948';bctx.lineWidth=19;for(let i=0;i<4;i++){bctx.beginPath();bctx.moveTo(i*128+35,0);bctx.quadraticCurveTo(i*128+145,112,i*128+115,256);bctx.stroke()}
 const bt=new T.CanvasTexture(bc);bt.colorSpace=T.SRGBColorSpace;const ballMesh=new T.Mesh(new T.SphereGeometry(.205,24,16),new T.MeshStandardMaterial({map:bt,roughness:.45}));scene.add(ballMesh);
 const disk=new T.CircleGeometry(1,32),ringGeo=new T.RingGeometry(.84,1,40);
 function circle(radius,mat){let o=new T.Mesh(disk,mat);o.rotation.x=-Math.PI/2;o.scale.setScalar(radius);scene.add(o);return o}
 function ring(radius,mat){let o=new T.Mesh(ringGeo,mat);o.rotation.x=-Math.PI/2;o.scale.setScalar(radius);scene.add(o);return o}
 const ballShadow=circle(.25,basic(0x182c36,.33));
 const marker=ring(.65,basic(0xffdf6d,.93)),markerFill=circle(.64,basic(0xffe48a,.22));
 const markCross=new T.Group();for(let i=0;i<2;i++){const o=new T.Mesh(new T.BoxGeometry(.76,.01,.10),basic(0xffeb9d,.87));o.rotation.y=Math.PI/4+i*Math.PI/2;markCross.add(o)}scene.add(markCross);
 const trails=Array.from({length:9},(_,i)=>{let o=new T.Mesh(new T.SphereGeometry(.085,8,6),basic(0xffe590,(i+1)*.045));scene.add(o);return o});
 const actors=new Map(),assets=new Map();
 const ids={gyeongchan_escape:'gyeongchan',eunsuk_burnt:'fallen',daegeon_trial:'daegeon'};
 const v3=new T.Vector3(),targetCamera=new T.Vector3(),targetLook=new T.Vector3(0,1.3,-1);
 function decode(b,Type){let s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new Type(u.buffer)}
 const vert=`
 attribute vec4 joint;attribute vec4 weight;uniform mat4 pose[24];varying vec2 vUV;varying vec3 vNorm;
 void main(){vec4 w=weight/max(dot(weight,vec4(1.)),.0001);mat4 m=pose[int(joint.x)]*w.x+pose[int(joint.y)]*w.y+pose[int(joint.z)]*w.z+pose[int(joint.w)]*w.w;
 vec4 v=m*vec4(position,1.);vNorm=normalize(mat3(modelMatrix)*mat3(m)*normal);vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*v;}
 `;
 const frag=`
 uniform sampler2D tex;uniform float glow;varying vec2 vUV;varying vec3 vNorm;
 void main(){vec3 n=normalize(vNorm);float d=max(0.,dot(n,normalize(vec3(-.45,.88,.5))));vec3 c=texture2D(tex,vUV).rgb*(.67+.40*d);c=mix(c,vec3(.26,.92,1.),glow*.23);gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`;
 let jobs=Promise.resolve();function load(id){if(assets.has(id))return assets.get(id);const task=jobs.then(async()=>{let r=await fetch('models/'+id+'.json');if(!r.ok)throw Error('model '+id+' '+r.status);let a=await r.json(),m=a.mesh,geo=new T.BufferGeometry();
 let pos=m.packed?Float32Array.from(decode(m.v,Int16Array),x=>x/8192):decode(m.v,Float32Array);if(m.scale)for(let i=0;i<pos.length;i++)pos[i]*=m.scale;
 geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(decode(m.n,m.packed?Int8Array:Float32Array),3,!!m.packed));geo.setAttribute('uv',new T.BufferAttribute(decode(m.uv,m.packed?Uint16Array:Float32Array),2,!!m.packed));geo.setAttribute('joint',new T.BufferAttribute(decode(m.j,Uint8Array),4));geo.setAttribute('weight',new T.BufferAttribute(decode(m.w,m.packed?Uint8Array:Float32Array),4,!!m.packed));geo.setIndex(new T.BufferAttribute(decode(m.f,m.packed?Uint16Array:Uint32Array),1));
 let tex=await new T.TextureLoader().loadAsync(m.tex);tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;let frames={};for(let [k,d] of Object.entries(a.frames))frames[k]=decode(d.b,Float32Array);
 return {geo,tex,frames,height:a.height||1.7};}); jobs=task.catch(()=>{});assets.set(id,task);return task}
 function setup(p){let id=ids[p.row[0]]||p.row[0],g=new T.Group();scene.add(g);let shadow=circle(.45,basic(0x132938,.30)),r=ring(.49,p.team?red:blue);let icon=new T.Sprite(new T.SpriteMaterial({transparent:true,depthWrite:false}));icon.scale.set(1.65,1.65,1);icon.position.y=.85;g.add(icon);
 // sprite appears immediately while the original GPU rig is loading, then disappears.
 const im=new Image();im.onload=()=>{const cv=document.createElement('canvas');cv.width=cv.height=320;cv.getContext('2d').drawImage(im,(p.team?0:0)*320,(p.team?1:0)*320,320,320,0,0,320,320);const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;icon.material.map=tex;icon.material.needsUpdate=true};im.src='art/'+p.row[4]+'.webp';
 let a={g,shadow,r,icon,mesh:null,data:null,yaw:p.team?0:Math.PI};actors.set(p,a);
 load(id).then(data=>{if(!actors.has(p))return;const mat=new T.ShaderMaterial({vertexShader:vert,fragmentShader:frag,uniforms:{pose:{value:new Float32Array(data.frames.idle.subarray(0,384))},tex:{value:data.tex},glow:{value:0}},side:T.DoubleSide});
 let body=new T.Mesh(data.geo,mat);body.frustumCulled=false;body.scale.setScalar(1.65/data.height);g.add(body);a.mesh=body;a.data=data;icon.visible=false}).catch(err=>console.warn('Rig fallback',id,String(err)));
 return a}
 function remove(p,a){scene.remove(a.g,a.shadow,a.r);a.icon.material.map?.dispose();a.icon.material.dispose();if(a.mesh)a.mesh.material.dispose();actors.delete(p)}
 function project(x,y,h=0){v3.set(y,h,-x).project(cam);return {x:(v3.x+1)*500,y:(1-v3.y)*280,visible:v3.z<1}}
 function resize(){renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
 function render(state){const {players,me,ball,phase,trail,mark,clock,shake}=state;
 for(let [p,a] of actors)if(!players.includes(p))remove(p,a);
 if(me){targetCamera.set(me.y*.65,5.25+Math.min(1.2,Math.abs(me.x)*.10),Math.max(8.8,-me.x+6.5));targetLook.set(me.y*.24,1.35,-1.6);cam.position.lerp(targetCamera,.095);cam.lookAt(targetLook);}
 if(shake>0){cam.position.x+=Math.sin(clock*85)*shake*.011;cam.position.y+=Math.cos(clock*68)*shake*.008;}
 cam.updateMatrixWorld();
 for(const p of players){let a=actors.get(p)||setup(p),jump=p.jump>0?Math.sin(p.jump/.58*Math.PI)*1.15:0;let d=p.actionT>0?p.action:'';a.g.position.set(p.y,jump,-p.x);a.shadow.position.set(p.y,.037,-p.x);a.r.position.set(p.y,.045,-p.x);a.shadow.scale.setScalar(.48-jump*.10);a.r.scale.setScalar(p===me?.57:.39);
 let goal=p.moving?(-Math.PI/2-p.dir*Math.PI/4):p.team?0:Math.PI;if(p.actionT>0||p.jump>0)goal=p.team?0:Math.PI;let diff=Math.atan2(Math.sin(goal-a.yaw),Math.cos(goal-a.yaw));a.yaw+=diff*.24;a.g.rotation.y=a.yaw;
 if(a.mesh){let m=a.mesh,clip=p.dive>0?'skill_dash':d==='attack'?'attack':d==='block'?'skill_guard':d==='set'?'skill_cast':d==='receive'?'skill_guard':p.moving?'run':'idle';let arr=a.data.frames[clip]||a.data.frames.idle;let count=Math.max(1,Math.floor(arr.length/384));let idx=p.actionT>0?Math.min(count-1,Math.floor((1-p.actionT/.44)*count)):p.dive>0?Math.min(count-1,Math.floor((1-p.dive/.35)*count)):Math.floor((p.moving?p.anim*1.2:clock*6)%count);idx=Math.max(0,idx);
 m.material.uniforms.pose.value.set(arr.subarray(idx*384,(idx+1)*384));m.material.uniformsNeedUpdate=true;m.material.uniforms.glow.value=p.boost>0?1:0;m.rotation.z=p.dive>0?-.67:0;m.rotation.x=d==='receive'?-.22:d==='attack'?-.12:0;}
 }
 ballMesh.visible=!!ball;ballShadow.visible=!!ball;if(ball){ballMesh.position.set(ball.y,ball.z,-ball.x);ballMesh.rotation.x=clock*5;ballMesh.rotation.z=clock*3.6;ballShadow.position.set(ball.y,.034,-ball.x);ballShadow.scale.setScalar(.24+ball.z*.027)}
 let on=!!mark&&Math.abs(mark.x)<9.8&&Math.abs(mark.y)<5.1;marker.visible=markerFill.visible=markCross.visible=on;if(on){for(const o of [marker,markerFill,markCross])o.position.set(mark.y,.055,-mark.x);marker.scale.setScalar(.61+Math.sin(clock*8)*.11);}
 for(let i=0;i<trails.length;i++){let o=trails[i],a=trail[i];o.visible=phase==='rally'&&!!a&&ball&&Math.hypot(ball.vx,ball.vy)>5;if(o.visible){o.position.set(a.y,a.z,-a.x);o.scale.setScalar(.5+i*.09)}}
 renderer.render(scene,cam);
 }
 resize();return {render,resize,project,modelsReady:()=>[...actors.values()].filter(a=>a.mesh).length};
}
return {create};
})();
