// Loaded inside the PvP renderer closure. Keep one outstanding CPU job per unit.
let painter, lastImage, pendingKey, queued, failed=false
function stopPainter(){
 painter?.terminate()
 painter=lastImage=pendingKey=queued=null
}
function startPainter(){
 if(!software||failed||typeof Worker!=='function')return
 const src=`
 const weaponSkin36=m=>m
 let rig,frameData,weaponMeshes
 ${cpuSprite.toString()}
 onmessage=({data:d})=>{
  if(d.rig){rig=d.rig;weaponMeshes=d.weapons;return}
  frameData={[d.state]:d.clip}
  const rgba=cpuSprite(d.state,d.dir,d.frame,true)
  postMessage({key:d.key,rgba},[rgba.buffer])
 }`
 const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
 try{
  painter=new Worker(url)
  const raw=({source,looks,...mesh})=>mesh
  const weapons={},id=window.pvpWeapon
  for(const k of new Set([id,window.WeaponRenew36?.variants?.[id]?.base])){
   if(weaponMeshes[k])weapons[k]=weaponMeshes[k].map(m=>raw(weaponSkin36(m,k+'_idle')))
  }
  painter.onerror=()=>{failed=true;stopPainter()}
  painter.onmessage=({data})=>{
   if(data.key!==pendingKey)return
   const cv=document.createElement('canvas');cv.width=cv.height=288
   const ctx=cv.getContext('2d'),im=ctx.createImageData(288,288)
   im.data.set(data.rgba);ctx.putImageData(im,0,0)
   lastImage=remember(data.key,cv,44)
   pendingKey=null
   const next=queued;queued=null
   if(next&&!cache.has(next.key))requestPose(next)
  }
  painter.postMessage({rig:raw(rig),weapons})
 }catch(e){failed=true;stopPainter()}
 finally{URL.revokeObjectURL(url)}
}
function requestPose(job){
 if(pendingKey){queued=job.key===pendingKey?null:job;return}
 pendingKey=job.key
 painter.postMessage({...job,clip:frameData[job.state]})
}
// WebGL work is spread over animation frames. Never defer an actor's first image.
function sprite(state,dir,frame){
 if(!rig||!frameData[state])return null
 const key=(isCartoon()?'c:':'')+state+':'+dir+':'+frame+':'+weaponLook36(state).g
 if(cache.has(key)){queued=null;return lastImage=renderPose(state,dir,frame)}
 if(lastImage&&painter){requestPose({state,dir,frame,key});return lastImage}
 if(lastImage&&!software&&parent.pvpBudget&&!parent.pvpBudget(window))return lastImage
 return lastImage=renderPose(state,dir,frame)
}
