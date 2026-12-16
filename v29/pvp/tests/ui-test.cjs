require('./sim.cjs')
const {createCanvas}=require('@napi-rs/canvas')
let elements={screen:canv},cb,noop=()=>{},get=id=>elements[id]??={style:{},children:[],classList:{toggle:noop},setPointerCapture:noop,getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})}
Object.assign(parent,{window:parent,document:{getElementById:get,baseURI:'http://localhost:8787/v29/',createElement:t=>{if(t==='canvas')return createCanvas(1,1);let f={contentWindow:frame(),set srcdoc(text){this.onload()}};return f},body:{append:noop}},performance,console,innerWidth:844,innerHeight:390,devicePixelRatio:2,requestAnimationFrame:f=>cb=f,template:'<meta charset=utf-8>'})
vm.createContext(parent)
let run=s=>vm.runInContext(s,parent)
for(let file of ['arena','art','faces','app'])run(read('pvp/'+file+'.js'))
;(async()=>{
 await parent.first;run('room()');get('duration').value=30;get('limit').value=5
 run('queue();selectHero(1);choose(3)');get('gear').value='pistol'
 await run("prepare([{slot:3,pick:3,weapon:'pistol'}])")
 run("start();onkeydown({key:'a',preventDefault(){}});onkeydown({key:'r',preventDefault(){}})")
 let n=performance.now()
 for(let i=0;i<9;i++)cb(n+=100)
 console.log(run('[me.x,me.casts,me.bros,me.skills]'))
 run("release();$('stick').onpointerdown({pointerId:1,clientX:4,clientY:50,currentTarget:$('stick')});$('fire').onpointerdown({pointerId:2,currentTarget:$('fire')});$('dash').onpointerdown()")
 cb(n+=100);console.log(run('[me.x,me.cd,held]'))
 run('release();game.config.duration=game.time+.03');cb(n+=150)
 console.log(run('[game.phase,menu.innerHTML.slice(0,120)]'))
})()
