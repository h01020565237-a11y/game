import puppeteer from 'puppeteer-core';import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const page=await browser.newPage();
 await page.setRequestInterception(true);page.on('request',r=>r.resourceType()==='image'?r.respond({status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'}):r.continue());
 await page.goto('http://127.0.0.1:3000/pvp-online/engine.html?authority=1',{waitUntil:'domcontentloaded'});
 const heroes=await page.evaluate(()=>onlineAuthority.catalog());
 console.log('catalog',heroes.map(h=>h.id).join(','));
 const data=await page.evaluate(async heroes=>{
  const opts={teamSize:1,duration:300,scoreLimit:20,camps:false,share:false,normalization:'pvp-role'};
  const idle={x:0,y:0,fire:false,skill:-1,dash:false};
  async function setup(h){const roster=[{id:0,hero:h,weapon:'fist',team:0,name:h,human:true},{id:3,hero:'donggi',weapon:'fist',team:1,name:'target',human:true}];await onlineAuthority.init(roster,opts);Object.assign(game.players[0],{x:1250,y:760,guard:0});Object.assign(game.players[1],{x:1310,y:760,guard:0});}
  await setup('donggi');let initial=game.players[1].hp;
  for(let j=0;j<80;j++)onlineAuthority.advance({0:{...idle,fire:true},3:idle},2);
  const damage=initial-game.players[1].hp;
  let casts=[];
  for(const h of heroes){await setup(h.id);let a=game.players[0];for(let i=0;i<3;i++){for(let j=0;j<150;j++)onlineAuthority.advance({0:{...idle,skill:j%15===0&&!a.casts[i]?i:-1},3:idle},2);if(a.dead)break;}casts.push([h.id,a.casts]);}
  return {damage,casts};
 },heroes);
 console.log(JSON.stringify(data));assert(data.damage>0);assert(data.casts.every(([h,c])=>c.every(n=>n>0)), 'Q/E/R original skill casting');
 console.log('PASS combat engine basic damage and 13 character Q/E/R casts');
}finally{await browser.close()}
