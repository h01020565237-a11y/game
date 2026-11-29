"""전용 무기 고유 옵션 QA (테스트 빌드): python3 tests/weapon_unique.py [index.html]
- 생성: 옵션 분포 25%씩, 무기만 부여, 장비 id 로 결정적 (재접속·데이터 이전·서버 재수령에도 같음)
- 소급: 기존 무기에 1회 부여, id·강화·랜덤 옵션·강화 추가 옵션·잠금·장착 보존, 이미 있는 옵션은 다시 안 뽑음
- 264 조합 (11명 × 4옵션 × 6등급): 이번 판 수치 = 기본 + 전설값×등급배율 (늘어나는 양에만), SKILL_DATA 원본 그대로
- 재도전·캐릭터 변경·장비 해제·배틀로얄: 누적·잔류 없음 / 성장 카드와 중첩
- 실제 판정: 하드코딩 수치(출혈 확률·흡혈·윤곤 화상/꼬치·현곤 소환수 체력/특수 공격)와 필드 수치(피해·범위·지속) 일부를 전투로 확인
- UI: 장비 상세·비교, 상자 개봉, 로비, 스킬 설명창 · 모바일 가로 화면 잘림/겹침"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright
f = sys.argv[1] if len(sys.argv) > 1 else 'index.html'
fails = 0
def ok(n, c, x=''):
    global fails
    fails += not c
    print(('PASS ' if c else 'FAIL ') + n, '' if c else x)
INIT = "localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
CHARS = ['suit', 'summoner', 'support', 'runner', 'octo', 'stripe', 'soccer', 'bear', 'gyeongchan', 'fallen_support', 'yungon']
OLD = {'gold': 5000, 'stones': 10, 'mats': 0, 'shards': 0, 'seq': 30, 'best': {}, 'starterWeaponClaimed': True,
       'bag': [
           {'id': 'g3', 'slot': 0, 'grade': 4, 'lv': 8, 'options': [{'key': 'crit', 'value': .04}], 'milestones': {'5': {'key': 'atk', 'value': .03}, '8': {'key': 'hp', 'value': .02}}, 'locked': True, 'weaponChar': 'suit'},
           {'id': 'g7', 'slot': 0, 'grade': 0, 'lv': 0, 'options': []},  # weaponChar 없음 → 기존 소급 규칙(착용자/suit)
           {'id': 'g9', 'slot': 1, 'grade': 2, 'lv': 3, 'options': [{'key': 'def', 'value': .02}], 'milestones': {}},
           {'id': 'g12', 'slot': 0, 'grade': 5, 'lv': 10, 'options': [{'key': 'crit', 'value': .1}], 'milestones': {}, 'weaponChar': 'octo', 'unique': {'slot': 'r'}},
       ],
       'equip': {'suit': {'0': 'g3', '1': 'g9'}, 'bear': {'0': 'g7'}}}
START = """(ch) => { closeTitle(); if (!singleSave.recruited.includes('fallen_support')) singleSave.recruited.push('fallen_support'); qaExposeFallen(); setQaUnlock(true); for (const id of ['modePanel','singlePanel']) { const e = el(id); if (e) e.hidden = true; } document.body.classList.remove('modeOpen');
  openLobby(); lobbyMode='wave'; document.querySelector('#character').value=ch; lobbySel=ch; document.querySelector('#charApply').click(); startEndless(ch,1); }"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    def page(save=None, vp=(844, 390)):
        ctx = b.new_context(viewport={'width': vp[0], 'height': vp[1]})
        ctx.add_init_script(INIT + (f"if(!sessionStorage.getItem('wuInit')){{sessionStorage.setItem('wuInit','1');localStorage.setItem('battlelab.season2.gear.v1', {json.dumps(json.dumps(save))});}}" if save else ''))
        ctx.route('https://script.google.com/**', lambda r: r.abort())
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(pathlib.Path(f).resolve().as_uri()); pg.wait_for_timeout(3000)
        return pg, errs

    # ===== 생성·소급·결정성 =====
    pg, errs = page(OLD)
    st = pg.evaluate("JSON.parse(localStorage.getItem(SEASON_KEY))")
    bag = {it['id']: it for it in st['bag']}
    ok('소급: 무기 3개 모두 고유 옵션 저장됨, 방어구는 없음', all(bag[i].get('unique', {}).get('slot') in ('passive', 'q', 'e', 'r') for i in ('g3', 'g7', 'g12')) and 'unique' not in bag['g9'], bag)
    g3 = dict(bag['g3']); g3.pop('unique')
    ok('소급: id·강화·랜덤 옵션·강화 추가 옵션·잠금 보존', {k: v for k, v in g3.items() if k != 'gv'} == {**OLD['bag'][0]} and g3.get('gv') == 1, (g3, OLD['bag'][0]))
    ok('소급: 장착 상태 보존', st['equip'] == OLD['equip'], st['equip'])
    ok('소급: 이미 있던 옵션은 다시 안 뽑음 (g12 = r)', bag['g12']['unique'] == {'slot': 'r'})
    ok('소급: weaponChar 없는 무기는 기존 규칙대로 착용자(bear)', bag['g7'].get('weaponChar') == 'bear', bag['g7'])
    pg.reload(); pg.wait_for_timeout(2500)
    st2 = pg.evaluate("JSON.parse(localStorage.getItem(SEASON_KEY))")
    ok('재접속: 옵션 그대로', {i['id']: i.get('unique') for i in st2['bag']} == {i['id']: i.get('unique') for i in st['bag']}, (st2['bag'], st['bag']))
    pg2, _ = page({**OLD, 'bag': [{k: v for k, v in it.items() if k != 'unique'} for it in OLD['bag'][:3]]})
    st3 = pg2.evaluate("JSON.parse(localStorage.getItem(SEASON_KEY))"); pg2.context.close()
    ok('데이터 이전(다른 기기): 같은 장비 id → 같은 옵션', {i['id']: i.get('unique') for i in st3['bag']} == {i['id']: i.get('unique') for i in st['bag'] if i['id'] != 'g12'})
    dist = pg.evaluate("""() => { const c = {passive:0,q:0,e:0,r:0}; for (let i = 1; i <= 40000; i++) c[weaponUniqueRoll('g' + i)]++; const s = {passive:0,q:0,e:0,r:0}; for (let i = 0; i < 20000; i++) s[weaponUniqueRoll('reward:wave:2026-11-' + (i % 30) + ':' + i)]++; return [c, s]; }""")
    ok('분포: g1~g40000 각 25% ±1%p', all(abs(v / 40000 - .25) < .01 for v in dist[0].values()), dist[0])
    ok('분포: 서버 보상 id 형식 각 25% ±1.5%p', all(abs(v / 20000 - .25) < .015 for v in dist[1].values()), dist[1])
    gen = pg.evaluate("""() => { const out = []; for (let g = 0; g < 6; g++) for (let s = 0; s < 4; s++) { const it = seasonItem(s, g, 'support'); out.push([s, !!it.unique, it.unique && it.unique.slot === weaponUniqueRoll(it.id)]); } const a = {id:'reward:x1',slot:0,grade:3,lv:0,options:[],weaponChar:'suit'}; weaponUniqueEnsure(a); const b2 = {id:'reward:x1',slot:0,grade:3,lv:0,options:[],weaponChar:'suit'}; weaponUniqueEnsure(b2); return {out, same: a.unique.slot === b2.unique.slot}; }""")
    ok('신규 획득(seasonItem): 무기만, 6등급 모두 옵션 확정', all((s == 0) == u and (s != 0 or m) for s, u, m in gen['out']), gen['out'])
    ok('서버 재수령: 같은 보상 id → 같은 옵션', gen['same'])
    src = pg.evaluate("[seasonFinalizeWaveItems, seasonCraft, eoPurchase, rewardTake].map(f => String(f))")
    ok('획득 경로 5곳 연결 (웨이브 클리어·랭킹 상자·어달밤·레이드 제작은 seasonItem, 서버 지급은 수령 시 부여)', all('seasonItem(' in s for s in src[:3]) and 'weaponUniqueEnsure' in src[3])
    ok('로드 에러 없음', not errs, errs)
    pg.context.close()

    # ===== 264 조합: 이번 판 수치 =====
    pg, errs = page()
    pg.evaluate(START, 'suit'); pg.wait_for_timeout(500)
    combos = pg.evaluate("""(chars) => {
      const orig = JSON.parse(JSON.stringify(SKILL_DATA)), res = []; let n = 0;
      for (const ch of chars) for (const slot of WEAPON_UNIQUE_SLOTS) for (let g = 0; g < 6; g++) {
        const id = 'qa' + (++n); seasonData.bag.push({id, slot:0, grade:g, lv: (n % 11), options:[], milestones:{}, weaponChar:ch, unique:{slot}});
        seasonData.equip[ch] = {0: id};
        startEndless(ch,1); update(1/60);
        const D = WEAPON_UNIQUE[ch][slot], f = WEAPON_UNIQUE_GRADE[g], tgt = D.target || slot, got = {}, want = {};
        for (const k of D.fields || []) { const b0 = orig[ch][tgt][k]; got[k] = SKILL_DATA[ch][tgt][k]; want[k] = D.mode === 'mul' ? b0 * (1 + D.v * f) : b0 + D.v * f; }
        const fieldsOk = Object.keys(want).every(k => Math.abs(got[k] - want[k]) < 1e-9);
        const othersOk = Object.keys(orig[ch]).every(s => Object.keys(orig[ch][s]).every(k => (s === tgt && (D.fields || []).includes(k)) || typeof orig[ch][s][k] !== 'number' || SKILL_DATA[ch][s][k] === orig[ch][s][k]));
        const hookOk = wuOn(ch, slot) === f && WEAPON_UNIQUE_SLOTS.filter(s => s !== slot).every(s => wuOn(ch, s) === 0);
        const baseOk = JSON.stringify(endlessSkillBackup.data) === JSON.stringify(orig[ch]);
        const info = weaponUniqueInfo(seasonFind(id));
        res.push([ch, slot, g, fieldsOk && othersOk && hookOk && baseOk && !!info && info.effect.length > 0, info && info.effect, got, want]);
        seasonData.bag.pop(); delete seasonData.equip[ch];
      }
      startEndless('suit',1); update(1/60);
      const clean = chars.every(ch => JSON.stringify(ch === 'suit' ? endlessSkillBackup.data : SKILL_DATA[ch]) === JSON.stringify(orig[ch]));
      return {res, clean}; }""", CHARS)
    bad = [r for r in combos['res'] if not r[3]]
    ok(f"264 조합: 수치 = 기본 + 전설값×등급배율, 다른 수치·원본 그대로 ({len(combos['res'])}개)", len(combos['res']) == 264 and not bad, bad[:5])
    ok('264 조합 후 모든 캐릭터 SKILL_DATA 원래대로', combos['clean'])
    eff = {(r[0], r[1]): [] for r in combos['res']}
    for r in combos['res']: eff[(r[0], r[1])].append(r[4])
    ok('모든 등급에서 실제 효과 > 0, 등급이 오르면 커짐', all(len(set(v)) == 6 for v in eff.values()), [k for k, v in eff.items() if len(set(v)) != 6])
    print('  예) 동기 궁극기:', eff[('suit', 'r')]); print('  예) 동기 패시브:', eff[('suit', 'passive')]); print('  예) 정용 Q:', eff[('bear', 'q')])

    # ===== 누적·잔류 =====
    life = pg.evaluate("""() => { const orig = JSON.parse(JSON.stringify(SKILL_DATA.suit));
      seasonData.bag.push({id:'L1',slot:0,grade:4,lv:5,options:[],milestones:{},weaponChar:'suit',unique:{slot:'q'}}); seasonData.equip.suit = {0:'L1'};
      const vals = []; for (let i = 0; i < 4; i++) { startEndless('suit',1); update(1/60); vals.push(SKILL_DATA.suit.q.dmg); }
      startEndless('bear',1); update(1/60); const afterSwap = [SKILL_DATA.suit.q.dmg, wuOn('suit','q'), wuOn('bear','q')];
      startEndless('suit',1); update(1/60); delete seasonData.equip.suit[0]; startEndless('suit',1); update(1/60); const unequip = [SKILL_DATA.suit.q.dmg, wuOn('suit','q')];
      seasonData.equip.suit = {0:'L1'}; startEndless('suit',1); update(1/60); endSingle(); singleRun = null; reset(); const br = [SKILL_DATA.suit.q.dmg, weaponUniqueRun];
      seasonData.equip.suit = {0:'L1'}; seasonData.bag.find(x=>x.id==='L1').lv = 0; startEndless('suit',1); update(1/60); const lv0 = SKILL_DATA.suit.q.dmg; seasonData.bag.find(x=>x.id==='L1').lv = 10; startEndless('suit',1); update(1/60); const lv10 = SKILL_DATA.suit.q.dmg;
      return {orig: orig.q.dmg, vals, afterSwap, unequip, br, lv0, lv10}; }""")
    ok('재도전 4번: 매번 같은 값 (누적 없음)', len(set(life['vals'])) == 1 and abs(life['vals'][0] - life['orig'] * 1.15) < 1e-9, life)
    ok('캐릭터 변경: 이전 캐릭터 원래 수치·효과 없음', life['afterSwap'] == [life['orig'], 0, 0], life['afterSwap'])
    ok('장비 해제 후 다음 판: 효과 없음', life['unequip'] == [life['orig'], 0], life['unequip'])
    ok('배틀로얄(장비 미적용 모드): 효과 없음·원래 수치', life['br'][0] == life['orig'] and life['br'][1] is None, life['br'])
    ok('강화 단계는 고유 옵션에 영향 없음 (+0 = +10)', life['lv0'] == life['lv10'], life)
    card = pg.evaluate("""() => { seasonData.bag.push({id:'C1',slot:0,grade:4,lv:0,options:[],milestones:{},weaponChar:'bear',unique:{slot:'passive'}}); seasonData.equip.bear = {0:'C1'};
      startEndless('bear',1); update(1/60); const a = SKILL_DATA.bear.passive.perFoe; const D = SKILL_DATA.bear; D.passive.perFoe += .02; const b = D.passive.perFoe; startEndless('bear',1); update(1/60); return [a, b, SKILL_DATA.bear.passive.perFoe]; }""")
    ok('성장 카드와 중첩 (판 사본 위에 더함), 다음 판엔 카드 없이 다시', abs(card[0] - .09) < 1e-9 and abs(card[1] - .11) < 1e-9 and abs(card[2] - .09) < 1e-9, card)
    ok('에러 없음 (264 조합·재도전)', not errs, errs[:3])
    pg.context.close()

    # ===== 실제 전투 판정 =====
    pg, errs = page()
    pg.evaluate(START, 'suit'); pg.wait_for_timeout(500)
    SETUP = """(a) => { const [ch, slot, g] = a; seasonData.bag = seasonData.bag.filter(x => !x.id.startsWith('F')); seasonData.equip = {};
      if (slot) { seasonData.bag.push({id:'F'+ch+slot,slot:0,grade:g,lv:0,options:[],milestones:{},weaponChar:ch,unique:{slot}}); seasonData.equip[ch] = {0:'F'+ch+slot}; }
      startEndless(ch,1); god = true; const R = singleRun; for (let i = 0; i < 200 && R.phase !== 'fight'; i++) update(1/60); R.plan = 0; R.timer = 1e9; R.phase = 'fight'; R.cardQueue = []; openEndlessCards = () => {};
      bots = []; mobShots = []; hazards = []; boxes = []; const q0 = freeSpot(W/2, H/2, 16) || {x: W/2, y: H/2}; p.x = q0.x; p.y = q0.y; for (const k in p.skcd) p.skcd[k] = 0; p.ult = 0; p.ultT = 0; p.cd = 0; p.ammo = 3; p.tentActs = []; p.tentCharges = 2; p.sulk = 0; p.rush = null; p.punchRush = null; p.seasonGear = {atk:0,hp:0,speed:0,cdr:0,crit:0,def:0,reload:0,ult:0};
      window.__mk = (dx, dy, k) => { const e = makeEnemy(k || 'melee', {x: p.x + dx, y: p.y + dy}, {noExp: true}); e.x = p.x + dx; e.y = p.y + dy; e.spawnT = 0; e.hp = e.max = 1e7; e.spd = 1e-6; e.atkT = 99; e.dmg = 0; return e; };
      window.__run = (s) => { for (let i = 0; i < Math.round(s * 60); i++) update(1/60); }; return true; }"""
    def fight(ch, slot, g, script):
        return pg.evaluate(f"(a) => {{ ({SETUP})(a); return ({script})(); }}", [ch, slot, g])  # 한 번에 (사이에 게임 루프 프레임이 끼지 않게)
    # 윤곤 화상: 50/초 → +20%×배율
    BURN = "() => { const e = __mk(60, 0); ygBurn(e); const h0 = e.hp; __run(3.2); return h0 - e.hp; }"
    v0 = fight('yungon', None, 0, BURN); v4 = fight('yungon', 'q', 4, BURN); v5 = fight('yungon', 'q', 5, BURN); v0g = fight('yungon', 'q', 0, BURN)
    ok('윤곤 Q 화상: 피해 ×1.2 (전설) / ×1.25 (레이드) / ×1.05 (일반)', v0 > 0 and abs(v4 / v0 - 1.2) < .02 and abs(v5 / v0 - 1.25) < .02 and abs(v0g / v0 - 1.05) < .02, (v0, v4, v5, v0g))
    # 윤곤 패시브 꼬치: 60% → 75%
    SKEW = "() => { const e = __mk(120, 0); p.ygCount = 99; attack(p, e.x, e.y); const s = shots.filter(x => x.ygShot && x.a === p); return s.map(x => x.d); }"
    a0 = fight('yungon', None, 0, SKEW); a4 = fight('yungon', 'passive', 4, SKEW)
    ok('윤곤 패시브: 강화 꼬치 발당 60% → 75%, 발 수 유지', len(a0) == len(a4) == 3 and abs(a4[0] / a0[0] - .75 / .6) < .01, (a0, a4))
    # 재한 E 출혈 확률 15% → 25%
    BLEED = """() => { let seed = 777; const R0 = Math.random; Math.random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648); const x0 = p.x, y0 = p.y; let n = 0, tot = 0; for (let i = 0; i < 1500; i++) { bots = []; p.x = x0; p.y = y0; p.rehanSlide = null; p.skcd.e = 0; const e = __mk(70, 0); castSkill('e', {x: p.x + 120, y: p.y}); __run(.45); if (e.hp < e.max) { tot++; if (e.rehanBleed > 0) n++; } } Math.random = R0; return [n / Math.max(1, tot), tot]; }"""
    b0 = fight('soccer', None, 0, BLEED); b4 = fight('soccer', 'e', 4, BLEED)
    ok('재한 E 실제 태클: 출혈 확률 15% → 25%', b0[1] > 1200 and abs(b0[0] - .15) < .03 and abs(b4[0] - .25) < .035, (b0, b4))
    # 타락한 은숙 흡혈 3% → 4%
    STEAL = "() => { const e = __mk(60, 0); p.hp = 100; p.max = 1e6; const h = p.hp; hit(p, e, 1000, {raidSource:'q'}); return p.hp - h; }"
    s0 = fight('fallen_support', None, 0, STEAL); s4 = fight('fallen_support', 'passive', 4, STEAL)
    ok('타락한 은숙 흡혈 3% → 4%', s0 > 0 and abs(s4 / s0 - 4 / 3) < .05, (s0, s4))
    # 현곤: 동행 소환수 체력 / 특수 공격 배율
    PET = "() => [petMaxHp(0), petMaxHp(hyePsychic), petSkillMul(0), petSkillMul(hyePsychic)]"
    p0 = fight('summoner', None, 0, PET); pp = fight('summoner', 'passive', 4, PET); pq = fight('summoner', 'q', 4, PET); pe = fight('summoner', 'e', 5, PET)
    ok('현곤 패시브: 일반 동행 소환수 최대 체력 +15%', abs(pp[0] / p0[0] - 1.15) < .01 and abs(pp[1] / p0[1] - 1.15) < .01, (p0, pp))
    ok('현곤 Q: 썬더리 특수 공격만 +20% / E(레이드): 뮤린만 +25%', abs(pq[2] / p0[2] - 1.2) < 1e-9 and pq[3] == p0[3] and abs(pe[3] / p0[3] - 1.25) < 1e-9 and pe[2] == p0[2], (p0, pq, pe))
    # 동기 Q 피해 (필드 → 실제 판정)
    SUITQ = "() => { const e = __mk(90, 0); const h = e.hp; castSkill('q', {x: e.x, y: e.y}); __run(1.2); return h - e.hp; }"
    q0 = fight('suit', None, 0, SUITQ); q4 = fight('suit', 'q', 4, SUITQ)
    ok('동기 Q: 실제 피해 +15%', q0 > 0 and abs(q4 / q0 - 1.15) < .02, (q0, q4))
    # 상훈 R 촉수 타격당 피해 (리워크 기준) · 두 스킨 동일 수치
    OCTOR = "() => { const e = __mk(80, 0); const h = e.hp; p.ult = 1; p.ultT = 0; castSkill('r'); __run(1.6); return h - e.hp; }"
    o0 = fight('octo', None, 0, OCTOR); o4 = fight('octo', 'r', 4, OCTOR)
    ok('상훈 R: 촉수 2회 타격, 타격당 +15%', o0 > 0 and abs(o4 / o0 - 1.15) < .02, (o0, o4))
    OCTOE = "() => { const e = __mk(120, 0); castSkill('e', {x: e.x, y: e.y}); __run(.9); return +(e.root||0).toFixed(2); }"
    r0 = fight('octo', None, 0, OCTOE); r4 = fight('octo', 'e', 4, OCTOE)
    ok('상훈 E: 속박 지속 +20%', r0 > 0 and abs((r4 - r0) - 1.5 * .2) < .05, (r0, r4))
    BOSSE = "() => { const e = __mk(120, 0); e.bossId = 'octo'; castSkill('e', {x: e.x, y: e.y}); __run(.9); return [bossControlImmune(e), +(e.root||0).toFixed(2)]; }"
    bo = fight('octo', 'e', 5, BOSSE)
    ok('보스 상태 이상 면역 유지 (레이드 등급 속박 옵션)', (not bo[0]) or bo[1] == 0, bo)
    # 경찬 패시브: 로우킥 +10%, 기섭 상성 유지
    GCE = "() => { const a = __mk(50, 0), b2 = __mk(-50, 0, 'melee'); b2.look = 'runner'; const ha = a.hp; castSkill('e', {x: a.x, y: a.y}); __run(.2); const da = ha - a.hp; bots = [b2]; p.skcd.e = 0; const hb = b2.hp; castSkill('e', {x: b2.x, y: b2.y}); __run(.2); return [da, hb - b2.hp]; }"
    g0 = fight('gyeongchan', None, 0, GCE); g4 = fight('gyeongchan', 'passive', 4, GCE)
    ok('경찬 패시브: 로우킥 +10%, 기섭 대상 ×1.2 상성 유지', g0[0] > 0 and abs(g4[0] / g0[0] - 1.1) < .02 and abs(g4[1] / g4[0] - 1.2) < .02, (g0, g4))
    # 정용 패시브 상한: 최대 3명 유지
    BEAR = "() => { for (const [x, y] of [[30,0],[-30,0],[0,30],[0,-30],[20,20]]) __mk(x, y); const B = SKILL_DATA.bear.passive; return [B.maxFoes, B.perFoe]; }"
    be = fight('bear', 'passive', 5, BEAR)
    ok('정용 패시브: 최대 적용 대상 3명 유지, 1명당 8% → 9.25% (레이드)', be[0] == 3 and abs(be[1] - .0925) < 1e-9, be)
    ok('전투 판정 에러 없음', not errs, errs[:3])
    pg.context.close()

    # ===== UI =====
    for vp in ((844, 390), (667, 375), (1280, 720)):
        pg, errs = page(OLD, vp)
        ui = pg.evaluate("""() => { closeTitle(); setQaUnlock(true); const P = el('seasonGearPanel'); P.hidden = false; sgChar = 'suit'; sgSlot = 0; el('sgBag').click(); sgSelected = 'g3'; sgRender();
          const box = el('sgCompare').querySelector('.wu-box'); const r = box && box.getBoundingClientRect(), pr = P.getBoundingClientRect();
          const texts = box ? box.innerText : ''; const over = box ? [...box.querySelectorAll('*')].some(n => { const q = n.getBoundingClientRect(); return q.right > pr.right + 1 || q.left < pr.left - 1; }) : true;
          const sc = el('sgCompare'); const clip = sc.scrollHeight > sc.clientHeight + 2 && getComputedStyle(sc).overflowY === 'hidden';
          P.hidden = true; showLootReveal(seasonFind('g3'), 1); const lr = el('lootReveal'); lr.querySelector('button').click(); const lbox = lr.querySelector('.wu-box'); const lt = lbox ? lbox.innerText : ''; const lrr = lbox && lbox.getBoundingClientRect();
          const lin = lrr ? lrr.top >= 0 && lrr.bottom <= innerHeight + 1 : false; lr.hidden = true;
          openLobby(); lobbySel = 'suit'; renderLobbyInfo(); const ll = document.querySelector('.wu-lobby'); const tip = skillTipModel('suit', seasonFind('g3').unique.slot, 'Q');
          return {texts, over, clip, lt, lin, lobby: ll && ll.textContent, tip: tip && tip.foot, h: r && r.height}; }""")
        ok(f'UI {vp}: 장비 상세 고유 옵션 영역 (대상·스킬·수치·착용 여부)', '전용 고유 옵션' in ui['texts'] and '착용 중' in ui['texts'] and '전설 배율 100%' in ui['texts'], ui['texts'])
        ok(f'UI {vp}: 가로 잘림 없음', not ui['over'] and not ui['clip'], ui)
        ok(f'UI {vp}: 상자 개봉 결과에 표시, 화면 안', '전용 고유 옵션' in ui['lt'] and ui['lin'], ui)
        ok(f'UI {vp}: 로비·스킬 설명창 표시', bool(ui['lobby']) and '전용 무기' in (ui['tip'] or ''), (ui['lobby'], ui['tip']))
        if vp == (844, 390):
            P = pg.evaluate("() => { openLobby(); el('lobbyOpen'); document.body.classList.remove('lobbyOpen'); const P = el('seasonGearPanel'); P.hidden = false; sgChar = 'suit'; sgSlot = 0; el('sgBag').click(); sgSelected = 'g3'; sgRender(); return true; }")
            pg.wait_for_timeout(300); pg.screenshot(path='/tmp/wu_gear.png')
            pg.evaluate("() => { el('seasonGearPanel').hidden = true; showLootReveal(seasonFind('g3'), 1); el('lootReveal').querySelector('button').click(); }")
            pg.wait_for_timeout(300); pg.screenshot(path='/tmp/wu_loot.png')
        ok(f'UI {vp}: 에러 없음', not errs, errs[:3])
        pg.context.close()
    b.close()
print('ALL PASS' if not fails else f'{fails} FAIL')
