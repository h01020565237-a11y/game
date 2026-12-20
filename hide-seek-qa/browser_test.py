from playwright.sync_api import sync_playwright
import time, json, sys, os
BASE=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3000'
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 errors=[]; pages=[]
 for i in range(int(os.environ.get('QA_CLIENTS','3'))):
  ctx=browser.new_context(viewport={'width':844,'height':390},device_scale_factor=1.5,is_mobile=True,has_touch=True)
  page=ctx.new_page();page.on('pageerror',lambda err:errors.append(str(err)));page.goto(BASE,wait_until='domcontentloaded');page.wait_for_function('!!window.__hsQA');page.locator('#nickname').fill('QA'+str(i));page.locator('#hero').select_option(index=i)
  if i==0:
   page.screenshot(path='/tmp/hs-lobby.png');page.locator('#create').click();page.locator('#roomCode').wait_for(state='visible');code=page.locator('#roomCode').inner_text()
  else:page.locator('#code').fill(code);page.locator('#join').click();page.locator('#roomCode').wait_for(state='visible')
  page.locator('#ready').click();pages.append(page)
 p=pages[0];p.locator('#start').wait_for(state='visible');p.wait_for_function("!document.querySelector('#start').disabled");p.screenshot(path='/tmp/hs-room.png');p.locator('#start').click()
 for p in pages:p.wait_for_function("window.__hsQA?.snapshot?.phase==='hide'",timeout=20000)
 runner=next(p for p in pages if p.evaluate("window.__hsQA.snapshot.self.role")=='runner');seeker=next(p for p in pages if p.evaluate("window.__hsQA.snapshot.self.role")=='seeker')
 runner.wait_for_function("window.__hsQA.stats.view==='chase'",timeout=30000);runner.wait_for_timeout(1800);runner.screenshot(path='/tmp/hs-mobile.png');state=runner.evaluate('window.__hsQA.snapshot.self');runner.keyboard.down('d');runner.wait_for_timeout(1000);runner.keyboard.up('d');later=runner.evaluate('window.__hsQA.snapshot.self');print('move',state['x'],later['x'])
 assert(abs(state['x']-later['x'])>.1)
 runner.wait_for_function("window.__hsQA?.snapshot?.phase==='playing'",timeout=25000)
 seeker.locator('#skill-gate').click();seeker.screenshot(path='/tmp/hs-gate.png');seeker.locator('#cancelSeal').click()
 runner.reload(wait_until='domcontentloaded');runner.wait_for_function('!!window.__hsQA');runner.locator('#resume').click();runner.wait_for_function("window.__hsQA?.snapshot?.phase==='playing'",timeout=15000);assert(runner.evaluate('window.__hsQA.snapshot.self.id')==state['id'])
 runner.wait_for_timeout(3000);runner.screenshot(path='/tmp/hs-reconnect.png')
 print(json.dumps({'stats':[p.evaluate('window.__hsQA.stats') for p in pages],'errors':errors,'code':code},ensure_ascii=False))
 assert not errors
 for p in pages:p.context.close()
 browser.close()
