// Local trusted LAN only. Host simulates combat and sends a separate view per guest.
import http from 'node:http'
import fs from 'node:fs'
import {randomBytes,randomInt} from 'node:crypto'
import os from 'node:os'
import {fileURLToPath} from 'node:url'
import path from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url)),rooms=new Map(),port=Number(process.env.PORT||8787)
const mime={js:'text/javascript',html:'text/html',png:'image/png',webp:'image/webp',mp3:'audio/mpeg',flac:'audio/flac'}
function push(p,v){if(!p.socket?.destroyed)p.socket?.write('data: '+JSON.stringify(v)+'\n\n')}
function sync(r){for(let p of r.users)push(p,{type:'waiting',list:r.users.map(q=>({me:p===q,side:q.side}))})}
function remove(r,p){
 if(!rooms.has(r.code)||!r.users.includes(p))return
 if(r.users[0]===p||r.phase!=='wait'){
 rooms.delete(r.code);for(let q of r.users){push(q,{type:'closed'});q.socket?.end()}
 }else{r.users.splice(r.users.indexOf(p),1);sync(r)}
}
setInterval(()=>{for(let r of rooms.values())for(let p of r.users.slice())if(!p.socket&&Date.now()-p.created>30000)remove(r,p);else p.socket?.write(': alive\n\n')},10000).unref()
const server=http.createServer(async(req,res)=>{
 const fail=(s='요청 오류')=>{res.writeHead(400);res.end(s)}
 try{
 const url=new URL(req.url,'http://localhost')
 let file=decodeURIComponent(url.pathname).slice(1)||'pvp-qa.html'
 if(req.method==='GET'&&file!=='events'){
 if(file!=='pvp-qa.html'&&!file.startsWith('v29/'))return fail()
 const full=path.resolve(root,file),ext=path.extname(full).slice(1)
 if(!full.startsWith(root)||!Object.hasOwn(mime,ext)||!fs.existsSync(full))return fail()
 res.writeHead(200,{'Content-Type':mime[ext]+'; charset=utf-8','Cache-Control':ext==='html'?'no-store':'private, max-age=3600'})
 return fs.createReadStream(full).pipe(res)
 }
 if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)return fail()
 let params=Object.fromEntries(url.searchParams),raw=[]
 if(req.method==='POST'){
 if(req.headers['content-type']!=='application/json')return fail()
 let length=0;for await(let part of req){length+=part.length;if(length>12000000)return fail();raw.push(part)}
 params=JSON.parse(Buffer.concat(raw))
 }else if(file!=='events')return fail()
 let {code,id,type,side,pick,weapon,slot,data}=params
 if(!/^[0-9]{6}$/.test(code))return fail('방 코드는 숫자 6자리입니다.')
 let r=rooms.get(code)
 if(file==='cmd'&&(type==='create'||type==='join')){
 if(type==='create'){if(r)return fail('이미 사용 중인 코드입니다.');r={code,users:[],phase:'wait'};rooms.set(code,r)}
 if(!r||r.phase!=='wait'||r.users.length>=6)return fail('입장 가능한 방이 없습니다.')
 let user={id:randomBytes(18).toString('hex'),created:Date.now(),side:-1}
 r.users.push(user);sync(r);return res.end(JSON.stringify({id:user.id,host:r.users.length===1}))
 }
 let p=r?.users.find(q=>q.id===id);if(!p)return fail('방이 종료됐습니다.')
 let host=r.users[0],all=r.users
 if(file==='events'){
 if(p.socket)return fail()
 res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store'});p.socket=res;sync(r);res.on('close',()=>remove(r,p));return
 }
 if(type==='side'&&r.phase==='wait'&&[0,1,-1].includes(side)){
 if(side>=0&&all.filter(q=>q!==p&&q.side===side).length>=3)return fail('팀 정원 초과')
 p.side=side;sync(r)
 }else if(type==='lock'&&p===host&&r.phase==='wait'){
 if(all.length<2)return fail('친구가 입장해야 시작할 수 있습니다.')
 let count=[0,0]
 for(let q of all)if(q.side>=0)count[q.side]++
 for(let q of all.filter(q=>q.side<0)){q.side=count[0]===count[1]?randomInt(2):+(count[0]>count[1]);count[q.side]++}
 count=[0,0];r.phase='pick'
 for(let q of all){q.slot=q.side*3+count[q.side]++;push(q,{type:'pick',side:q.side})}
 }else if(type==='ready'&&r.phase==='pick'&&Number.isInteger(pick)&&pick>=0&&pick<13&&typeof weapon==='string'&&weapon.length<40){
 p.pick=pick;p.weapon=weapon
 if(all.every(q=>q.pick!=null)){r.phase='battle';push(host,{type:'load',members:all.map(({slot,pick,weapon})=>({slot,pick,weapon}))})}
 }else if(r.phase==='battle'&&type==='input'&&p!==host){
 let {x,y,fire,dash,skill}=data
 if(!Number.isFinite(x+y)||Math.abs(x)>2||Math.abs(y)>2||![-1,0,1,2].includes(skill))return fail()
 const drag=Array.isArray(data.drag)&&data.drag.length===2&&data.drag.every(Number.isFinite)?data.drag:null
 push(host,{type,slot:p.slot,data:{x,y,drag,fire:!!fire,dash:!!dash,skill}})
 }else if(r.phase==='battle'&&p===host&&type==='view'){
 let q=all.find(q=>q.slot===slot);if(!q||q===p)return fail()
 if(q.socket?.writableLength<500000)push(q,{type,data})
 }else if(type==='end'&&p===host){for(let q of all.slice(1))push(q,{type:'end',result:params.result})}
 else return fail()
 res.end('OK')
 }catch{fail()}
})
server.listen(port,'0.0.0.0',()=>{
 console.log('http://localhost:'+port)
 try{for(let v of Object.values(os.networkInterfaces()).flat())if(!v.internal&&v.family==='IPv4')console.log('LAN  http://'+v.address+':'+port)}catch{}
})
