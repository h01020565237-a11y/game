const vm=require('vm'),fs=require('fs'),{createCanvas,Image}=require('@napi-rs/canvas')
process.chdir(require('node:path').resolve(__dirname,'../..'))
const read=p=>fs.readFileSync(p,'utf8'),template=JSON.parse(read('../pvp-qa.html').split('window.template=')[1].split('</script>')[0])
const canv=createCanvas(1200,650),parent={ctx:canv.getContext('2d'),field:{w:2600,h:1520,walls:[]},PvPGeometry:require('../geometry.js'),PvPMatch:require('../match.js'),fault:console.error,clear:()=>true,inSight:()=>true,nextId:()=>Math.random(),view:{x:0,y:0,z:1}}
vm.runInNewContext(read('hero-stats.js'),parent)
function frame(){
 let els={},noop=()=>{}
 function make(tag){
 if(tag=='canvas'){const a=createCanvas(32,32),g=a.getContext.bind(a);a.getContext=t=>t=='2d'?g(t):null;return Object.assign(a,{addEventListener:noop,style:{}})}
 return {after:noop,before:noop,insertAdjacentHTML:noop,parentElement:{append:noop},children:[],style:{setProperty:noop},classList:{toggle:noop,remove:noop,add:noop,contains:()=>false},dataset:{},firstChild:{style:{}},addEventListener:noop,removeEventListener:noop,replaceChildren:noop,querySelector:()=>make(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:960,height:600}),appendChild(a){this.append(a)},append(a){if(a?.src&&tag==='head'){run(a.src.split('?')[0]);a.onload?.()}},blur:noop,remove:noop,prepend:noop,insertBefore:noop,setAttribute:noop}
 }
 const document={getElementById:id=>els[id]??=make(id==='game'?'canvas':''),head:make('head'),body:make(),documentElement:make(),createElement:make,querySelector:()=>make(),querySelectorAll:()=>[],addEventListener:noop}
 const w={Worker:process.env.PVP_THREADS==='1'?require('./threads.cjs').Worker:undefined,document,console,atob,btoa,parent,URL,URLSearchParams,location:new URL('http://localhost/'),performance,requestAnimationFrame:noop,addEventListener:noop,setTimeout,clearTimeout,setInterval:noop,matchMedia:()=>({matches:false}),navigator:{userAgent:''},Image,Audio:class{addEventListener(){} play(){return Promise.resolve()} pause(){} load(){}},innerWidth:1200,innerHeight:650,devicePixelRatio:1,Blob,fetch:async()=>({arrayBuffer:async()=>new ArrayBuffer(0)})}
 w.window=w;vm.createContext(w)
 function run(file,source){vm.runInContext(source??read(file),w,{filename:file})}
 for(let [,path,code] of template.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g))run(path||'core',path?undefined:code)
 return w
}
Object.assign(global,{frame,parent,canv,read,fs,vm})
if(require.main===module)(async()=>{
 const w=frame(),u=w.unit;console.log(u.list().map(a=>a.name))
 let a={hero:'giseop',weapon:'pistol',x:300,y:240,hp:2900,tune:{speed:1,cooldown:1,attackSpeed:1},casts:[0,0,0]}
 await u.init(a);for(let i=0;i<30;i++)u.tick(.03,[],{x:0,y:0,skill:2},false);u.paint();console.log(a.bros,w.EnemyArt.status());fs.writeFileSync('../probe.png',canv.toBuffer('image/png'))
})()
