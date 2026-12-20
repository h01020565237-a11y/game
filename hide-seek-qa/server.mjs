import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {randomInt} from 'node:crypto';import {WebSocketServer} from 'ws';import {Match} from './game.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url)),rooms=new Map(),port=Number(process.env.PORT||3000);
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript','.js':'text/javascript','.webp':'image/webp','.json':'application/json'};
const server=http.createServer((req,res)=>{let url;try{url=new URL(req.url,'http://local')}catch{return res.writeHead(400).end()};if(url.pathname==='/health')return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({ok:true,mode:'hide-seek-quarter-r6',rooms:rooms.size,players:[...rooms.values()].reduce((s,r)=>s+r.players.size,0)}));const root=path.join(dir,'public'),f=path.resolve(root,url.pathname==='/'?'index.html':url.pathname.slice(1));if(!f.startsWith(root+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':f.endsWith('.webp')?'public,max-age=86400':'no-cache','X-Content-Type-Options':'nosniff'});fs.createReadStream(f).pipe(res)});
const wss=new WebSocketServer({server,maxPayload:2048});function send(ws,o){if(ws?.readyState===1&&ws.bufferedAmount<65536){ws.send(JSON.stringify(o));return true}return false}
function publish(r,p,full=false){
 const v=r.view(p),signatures=p.signatures||{},next={};
 for(const key of ['roster','gates','pickups','doors','sounds'])if(Object.hasOwn(v,key)){next[key]=JSON.stringify(v[key]);if(!full&&signatures[key]===next[key])delete v[key]}
 if(send(p.ws,v))p.signatures=next;
}
wss.on('connection',ws=>{let match,p,count=0,last=Date.now();ws.on('message',raw=>{if(Date.now()-last>1000){count=0;last=Date.now()}if(++count>45)return;let v;try{v=JSON.parse(raw)}catch{return}if(!v||typeof v!=='object')return;try{
 if(!p&&v.type==='join'){let code=String(v.code||'').trim();if(code){match=rooms.get(code);if(!match)throw Error('방 코드를 확인하세요.')}else{if(rooms.size>=20)throw Error('서버 정원 초과');do{code=randomInt(100000,1000000).toString()}while(rooms.has(code));match=new Match(code);rooms.set(code,match)}p=match.add(v.name,v.hero,ws);send(ws,{type:'session',code:match.code,token:p.token});publish(match,p,true);return}
 if(!p&&v.type==='resume'){match=rooms.get(String(v.code));if(!match)throw Error('방이 종료되었습니다.');p=match.resume(v.token,ws);send(ws,{type:'session',code:match.code,token:p.token});publish(match,p,true);return}
 if(!p||p.ws!==ws)return;
 if(v.type==='ready')match.ready(p,v);if(v.type==='start'&&match.host===p.id&&!match.start())throw Error('3~8명 모두 준비해야 시작할 수 있습니다.');if(v.type==='reset')match.reset(p);if(v.type==='input')match.input(p,v);if(v.type==='action')match.action(p,v.action,v.item);if(v.type==='ping')send(ws,{type:'pong',t:v.t});if(v.type==='leave'){match.quit(p);ws.close(1000,'leave')}
 }catch(e){send(ws,{type:'error',message:e.message})}});ws.on('close',()=>{if(match&&p)match.leave(p,ws)});ws.on('error',()=>{})});
let prev=Date.now(),ticks=0;setInterval(()=>{const t=Date.now(),dt=Math.min(.12,(t-prev)/1000);prev=t;ticks++;for(const [code,r] of rooms){r.tick(dt);if(!r.players.size||t-r.lastActive>65000){rooms.delete(code);continue}if(r.phase==='lobby'?ticks%6===0:ticks%2===0)for(const p of r.players.values())if(p.connected)publish(r,p)}},33);
server.listen(port,'0.0.0.0',()=>console.log('Hide seek quarter R6',port));
