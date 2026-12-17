import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const browser=await puppeteer.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--mute-audio']});
try{
 const pages=await Promise.all([browser.newPage(),browser.newPage()]);
 for(const [i,p] of pages.entries()){
  await p.setViewport({width:844,height:390,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  p.on('pageerror',e=>console.error('PAGE'+i,e.message));
  p.on('console',m=>{if(m.type()==='error')console.error('CONSOLE'+i,m.text().slice(0,300))});
  await p.goto('http://127.0.0.1:3000/pvp-online/engine.html',{waitUntil:'domcontentloaded'});
  await p.waitForSelector('#create',{timeout:60000});
 }
 await pages[0].select('#size','1');await pages[0].type('#nick','QA1');await pages[0].click('#create');
 await pages[0].waitForSelector('#ready');const code=(await pages[0].$eval('#menu h2',e=>e.textContent)).match(/\d{6}/)[0];
 await pages[1].type('#nick','QA2');await pages[1].type('#code',code);await pages[1].click('#join');
 await pages[1].waitForSelector('#ready');await pages[0].click('#blue');await new Promise(r=>setTimeout(r,400));await pages[1].click('#red');
 await new Promise(r=>setTimeout(r,250));
 for(const p of pages){await p.click('#cards button');await p.click('#ready');await new Promise(r=>setTimeout(r,500));}
 for(const p of pages)await p.waitForFunction('!document.querySelector("#hud").hidden',{timeout:120000});
 const pos=await pages[0].evaluate(()=>me.x);
 await pages[0].touchscreen.touchStart(90,300);await pages[0].touchscreen.touchMove(135,300);await new Promise(r=>setTimeout(r,1200));await pages[0].touchscreen.touchEnd();
 const next=await pages[0].evaluate(()=>me.x);assert(next>pos,'touch joystick movement');
 for(const p of pages){const err=await p.$eval('#error',e=>e.textContent);assert.equal(err,'');}
 await pages[0].screenshot({path:'/tmp/pvp-mobile.png'});
 console.log('PASS mobile landscape browser UI, touch control, two clients',pos,next);
}catch(e){console.error(e);process.exitCode=1}
finally{await browser.close()}
