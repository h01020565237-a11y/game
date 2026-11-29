"""스트릿 쭈꾸미 대기 애니메이션 QA: python3 tests/street_idle.py [index.html]
- 시트: 8방향 × 8프레임, 프레임마다 그림이 바뀜(숨쉬기), 발 y=89·가운데 x=48, 8방향 키 일정, 면적이 이동 시트와 비슷(멈출 때 크기 안 튐), 번짐 정리
- 게임: 이동 중 이동 시트 / 정지 시 대기 시트 0~7 반복(마지막 이동 방향 행) / 다시 이동하면 바로 이동 시트 / 멈춘 채 스킬 시전해도 대기 유지
- 기본 스킨·QA 픽셀판 비교 모드: 대기 시트 없이 예전처럼 이동 시트 0번"""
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
I = np.array(Image.open('assets/skins/octo/street/idle.webp').convert('RGBA')).astype(int)
M = np.array(Image.open('assets/skins/octo/street/move.webp').convert('RGBA')).astype(int)
ok('대기 시트 768×768 (8방향 × 8프레임, 96 셀)', I.shape[:2] == (768, 768))
cell = lambda A, r, c: A[r * 96:(r + 1) * 96, c * 96:(c + 1) * 96]
def box(c):
    ys = np.where((c[..., 3] > 100).any(1))[0]; xs = np.where((c[..., 3] > 100).any(0))[0]
    return ys.max(), ys.max() - ys.min(), (xs.min() + xs.max()) / 2, (c[..., 3] > 100).sum()
motion, foot, hgt, cx, area_ratio = [], [], [], [], []
for r in range(8):
    cs = [cell(I, r, c) for c in range(8)]
    motion.append(max(np.abs(cs[c][..., 3] - cs[0][..., 3]).mean() for c in range(1, 8)))
    bs = [box(c) for c in cs]
    foot.append(max(b[0] for b in bs)); hgt.append(float(np.median([b[1] for b in bs]))); cx.append(float(np.mean([b[2] for b in bs])))
    area_ratio.append(np.median([b[3] for b in bs]) / np.median([box(cell(M, r, c))[3] for c in range(8)]))
ok('모든 방향: 프레임마다 그림이 실제로 바뀜 (숨쉬기)', min(motion) > 0.3, [round(x, 2) for x in motion])
ok('발바닥 y=89 · 가운데 x=48±1 (이동 시트와 같은 기준)', set(foot) <= {88, 89} and all(abs(x - 48) <= 1 for x in cx), (foot, [round(x, 1) for x in cx]))
ok('8방향 키 차이 4px 이하 (방향을 바꿔도 크기 일정)', max(hgt) - min(hgt) <= 4, hgt)
ok('보이는 면적: 이동 시트 같은 방향의 0.85~1.15배 (멈출 때 크기 안 튐)', all(0.85 <= x <= 1.15 for x in area_ratio), [round(x, 2) for x in area_ratio])
ok('가장자리 번짐 정리: 반투명(알파 1~39) 픽셀이 불투명 픽셀의 15% 이하', ((I[..., 3] > 0) & (I[..., 3] < 40)).sum() <= 0.15 * (I[..., 3] > 200).sum())
changed = subprocess.run(['git', 'diff', '--name-only', 'HEAD', '--', 'assets/characters/sprite-004.webp', 'assets/skins/octo/street/move.webp'], capture_output=True, text=True).stdout.strip()
ok('기본 시트(sprite-004)·스트릿 이동 시트 변경 없음', changed == '', changed)

INIT = "localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
START = """(ch) => { closeTitle(); setQaUnlock(true); for (const id of ['modePanel','singlePanel']) { const e = el(id); if (e) e.hidden = true; } document.body.classList.remove('modeOpen');
  openLobby(); lobbyMode='wave'; document.querySelector('#character').value=ch; lobbySel=ch; document.querySelector('#charApply').click(); startEndless(ch,1); }"""
