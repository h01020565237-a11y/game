(function(w){
const F=w.field,ink='#263539',cream='#fff3d4',teams=['#27caff','#ff6050']
let g,seed=25,rand=()=>((seed=seed*16807%2147483647)/2147483647)
function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b)}
function disc(x,y,r,c,sy=1,l=0){g.beginPath();g.ellipse(x,y,r,r*sy,0,0,7);if(l){g.lineWidth=l;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}}
function line(p,c,l){g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.strokeStyle=c;g.lineWidth=l;g.stroke()}
// Meadow terrain. The projected surface and actors use the same height function.
const pick=a=>a[Math.floor(rand()*a.length)],clamp=x=>Math.min(1,Math.max(0,x))
const smooth=t=>t*t*(3-2*t)
const height=w.heightAt=w.walkHeight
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
 y=v
 const i=2*(v*1300+x),h=0,a=noise(x,y,160),b=noise(x,y,41),d=noise(x,y,9),f=noise(x,y,4),t=clamp(.5-lane(x,y)*.019+b*.65+d*.34+f*.25)
 const l=42*a+24*b+14*d+11*f+rand()*6+h*.43-52*clamp(1-Math.min(x,y,2600-x,1520-y)/126)
 p[i]=107+95*t+l+15*b;p[i+1]=158+13*t+l;p[i+2]=73+39*t+l*.62+8*a;p[i+3]=255
 }
 c.putImageData(im,0,0);g.drawImage(tex,0,0,2600,1520)
 for(let i=0;i<13700;i++){
 const x=rand()*2600,y=rand()*1520,Y=y,path=lane(x,y)<0
 if(path){disc(x,Y,1+rand()*6,pick(['#86563836','#ffe7af5c','#88593724']),.4);continue}
 if(i%3)disc(x,Y,rand()*8,pick(['#254e3b2c','#e0e94a38','#b0d84b42']),.38)
 else tuft(x,Y,rand()*8+3,pick(['#396a3e85','#e5ef7599','#719839aa','#efff9355']))
 if(i%29===0){
 const col=pick(['#fff6bd','#ffcc49','#ffab85','#e3d1ff'])
 for(let k=0;k<6;k++){let u=x+rand()*29,v=Y+rand()*17;disc(u,v+2,3,'#415b3f66',.7);disc(u,v,2.4,col,.88)}
 }
 }
 for(const x of [680,1920]){
  g.save();g.translate(x,0)
  // The three tread paths use the same projection as moving feet.
  const Y=(u,y)=>y-w.walkHeight(x+u,y)
  disc(12,778,170,'#152f3766',.46)
  disc(7,799,132,'#1e292d88',.35)
  const ledge=[[-108,625],[-78,599],[58,597],[96,613],[108,643],[104,707],[86,731],[50,739],[-54,739],[-93,729],[-108,709]]
  const front=ledge.slice(4),base=front.map(([u,v])=>[u*1.11,v+95])
  const rock=g.createLinearGradient(0,705,0,832)
  rock.addColorStop(0,'#463328');rock.addColorStop(.27,'#977252');rock.addColorStop(.72,'#715341');rock.addColorStop(1,'#352e2a')
  shape([...front,...base.slice().reverse()],rock)
  for(let i=0;i<42;i++){
   const u=-108+216*i/42,v=734-26*Math.pow(Math.abs(u)/108,6)+rand()*5
   const l=34+rand()*61
   shape([[u,v],[u+6,v-2],[u*1.08+10,v+l*.6],[u*1.11,v+l]],pick(['#211a2088','#ecc48445','#ffddac36','#54373494']))
   if(i%4===0)line([[u,v],[u-2,v+14],[u+3,v+20],[u+2,v+40]],'#2d252878',2)
  }
  for(const sign of [-1,1]){
   for(let i=0;i<19;i++){
    let u=sign*(42+rand()*76)
    stone(u,832-14*Math.abs(u/120)+rand()*12,5+rand()*12,i%3===0)
   }
   const edge=[]
   for(let i=0;i<=12;i++){
    let u=sign*(100+9*i)
    edge.push([u,Y(u,760)+34])
   }
   shape([...edge,[208*sign,806],[108*sign,814]],'#624b39')
   for(let i=0;i<12;i++){
    let [u,v]=edge[i], [b,h]=edge[i+1]
    shape([[u,v],[b,h],[b,807],[u,810]],pick(['#91694a','#664b38','#76563b']))
    if(i%2===0)tuft(u,808,11,'#537432')
   }
  }
  shape(ledge,'#639842')
  const top=g.createLinearGradient(0,600,0,738)
  top.addColorStop(0,'#80ae48');top.addColorStop(.72,'#a9c956');top.addColorStop(1,'#8da93b')
  shape(ledge,top)
  for(let i=0;i<430;i++){
   const u=rand()*190-95,v=614+rand()*111
   if(Math.abs(u)>78&&(v<635||v>710))continue
   disc(u,v,rand()*4+1,pick(['#527b302b','#d0e58077','#ffef9677']),.48)
   if(i%9===0)tuft(u,v,7,pick(['#6b913f','#c9de69']))
  }
  for(const [offset,col,width] of [[10,'#402e28ae',10],[5,'#466d36',9],[0,'#84aa3f',9],[-4,'#d4df70',3]])
   line(ledge.concat([ledge[0]]).map(([u,v])=>[u,v+offset]),col,width)
  for(let i=0;i<95;i++){
   const u=rand()*184-92,v=736-9*(u/92)**4
   if(Math.abs(u)<31)continue
   tuft(u,v,7+rand()*9,pick(['#a4c144','#b9d553','#6a8a39']))
   if(i%7===0)disc(u,v-8,2,'#fff7bb')
   if(i%5===0){
    const l=rand()*44+5
    line([[u,v],[u+3,v+l*.5],[u,v+l]],'#446939',2)
    for(let j=4;j<l;j+=5)disc(u+(j%2?4:-1),v+j,3,'#729445',1.25)
   }
  }
  function tread(q,depth){
   shape(q.map(([u,v])=>[u,v+depth]),'#513e30')
   shape(q,pick(['#dfc690','#d9ba80','#c8a975','#d6c296']))
   line(q.slice(0,2),'#fff0bc',1.6)
   line(q.slice(2),'#907053',1.5)
  }
  for(const sign of [-1,1]){
   for(let i=11;i>=0;i--){
    const u=sign*(94+i*10),v=Y(u,760)
    for(let j=-1;j<=0;j++)
     tread([[u-6,v+j*29],[u+6,v+j*29-1],[u+6,v+j*29+27],[u-6,v+j*29+28]],5)
   }
   for(let i=0;i<=4;i++){
    const u=sign*(102+26*i),v=Y(u,760)
    for(const edge of [-1,1])stone(u,v+edge*34,7+i*.4,true)
   }
  }
  for(let i=0;i<14;i++){
   const v=Y(0,818+i*6.6),width=29+i*.45
   const next=Y(0,818+(i+1)*6.6)
   tread([[-width,v],[width,v-1],[width+1,next-3],[-width-1,next-2]],6)
   if(i%2===0)for(const sign of [-1,1])stone(sign*(width+6),v+3,7,true)
  }
  for(let i=0;i<55;i++){
   let u=rand()*148-74,v=rand()*34+652
   disc(u,v,rand()*7+2,'#f3da8d49',.54)
  }
  g.restore()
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
