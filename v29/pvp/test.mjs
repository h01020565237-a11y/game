import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
const require=createRequire(import.meta.url),G=require('./geometry.js'),{Match}=require('./match.js')
let a={x:30,y:50,team:0},b={x:150,y:50,team:1},wall=[{x:75,y:0,w:10,h:100}]
assert.equal(G.visible(a,b,wall,300),false)
assert.equal(G.visible(a,b,[],100),false)
assert.equal(G.teamVisible(b,a,[{x:145,y:50,team:0}],wall,300,true),true)
assert.equal(G.teamVisible(b,a,[{x:145,y:50,team:1}],wall,300,true),false)
assert(G.move(a,180,0,12,wall,{w:250,h:180}).x<=63)
let roster=Array.from({length:6},(_,id)=>({id,team:+(id>2)})),m=new Match(roster,{scoreLimit:2})
m.start();assert(!m.hit(0,2));m.hit(1,3);m.kill(0,3);assert.equal(m.players[1].assists,1);assert(!m.kill(0,3));assert.deepEqual(m.tick(5),[3]);m.kill(0,3);assert.equal(m.winner,0)
m=new Match(roster);m.start();m.tick(300);assert.equal(m.phase,'ended');assert.equal(m.winner,null)
console.log('PASS geometry, visibility, assists, respawn, victory and timeout')
let server=spawn(process.execPath,[fileURLToPath(new URL('./server.mjs',import.meta.url))],{env:{...process.env,PORT:8764}})
try{
 await new Promise(ok=>server.stdout.once('data',ok))
 let url='http://127.0.0.1:8764/',code='402219'
 const cmd=async(id,type,data={})=>{let r=await fetch(url+'cmd',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,type,code,...data})});assert(r.ok);return r.text()}
 assert((await (await fetch(url)).text()).includes('window.template'))
 assert((await fetch(url+'v29/pvp/bridge.js')).ok)
 const connect=async type=>{
 let {id}=JSON.parse(await cmd(null,type)),stream=(await fetch(url+'events?code='+code+'&id='+id)).body.getReader(),s=''
 async function until(str){for(let i=0;i<20;i++){let r=await stream.read();if(r.done)break;s+=Buffer.from(r.value).toString();if(s.includes(str))return s}throw Error(str)}
 await until('waiting');return {id,until}
 }
 const h=await connect('create'),v=await connect('join')
 await cmd(h.id,'side',{side:0});await cmd(v.id,'side',{side:1});await cmd(h.id,'lock');await v.until('pick')
 await cmd(h.id,'ready',{pick:0,weapon:'fist'});await cmd(v.id,'ready',{pick:3,weapon:'pistol'});await h.until('load')
 await cmd(v.id,'input',{data:{x:1,y:0,fire:true,skill:2}});await h.until('input')
 await cmd(h.id,'view',{slot:3,data:{png:'test-frame'}});await v.until('test-frame')
 await cmd(h.id,'end',{result:{win:0}});await v.until('"end"')
 console.log('PASS two HTTP clients, teams, picks, input, view routing and result')
}finally{server.kill()}
