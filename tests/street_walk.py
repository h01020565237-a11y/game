"""스트릿 쭈꾸미 이동 애니메이션 QA: python3 tests/street_walk.py [index.html]
- 시트: 8방향 × 8프레임, 프레임마다 다리(하단) 픽셀이 실제로 바뀜(팔다리 움직임), 0번 = 대기 자세, 발바닥·크기 기본과 같은 기준
- 게임: 이동 중 스트릿 시트의 0~7 프레임이 차례로 그려짐, 정지 시 이동 시트 대신 대기 시트(tests/street_idle.py), 이동 중 스킬(Q·E·R) 시전 중에도 이동 시트 유지 → 끝난 뒤 계속 재생
- 두 스킨: 같은 입력에서 이동 거리·충돌 반지름 같음 / 기본 스킨은 기존 시트(sprite-004) 그대로"""
import pathlib, subprocess, sys
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
f = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
fails = 0
def ok(n, c, x=''):
    global fails
    fails += not c
    print(('PASS ' if c else 'FAIL ') + n, '' if c else x)

# ----- 시트 -----
S = np.array(Image.open('assets/skins/octo/street/move.webp').convert('RGBA')).astype(int)
ok('시트 768×768 (8방향 × 8프레임, 96 셀)', S.shape[:2] == (768, 768))
leg_motion, foot, height = [], [], []
for r in range(8):
    cells = [S[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96] for c in range(8)]
    leg_motion.append(max(np.abs(cells[c][62:92, :, 3] - cells[0][62:92, :, 3]).mean() for c in range(1, 8)))
    b, h = [], []
    for c in cells:
        ys = np.where((c[..., 3] > 40).any(1))[0]; b.append(int(ys.max())); h.append(int(ys.max() - ys.min()))
    foot.append(max(b)); height.append(int(np.median(h)))
ok('모든 방향: 프레임마다 다리 부분이 실제로 움직임 (하단 30px 알파 변화)', min(leg_motion) > 4, [round(x, 1) for x in leg_motion])
ok('발바닥 y=89 · 키(중앙값) 77±1 (모든 방향 같은 기준)', set(foot) == {89} and set(height) <= {76, 77, 78}, (foot, height))
changed = subprocess.run(['git', 'diff', '--name-only', 'HEAD', '--', 'assets/characters/sprite-004.webp'], capture_output=True, text=True).stdout.strip()
ok('기본 빨간 쭈꾸미 시트(sprite-004) 변경 없음', changed == '')

INIT = "localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
START = """(ch) => { closeTitle(); setQaUnlock(true); for (const id of ['modePanel','singlePanel']) { const e = el(id); if (e) e.hidden = true; } document.body.classList.remove('modeOpen');
  openLobby(); lobbyMode='wave'; document.querySelector('#character').value=ch; lobbySel=ch; document.querySelector('#charApply').click(); startEndless(ch,1); }"""
