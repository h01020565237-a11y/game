from playwright.sync_api import sync_playwright
import os,base64,json,sys,time
heroes=sys.argv[1:] or ['donggi','hyeongon','eunsuk','giseop','sanghun','gyeongsu','jaehan','jeongyong','gyeongchan','fallen_eunsuk','yungon','jiyoung','daegun']
path='public/sprites'
meta=json.load(open(path+'/meta.json')) if os.path.exists(path+'/meta.json') else {}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
 page=b.new_page();page.on('pageerror',lambda e: print('PAGE ERROR',e,flush=True));page.goto(os.getenv('ATLAS_URL','http://127.0.0.1:3405/atlas-render.html'));page.wait_for_function('typeof window.generate==="function"')
 for hero in heroes:
  t=time.time();data=page.evaluate('hero=>window.generate(hero)',hero);raw=base64.b64decode(data.pop('url').split(',')[1]);open(f'{path}/{hero}.webp','wb').write(raw);meta[hero]=data;json.dump(meta,open(path+'/meta.json','w'),separators=(',',':'));print(hero,len(raw),data,'seconds',round(time.time()-t,1),flush=True)
 b.close()
