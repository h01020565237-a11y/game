from playwright.sync_api import sync_playwright
import time, json, os, sys
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info'])
 pages=[]
 for i in range(3):
  c=br.new_context(viewport={'width':844,'height':390},device_scale_factor=1.5,is_mobile=True,has_touch=True)
  p=c.new_page();p.goto((sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3000')+'?view=quarter');p.wait_for_function('!!window.__hsQA');p.locator('#nickname').fill('T'+str(i))
  if i==0:
   p.locator('#create').click();p.locator('#roomCode').wait_for();code=p.locator('#roomCode').inner_text()
  else:
   p.locator('#code').fill(code);p.locator('#join').click();p.locator('#roomCode').wait_for()
  p.locator('#ready').click();pages.append(p)
 pages[0].wait_for_function("!document.querySelector('#start').disabled");pages[0].locator('#start').click()
 for p in pages:p.wait_for_function("window.__hsQA.snapshot?.phase==='hide'")
 r=next(p for p in pages if p.evaluate("window.__hsQA.snapshot.self.role==='runner'&&window.__hsQA.snapshot.self.x===9"))
 r.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3000');r.wait_for_function('!!window.__hsQA');r.locator('#resume').click();r.wait_for_function("window.__hsQA.stats.view==='chase'&&!!window.__hsQA.snapshot?.self",timeout=15000);r.wait_for_timeout(300)
 d=r.context.new_cdp_session(r);j=r.locator('#joystick').bounding_box();i=r.locator('#interact').bounding_box()
 x=j['x']+j['width']/2;y=j['y']+j['height']/2;ix=i['x']+i['width']/2;iy=i['y']+i['height']/2
 def touch(kind,points):d.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':a,'y':b,'id':n,'radiusX':2,'radiusY':2,'force':1} for a,b,n in points]})
 touch('touchStart',[(x,y,1)]);touch('touchMove',[(x+35,y,1)])
 r.wait_for_function('window.__hsQA.snapshot.self.x>9.55',timeout=15000)
 before=r.evaluate('window.__hsQA.snapshot.self')
 touch('touchStart',[(x+35,y,1),(ix,iy,2)])
 r.wait_for_timeout(100)
 touch('touchEnd',[(x+35,y,1)])
 r.wait_for_timeout(320)
 touch('touchEnd',[])
 r.wait_for_timeout(500)
 after=r.evaluate('window.__hsQA.snapshot.self')
 r.screenshot(path='/tmp/hs-touch.png')
 print('before',before['x'],before['z'],'after',after['x'],after['z'],'hidden',after['hidden'],'fps',r.evaluate('window.__hsQA.stats'))
 print('button',r.locator('#interact').inner_text())
 assert before['x']>9.4
 assert after['hidden'], 'Second simultaneous touch did not enter hiding spot'
 r.locator('#interact').tap();r.wait_for_timeout(1000);assert not r.evaluate('window.__hsQA.snapshot.self.hidden')
 r.wait_for_function("window.__hsQA.stats.view==='chase'",timeout=20000)
 r.keyboard.down('q');r.wait_for_timeout(300);assert r.evaluate('window.__hsQA.stats.lookBack');r.keyboard.up('q')
 # Rotate via a real pointer drag; movement remains relative to this yaw.
 oldYaw=r.evaluate('window.__hsQA.stats.yaw')
 r.mouse.move(490,165);r.mouse.down();r.mouse.move(620,165,steps=4);r.mouse.up()
 assert abs(oldYaw-r.evaluate('window.__hsQA.stats.yaw'))>.2
 print('multi-touch, hide/exit, rear view passed')
 br.close()
