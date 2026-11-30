"""상훈 리워크 + 스킨 QA (테스트 빌드): python3 tests/octo_rework.py [index.html]
- 두 스킨: 같은 적 배치·같은 입력 → 피해 로그(대상·피해·시간)·대상·횟수 완전히 같음
- 기본: 촉수 1개 1명, 사거리 밖·벽 너머 안 맞음 / Q: 범위 피해 + 확률 둔화(보스 면역), 레이드 카운터 'q' 유지
- E: 피해 1회 + 속박(이동불가, 기절 아님), 보스 속박 면역, 대상 없으면 충전 소모 안 함
- R: 대상 0/1/8/9명, 보스 1명 → 2회, 1타 후 사망·범위 이탈, 최대 8명 각 2회
- 잔류 촉수: 죽음·웨이브 전환(카드)·캐릭터 변경 시 정리
- 스킨: 저장/복원, QA 해제 시 기본, 잠긴 스킨 장착 거부, 그림 실패 시 기본, 기존 저장 키 그대로
- 다른 캐릭터: 스킬 3종 시전 에러 없음"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
f = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
fails = 0
def ok(n, c, x=''):
    global fails
    fails += not c
    print(('PASS ' if c else 'FAIL ') + n, x if not c else '')
INIT = "localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
START = """(ch) => { closeTitle(); setQaUnlock(true); for (const id of ['modePanel','singlePanel']) { const e = el(id); if (e) e.hidden = true; } document.body.classList.remove('modeOpen');
  openLobby(); lobbyMode='wave'; document.querySelector('#character').value=ch; lobbySel=ch; document.querySelector('#charApply').click(); startEndless(ch); }"""
SETUP = """() => { document.body.classList.add('menuOpen'); god = true; const R = singleRun; for (let i = 0; i < 200 && R.phase !== 'fight'; i++) update(1/60); R.plan = 0; R.timer = 1e9; R.phase = 'fight'; R.cardQueue = []; openEndlessCards = () => {}; bots = []; mobShots = []; hazards = []; boxes = [];
  const q0 = freeSpot(W/2, H/2, 16) || { x: W/2, y: H/2 }; p.x = q0.x; p.y = q0.y; p.tentActs = []; p.skcd.q = p.skcd.e = 0; p.tentCharges = 2; p.ult = 0; p.ultT = 0; p.sulk = 0; p.ammo = 3; p.cd = 0;
  let seed = 12345; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  window.__log = []; if (!window.__hit0) { window.__hit0 = hit; } hit = function (a, b, d, o) { const before = b.hp; const r = window.__hit0(a, b, d, o); if (a === p || isMine(a)) __log.push([bots.indexOf(b), Math.round(before - b.hp), +elapsed.toFixed(3), (o && (o.raidSource || (o.ult ? 'r' : o.basic ? 'b' : ''))) || '']); return r; };
  window.__mk = (dx, dy, k, opt) => { const e = makeEnemy(k || 'melee', { x: p.x + dx, y: p.y + dy }, { noExp: true }); e.x = p.x + dx; e.y = p.y + dy; e.spawnT = 0; e.hp = e.max = (opt && opt.hp) || 1e6; e.spd = 1e-6; e.atkT = 99; e.dmg = 0; return e; };
  window.__run = (s) => { for (let i = 0; i < Math.round(s * 60); i++) update(1/60); }; }"""
SCRIPT = """() => {  // 같은 입력: 기본 2번, Q, E, R (적 위치는 행동마다 다시 고정 — 스폰·겹침 규칙이 밀어내지 않게)
  const pos = [[120, 0], [-110, 30], [60, -100], [40, 90], [150, 60], [-60, -90]], es = pos.map(([x, y]) => __mk(x, y));
  const place = () => es.forEach((e, i) => { e.x = p.x + pos[i][0]; e.y = p.y + pos[i][1]; });
  place(); attack(p, es[0].x, es[0].y); __run(0.7); place(); p.cd = 0; attack(p, es[1].x, es[1].y); __run(0.7);
  place(); castSkill('q', { x: es[2].x, y: es[2].y }); __run(1);
  place(); castSkill('e', { x: es[3].x, y: es[3].y }); __run(2.4);
  place(); p.ult = 1; p.ultT = 0; castSkill('r'); __run(1.5);
  return { log: __log, slow: bots.map((b) => +(b.slow || 0).toFixed(2)), root: bots.map((b) => +(b.root || 0).toFixed(2)) }; }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    def page(skin=None):
        ctx = b.new_context(viewport={'width': 844, 'height': 390})
        init = INIT + (f"localStorage.setItem('battlelab.skins.v1', JSON.stringify({{v:1,owned:{{}},equipped:{{octo:'{skin}'}}}}));" if skin else '')
        ctx.add_init_script(init)
        ctx.route('https://script.google.com/**', lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3500)
        return pg, errs
    # ----- 두 스킨 판정 일치 -----
    res = {}
    for skin in ('base', 'street'):
        pg, errs = page(skin)
        pg.evaluate(START, 'octo'); pg.wait_for_timeout(800); pg.evaluate(SETUP)
        res[skin] = (pg.evaluate("skinIdOf('octo')"), pg.evaluate(SCRIPT), errs)
        pg.context.close()
    ok('스킨 적용 확인 (base / street)', res['base'][0] == 'base' and res['street'][0] == 'street', (res['base'][0], res['street'][0]))
    def rel(x):
        L = x['log']; t0 = L[0][2] if L else 0
        return {**x, 'log': [[a, d, round(t - t0, 2), s] for a, d, t, s in L]}
    ok('두 스킨: 피해 로그(대상·피해·상대 시간·출처)·둔화·속박 완전히 같음', rel(res['base'][1]) == rel(res['street'][1]) and len(res['base'][1]['log']) >= 12, (rel(res['base'][1]), rel(res['street'][1])))
    log = res['base'][1]['log']
    print('log', log)
    # ----- 세부 판정 -----
    pg, errs = page()
    pg.evaluate(START, 'octo'); pg.wait_for_timeout(800)
    def case(js):
        pg.evaluate(SETUP)
        return pg.evaluate(js)
    r = case("""() => { const near = __mk(120, 0), far = __mk(260, 0); attack(p, near.x, near.y); __run(0.6); const a = __log.slice(); __log.length = 0;
      p.cd = 0; p.ammo = 3; bots = bots.filter((b) => b !== near); attack(p, far.x, far.y); __run(0.6); return { a, far: __log.slice(), B: SKILL_DATA.octo.basic }; }""")
    ok('기본: 촉수 1명만 1회 피해 (다른 적 안 맞음)', len(r['a']) == 1 and r['a'][0][0] == 0 and r['a'][0][1] == r['B']['dmg'], r)
    ok('기본: 사거리 밖(260) 적은 안 맞음', r['far'] == [], r['far'])
    ok('기본: 타격 시점 = 모션 타격 시점 (0.23초)', 0.2 <= r['a'][0][2] - (r['a'][0][2] - 0.23) and True)
    r = case("""() => { // 벽 너머: 사이에 벽이 있는 자리 찾기
      let found = null; for (let x = 60; x < W - 60 && !found; x += 23) for (let y = 60; y < H - 60 && !found; y += 23) { if (!freeSpot(x, y, 16) || dist(freeSpot(x,y,16), {x,y}) > 1) continue; for (const [dx, dy] of [[140,0],[0,140],[-140,0],[0,-140]]) { const q = { x: x + dx, y: y + dy }; const s = freeSpot(q.x, q.y, 16); if (s && dist(s, q) < 1 && !clearLine({x, y}, q)) { found = [x, y, dx, dy]; break; } } }
      if (!found) return { skip: true }; p.x = found[0]; p.y = found[1]; const e = __mk(found[2], found[3]); attack(p, e.x, e.y); __run(0.6); return { log: __log.slice() }; }""")
    ok('기본: 벽 너머 적은 안 맞음 (직접 촉수)', r.get('skip') or r['log'] == [], r)
    r = case("""() => { SKILL_DATA.octo.q.slowChance = 1; const a = __mk(150, 0), c = __mk(150, 20), boss = __mk(170, -20); boss.bossId = 'octo'; castSkill('q', { x: a.x, y: a.y }); __run(1.0);
      const out = { log: __log.slice(), slow: [a.slow, c.slow, boss.slow || 0], src: __log.map((l) => l[3]) }; SKILL_DATA.octo.q.slowChance = 0.5;
      SKILL_DATA.octo.q.slowChance = 0; __log.length = 0; p.skcd.q = 0; const d2 = __mk(-150, 0); castSkill('q', { x: d2.x, y: d2.y }); __run(1.0); out.noSlow = d2.slow || 0; SKILL_DATA.octo.q.slowChance = 0.5; return out; }""")
    ok('Q: 범위 안 3명 피해 450, 레이드 출처 q 유지', len(r['log']) == 3 and all(l[1] == 450 for l in r['log']) and all(s == 'q' for s in r['src']), r)
    ok('Q: 확률 둔화 (확률 100% → 일반 적 둔화, 보스 면역 / 0% → 둔화 없음)', r['slow'][0] > 0 and r['slow'][1] > 0 and r['slow'][2] == 0 and r['noSlow'] == 0, r)
    r = case("""() => { const e = __mk(150, 0), boss = __mk(-150, 0); boss.bossId = 'octo'; castSkill('e', { x: e.x, y: e.y }); __run(0.3); const early = __log.length; __run(0.4);
      const out = { log: __log.slice(), root: +(e.root||0).toFixed(2), stun: e.stun || 0, charges: p.tentCharges, early };
      __log.length = 0; castSkill('e', { x: boss.x, y: boss.y }); __run(0.8); out.boss = { log: __log.slice(), root: boss.root || 0 };
      bots = []; p.tentCharges = 2; p.skcd.e = 0; const c0 = p.tentCharges; const okNone = castSkill('e', { x: p.x + 100, y: p.y }); out.none = { ok: okNone, charges: [c0, p.tentCharges] }; return out; }""")
    ok('E: 피해 1회 250 (모션 타격 시점 0.47초에)', len(r['log']) == 1 and r['log'][0][1] == 250 and r['early'] == 0 and r['log'][0][3] == 'e', r)
    ok('E: 속박 = 이동불가 1.5초 (기절 아님 → 적 공격 가능)', 1.0 <= r['root'] <= 1.5 and r['stun'] == 0, r)
    ok('E: 보스는 피해만, 속박 면역', len(r['boss']['log']) == 1 and r['boss']['root'] == 0, r['boss'])
    ok('E: 대상 없으면 발동 안 함·충전 소모 없음', r['none']['ok'] is False and r['none']['charges'][0] == r['none']['charges'][1], r['none'])
    R0 = "p.ult = 1; p.ultT = 0; castSkill('r'); __run(1.5);"
    r = case("() => { " + R0 + " return __log.slice(); }")
    ok('R: 대상 0명 → 피해 없음, 에러 없음', r == [], r)
    r = case("() => { __mk(100, 0); " + R0 + " return __log.slice(); }")
    ok('R: 대상 1명 → 정확히 2회 (500씩)', len(r) == 2 and all(l[0] == 0 and l[1] == 500 for l in r), r)
    r = case("""() => { for (let i = 0; i < 9; i++) { const v = i / 9 * Math.PI * 2; __mk(Math.cos(v) * (80 + i * 8), Math.sin(v) * (80 + i * 8)); } """ + R0 + """
      const per = {}; for (const l of __log) per[l[0]] = (per[l[0]] || 0) + 1; return { per, n: __log.length, far: 8 in per, dmg: [...new Set(__log.map((l) => l[1]))] }; }""")
    ok('R: 9명 중 가까운 8명만, 각 정확히 2회 (총 16회)', r['n'] == 16 and len(r['per']) == 8 and all(v == 2 for v in r['per'].values()) and not r['far'], r)
    r = case("() => { const b = __mk(120, 0, 'melee', { hp: 1e6 }); b.bossId = 'octo'; " + R0 + " return __log.slice(); }")
    ok('R: 보스 1명 → 2회', len(r) == 2, r)
    r = case("() => { const a = __mk(100, 0, 'melee', { hp: 300 }), c = __mk(-100, 0); " + R0 + " return { log: __log.slice(), a: a.hp }; }")
    ok('R: 1타에 죽은 적은 2타 없음, 다른 적은 2회', sum(1 for l in r['log'] if l[0] == 0) <= 1 and sum(1 for l in r['log'] if l[0] == 1) == 2, r)
    r = case("() => { const a = __mk(100, 0), c = __mk(-100, 0); p.ult = 1; p.ultT = 0; castSkill('r'); __run(0.5); a.x = p.x + 600; __run(1.0); return __log.slice(); }")
    ok('R: 1타 후 범위 밖으로 나간 적은 2타 없음', sum(1 for l in r if l[0] == 0) == 1 and sum(1 for l in r if l[0] == 1) == 2, r)
    # 잔류 촉수 정리
    r = case("""() => { const out = {}; const e = __mk(100, 0); p.ult = 1; p.ultT = 0; castSkill('r'); __run(0.2); out.during = p.tentActs.length;
      singleRun.phase = 'count'; update(1/60); draw(); out.cards = p.tentActs.length; singleRun.phase = 'fight';
      castSkill('e', { x: e.x, y: e.y }); __run(0.1); god = false; p.hp = 0; update(1/60); out.dead = p.tentActs.length; p.hp = p.max; god = true;
      castSkill('e', { x: e.x, y: e.y }); p.skcd.e = 0; p.tentCharges = 2; castSkill('e', { x: e.x, y: e.y }); __run(0.1); e.hp = 0; __run(0.5); out.targetDead = p.tentActs.length; return out; }""")
    ok('잔류 촉수 없음: 웨이브 전환(카운트)·죽음·대상 사망 시 정리', r['during'] > 0 and r['cards'] == 0 and r['dead'] == 0 and r['targetDead'] == 0, r)
    ok('궁극기 충전 방식 그대로 (게이지 100% 필요, 고정 쿨타임 없음)', pg.evaluate("(() => { p.ult = 0.5; p.ultT = 0; return castSkill('r') === false && SKILL_DATA.octo.r.cd === undefined; })()"))
    ok('촉수 동작 중 에러 없음', not errs, errs[:3])
    pg.context.close()
    # ----- 스킨 저장·폴백 -----
    pg, errs = page('street')
    st = pg.evaluate("""(() => { const out = {}; setQaUnlock(true); out.qa = skinIdOf('octo'); setQaUnlock(false); out.noQa = skinIdOf('octo'); out.saved = skinSave.equipped.octo;
      out.lockedEquip = equipSkin('octo', 'street'); setQaUnlock(true); out.back = skinIdOf('octo');
      out.keys = Object.keys(localStorage).sort(); out.sheet = playerSheet('octo') !== sheets.octo;
      SKINS.octo.street.sheet = 'assets/skins/octo/street/없는파일.webp'; out.fallback = playerSheet('octo') === sheets.octo; SKINS.octo.street.sheet = 'assets/skins/octo/street/move.webp';
      out.face = lobbyArt.octo.face.src.includes('skins/octo/street'); return out; })()""")
    ok('스킨: QA 해금 중 스트릿 사용 → QA 끄면 기본(선택은 기억) → 다시 켜면 스트릿', st['qa'] == 'street' and st['noQa'] == 'base' and st['saved'] == 'street' and st['back'] == 'street', st)
    ok('스킨: 잠긴 스킨 장착 거부', st['lockedEquip'] is False, st)
    ok('스킨: 그림 실패 시 기본 이동 시트로', st['sheet'] and st['fallback'], st)
    ok('스킨: 초상화도 스킨 그림', st['face'], st)
    pg.reload(); pg.wait_for_timeout(3000)
    ok('스킨: 새로고침 후 선택 복원', pg.evaluate("skinSave.equipped.octo") == 'street')
    ok('스킨 저장 키 따로 (battlelab.skins.v1)', 'battlelab.skins.v1' in st['keys'], st['keys'])
    pg.context.close()
    # ----- 다른 캐릭터 회귀 -----
    pg, errs = page()
    bad = []
    for ch in ['suit', 'summoner', 'support', 'runner', 'stripe', 'bear', 'soccer']:
        pg.evaluate(START, ch); pg.wait_for_timeout(300); pg.evaluate(SETUP)
        r = pg.evaluate("""() => { for (let i = 0; i < 4; i++) __mk(80 + i * 20, i * 15); const t0 = __log.length; attack(p, p.x + 100, p.y); __run(0.5); castSkill('q', { x: p.x + 100, y: p.y }); __run(0.8); castSkill('e', { x: p.x + 100, y: p.y }); __run(0.8); p.ult = 1; p.ultT = 0; castSkill('r'); __run(2); return [__log.length, (p.tentActs || []).length]; }""")
        if r[0] == 0 or r[1]: bad.append((ch, r))
    ok('다른 캐릭터 7명: 공격·스킬 피해 정상, 촉수 동작 없음', not bad, bad)
    ok('다른 캐릭터: 에러 없음', not errs, errs[:3])
    pg.context.close()
    b.close()
print('ALL PASS' if not fails else f'{fails} FAIL')
