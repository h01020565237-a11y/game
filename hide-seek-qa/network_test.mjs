import {WebSocket} from 'ws';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import {once} from 'node:events';
const external=process.argv[2],port=3431,url=external||'ws://127.0.0.1:'+port;const proc=!external?spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','inherit']}):null;
const wait=ms=>new Promise(r=>setTimeout(r,ms));let clients=[];
async function open(msg){const ws=new WebSocket(url);await once(ws,'open');const c={ws,state:null,session:null,bytes:0,count:0};clients.push(c);ws.on('message',raw=>{const v=JSON.parse(raw);c.bytes+=raw.length;c.count++;if(v.type==='state')c.state={...c.state,...v};if(v.type==='session')c.session=v;if(v.type==='error')c.error=v.message;if(v.type==='pong')c.rtt=Date.now()-v.t});ws.send(JSON.stringify(msg));return c}
async function until(f,ms=13000){const t=Date.now();while(!f()){if(Date.now()-t>ms)throw Error('timeout');await wait(30)}}
const send=(c,v)=>c.ws.send(JSON.stringify(v));
try{
 if(proc)await once(proc.stdout,'data');
 const h=await open({type:'join',name:'QA0',hero:'donggi'});await until(()=>h.session);const code=h.session.code;
 for(let i=1;i<8;i++){const c=await open({type:'join',code,name:'QA'+i,hero:'hyeongon'});await until(()=>c.session)}
 await until(()=>clients.every(c=>c.state?.roster.length===8));
 for(const c of clients)send(c,{type:'ready',ready:true,hero:c===h?'donggi':'hyeongon'});
 await until(()=>h.state.roster.every(p=>p.ready));send(h,{type:'start'});await until(()=>clients.every(c=>c.state.phase==='hide'));
 const seekers=clients.filter(c=>c.state.self.role==='seeker');assert.equal(seekers.length,1);const s=seekers[0],r=clients.find(c=>c.state.self.role==='runner'),id=r.state.self.id,old=r.state.self.x;
 for(let i=0;i<25;i++){for(const c of clients)send(c,{type:'input',x:c===r?1:0,z:0});await wait(50)}
 assert.ok(Math.abs(r.state.self.x-old)>.2);const secret=r.session.token;r.ws.close();await once(r.ws,'close');const resumed=await open({type:'resume',code,token:secret});await until(()=>resumed.state?.self);assert.equal(resumed.state.self.id,id);clients=clients.filter(c=>c!==r);
 for(const c of clients)send(c,{type:'ping',t:Date.now()});await until(()=>clients.every(c=>Number.isFinite(c.rtt)));
 const before=clients.map(c=>c.bytes);await wait(3000);
 const metrics=clients.map((c,i)=>({name:c.state.self.name,bytesPerSec:Math.round((c.bytes-before[i])/3),rttMs:c.rtt,packets:c.count}));
 console.log(JSON.stringify({players:clients.length,phase:s.state.phase,seeker:seekers.length,reconnected:true,metrics},null,2));
 if(proc)console.log('server process rss KiB:',(await import('node:fs')).readFileSync('/proc/'+proc.pid+'/status','utf8').match(/^VmRSS:.*$/m)?.[0]);
}finally{for(const c of clients)c.ws.close();if(proc)proc.kill()}