PROBE = """() => { document.body.classList.add('menuOpen'); god = true; const R = singleRun; for (let i = 0; i < 200 && R.phase !== 'fight'; i++) update(1/60); R.plan = 0; R.timer = 1e9; R.phase = 'fight'; R.cardQueue = Object.assign([], {push() { return 0; }}); openEndlessCards = () => {};
  bots = []; mobShots = []; hazards = []; boxes = []; let q0 = null; for (let y = 120; y < H - 120 && !q0; y += 20) for (let x = 300; x < W - 300 && !q0; x += 20) { let okk = true; for (let dx = -280; dx <= 280 && okk; dx += 8) for (const dy of [-18, 0, 18]) if (terrain(x + dx, y + dy) || blocked(x + dx, y + dy)) { okk = false; break; } if (okk) q0 = {x, y}; } p.x = q0.x; p.y = q0.y; for (const k in p.skcd) p.skcd[k] = 0; p.tentCharges = 2;
  const far = makeEnemy('melee', {x: 40, y: 40}, {noExp: true}); far.x = far.y = 40; far.hp = far.max = 1e9; far.spd = 1e-6; far.atkT = 99; far.dmg = 0; const sheet = playerSheet('octo'); const log = []; const orig = g.drawImage; g.drawImage = function (im, sx, sy, sw, sh, ...rest) { if (im === sheet && sw === 96) log.push([sx / 96, sy / 96]); return orig.call(this, im, sx, sy, sw, sh, ...rest); };
  const step = (n, mx, my) => { const out = []; for (let i = 0; i < n; i++) { (Object.keys(keys).forEach(k => keys[k] = false)); if (mx > 0) (keys['KeyD'] = true); if (mx < 0) (keys['KeyA'] = true); if (my > 0) (keys['KeyS'] = true); if (my < 0) (keys['KeyW'] = true); update(1/60); log.length = 0; draw(); out.push(log.length ? log[0] : null); } return out; };
  const x0 = p.x; const walk = step(60, 1, 0); const dist = p.x - x0; const idle = step(20, 0, 0);
  const mk = (dx) => { const e = makeEnemy('melee', {x: p.x + dx, y: p.y}, {noExp: true}); e.x = p.x + dx; e.y = p.y; e.hp = e.max = 1e7; e.spd = 1e-6; e.atkT = 99; e.dmg = 0; return e; };
  const e = mk(120); (Object.keys(keys).forEach(k => keys[k] = false)); (keys['KeyD'] = true);
  castSkill('q', {x: e.x, y: e.y}); const duringQ = step(20, 1, 0); castSkill('e', {x: e.x, y: e.y}); const duringE = step(40, 1, 0); p.ult = 1; p.ultT = 0; castSkill('r'); const duringR = step(40, 1, 0);
  const after = step(30, -1, 0); const afterIdle = step(10, 0, 0); (Object.keys(keys).forEach(k => keys[k] = false)); g.drawImage = orig;
  return { sheetSrc: sheet && sheet.src, walk, idle, duringQ, duringE, duringR, after, afterIdle, dist, radius: p.r || bodyR(p), dirs: [...new Set(walk.concat(after).filter(Boolean).map(x => x[1]))] }; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    res = {}
    for skin in ('base', 'street'):
        ctx = b.new_context(viewport={'width': 844, 'height': 390})
        ctx.add_init_script(INIT + f"localStorage.setItem('battlelab.skins.v1', JSON.stringify({{v:1,owned:{{}},equipped:{{octo:'{skin}'}}}}));")
        ctx.route('https://script.google.com/**', lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3500)
        pg.evaluate(START, 'octo'); pg.wait_for_timeout(600)
        res[skin] = pg.evaluate(PROBE); res[skin]['errs'] = errs
        if skin == 'street':
            pg.evaluate("() => { (Object.keys(keys).forEach(k => keys[k] = false)); (keys['KeyD'] = true); }"); pg.wait_for_timeout(500); pg.screenshot(path='/tmp/street_walk_game.png'); pg.evaluate("() => (Object.keys(keys).forEach(k => keys[k] = false))")
        ctx.close()
    b.close()
s, base = res['street'], res['base']
frames = lambda L: [x[0] for x in L if x]
ok('스트릿: 이동 시트 = assets/skins/octo/street/move.webp', s['sheetSrc'].endswith('assets/skins/octo/street/move.webp'), s['sheetSrc'])
ok('이동 중: 0~7 프레임 모두 차례로 재생', set(frames(s['walk'])) == set(range(8)) and all(x is not None for x in s['walk']), frames(s['walk'])[:24])
ok('정지: 이동 시트는 안 그림 (2026-11-29 대기 시트로 바뀜 → tests/street_idle.py)', all(x is None for x in s['idle'][3:]) and all(x is None for x in s['afterIdle'][3:]), (s['idle'], s['afterIdle']))
ok('이동 중 Q·E·R 시전: 이동 시트 계속 재생 (시전 자세와 충돌 없음)', all(len(set(frames(s[k]))) >= 4 and None not in s[k] for k in ('duringQ', 'duringE', 'duringR')), {k: frames(s[k]) for k in ('duringQ', 'duringE', 'duringR')})
ok('스킬 끝난 뒤: 이동 모션 정상 복귀 (반대 방향 행·프레임 재생)', len(set(frames(s['after']))) >= 6 and len(s['dirs']) >= 2, (frames(s['after']), s['dirs']))
ok('두 스킨: 같은 입력 → 이동 거리·충돌 반지름 같음', abs(s['dist'] - base['dist']) < 1e-6 and s['radius'] == base['radius'], (s['dist'], base['dist'], s['radius'], base['radius']))
ok('기본 스킨: 기존 시트(sprite-004) 그대로 사용·재생', base['sheetSrc'].endswith('sprite-004.webp') and set(frames(base['walk'])) == set(range(8)), base['sheetSrc'])
ok('에러 없음', not s['errs'] and not base['errs'], (s['errs'], base['errs']))
print('ALL PASS' if not fails else f'{fails} FAIL')
