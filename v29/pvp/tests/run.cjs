require('./sim.cjs')
parent.window=parent
parent.Image=class{}
vm.runInNewContext(read('pvp/monsters.js'),parent)
vm.runInNewContext(read('pvp/arena.js'),parent)
;(async()=>{
let units=Array.from({length:13},()=>frame().unit),heroes=units[0].list()
for(let r=+(process.argv[3]||0);r<+(process.argv[2]||26);r+=+(process.argv[4]||1)){
let m=parent.battle(units.slice(0,6).map((unit,id)=>{const h=heroes[(Math.floor(r/2)*5+(r%2?(id+3)%6:id))%13];return {unit:units[heroes.indexOf(h)],id,team:+(id>2),name:h.name,hero:h.id,weapon:h.gear[0][0]}}),{duration:65})
for(let a of m.players)await a.unit.init(a)
m.start()
for(let i=0;i<2000&&m.phase==='playing';i++){
 m.advance(1/30)
 if(i===120&&r===0){for(let a of m.players)if(!a.dead)a.unit.paint()}
 for(let a of m.players)if(!Number.isFinite(a.hp+a.x+a.y)||(!a.dead&&a.hp<=0)||parent.PvPGeometry.collides(a,16,parent.field.solid,parent.field))throw Error(a.name+' invalid')
}
if(m.phase!=='ended')throw Error('Timeout'); console.log(JSON.stringify([r,m.score,m.reason,m.crystals.map(c=>c.hp),m.players.map(a=>[a.name,a.weapon,...a.casts,a.kills,a.deaths,Math.round(a.total||0)])]))
}
})()
