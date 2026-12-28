import { Client } from 'colyseus.js';
import assert from 'node:assert/strict';
const endpoint=process.env.QA_ENDPOINT||'ws://127.0.0.1:3000';
const teamSize=Number(process.env.TEAM_SIZE||1),count=2*teamSize;
const clients=[],rooms=[];
const once=(room,type,predicate=()=>true,ms=90000)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Timeout: '+type)),ms);const off=room.onMessage(type,v=>{if(predicate(v)){clearTimeout(timer);off?.();resolve(v)}})});
try{
 for(let i=0;i<count;i++)clients.push(new Client(endpoint));
 const create=await clients[0].create('pvp',{name:'QA1',teamSize});rooms.push(create);
 const wait=once(create,'lobby');create.send('sync');const lobby=await wait;assert.equal(lobby.teamSize,teamSize);
 for(let i=1;i<count;i++)rooms.push(await clients[i].joinById(create.roomId,{name:'QA'+(i+1),code:lobby.code}));
 const heroes=['donggi','daegeon','giseop','hyeongon','sanghun','gyeongchan'];
 const states=rooms.map((r,i)=>once(r,'match',v=>v.roster.length===count).then(v=>{console.log('match',i,v.id,v.roster.map(b=>b.hero));r.send('loaded');return v}));
 for(let i=0;i<count;i++){rooms[i].send('team',i<teamSize?0:1);rooms[i].send('ready',{hero:heroes[i],weapon:'fist',ready:true});}
 const matches=await Promise.all(states);
 const snaps=await Promise.all(rooms.map(r=>once(r,'snapshot')));assert.equal(snaps.length,count);assert(snaps.every(s=>s.phase==='playing'));assert.equal(snaps[0].actors.filter(a=>a.team!==0).length,0,'fog of war');
 const id=matches[0].id,initial=snaps[0].actors.find(a=>a.id===id).x;
 for(let i=0;i<35;i++){rooms[0].send('input',{x:1,y:0,seq:i,skill:-1,fire:false,dash:false});await new Promise(r=>setTimeout(r,50));}
 const moved=await once(rooms[0],'snapshot');assert(moved.actors.find(a=>a.id===id).x>initial+10,'server movement');
 console.log('PASS '+teamSize+':'+teamSize,'real WebSocket clients, room ready, original engine, hidden enemy not transmitted, authoritative movement',initial,moved.actors.find(a=>a.id===id).x);
 // Simulate an unexpected transport loss and resume with the room's reconnect token.
 const token=rooms[0].reconnectionToken;
 rooms[0].connection.close(4001,'QA network loss');
 await new Promise(r=>setTimeout(r,650));
 const again=await clients[0].reconnect(token);rooms[0]=again;
 const resumed=once(again,'snapshot');again.send('sync');assert((await resumed).actors.some(a=>a.id===id));
 console.log('PASS reconnect');
}finally{await Promise.allSettled(rooms.map(r=>r.leave()));}