PROBE = """(qaPixel) => { document.body.classList.add('menuOpen'); god = true; SKIN_QA.pixelSheet = !!qaPixel; const R = singleRun; for (let i = 0; i < 200 && R.phase !== 'fight'; i++) update(1/60); R.plan = 0; R.timer = 1e9; R.phase = 'fight'; R.cardQueue = Object.assign([], {push() { return 0; }}); openEndlessCards = () => {};
  bots = []; mobShots = []; hazards = []; boxes = []; let q0 = null; for (let y = 120; y < H - 120 && !q0; y += 20) for (let x = 300; x < W - 300 && !q0; x += 20) { let okk = true; for (let dx = -280; dx <= 280 && okk; dx += 8) for (const dy of [-18, 0, 18]) if (terrain(x + dx, y + dy) || blocked(x + dx, y + dy)) { okk = false; break; } if (okk) q0 = {x, y}; } p.x = q0.x; p.y = q0.y; for (const k in p.skcd) p.skcd[k] = 0; p.tentCharges = 2;
  const far = makeEnemy('melee', {x: 40, y: 40}, {noExp: true}); far.x = far.y = 40; far.hp = far.max = 1e9; far.spd = 1e-6; far.atkT = 99; far.dmg = 0;
  const move = playerSheet('octo'), idle = playerIdleSheet('octo'); const log = []; const orig = g.drawImage;
  g.drawImage = function (im, sx, sy, sw, sh, ...rest) { if (sw === 96 && (im === move || (idle && im === idle))) log.push([im === move ? 'move' : 'idle', sx / 96, sy / 96]); return orig.call(this, im, sx, sy, sw, sh, ...rest); };
  const step = (n, mx, my) => { const out = []; for (let i = 0; i < n; i++) { (Object.keys(keys).forEach(k => keys[k] = false)); if (mx > 0) (keys['KeyD'] = true); if (mx < 0) (keys['KeyA'] = true); if (my > 0) (keys['KeyS'] = true); if (my < 0) (keys['KeyW'] = true); update(1/60); log.length = 0; draw(); out.push(log.length ? log[0] : null); } return out; };
  const walk1 = step(40, 1, 0); const dirR = p.dir; const idle1 = step(90, 0, 0); const walk2 = step(40, 0, 1); const dirD = p.dir; const idle2 = step(30, 0, 0);
  castSkill('q', {x: p.x + 120, y: p.y}); const idleQ = step(30, 0, 0); const walk3 = step(20, -1, 0);
  (Object.keys(keys).forEach(k => keys[k] = false)); g.drawImage = orig; SKIN_QA.pixelSheet = false;
  return { moveSrc: move && move.src, idleSrc: idle && idle.src, walk1, idle1, walk2, idle2, idleQ, walk3, dirR, dirD }; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    res = {}
    for name, skin, qa in (('base', 'base', False), ('street', 'street', False), ('pixel', 'street', True)):
        ctx = b.new_context(viewport={'width': 844, 'height': 390})
        ctx.add_init_script(INIT + f"localStorage.setItem('battlelab.skins.v1', JSON.stringify({{v:1,owned:{{}},equipped:{{octo:'{skin}'}}}}));")
        ctx.route('https://script.google.com/**', lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3500)
        pg.evaluate(START, 'octo'); pg.wait_for_timeout(600)
        res[name] = pg.evaluate(PROBE, qa); res[name]['errs'] = errs
        if name == 'street':
            pg.evaluate("() => { document.body.classList.remove('menuOpen'); (Object.keys(keys).forEach(k => keys[k] = false)); }"); pg.wait_for_timeout(700); pg.screenshot(path='/tmp/street_idle_game.png')
        ctx.close()
    b.close()
s, base, px = res['street'], res['base'], res['pixel']
src = lambda L: {x[0] for x in L if x}
fr = lambda L: [x[1] for x in L if x]
rows = lambda L: {x[2] for x in L if x}
ok('스트릿: 대기 시트 = assets/skins/octo/street/idle.webp', (s['idleSrc'] or '').endswith('assets/skins/octo/street/idle.webp'), s['idleSrc'])
ok('이동 중: 이동 시트만 그림 (0~7 프레임)', src(s['walk1']) == {'move'} and set(fr(s['walk1'])) == set(range(8)) and None not in s['walk1'], s['walk1'][:12])
ok('정지: 대기 시트 0~7 프레임 모두 반복 재생 (8fps)', src(s['idle1'][2:]) == {'idle'} and set(fr(s['idle1'])) == set(range(8)) and None not in s['idle1'], fr(s['idle1']))
ok('정지 방향 = 마지막 이동 방향 (오른쪽 → 아래)', rows(s['idle1']) == {s['dirR']} and rows(s['idle2']) == {s['dirD']} and s['dirR'] != s['dirD'], (rows(s['idle1']), s['dirR'], rows(s['idle2']), s['dirD']))
ok('다시 이동: 바로 이동 시트로 복귀', src(s['walk2'][1:]) == {'move'} and src(s['walk3'][1:]) == {'move'}, (s['walk2'][:4], s['walk3'][:4]))
ok('멈춘 채 Q 시전: 대기 모션 유지, 끊김 없음', src(s['idleQ']) == {'idle'} and None not in s['idleQ'], s['idleQ'][:10])
ok('기본 스킨: 대기 시트 없음 → 기존처럼 sprite-004 0번 프레임', base['idleSrc'] is None and base['moveSrc'].endswith('sprite-004.webp') and set(fr(base['idle1'][2:])) == {0} and src(base['idle1']) == {'move'}, (base['idleSrc'], base['idle1'][:6]))
ok('QA 픽셀판 비교 모드: 대기 시트 안 씀 (v0.1 시트 0번)', px['idleSrc'] is None and px['moveSrc'].endswith('move-v01.webp') and set(fr(px['idle1'][2:])) == {0}, (px['idleSrc'], px['moveSrc']))
ok('에러 없음', not s['errs'] and not base['errs'] and not px['errs'], (s['errs'], base['errs'], px['errs']))
print('ALL PASS' if not fails else f'{fails} FAIL')
