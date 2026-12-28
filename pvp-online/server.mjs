import express from 'express';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Room, Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import puppeteer from 'puppeteer-core';
import { defaults, neutral, sanitizeInput, nickname, makeCode, teamRoster } from './protocol.mjs';
import { buildEngine } from './build-engine.mjs';
buildEngine();

const dir=path.dirname(fileURLToPath(import.meta.url)),root=path.dirname(dir),port=Number(process.env.PORT||3000);
const app=express(),http=createServer(app),codes=new Map();
let browser,catalog,activeMatches=0;
const maxMatches=Number(process.env.PVP_MAX_MATCHES||1);
app.disable('x-powered-by');
app.get('/',(_q,r)=>r.redirect('/pvp-online/engine.html'));
app.get('/health',(_q,r)=>r.status(catalog?200:503).json({ok:Boolean(catalog),mode:'qa',activeMatches,maxMatches}));
app.get('/api/room/:code',(q,r)=>{const room=codes.get(q.params.code);if(!room||room.phase!=='lobby')return r.sendStatus(404);r.json({id:room.roomId})});
app.get('/pvp-online/colyseus.js',(_q,r)=>r.sendFile(path.join(dir,'node_modules/colyseus.js/dist/colyseus.js')));
for(const name of ['online.js','engine.html'])app.get('/pvp-online/'+name,(_q,r)=>r.sendFile(path.join(dir,name)));
app.use('/v29',express.static(path.join(root,'v29'),{index:false,maxAge:'1h'}));

