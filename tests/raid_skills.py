import pathlib, sys, json
from playwright.sync_api import sync_playwright
f = sys.argv[1]
INIT = "localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
RUN = """([ch,slot,dist]) => {
 closeTitle(); setQaUnlock(true); for (const id of ['modePanel','singlePanel']) { const e = el(id); if (e) e.hidden = true; }
 deck=lobbyDeck.slice(); singleRun={id:'jichan_raid',raid:true,qaOnly:true,weapon:0}; document.querySelector('#character').value=ch; raidEnterBattle(ch);
 god=true; const R=singleRun, b=R.boss; b.raidCD=1e9; b.spd=1e-6; b.hp=b.max; R.deadline=Date.now()+1e9; R.timer=1e9; boxes=[];
 b.x=560;b.y=300; p.x=560;p.y=300+dist; p.skcd={q:0,e:0,r:0}; p.ult=1; p.ultT=0;
 const run=s=>{for(let i=0;i<Math.round(s*60);i++){b.raidCD=1e9;b.x=560;b.y=300;update(1/60);}};
 run(0.2); const hp0=b.hp; let ok;
 try{ ok=castSkill(slot,{x:b.x,y:b.y,dir:[0,-1]}); }catch(e){return {err:String(e)}}
 run(4); return {ok, dmg:Math.round(hp0-b.hp), weak:+(b.boastWeakT||0).toFixed(1)};
}"""
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = br.new_context(viewport={'width':844,'height':390}); ctx.add_init_script(INIT)
    ctx.route('https://script.google.com/**', lambda r: r.abort())
    pg = ctx.new_page(); errs=[]; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3500)
    chars = pg.evaluate("Object.keys(SKILL_DATA).filter(k=>SKILL_DATA[k]&&SKILL_DATA[k].q)")
    print('chars', chars)
    for ch in chars:
        for slot in 'qer':
            for d in (100,160):
                pg.reload(); pg.wait_for_timeout(2500)
                r = pg.evaluate(RUN, [ch,slot,d])
                print(ch, slot, d, r)
    print('errors', errs[:5])
