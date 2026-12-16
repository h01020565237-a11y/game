(function(w){
const F=w.field,ink='#263539',cream='#fff3d4',teams=['#27caff','#ff6050']
let g,seed=25,rand=()=>((seed=seed*16807%2147483647)/2147483647)
function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b)}
function disc(x,y,r,c,sy=1,l=0){g.beginPath();g.ellipse(x,y,r,r*sy,0,0,7);if(l){g.lineWidth=l;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}}
function line(p,c,l){g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.strokeStyle=c;g.lineWidth=l;g.stroke()}
// Meadow terrain. The projected surface and actors use the same height function.
const pick=a=>a[Math.floor(rand()*a.length)],clamp=x=>Math.min(1,Math.max(0,x))
const smooth=t=>t*t*(3-2*t)
const height=w.heightAt=(x,y)=>{
 let dx=Math.abs(Math.min(x,2600-x)-680),dy=Math.abs(y-760)
 if(dx>=222||dy>=147)return 0
 return 54*smooth(clamp((222-dx)/151))*smooth(clamp((147-dy)/108))
}
// Do not lift actors standing on the ground beside the stairs.
w.walkHeight=(x,y)=>{
 const dx=Math.abs(Math.min(x,2600-x)-680)
 if(y<680||dx>110&&Math.abs(y-760)>39||y>832&&dx>39)return 0
 return height(x,y)
}
function shape(points,c){
 g.beginPath();for(const p of points)g.lineTo(...p);g.closePath();g.fillStyle=c;g.fill()
}
function stone(x,y,s,moss=false){
 const d=s*(.26+rand()*.61),a=s*(.52+rand()*.35),b=s*(.3+rand()*.25)
 disc(x+3,y+4,s*1.06,'#172f3859',.49)
 shape([[x-s,y-d],[x+s,y-d],[x+a,y+b*.65],[x-.45*s,y+b],[x-s,y]],'#424e51')
 shape([[x-s,y-d],[x-.4*s,y-d],[x-.48*s,y+b-2],[x-s,y]],'#737c70')
 shape([[x-.42*s,y-d],[x+a,y-d],[x+s*.45,y+b*.56],[x-.42*s,y+b-3]],'#596264')
 const top=[[x-s,y-d],[x-a,y-d-b*.69],[x+s*.3,y-d-b],[x+s,y-d],[x+s*.48,y-d+b*.58],[x-.48*s,y-d+b*.6]]
 shape(top,moss?pick(['#91a955','#728e49','#809850']):pick(['#a8a999','#929b91','#abb09d']))
 line(top.slice(0,3),moss?'#c3cd69':'#d2cdb0',s*.067)
 if(s>15)line([[x-a,y-d],[x-.2*s,y-d-1],[x-.03*s,y-d+b*.56],[x-.1*s,y-d+b*.9]],'#2336384d',1.6)
}
function tuft(x,y,s,c){
 shape([[x-s*.66,y-s*.6],[x-s*.21,y],[x+s*.24,y],[x+s*.66,y-s*.8],[x+.08*s,y-s*.3],[x-.21*s,y-s],[x-.18*s,y-s*.24]],c)
}
function crown(x,y,s){
 disc(x+12,y+24,s*1.09,'#142f4266',.74)
 for(let i=0;i<26;i++){
 let a=i*2.4,r=Math.sqrt(1-i/26)*s*.8,X=x+Math.cos(a)*r,Y=y+Math.sin(a)*r*.86-i*.4,d=s*(.21+rand()*.19)
 disc(X,Y+4,d,'#244e42',.84);disc(X-d*.85,Y,d*.53,'#447e3b',.87)
 disc(X,Y,d,i<10?'#27604a':'#347846',.86)
 disc(X-d*.12,Y-d*.25,d*.86,i<10?'#40844a':'#639c43',.71)
 for(let j=0;j<8;j++){
 let u=X+rand()*d*1.64-d*.96,v=Y-rand()*d*.86
 disc(u,v,d*.22,j<5?'#80ae47':'#acce59',.6)
 }
 }
}
function block(r){
 const {x,y,w,h,kind}=r
 disc(x+w*.53,y+h*.65,w*.65,'#25453952',h*.78/w)
 const n=Math.ceil(w/63),m=Math.ceil(h/63)
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
 const X=x+w*(i+.5)/n+rand()*17-8,Y=y+h*(j+.65)/m+rand()*18-9,s=w/n*(.53+rand()*.32)
 stone(X,Y,s,rand()>.4)
 if(kind===0&&j%2===0&&i===1)crown(x+w*.45,Y-13,68)
 else if(j===0&&rand()<.45)crown(X,Y-23,37+rand()*25)
 else for(let k=0;k<6;k++)tuft(X+rand()*s-s/2,Y-s*.47,5+rand()*11,pick(['#566e39','#89a744','#b9ce65']))
 }
}
function ground(){
 const data=Float32Array.from({length:65536},()=>rand()-.5)
 function noise(x,y,s){
 x=x/s+34;y=y/s+12
 let ix=x|0,iy=y|0,u=smooth(x-ix),v=smooth(y-iy),a=(ix+iy*257)&65535
 return (data[a]*(1-u)+data[(a+1)&65535]*u)*(1-v)+(data[(a+257)&65535]*(1-u)+data[(a+258)&65535]*u)*v
 }
 const tex=document.createElement('canvas');tex.width=1300;tex.height=760
 const c=tex.getContext('2d'),im=c.createImageData(1300,760),p=im.data
 const lane=(x,y)=>{
 let a=Math.min(x,2600-x),b=Math.abs(y-760)
 return Math.min(Math.abs(y-760-24*Math.sin(x*.008))-47,Math.abs(b-484-34*Math.cos(x*.009))-33,Math.abs(a-273-61*Math.cos(y*.011))-43,Math.abs(a-613-64*Math.sin(b*.012))-29,Math.abs(a-1300)-37,Math.hypot(a-1300,b*.88)-151,Math.hypot(a-290,b)-123)
 }
 for(let x=0;x<2600;x+=2)for(let v=0,y=0;v<1520;v+=2){
 while(y<1519&&y-height(x,y)<v)y++
 const i=2*(v*1300+x),h=height(x,y),a=noise(x,y,160),b=noise(x,y,41),d=noise(x,y,9),f=noise(x,y,4),t=clamp(.5-lane(x,y)*.019+b*.65+d*.34+f*.25)
 const l=42*a+24*b+14*d+11*f+rand()*6+5*(height(x+4,y)+height(x,y+6)-2*h)+h*.43-52*clamp(1-Math.min(x,y,2600-x,1520-y)/126)
 p[i]=107+95*t+l+15*b;p[i+1]=158+13*t+l;p[i+2]=73+39*t+l*.62+8*a;p[i+3]=255
 }
 c.putImageData(im,0,0);g.drawImage(tex,0,0,2600,1520)
 for(let i=0;i<13700;i++){
 const x=rand()*2600,y=rand()*1520,Y=y-height(x,y),path=lane(x,y)<0
 if(path){disc(x,Y,1+rand()*6,pick(['#86563836','#ffe7af5c','#88593724']),.4);continue}
 if(i%3)disc(x,Y,rand()*8,pick(['#254e3b2c','#e0e94a38','#b0d84b42']),.38)
 else tuft(x,Y,rand()*8+3,pick(['#396a3e85','#e5ef7599','#719839aa','#efff9355']))
 if(i%29===0){
 const col=pick(['#fff6bd','#ffcc49','#ffab85','#e3d1ff'])
 for(let k=0;k<6;k++){let u=x+rand()*29,v=Y+rand()*17;disc(u,v+2,3,'#415b3f66',.7);disc(u,v,2.4,col,.88)}
 }
 }
 for(let x of [680,1920]){
 // Eroded bluff, with a grass lip and broad stairs on the two approaches.
 const rim=[]
 for(let i=-16;i<=16;i++)rim.push([x+10*i,764+Math.cos(i*.22)*22+rand()*8])
 const foot=rim.map(([u,v])=>[u+7,v+76*(1-((u-x)/165)**2)])
 const grad=g.createLinearGradient(x,759,x,870)
 grad.addColorStop(0,'#a88151');grad.addColorStop(.6,'#825a41');grad.addColorStop(1,'#4b4d38')
 shape([...rim,...foot.slice().reverse()],grad)
 for(let i=0;i<32;i++){
 let a=rim[i],b=rim[i+1],c=foot[i+1],d=foot[i]
 shape([a,b,c,d],pick(['#3a30353b','#735b4322','#ffd67739','#221d3738']))
 if(i%4===0)line([a,[a[0]-4,a[1]+13],[a[0]+4,a[1]+19],d],'#412f2f70',2)
 }
 for(let i=0;i<30;i++){
 let [u,v]=pick(foot)
 stone(u,v+rand()*9,rand()*14+6,rand()>.6)
 tuft(u+5,v-4,10+rand()*7,'#a0b835')
 }
 for(let j of [18,12,3,-3])line(rim.map(([u,v])=>[u,v+j]),j===18?'#46362f8c':j===12?'#526834':j===3?'#80a539':'#b6c852',j<0?5:11)
 for(let i=0;i<135;i++){
 let [u,v]=pick(rim)
 tuft(u+rand()*12,v+rand()*11,6+rand()*14,pick(['#c2d954','#87aa36','#d3dc6a']))
 if(i%5===0)disc(u,v-9,2.8,'#fff0a4')
 }
 for(let sign of [-1,1])for(let i=8;i>=0;i--){
 let u=x+sign*(69+i*14),v=760-height(u,760)
 for(let j=0;j<2;j++){
 const V=v+(j-.5)*25+rand()*3
 const q=[[u-7,V-13],[u+5,V-14],[u+8,V+10],[u-6,V+12]]
 shape(q.map(([X,Y])=>[X,Y+5]),'#756649')
 shape(q,pick(['#d3bf89','#b3a47d','#c9ae7e']))
 line(q.slice(0,2),'#f6dea4',1.7)
 }
 }
 for(let i=0;i<8;i++){
 const u=x+Math.sin(i*.6)*6,v=780+i*12
 const q=[[u-21-i,v-4],[u+21+i,v-5],[u+24+i,v+4],[u-23-i,v+5]]
 shape(q.map(([X,Y])=>[X,Y+6]),'#604a38')
 shape(q,pick(['#b8a477','#ceae7e','#a99b74']))
 line(q.slice(0,2),'#ebd393',1.5)
 tuft(u+(i%2?-24:24),v+6,9,'#9fb742')
 }
 for(let i=0;i<60;i++){
 const u=x+rand()*137-70,v=740+rand()*35
 tuft(u,v,rand()*11+5,'#89ab41')
 if(i%3===0)disc(u,v-6,2.8,'#ffcb4b')
 }
 }
 for(let [x,col] of [[290,teams[0]],[2310,teams[1]]]){
 disc(x,760,97,'#ffefb577',.66,4)
 for(let i=0;i<22;i++){let a=i*Math.PI/11;stone(x+Math.cos(a)*96,766+Math.sin(a)*64,10)}
 for(let y of [644,876]){
 stone(x,y,22);line([[x,y-9],[x,y-102]],'#5d4936',5)
 shape([[x,y-99],[x+53,y-91],[x+41,y-75],[x+47,y-59],[x,y-67]],col)
 line([[x+8,y-88],[x+31,y-84],[x+9,y-77]],'#fff9db',3)
 }
 }
 for(let r of F.walls)block(r)
 for(let i=0;i<2600;i+=57){crown(i,4,44+rand()*26);crown(i,1540,48+rand()*28)}
 for(let i=55;i<1490;i+=56){crown(-16,i,45+rand()*29);crown(2616,i,45+rand()*29)}
 for(let r of F.brush)disc(r.x+92,r.y+66,109,'#1e513b77',.53)
}
const blades=[]
function makeGrass(){
 const old=g
 for(let i=0;i<16;i++){
 let tile=document.createElement('canvas');tile.width=186;tile.height=114
 g=tile.getContext('2d');g.scale(1.5,1.5)
 for(let j=0;j<164;j++){
 let x=14+rand()*95,y=48+rand()*25,h=(17+rand()*34)*(1-.26*Math.abs(x-61)/50),u=x+rand()*40-20
 const c=pick(['#236443','#21704a','#307849','#488b3a','#539940'])
 shape([[x-6,y],[x-4,y-h*.49],[u,y-h],[x+3,y-h*.42],[x+6,y-4]],c)
 shape([[x,y-6],[u,y-h],[x+3,y-h*.42],[x+4,y-6]],pick(['#83b945','#b9d754','#93c657','#58aa57']))
 if(j%18===0)disc(u,y-h,2,'#f3df87',1.9)
 }
 blades.push(tile)
 }
 g=old
}
w.wind=(context,players,t,front)=>{
 const {x,y,z}=w.view
 for(const r of F.brush){
 if((r.x+225)*z+x<0||r.x*z+x>context.canvas.width+35||(r.y+140)*z+y<0||r.y*z+y>context.canvas.height+65)continue
 const occupied=players.some(a=>a.y>=r.y&&a.y<=r.y+r.h&&a.x>=r.x-36&&a.x<=r.x+r.w+66)
 if(occupied){paintPatch(context,r,t,players,front);continue}
 if(front)continue
 // Each patch keeps just one high-resolution wind frame. Stagger updates.
 const frame=Math.floor(t*15+F.brush.indexOf(r)*.25)
 if(!r.tile){
  r.tile=document.createElement('canvas');r.tile.width=402;r.tile.height=312
  r.ink=r.tile.getContext('2d');r.ink.setTransform(1.5,0,0,1.5,(42-r.x)*1.5,(64-r.y)*1.5)
 }
 if(r.windFrame!==frame){
  r.ink.clearRect(r.x-42,r.y-64,268,208)
  paintPatch(r.ink,r,t,[],false);r.windFrame=frame
 }
 context.drawImage(r.tile,r.x-42,r.y-64,268,208)
 }
}
function paintPatch(context,r,t,players,front){
 for(let j=0;j<4;j++)for(let i=0;i<2;i++){
 const X=r.x+i*87-13+6*Math.sin(j*4+r.y),Y=r.y+17+j*29+4*Math.cos(i*3+r.x)
 const actor=players.find(a=>a.x>X-12&&a.x<X+128&&a.y>=r.y&&a.y<=r.y+r.h&&Y>=a.y&&Y-a.y<32)
 if(front!==!!actor)continue
 const a=t*2.5-X*.014-Y*.01,b=.075+.083*Math.sin(a)+.043*Math.sin(1.9*a+t)+(actor ? .11 : 0)
 context.save();context.translate(X,Y);context.transform(1,0,-b,actor ? .8 : 1,0,0)
 if(actor)context.globalAlpha=.7
 context.drawImage(blades[(j*2+i+(r.x+r.y)%16)%16],0,-70,124,76);context.restore()
 }
}
let floor
const scale=1.5
function cache(){
 floor=document.createElement('canvas');floor.width=3900;floor.height=2280
 g=floor.getContext('2d');g.scale(scale,scale);ground();makeGrass()
}
w.moveTerrain=({x,y,z},W,H)=>{
 if(!document.body?.insertBefore)return false
 if(!floor)cache()
 if(!floor.parentNode){
 Object.assign(floor.style,{width:floor.width+'px',height:floor.height+'px',transformOrigin:'0 0',pointerEvents:'none',willChange:'transform'})
 document.body.insertBefore(floor,document.getElementById('screen'))
 }
 const sx=innerWidth/W,sy=innerHeight/H
 floor.style.transform='matrix('+[z*sx/scale,0,0,z*sy/scale,x*sx,y*sy].join(',')+')'
 return true
}
w.paintFloor=(context,view,W,H)=>{
 if(!floor)cache()
 g=context
 if(!view){g.drawImage(floor,0,0,F.w,F.h);return}
 const {x,y,z}=view,l=-x/z,t=-y/z,r=l+W/z,b=t+H/z
 if(l<0||t<0||r>F.w||b>F.h)rect(l-1,t-1,W/z+2,H/z+2,'#26393e')
 const X=Math.max(0,l),Y=Math.max(0,t),A=Math.min(F.w,r)-X,B=Math.min(F.h,b)-Y
 if(A>0&&B>0)g.drawImage(floor,X*scale,Y*scale,A*scale,B*scale,X,Y,A,B)
}
w.colors=teams
})(window)
