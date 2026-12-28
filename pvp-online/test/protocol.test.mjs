import test from 'node:test';import assert from 'node:assert/strict';
import {sanitizeInput,teamRoster,makeCode,nickname} from '../protocol.mjs';
test('Reject invalid input and clamp vector/aim; ignore arbitrary damage',()=>{
 assert.equal(sanitizeInput({seq:-1}),null);
 const out=sanitizeInput({seq:1,x:100,y:100,fire:true,skill:99,dash:'true',drag:[Infinity,900],damage:99999});
 assert(Math.abs(Math.hypot(out.x,out.y)-1)<1e-9);assert.equal(out.skill,-1);assert.equal(out.dash,false);assert.deepEqual(out.drag,[0,160]);assert(!('damage' in out));
});
test('1v1 2v2 3v3 full human teams',()=>{for(let n=1;n<=3;n++){let p=Array.from({length:n*2},(_,i)=>({sessionId:String(i),name:'QA',hero:'donggi',weapon:'fist',team:i===0?0:null,ready:true}));const r=teamRoster(p,n);assert.equal(r.filter(x=>x.team===0).length,n);assert.equal(r.filter(x=>x.team===1).length,n);assert(r.every(x=>x.human));assert.equal(new Set(r.map(x=>x.id)).size,2*n);}});
test('reject partial/overfull teams',()=>{assert.throws(()=>teamRoster([],1));assert.throws(()=>teamRoster([{ready:true,team:0},{ready:true,team:0}],1))});
test('nickname and invite code',()=>{assert.match(makeCode(new Map()),/^\d{6}$/);assert.equal(nickname('<a>홍 길동!'),'a홍 길동')});
