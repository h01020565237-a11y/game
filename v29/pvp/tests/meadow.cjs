require('./sim.cjs')
const {createCanvas}=require('@napi-rs/canvas'),assert=require('node:assert/strict')
Object.assign(parent,{window:parent,document:{createElement:()=>createCanvas(2,2)}})
vm.createContext(parent)
for(const f of ['arena','art'])vm.runInContext(read('pvp/'+f+'.js'),parent)
const g=parent.ctx,h=parent.heightAt
for(let x of [680,1920]){
 assert.equal(h(x,760),88)
 for(let j=0;j<225;j++){
 assert(h(x+j,760)>=h(x+j+1,760))
 assert(h(x,760+j)>=h(x,760+j+1))
 if(j<145)assert(Math.abs(h(x,760+j)-h(x,761+j))<2)
 assert(Math.abs(h(x+j,760)-h(x+j+1,760))<1.3)
 }
}
parent.view={x:-175,y:-415,z:1}
g.translate(-175,-415)
parent.paintFloor(g,parent.view,1200,650)
parent.wind(g,[],0,false)
fs.writeFileSync('../Meadow.png',canv.toBuffer('image/png'))
function wind(t){g.clearRect(175,415,1200,650);parent.wind(g,[],t,false);return canv.toBuffer('image/png')}
assert(!wind(0).equals(wind(1)))
console.log('PASS slopes and wind')
