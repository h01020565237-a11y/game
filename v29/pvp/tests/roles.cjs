// Run against a QA repository checkout, or pass play-v29-r2.html explicitly.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const html=fs.readFileSync(process.argv[2]||__dirname+'/../../../play-v29-r2.html','utf8')
const env={QAActor:{},levels14:{},buffs:{},evade14:0,skillMoveSpeed:()=>1,bv:(k,v)=>v,walk:false,dt:1}
env.window=env
const run=code=>vm.runInNewContext(code,env)
run(fs.readFileSync(__dirname+'/../../hero-stats.js','utf8'))
for(const tag of html.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g))new vm.Script(tag[1])
for(const re of [/const currentRole6=.*?;/,/const level14=k=>.*?;/,/function skillDamageToPlayer.*;\}$/m])run(html.match(re)[0])
const move=html.match(/const speed=\(walk.*?;/)[0],attack=html.match(/attackT\+=dt.*?;/)[0]
for(const mode of ['wave','raid_jichan','raid_jiyoung']){
 env.enemyMode=mode
 for(const [hero,row] of Object.entries(env.HeroStats.byHero)){
  env.QAActor.active=hero
  assert.equal(run('maxHP14()'),row.hp)
  const damage=html.match(/const baseDamage=a.damage.*?;/)[0]
  assert.equal(run('(()=>{const a={damage:[100]},index=0,bv=()=>1;'+damage+'return baseDamage})()'),100*row.attack)
  assert.equal(run('skillDamageToPlayer(1000)'),1000-Math.round(row.defense*1000))
  assert.equal(run('(()=>{'+move+'return speed})()'),205*row.speed)
  assert.equal(run('(()=>{let attackT=0;'+attack+'return attackT})()'),row.attackSpeed)
 }
}
env.enemyMode='wave';env.StoryRun30={active:()=>true};assert.equal(run('maxHP14()'),2900)
console.log('PASS basic attack, base HP, movement, attack speed and defense on all 13 heroes in wave and both raids')