async function authorityPage(){
 if(!browser||!browser.connected)browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio','--no-first-run','--disable-background-networking']});
 const page=await browser.newPage();
 await page.setRequestInterception(true);
 page.on('request',req=>{try{let url=req.url();if(!url.startsWith('http://127.0.0.1:'+port+'/')&&!url.startsWith('data:')&&!url.startsWith('about:')&&!url.startsWith('blob:'))return req.abort();if(req.resourceType()==='image')return req.respond({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'});return req.continue()}catch{}});
 page.on('pageerror',e=>console.error('[authority page]',e.message));
 await page.goto('http://127.0.0.1:'+port+'/pvp-online/engine.html?authority=1',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction('window.onlineAuthority && window.first',{timeout:60000});
 return page;
}
class PvPRoom extends Room {
 async onCreate(options){
  if(!catalog)throw Error('서버 준비 중');
  if(codes.size>=20)throw Error('대기방 정원 초과');
  this.teamSize=[1,2,3].includes(options.teamSize)?options.teamSize:3;
  this.maxClients=this.teamSize*2;
  this.code=makeCode(codes);codes.set(this.code,this);
  this.phase='lobby';this.players=new Map();this.commands=new Map();
  this.onMessage('sync',c=>this.sync(c));
  this.onMessage('team',(c,t)=>{const p=this.players.get(c.sessionId);if(this.phase!=='lobby'||!p||!(t===null||t===0||t===1))return;if(t!==null&&[...this.players.values()].filter(a=>a!==p&&a.team===t).length>=this.teamSize)return c.send('errorMessage','해당 팀 정원이 찼습니다.');p.team=t;p.ready=false;this.publish()});
  this.onMessage('ready',(c,v)=>{const p=this.players.get(c.sessionId);if(this.phase!=='lobby'||!p||!v)return;const h=catalog.find(h=>h.id===v.hero);if(!h||!h.gear.some(([k])=>k===v.weapon))return c.send('errorMessage','캐릭터 또는 무기 오류');Object.assign(p,{hero:h.id,weapon:v.weapon,ready:v.ready===true});this.publish();if(this.players.size===this.maxClients&&[...this.players.values()].every(p=>p.ready))this.prepare().catch(e=>this.fail(e))});
  this.onMessage('loaded',c=>{const p=this.players.get(c.sessionId);if(p){p.loaded=true;this.maybeStart()}});
  this.onMessage('input',(c,v)=>{if(this.phase!=='playing')return;const p=this.players.get(c.sessionId),i=sanitizeInput(v);if(!p||!i||i.seq<=p.seq)return;const now=Date.now();if(now-p.lastInput<12)return;p.seq=i.seq;p.lastInput=now;const old=this.commands.get(p.id);this.commands.set(p.id,{...i,skill:i.skill<0?(old?.skill??-1):i.skill,drag:i.skill<0&&old?.drag?old.drag:i.drag,dash:i.dash||old?.dash,at:now})});
 }
 onAuth(_c,options){if(this.phase!=='lobby')throw Error('이미 시작한 방');if(this.players.size&&options.code!==this.code)throw Error('초대 코드 불일치');return true}
 onJoin(client,options){this.players.set(client.sessionId,{sessionId:client.sessionId,name:nickname(options.name),team:null,ready:false,loaded:false,seq:-1,lastInput:0});this.publish()}
 publish(){for(const c of this.clients)this.sync(c)}
 sync(c){
  const p=this.players.get(c.sessionId);if(!p)return;
  if(this.phase==='lobby')c.send('lobby',{code:this.code,teamSize:this.teamSize,phase:this.phase,players:[...this.players.values()].map(({sessionId,name,team,hero,weapon,ready})=>({sessionId,name,team,hero,weapon,ready}))});
  else if(this.rows)c.send('match',{roster:this.rows,id:p.id,settings:this.options});
  if(p.snapshot)c.send('snapshot',p.snapshot);
 }
 async prepare(){
  if(this.phase!=='lobby')return;
  if(activeMatches>=maxMatches){for(const p of this.players.values())p.ready=false;this.broadcast('errorMessage','QA 서버에서 이미 다른 대전이 진행 중입니다. 잠시 후 재시도하세요.');this.publish();return}
  this.phase='loading';activeMatches++;this.counted=true;await this.lock();
  const rows=teamRoster([...this.players.values()],this.teamSize);for(const row of rows){this.players.get(row.sessionId).id=row.id;delete row.sessionId;}
  this.rows=rows;this.options={...defaults,teamSize:this.teamSize,normalization:process.env.PVP_NORMALIZATION==='shared-base'?'shared-base':'pvp-role'};
  this.broadcast('notice','서버 전투 엔진 준비 중…');this.publish();
  this.page=await authorityPage();
  await this.page.evaluate(async (rows,opts)=>window.onlineAuthority.init(rows,opts),rows,this.options);
  this.engineReady=true;this.maybeStart();
  this.loadTimeout=this.clock.setTimeout(()=>{if(this.phase==='loading')this.fail(Error('캐릭터 준비 시간 초과'))},90000);
 }
 maybeStart(){
  if(this.phase!=='loading'||!this.engineReady||![...this.players.values()].every(p=>p.loaded))return;
  this.phase='playing';this.lastSim=performance.now();this.carry=0;this.clock.setInterval(()=>this.tick(),1000/15);
 }
 async tick(){
  if(this.phase!=='playing'||this.busy)return;
  this.busy=true;
  try{
   const now=performance.now();this.carry+=Math.min(250,now-this.lastSim)*.06;this.lastSim=now;const steps=Math.min(12,Math.floor(this.carry));if(steps<1)return;this.carry-=steps;
   const inputs={};for(const p of this.players.values()){const cmd=this.commands.get(p.id);inputs[p.id]=cmd&&Date.now()-cmd.at<450?{...cmd}:neutral();if(cmd){cmd.skill=-1;cmd.dash=false;}}
   const states=await this.page.evaluate((i,n)=>window.onlineAuthority.advance(i,n),inputs,steps);
   this.ticks=(this.ticks||0)+1;
   for(const {id,state} of states){const p=[...this.players.values()].find(p=>p.id===id);if(!p)continue;p.snapshot=state;this.clients.find(c=>c.sessionId===p.sessionId)?.send('snapshot',state);}
   if(states[0]?.state.result){this.phase='ended';await this.releaseEngine();this.clock.setTimeout(()=>this.disconnect(),60000);}
  }catch(e){await this.fail(e)}finally{this.busy=false}
 }
 async onLeave(c,consented){
  const p=this.players.get(c.sessionId);if(!p)return;
  if(this.phase==='lobby'){this.players.delete(c.sessionId);this.publish();return}
  this.commands.delete(p.id);
  if(this.phase==='ended')return;
  if(!consented){try{await this.allowReconnection(c,30);p.seq=-1;this.sync(this.clients.find(x=>x.sessionId===c.sessionId)||c);return}catch{}}
  await this.fail(Error('참가자 연결 종료 · 경기 무효'));
 }
 async fail(e){if(this.phase==='ended')return;console.error('[match]',e.message);this.phase='ended';this.broadcast('errorMessage',e.message);await this.releaseEngine();this.clock.setTimeout(()=>this.disconnect(),2500)}
 async releaseEngine(){if(this.counted){this.counted=false;activeMatches--}if(this.page){const p=this.page;this.page=null;await p.close().catch(()=>{})}}
 async onDispose(){codes.delete(this.code);await this.releaseEngine()}
}
const gameServer=new Server({transport:new WebSocketTransport({server:http,maxPayload:8192}),greet:false});
gameServer.define('pvp',PvPRoom);
await gameServer.listen(port,'0.0.0.0');
try{const page=await authorityPage();catalog=await page.evaluate(()=>window.onlineAuthority.catalog());await page.close();console.log('PvP QA ready',port,catalog.length)}catch(e){console.error('QA startup failed',e);process.exitCode=1;await gameServer.gracefullyShutdown();await browser?.close()}
process.on('SIGTERM',async()=>{await gameServer.gracefullyShutdown();await browser?.close();process.exit(0)});
