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

import vm from 'node:vm'
import fs from 'node:fs'
const world={PvPGeometry:G,PvPMatch:{Match}}
world.window=world
vm.runInNewContext(fs.readFileSync(new URL('./arena.js',import.meta.url),'utf8'),world)
const opts={share:false}, match=world.battle(roster,opts)
match.start()
const [eye,friend,,enemy]=match.players
const sight=(ax,bx,y,expected)=>{
 Object.assign(eye,{x:ax,y});Object.assign(enemy,{x:bx,y})
 assert.equal(!!match.canSee(eye,enemy),expected,JSON.stringify({ax,bx,y}))
}
sight(1300,1100,603,false)
sight(1170,1030,603,true)
sight(1200,1120,603,true)
match.expose(enemy)
sight(1300,1100,603,true)
sight(700,1100,603,false)
match.time+=1.61
sight(1300,1100,603,false)
Object.assign(friend,{x:1150,y:603});opts.share=true
sight(1300,1100,603,true)
opts.share=false
sight(950,680,760,false)
sight(850,680,760,true)
sight(680,1300,760,true)
sight(680,1350,760,false)
sight(450,930,760,false)
console.log('Cover, reveal, share, elevated range and ridge passed')
