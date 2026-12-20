from playwright.sync_api import sync_playwright
import os
url=os.getenv('QA_URL','http://127.0.0.1:3000')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 errors=[]
 pages=[b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True),b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)]
 for p in pages:
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.goto(url,wait_until='domcontentloaded')
 pages[0].fill('#name','QA A');pages[0].click('#btn-start');pages[0].wait_for_selector('#roomcode');code=pages[0].inner_text('#roomcode').split()[-1]
 pages[1].fill('#name','QA B');pages[1].select_option('#hero','hyeongon');pages[1].fill('#code',code);pages[1].click('#btn-start');pages[1].wait_for_selector('#roomcode')
 for p in pages:p.click('#ready')
 pages[0].wait_for_function("!document.querySelector('#room-start').disabled");pages[0].click('#room-start')
 for p in pages:p.wait_for_selector('#game-container canvas');p.wait_for_timeout(1500)
 roles=[p.inner_text('#status-line') for p in pages];print('roles',roles);assert sum('술래' in a for a in roles)==1
 pages[0].screenshot(path='/tmp/hide-qa.png');pages[1].screenshot(path='/tmp/hide-qa-b.png')
 runner=pages[0] if '도망자' in roles[0] else pages[1]
 runner.keyboard.down('KeyW');runner.wait_for_timeout(700);runner.keyboard.up('KeyW')
 for p in pages: print('timer',p.inner_text('#timer-text'),'notice',p.inner_text('#notice-line'))
 assert not errors, errors
 print('PASS two independent browser clients')
 b.close()
