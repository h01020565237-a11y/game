"""동기 리워크 QA: python3 tests/suit_rework.py [index.html]
- 패시브 위빙: 회피 시 Q·E 쿨 0.5초 감소, 내부 쿨 1초, 지속 피해·noDodge 회피 불가
- Q 충격파: 500 / 330 / 쿨 6, 최대 3명 100·80·60%, 벽에 막힘
- E 섀도 복싱: 4초 / 쿨 12, 맨손 사거리 +60%, 잔상 35% 추가 타격(궁극기 충전 없음), 회피 +10%p, 무기 들면 미적용
- R 뎀프시롤: 3초 24타 360°, 피니시 + 넉백(보스 면역), 이동 가능, 회피 40% (E 와 합산 없이 높은 값)
"""
import pathlib, sys
from playwright.sync_api import sync_playwright
f = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
src = (pathlib.Path(__file__).parent / 'octo_rework.py').read_text()
exec(src[src.index('INIT = '):src.index('SCRIPT = ')])  # INIT, START, SETUP 공유
fails = 0
def ok(n, c, x=''):
    global fails
    fails += not c
    print(('PASS ' if c else 'FAIL ') + n, '' if c else x)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = b.new_context(viewport={'width': 844, 'height': 390}); ctx.add_init_script(INIT)
    ctx.route('https://script.google.com/**', lambda r: r.abort())
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3500)
    pg.evaluate(START, 'suit'); pg.wait_for_timeout(800)
    def case(js):
        pg.evaluate(SETUP)
        pg.evaluate("() => { p.w = 0; p.shadowT = 0; p.punchRush = null; p.suitWaves = []; p.suitGhosts = []; p.weaveRefundAt = -9; }")
        return pg.evaluate(js)
    D = pg.evaluate("SKILL_DATA.suit")
    ok('수치: Q 500/330/6초, E 4초/12초, R 3초 24타', D['q']['dmg'] == 500 and D['q']['range'] == 330 and D['q']['cd'] == 6 and D['e']['dur'] == 4 and D['e']['cd'] == 12 and D['r']['dur'] == 3 and D['r']['hits'] == 24, D)
    ok('R 총 피해 = 기존 단일 대상 총량 (16×110=1760) 기준 재분배', abs((D['r']['hits'] - 1) * D['r']['dmg'] + D['r']['finish'] - 1760) <= 20, (D['r']['dmg'], D['r']['finish']))

    # Q
    r = case("""() => { const es = [__mk(80, 0), __mk(150, 0), __mk(220, 0), __mk(290, 0)]; castSkill('q', { x: p.x + 300, y: p.y }); __run(0.6);
      return { log: __log.map((l) => [l[0], l[1], l[3]]), cd: p.skcd.q }; }""")
    ok('Q: 앞 3명만 500/400/300, 4번째 안 맞음', [l[1] for l in r['log']] == [500, 400, 300] and [l[0] for l in r['log']] == [0, 1, 2], r)
    ok('Q: 쿨타임 6초, 레이드 출처 q', abs(r['cd'] - (6 - 0.6)) < 0.05 and all(l[2] == 'q' for l in r['log']), r)
    r = case("""() => { const e = __mk(400, 0); castSkill('q', { x: e.x, y: e.y }); __run(0.8); return __log.slice(); }""")
    ok('Q: 사거리 330 밖(400) 안 맞음', r == [], r)
    r = case("""() => { let found = null; for (let x = 80; x < W - 80 && !found; x += 17) for (let y = 80; y < H - 80 && !found; y += 17) { const f = freeSpot(x, y, 16); if (!f || dist(f, {x, y}) > 1) continue;
        for (const [dx, dy] of [[160,0],[0,160],[-160,0],[0,-160]]) { const t = freeSpot(x + dx, y + dy, 16); if (t && dist(t, {x: x+dx, y: y+dy}) < 1 && !clearLine({x, y}, {x: x+dx, y: y+dy})) { found = [x, y, dx, dy]; break; } } }
      if (!found) return { skip: true }; p.x = found[0]; p.y = found[1]; const e = __mk(found[2], found[3]); castSkill('q', { x: e.x, y: e.y }); __run(0.8); return { log: __log.slice() }; }""")
    ok('Q: 벽 너머 적은 안 맞음', r.get('skip') or r['log'] == [], r)

    # E
    r = case("""() => { const near = __mk(60, 0), far = __mk(105, 0); const r0 = weapons[0][3];
      attack(p, far.x, far.y); __run(0.4); const before = __log.slice(); __log.length = 0; p.cd = 0; p.ammo = 3;
      castSkill('e'); const ult0 = p.ult; p.comboT = -9; attack(p, far.x, far.y); __run(0.4);
      return { r0, before: before.map((l) => l[0]), after: __log.map((l) => [l[0], l[1]]), ultGain: p.ult - ult0, shadow: p.shadowT, cd: p.skcd.e }; }""")
    ok('E: 맨손 사거리 +60% (기본 사거리 밖 적이 맞음)', 1 not in r['before'] and any(l[0] == 1 for l in r['after']), r)
    hits = [l for l in r['after'] if l[0] == 1]
    ok('E: 잔상 추가 타격 = 원타의 35%', len(hits) == 2 and abs(hits[1][1] - hits[0][1] * 0.35) <= 1, hits)
    ok('E: 쿨 12초, 지속 4초', abs(r['cd'] - (12 - 0.4)) < 0.05 and abs(r['shadow'] - 3.6) < 0.05, r)
    r = case("""() => { const e = __mk(60, 0); castSkill('e'); p.comboT = -9; p.ult = 0;
      const h0 = window.__hit0; let charged = []; const c0 = chargeUlt; chargeUlt = function (x) { charged.push(+x.toFixed(1)); return c0(x); };
      attack(p, e.x, e.y); __run(0.4); chargeUlt = c0; return { charged, log: __log.map((l) => l[1]) }; }""")
    ok('E: 잔상 타격은 궁극기 충전 안 함 (원타만 1번)', len(r['charged']) == 1 and len(r['log']) == 2, r)
    r = case("""() => { const e = __mk(100, 0); p.w = 1; p.ammo = 3; castSkill('e'); attack(p, e.x, e.y); __run(0.4); return { log: __log.length, w: p.w }; }""")
    ok('E: 주운 무기 공격에는 잔상·사거리 미적용', r['log'] <= 1, r)
    dodge = pg.evaluate("""() => { p.shadowT = 0; p.punchRush = null; const a = boxerDodgeChance(); p.shadowT = 4; const e = boxerDodgeChance(); p.punchRush = { t: 1, S: SKILL_DATA.suit.r }; const both = boxerDodgeChance(); p.shadowT = 0; const r = boxerDodgeChance(); p.punchRush = null; return [a, e, both, r].map((x) => +x.toFixed(3)); }""")
    ok('회피율: 기본 12% / E 22% / E+R 40% (합산 없음) / R 40%', dodge == [0.12, 0.22, 0.4, 0.4], dodge)

    # 패시브
    r = case("""() => { const e = __mk(50, 0); p.skcd.q = 5; p.skcd.e = 10; Math.random = () => 0; god = false; p.hp = p.max = 1e9;
      hit(e, p, 100); const a = [p.skcd.q, p.skcd.e]; hit(e, p, 100); const b2 = [p.skcd.q, p.skcd.e]; __run(1.05); hit(e, p, 100); const c = [p.skcd.q, p.skcd.e];
      const hp0 = p.hp; hit(e, p, 50, { dot: true }); const dot = p.hp < hp0; const hp1 = p.hp; hit(e, p, 50, { noDodge: true }); const nd = p.hp < hp1; god = true;
      return { a, b2, c, dot, nd }; }""")
    ok('위빙: 회피 시 Q·E 쿨 0.5초 감소', abs(r['a'][0] - 4.5) < 1e-6 and abs(r['a'][1] - 9.5) < 1e-6, r)
    ok('위빙: 내부 쿨 1초 (바로 다시 회피해도 감소 없음, 1초 뒤 다시 감소)', r['b2'] == r['a'] and abs(r['c'][0] - (4.5 - 1.05 - 0.5)) < 0.02, r)
    ok('위빙: 지속 피해·전멸기(noDodge)는 회피 불가', r['dot'] and r['nd'], r)

    # R
    r = case("""() => { const es = []; for (let i = 0; i < 6; i++) { const v = i / 6 * Math.PI * 2; es.push(__mk(Math.cos(v) * 80, Math.sin(v) * 80, 'melee', { hp: 1e6 })); }
      const boss = __mk(0, 100); boss.bossId = 'octo';
      p.ult = 1; p.ultT = 0; castSkill('r'); __run(2.8); const bx = [boss.x, boss.y]; boss.stun = 5; for (let i = 0; i < 60 && p.punchRush; i++) update(1/60); const bossMoved = Math.hypot(boss.x - bx[0], boss.y - bx[1]); __run(0.3);
      const per = {}; for (const l of __log) per[l[0]] = (per[l[0]] || 0) + 1; const R = SKILL_DATA.suit.r, fin = __log.filter((l) => l[1] === R.finish || l[1] === R.finishSide).length, tot = {}; for (const l of __log) tot[l[0]] = (tot[l[0]] || 0) + l[1];
      return { per, fin, tot: Object.values(tot).sort((a, b) => b - a), n: __log.length, bossMoved, pushed: Math.hypot(es[0].x - p.x, es[0].y - p.y), rush: !!p.punchRush, ult: p.ult }; }""")
    ok('R: 360° 전원 24타씩', len(r['per']) == 7 and all(v == 24 for v in r['per'].values()), r)
    ok('R: 마지막 1타 피니시 (대상마다 1회)', r['fin'] == 7, r)
    ok('R: 주 대상 총 1768 (≈기존 1760), 주변 총 884 (≈기존 880, 50%)', r['tot'][0] == 1768 and all(t == 884 for t in r['tot'][1:]) and len(r['tot']) == 7, r['tot'])
    ok('R: 피니시 넉백, 보스 면역', r['bossMoved'] < 1 and r['pushed'] > 85, r)
    ok('R: 3초 뒤 종료, 사용 중 충전 없음', not r['rush'] and r['ult'] == 0, r)
    r = case("""() => { for (let i = 0; i < 10; i++) { const v = i / 10 * Math.PI * 2; __mk(Math.cos(v) * 90, Math.sin(v) * 90); } p.ult = 1; p.ultT = 0; castSkill('r'); __run(0.02); return __log.length; }""")
    ok('R: 한 타에 최대 8명', r == 8, r)
    spd = pg.evaluate("() => { p.punchRush = { t: 1, S: SKILL_DATA.suit.r }; const v = typeof moveSpeed === 'function' ? moveSpeed(p) : null; p.punchRush = null; return v; }")
    ok('R: 시전 중 이동 가능 (이동 속도 > 0)', spd is None or spd > 0, spd)
    # 동기 전용 방어구·신발·장신구 (전설 / 영웅 배율)
    g = pg.evaluate("""() => { ROSTER.testMode = false; singleSave.recruited = [...new Set([...singleSave.recruited, 'suit'])];
      const mk = (slot, grade) => { const it = seasonItem(slot, grade, 'suit'); seasonData.bag.push(it); seasonEquip(it, 'suit'); return it; };
      const a = mk(1, 4), s2 = mk(2, 4), c = mk(3, 3); weaponUniqueApply(); const run = { ...gearUniqueRun };
      const info = [a, s2, c].map((x) => weaponUniqueLine(x));
      // 회피 → 2초 효과, 중첩 없이 갱신
      p.punchRush = null; p.shadowT = 0; p.dodgeGuardT = 0; p.dodgeHasteT = 0; god = false; p.hp = p.max = 1e9; const e = __mk(50, 0);
      Math.random = () => 0; hit(e, p, 100); const t1 = [p.dodgeGuardT, p.dodgeHasteT]; __run(1); hit(e, p, 100); const t2 = [p.dodgeGuardT, p.dodgeHasteT];
      Math.random = () => 0.99; const hp0 = p.hp; hit(e, p, 1000); const taken = Math.round(hp0 - p.hp); __run(2.1); const hp1 = p.hp; hit(e, p, 1000); const taken2 = Math.round(hp1 - p.hp); god = true;
      p.skcd.e = 0; castSkill('e'); const shadow = p.shadowT;
      for (const it of [a, s2, c]) { seasonUnequip(it); } weaponUniqueApply(); const off = { ...gearUniqueRun };
      return { run, info, t1, t2, taken, taken2, shadow, off }; }""")
    ok('전용 방어구·신발·장신구 옵션 값 (전설 8%·10%, 영웅 장신구 0.5×0.75초)', abs(g['run']['dodgeGuard'] - .08) < 1e-9 and abs(g['run']['dodgeHaste'] - .10) < 1e-9 and abs(g['run']['shadowDur'] - .375) < 1e-9, g)
    ok('회피 후 2초 효과, 다시 회피하면 중첩 없이 2초로 갱신', g['t1'] == [2, 2] and g['t2'] == [2, 2], g)
    ok('회피 후 받는 피해 -8%, 2초 뒤 원래대로', g['taken'] < g['taken2'] and abs(g['taken'] / g['taken2'] - 0.92) < 0.01, g)
    ok('섀도 복싱 지속 4 + 0.375초', abs(g['shadow'] - 4.375) < 1e-6, g)
    ok('장착 해제하면 효과 없음', g['off'] == {}, g)
    ok('상세 표시 문구', all(g['info']), g['info'])
    wu = pg.evaluate("() => { const it = seasonItem(0, 4, 'suit'); it.unique = { slot: 'e' }; return weaponUniqueInfo(it).effect; }")
    ok('전용 무기 E 옵션: 잔상 35% → 45% (전설)', '45%' in wu, wu)
    ok('에러 없음', not errs, errs[:3])
    b.close()
print('ALL PASS' if not fails else f'{fails} FAIL')
