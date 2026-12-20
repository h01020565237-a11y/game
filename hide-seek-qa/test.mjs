import test from 'node:test';import assert from 'node:assert/strict';import {Match} from './game.mjs';import {pos,lockers,lockerFront,canMove,crates,jail,exit,solid,clear} from './public/world.mjs';
function setup(n=3){let m=new Match('123456');for(let i=0;i<n;i++)m.add('p'+i,'donggi',{}).ready=true;assert.ok(m.start());m.phase='playing';const ps=[...m.players.values()];return {m,s:ps.find(p=>p.role==='seeker'),r:ps.filter(p=>p.role==='runner')}}
function act(m,p,a,i){p.lastAction=0;m.action(p,a,i)}
test('2–5 players, exactly one random seeker; no AI',()=>{for(let n=2;n<=5;n++){const {m}=setup(n);assert.equal(m.players.size,n);assert.equal([...m.players.values()].filter(p=>p.role==='seeker').length,1)}});
test('hidden and wall-obscured positions not sent; search catches',()=>{const {m,s,r:[p]}=setup();Object.assign(p,lockerFront(lockers[0]));act(m,p,'interact');assert.ok(p.hidden);Object.assign(s,lockerFront(lockers[0]));assert.equal(m.view(s).visible.some(q=>q.id===p.id),false);assert.equal(m.view(s).roster.some(q=>'x'in q),false);act(m,s,'interact');assert.equal(p.status,'caught');Object.assign(s,pos(1,1));Object.assign(p,pos(4,1),{status:'active'});assert.equal(clear(s,p),true);Object.assign(p,pos(7,1));assert.equal(m.view(s).visible.some(q=>q.id===p.id),false)});
test('crate, crafting, escape, rescue, cooldown and survival',()=>{const {m,s,r:[p,q]}=setup();Object.assign(p,crates[0]);act(m,p,'interact');act(m,p,'interact');assert.equal(p.materials,2);act(m,p,'craft','scan');assert.equal(p.items.scan,1);act(m,p,'use','scan');assert.equal(m.view(p).scan.length,1);Object.assign(p,jail);q.status='caught';act(m,p,'interact');assert.equal(q.status,'active');p.materials=4;act(m,p,'craft','key');Object.assign(p,exit);act(m,p,'interact');assert.equal(p.status,'escaped');act(m,s,'scan');assert.ok(s.cool.scan>Date.now());m.endAt=Date.now()-1;m.tick(.05);assert.equal(m.winner,'runner')});
test('movement and collision server-side, malformed input',()=>{const {m,r:[p]}=setup();Object.assign(p,pos(1,1));m.input(p,{x:-1e9,z:0,yaw:NaN});for(let i=0;i<100;i++)m.tick(.05);assert.ok(!solid(p.x,p.z));assert.ok(p.x>=4.34);assert.ok(Number.isFinite(p.yaw));});
test('reference grid and timed sprint cooldown',()=>{const {m,r:[p]}=setup();act(m,p,'boost');const first=p.boostUntil;assert.ok(first>Date.now()+1500);assert.ok(p.cool.boost>Date.now()+6500);act(m,p,'boost');assert.equal(p.boostUntil,first)});

test('three locker banks, front access and collisions for both roles',()=>{
 const {m,s,r:[p,q]}=setup();assert.equal(lockers.length,30);
 for(const l of lockers){assert.ok(solid(l.x,l.z));assert.ok(!canMove(l.x,l.z,[]));const f=lockerFront(l);assert.ok(canMove(f.x,f.z,[]));}
 const l=lockers[0],f=lockerFront(l);
 for(const a of [s,p]){Object.assign(a,f);m.input(a,{x:(l.x-f.x)/.85,z:(l.z-f.z)/.85,yaw:0});for(let i=0;i<40;i++)m.tick(.05);assert.ok(canMove(a.x,a.z,[]));assert.ok(Math.hypot(a.x-l.x,a.z-l.z)>.55)}
 Object.assign(p,f);act(m,p,'interact');assert.equal(p.hidden,l.id);Object.assign(q,f);act(m,q,'interact');assert.equal(q.hidden,null);act(m,p,'interact');assert.equal(p.hidden,null);assert.ok(canMove(p.x,p.z,[]));
});
test('x-ray snapshots reveal only opposing live players while effect active; skill timing and attack FX',()=>{
 const {m,s,r:[p,q]}=setup();Object.assign(s,pos(1,1));Object.assign(p,pos(7,1));Object.assign(q,lockerFront(lockers[0]));act(m,q,'interact');
 assert.equal(m.view(s).scan.length,0);act(m,s,'scan');let v=m.view(s);assert.equal(v.scan.length,2);assert.ok(v.scan.every(q=>q.hero&&q.id&&Number.isFinite(q.yaw)));assert.equal(v.visible.some(q=>q.id===p.id),false);assert.ok(v.self.scanUntil>v.serverTime);assert.equal(v.self.fx.kind,'scan');assert.ok(v.self.cool.scan>v.self.scanUntil);
 s.scanUntil=Date.now()-1;s.lockUntil=0;assert.equal(m.view(s).scan.length,0);act(m,s,'interact');assert.equal(m.view(s).self.fx.kind,'attack');
 p.items.smoke=1;act(m,p,'use','smoke');assert.ok(m.view(p).self.smokeUntil>Date.now());assert.equal(m.view(p).self.fx.kind,'smoke');
});
