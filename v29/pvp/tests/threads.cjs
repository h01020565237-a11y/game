// Adapt the browser Worker API to Node's actual worker threads for CPU fallback QA.
const {Worker}=require('node:worker_threads'),{resolveObjectURL}=require('node:buffer')
let sent=0,received=0
class BrowserWorker{
 constructor(url){
  const blob=resolveObjectURL(url)
  this.ready=blob.text().then(src=>{
   this.thread=new Worker(`const {parentPort}=require('node:worker_threads');global.postMessage=(x,t)=>parentPort.postMessage(x,t);
   ${src}
   parentPort.on('message',data=>onmessage({data}))`,{eval:true})
   this.thread.on('message',data=>{received++;this.onmessage({data})})
   this.thread.on('error',e=>{throw e})
   this.thread.unref()
  })
 }
 postMessage(d){if(d.key)sent++;this.ready.then(()=>this.thread.postMessage(d))}
 terminate(){this.ready.then(()=>this.thread.terminate())}
}
module.exports={Worker:BrowserWorker,stats:()=>({sent,received})}
