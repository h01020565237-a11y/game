// Rooftop sports deck. All geometry uses the same units as combat.
(function(w){
const F=w.field,ink='#263539',cream='#fff3d4',teams=['#27caff','#ff6050']
let g,seed=25,rand=()=>((seed=seed*16807%2147483647)/2147483647)
function rect(x,y,a,b,c){g.fillStyle=c;g.fillRect(x,y,a,b)}
function edge(x,y,a,b,c,l=2){g.strokeStyle=c;g.lineWidth=l;g.strokeRect(x,y,a,b)}
function disc(x,y,r,c,sy=1,l=0){g.beginPath();g.ellipse(x,y,r,r*sy,0,0,7);if(l){g.lineWidth=l;g.strokeStyle=c;g.stroke()}else{g.fillStyle=c;g.fill()}}
function word(s,x,y,size,c){g.fillStyle=c;g.textAlign='center';g.font='italic bold '+size+'px Arial';g.fillText(s,x,y)}
function line(p,c,l){g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));g.strokeStyle=c;g.lineWidth=l;g.stroke()}
function ground(){
 let grad=g.createLinearGradient(0,0,420,1500);grad.addColorStop(0,'#f0d4a0');grad.addColorStop(1,'#b88a74')
 rect(0,0,F.w,F.h,grad)
 for(let y=0;y<1520;y+=76)for(let x=0;x<2600;x+=130){
 rect(x,y,129,75,['#fff2cf10','#93705710','#ffe8ae1a'][Math.floor(rand()*3)])
 rect(x,y,130,1,'#714c421e');rect(x,y,1,76,'#714c421e')
 }
 for(let i=0;i<2;i++){
 g.save();if(i){g.translate(2600,1520);g.rotate(Math.PI)}
 rect(0,108,2600,177,'#b35647');for(let j=0;j<5;j++)rect(0,108+j*44,2600,2,'#ffe8c7aa')
 for(let x=60;x<2600;x+=206)for(let j=0;j<4;j++)line([[x,116+j*44],[x+15,129+j*44],[x,142+j*44]],'#f9ce8b',4)
 rect(0,325,380,870,i?'#c96048':'#398aa1');edge(25,346,335,826,cream,4)
 disc(310,760,174,i?'#a94736':'#286882',.85);disc(310,760,174,cream,.85,5)
 word('0'+(1+i),250,786,103,'#fff6d863')
 for(let j=0;j<3;j++)line([[390+j*34,730],[411+j*34,760],[390+j*34,790]],i?'#b3503e':'#297f87',12)
 rect(0,0,2600,64,'#41535b');rect(0,12,2600,26,'#98acaa')
 for(let x=0;x<2600;x+=65){rect(x,0,5,62,ink);rect(x+5,0,3,60,'#fff5d7');rect(x,51,65,4,ink);line([[x,65],[x+20,88]],'#33253e38',5)}
 for(let x of [250,860,1740,2350]){rect(x-57,8,114,44,ink);word('JY  /  03',x,39,25,cream)}
 g.restore()
 }
 rect(561,330,1478,860,'#578d82');rect(583,352,1434,816,'#6fa69a');edge(583,352,1434,816,cream,5)
 rect(1298,352,4,816,cream);disc(1300,760,247,'#39797a',.84);disc(1300,760,245,cream,.84,5);disc(1300,760,180,'#316967',.84);disc(1300,760,175,'#7bb8a8',.84,2)
 word('JY',1300,788,131,'#cce4c6');word('TECH   •   03',1300,832,22,cream)
 for(let x of [583,1787]){rect(x,642,230,236,'#cf7953');edge(x,642,230,236,cream,4);disc(x===583?813:1787,760,98,cream,.86,4)}
 for(let i=0;i<36000;i++){rect(rand()*2600,rand()*1520,rand()*4+1,rand()*2,rand()<.5?'#37283611':'#fffbd51c')}
 for(let r of F.walls){let {x,y,w,h}=r;rect(x+14,y+15,w,h,'#27244140');rect(x+5,y+6,w,h,'#27244145');edge(x-7,y-7,w+14,h+14,'#ffe588',3)}
}
function block(r){
 let {x,y,w,h,kind:k}=r,Y=y+h,H=k===2?33:56,t=y-H
 rect(x,t,w,h+H,ink);rect(x+3,t+3,w-6,h-5,k===1?'#f49b4b':k?'#becdba':'#d0dad1')
 rect(x+3,Y-H,w-6,H-3,k===1?'#b14c30':k?'#617578':'#687781')
 rect(x+4,t+3,w-8,5,'#fff4d4');rect(x+4,Y-H,w-8,5,ink)
 if(k===1){
 for(let i=14;i<w-9;i+=17){rect(x+i,t+13,8,h-22,'#bc5b32');rect(x+i+2,t+14,6,h-24,'#de7538');rect(x+i+8,t+13,2,h-22,'#ffe3a3');rect(x+i,Y-H+8,5,H-14,'#813a31')}
 rect(x+12,Y-42,89,31,ink);word('JY • 03',x+56,Y-19,21,cream)
 for(let a of [x+6,x+w-12])rect(a,Y-H+6,6,H-12,'#ffe1a0')
 }else if(!k){
 for(let i=t+55;i<Y-H-20;i+=93){disc(x+w/2,i,42,ink,.88);disc(x+w/2,i,37,'#49666b',.88);for(let j=0;j<8;j++){let a=j*Math.PI/4;line([[x+w/2,i],[x+w/2+28*Math.cos(a),i+24*Math.sin(a)]],'#95aaa5',9)}disc(x+w/2,i,11,ink);for(let j=15;j<37;j+=7)disc(x+w/2,i,j,ink,.88,1.4)}
 for(let j=10;j<50;j+=6)rect(x+12,Y-j,w-24,3,'#293b44')
 }else{
 rect(x+7,t+10,w-14,h-20,'#344f46')
 for(let i=20;i<w-12;i+=14)for(let j=21;j<h-14;j+=14){let X=x+i+rand()*8-4,B=t+j;disc(X,B,14,'#285648');disc(X-2,B-4,12,rand()<.5?'#5b9451':'#7ca84f');disc(X-5,B-9,6,'#aed061');if(rand()<.15)disc(X,B-6,4,'#ffbf62')}
 for(let i=10;i<w-20;i+=44)line([[x+i,Y-6],[x+i+16,Y-24]],'#ffcf54',11)
 }
 edge(x,t,w,h+H,ink,3)
}
let floor
w.paintFloor=(context)=>{
 if(!floor){floor=document.createElement('canvas');floor.width=3900;floor.height=2280;g=floor.getContext('2d');g.scale(1.5,1.5);ground()}
 g=context;g.fillStyle='#26393e';g.fillRect(-2000,-2000,6600,5500);g.drawImage(floor,0,0,F.w,F.h)
}
w.paintBlock=(context,r)=>{g=context;seed=r.x+r.y;block(r)}
w.colors=teams
})(window)
