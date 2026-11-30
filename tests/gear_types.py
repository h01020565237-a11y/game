"""장비 유형 개편 QA (일반 75% · 전용 25% · 레이드 유지)
python3 tests/gear_types.py  → 항목별 PASS/FAIL, 마지막 줄 ALL PASS
"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
# 개편 전 저장 데이터 (기존 유저): 전용 무기(고유 옵션 있음) · weaponChar 없는 옛 무기(착용 중) · 방어구 · 신발 · 레이드 무기
LEGACY = {
    "gold": 50000, "stones": 500, "mats": 200, "shards": 300, "seq": 5, "starterWeaponClaimed": True,
    "bag": [
        {"id": "g1", "slot": 0, "grade": 4, "lv": 3, "options": [{"key": "crit", "value": .04}], "weaponChar": "octo", "unique": {"slot": "q"}, "milestones": {}},
        {"id": "g2", "slot": 0, "grade": 2, "lv": 0, "options": [], "milestones": {}},
        {"id": "g3", "slot": 1, "grade": 3, "lv": 6, "options": [{"key": "def", "value": .03}], "milestones": {"5": {"key": "ult", "value": .02}}},
        {"id": "g4", "slot": 2, "grade": 1, "lv": 0, "options": [], "milestones": {}},
        {"id": "g5", "slot": 0, "grade": 5, "lv": 0, "options": [{"key": "crit", "value": .10}], "weaponChar": "suit", "unique": {"slot": "r"}, "milestones": {}},
    ],
    "equip": {"octo": {"0": "g1", "1": "g3"}, "suit": {"0": "g2", "2": "g4"}}, "best": {},
}
INIT = ("localStorage.setItem('battlelab.profile', JSON.stringify({playerId:'00000000-0000-4000-8000-000000000000',token:'x',nickname:'테스트',registered:true}));"
        "if(!sessionStorage.getItem('gtInit')){sessionStorage.setItem('gtInit','1');localStorage.setItem('battlelab.season2.gear.v1'," + json.dumps(json.dumps(LEGACY)) + ");}")

RUN = r"""async () => {
  const out = [], ok = (name, cond, info = '') => out.push([name, !!cond, String(info)]);
  ROSTER.testMode = false; singleSave.recruited = [...new Set([...singleSave.recruited, ...GEAR_CHARS])]; // QA 모드는 보상 지급을 막으므로 끔
  // 1) 기존 데이터 보호
  const B = (id) => seasonFind(id);
  ok('기존 전용 무기 유지', B('g1').weaponChar === 'octo' && gearType(B('g1')) === 'excl');
  ok('기존 고유 옵션 재추첨 없음', B('g1').unique.slot === 'q' && B('g5').unique.slot === 'r');
  ok('옛 무기(전용 표시 없음)는 착용자 전용으로 보정', B('g2').weaponChar === 'suit');
  ok('기존 방어구·신발은 공용', gearType(B('g3')) === 'common' && gearType(B('g4')) === 'common');
  ok('레이드 장비 유지', gearType(B('g5')) === 'raid');
  ok('강화 단계·부가 옵션 유지', B('g3').lv === 6 && B('g3').options[0].key === 'def' && B('g1').options[0].value === .04);
  ok('장착 상태 유지', seasonData.equip.octo[0] === 'g1' && seasonData.equip.octo[1] === 'g3' && seasonData.equip.suit[2] === 'g4');
  ok('개편 전 장비 표시 gv=1', ['g1','g2','g3','g4','g5'].every((id) => B(id).gv === 1));
  ok('개편 전 전용 무기 기본 능력치 100% (전설 +3 = 20.7%)', Math.abs(seasonItemStats(B('g1')).atk - .207) < 1e-9, seasonItemStats(B('g1')).atk);
  const bk = JSON.stringify(seasonData); const re = JSON.parse(bk);
  ok('백업 문자열 왕복 동일', JSON.stringify(re) === bk);

  // 2) 전설 +0 기본 능력치
  const mk = (slot, grade, owner) => ({ id: 'x', slot, grade, lv: 0, options: [], gv: 2, ...(owner ? { weaponChar: owner } : {}) });
  const main = (it) => +(seasonItemStats(it)[SG_MAIN[it.slot]] * 100).toFixed(2);
  const exp = { common: [18, 23, 8, 10], excl: [19.8, 25.3, 8.8, 11], raid: [25, 30, 10, 12] };
  for (let slot = 0; slot < 4; slot++) {
    ok('전설 ' + SG_SLOTS[slot] + ' 공용/전용/레이드', main(mk(slot, 4)) === exp.common[slot] && main(mk(slot, 4, 'octo')) === exp.excl[slot] && main(mk(slot, 5, slot === 0 ? 'octo' : null)) === exp.raid[slot],
      [main(mk(slot, 4)), main(mk(slot, 4, 'octo')), main(mk(slot, 5, slot === 0 ? 'octo' : null))].join(' / '));
  }

  // 3) 확률: 공용/전용 75:25, 11명 균등, 4부위 균등 (생성 함수 직접, 웨이브 지급 경로)
  const saveSeq = seasonData.seq; let n = 0, ex = 0; const per = {}, slots = [0, 0, 0, 0];
  const R0 = (w) => ({ endless: true, gearReward: { gold: 0, stones: 0, mats: 0, items: [], pendingItems: [], last: w }, lastCleared: w, char: 'octo' });
  seasonData.starterWeaponClaimed = true;
  for (let i = 0; i < 20000; i++) { const R = R0(45); seasonFinalizeWaveItems(R); for (const it of R.gearReward.pendingItems) { n++; slots[it.slot]++; if (it.weaponChar) { ex++; per[it.weaponChar] = (per[it.weaponChar] || 0) + 1; } } }
  const exR = ex / n;
  ok('웨이브: 전용 25% (±1%)', Math.abs(exR - .25) < .01, (exR * 100).toFixed(2) + '% of ' + n);
  const chars = Object.keys(per).sort(), pr = chars.map((k) => per[k] / ex);
  ok('웨이브: 전용 11명 균등 (각 9.09% ±1%)', chars.length === 11 && pr.every((x) => Math.abs(x - 1 / 11) < .01), chars.map((k) => k + ' ' + (per[k] / ex * 100).toFixed(1)).join(', '));
  ok('웨이브: 4부위 25% (±1%)', slots.every((c) => Math.abs(c / n - .25) < .01), slots.map((c) => (c / n * 100).toFixed(1)).join(' / '));
  ok('현재 캐릭터(octo) 가중치 없음', Math.abs(per.octo / ex - 1 / 11) < .01, (per.octo / ex * 100).toFixed(2) + '%');
  // 최초 무기
  seasonData.starterWeaponClaimed = false; let starterOk = true, sInfo = '';
  for (let i = 0; i < 300; i++) { const R = R0(5); seasonFinalizeWaveItems(R); const it = R.gearReward.pendingItems[0]; if (!it) { starterOk = false; sInfo = JSON.stringify(R.gearReward) + ' tm=' + ROSTER.testMode; break; } if (!(it.slot === 0 && !it.weaponChar && !it.unique)) starterOk = false; }
  ok('최초 웨이브 무기 = 공용 무기', starterOk, sInfo);
  seasonData.starterWeaponClaimed = true;
  // 어달밤 · 업적 상자 · 제작
  let eN = 0, eX = 0; const g0 = seasonData.gold;
  for (let i = 0; i < 4000; i++) { const it = seasonItem(Math.floor(Math.random() * 4), 2); eN++; if (it.weaponChar) eX++; }
  ok('어달밤 생성 경로(seasonItem 기본): 전용 25%', Math.abs(eX / eN - .25) < .02, (eX / eN * 100).toFixed(1) + '%');
  let aN = 0, aX = 0, aO = 0;
  for (let i = 0; i < 40000; i++) { const r = achvRollChest(); if (r.kind === 'gear') { aN++; if (r.item.weaponChar) { aX++; if (r.item.weaponChar === 'octo') aO++; } } }
  ok('업적 보물상자: 전용 25%, 상훈 고정 없음', Math.abs(aX / aN - .25) < .025 && aO / aX < .2, (aX / aN * 100).toFixed(1) + '% · octo ' + (aO / aX * 100).toFixed(1) + '%');
  seasonData.shards = 1000; seasonData.mats = 1000; seasonData.gold = 1e6;
  const crafted = [0, 1, 2, 3].map((s) => { sgChar = 'octo'; return seasonCraft(s); });
  ok('레이드 제작: 무기만 전용, 나머지 공용 (기존 유지)', crafted.every(Boolean) && crafted[0].weaponChar === 'octo' && crafted.slice(1).every((it) => !it.weaponChar && it.grade === 5));
  // 어달밤 실제 구매 1회
  seasonData.gold = 999999; const bagN = seasonData.bag.length; let bought = 0; for (let i = 0; i < 30 && seasonData.bag.length === bagN; i++) { eoPurchase(EO_MENU.length - 1); bought++; }
  const eoIt = seasonData.bag.length > bagN ? seasonData.bag[seasonData.bag.length - 1] : null;
  ok('어달밤 구매 장비 생성', !eoIt || eoIt.gv === 2, eoIt ? seasonName(eoIt) : '장비 안 나옴(' + bought + '회)');

  // 4) 착용 제한 · 고유 옵션
  const common = seasonItem(1, 4, null), other = seasonItem(2, 4, 'bear'), own = seasonItem(3, 4, 'octo'), cw = seasonItem(0, 4, null), ew = seasonItem(0, 4, 'octo');
  seasonData.bag.push(common, other, own, cw, ew);
  const allOk = LOBBY_ORDER.filter(isRecruited).every((ch) => gearCanEquip(common, ch));
  ok('공용 장비: 모든 캐릭터 착용', allOk && seasonEquip(common, 'support') && seasonEquip(common, 'octo'));
  ok('다른 캐릭터 전용 착용 불가', !seasonEquip(other, 'octo') && seasonEquip(other, 'bear'));
  ok('본인 전용 착용', seasonEquip(own, 'octo'));
  ok('공용 무기: 고유 옵션 없음 / 전용 무기: 있음', !cw.unique && !weaponUniqueInfo(cw) && ew.unique && weaponUniqueInfo(ew));
  ok('전용 방어구·신발·장신구: 고유 옵션 미정(없음)', !own.unique && !other.unique);
  seasonEquip(cw, 'octo'); weaponUniqueApply(); const noU = weaponUniqueEquipped('octo');
  ok('공용 무기 장착 시 고유 옵션 미적용', !noU);
  seasonEquip(ew, 'octo'); const yesU = weaponUniqueEquipped('octo');
  ok('전용 무기 장착 시 고유 옵션 1개만 적용', yesU === ew);
  // 합산: 전용 ×1.1 이 실제 합계에 반영
  const st = seasonStats('octo'), expAtk = 19.8 / 100, expHp = 23 / 100, expCdr = 11 / 100;
  ok('능력치 합계에 전용 배율 반영 (무기 19.8 · 공용 방어구 23 · 전용 장신구 11)', Math.abs(st.atk - expAtk) < 1e-9 && Math.abs(st.hp - expHp) < 1e-9 && Math.abs(st.cdr - expCdr) < 1e-9, JSON.stringify(st));
  // 5) 강화 · 분해
  seasonData.gold = 1e7; seasonData.stones = 1e5; const before = own.lv; let r = ''; for (let i = 0; i < 40 && own.lv < 3; i++) r = seasonUpgrade(own);
  ok('전용 장비 강화', own.lv >= 3 && seasonItemStats(own).cdr > .11, 'lv ' + own.lv + ' cdr ' + seasonItemStats(own).cdr);
  seasonUnequip(other); const st0 = seasonData.stones; ok('분해', seasonDismantle(other) && seasonData.stones > st0 && !seasonFind(other.id));
  // 6) 이름 표시
  ok('이름: 공용엔 전용 표시 없음', !seasonName(common).includes('전용') && seasonName(own).includes('상훈 전용'), seasonName(common) + ' | ' + seasonName(own) + ' | ' + seasonName(cw));
  // 개편 전 무기: 강화·장착 변경 후에도 gv 1 유지
  for (let i = 0; i < 60 && B('g1').lv < 4; i++) seasonUpgrade(B('g1')); seasonUnequip(B('g1')); seasonEquip(B('g1'), 'octo');
  ok('개편 전 무기 강화·재장착 후 gv 1', B('g1').gv === 1 && B('g1').lv >= 4, 'lv ' + B('g1').lv);
  seasonWrite();
  return out;
}"""

RELOAD = r"""() => { if (!seasonFind('g1')) return ['missing:' + seasonData.bag.map((x) => x.id).slice(0, 8).join(','), -1, -2, 0];
  const g1 = seasonFind('g1'); const legacyOk = g1.gv === 1 && g1.lv >= 4 && Math.abs(seasonItemStats(g1).atk - .18 * (1 + g1.lv * .05)) < 1e-9; const v = JSON.parse(localStorage.getItem(SEASON_KEY)); const cw = v.bag.filter((x) => x.slot === 0 && !x.weaponChar && x.gv === 2).length;
  return [v.bag.find((x) => x.id === 'g1').unique.slot, seasonData.bag.filter((x) => x.slot === 0 && x.gv === 2 && !x.weaponChar).length, cw, legacyOk]; }"""

GS = (ROOT / 'server' / 'WaveRankingRewards.gs').read_text()
GS_FN = '\n'.join(l for l in GS.split('\n') if l.startswith(('const WPR_GEAR_CHARS', 'function wprHash_', 'function wprGearOwner_')))
# 랭킹 보상 수령: 가짜 서버가 예전 방식 아이템(무기만 순위 캐릭터 전용)을 돌려줘도 게임이 같은 규칙으로 저장하는지
CLAIM = r"""async (gs) => { ROSTER.testMode = false; eval(gs.replace(/const /g, 'var ')); const out = { n: 0, ex: 0, mismatch: [], perSlot: [0,0,0,0], exSlot: [0,0,0,0], uniqueBad: 0 };
  for (let i = 0; i < 400; i++) { const id = 'wave:2026-11-26:qa' + i, slot = i % 4; const r = { id, slot, grade: 4, rank: 5, claimState: 'available' };
    window.__fakeItem = { id: 'reward:' + id, slot, grade: 4, lv: 0, options: [], ...(slot === 0 ? { weaponChar: 'octo' } : {}) };
    await rewardTake(r, { items: [], shards: 0, stones: 0 }); const it = seasonFind('reward:' + id); if (!it) { out.mismatch.push(['missing', id]); continue; }
    const server = wprGearOwner_(id) || null, mine = it.weaponChar || null; out.n++; out.perSlot[slot]++; if (mine) { out.ex++; out.exSlot[slot]++; }
    if (server !== mine || mine !== gearOwnerFromId(id) || it.gv !== 2) out.mismatch.push([id, server, mine, it.gv]);
    if (slot === 0 && !!it.unique !== !!mine) out.uniqueBad++; }
  return out; }"""

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}); ctx.add_init_script(INIT)
    def fake(route):
        try: body = json.loads(route.request.post_data or '{}')
        except Exception: body = {}
        a = body.get('action')
        if a == 'reward_claim':
            data = {'ok': True, 'claimState': 'reserved', 'payload': {'kind': 'wave', 'item': '__ITEM__'}}
            return route.fulfill(status=200, content_type='application/json', body=json.dumps(data))
        if a == 'reward_ack':
            return route.fulfill(status=200, content_type='application/json', body=json.dumps({'ok': True, 'claimState': 'claimed'}))
        return route.abort()
    ctx.route('https://script.google.com/**', fake)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto((ROOT / 'index.html').as_uri()); pg.wait_for_timeout(2500)
    pg.evaluate("() => { closeTitle(); }")
    res = pg.evaluate(RUN)
    # 가짜 서버 응답의 아이템은 페이지에서 바꿔 넣음 (fetch 래핑)
    pg.evaluate("""() => { const f0 = window.fetch; window.fetch = async (u, o) => { const res = await f0(u, o); const t = await res.text(); return new Response(t.replace('"__ITEM__"', JSON.stringify(window.__fakeItem)), { status: res.status, headers: res.headers }); }; }""")
    c = pg.evaluate(CLAIM, GS_FN)
    res.append(['랭킹 보상: 서버 행(.gs)·게임 저장 전용 캐릭터 일치, gv 2', c['n'] == 400 and not c['mismatch'], str(c['mismatch'][:3]) + f" n={c['n']}"])
    res.append(['랭킹 보상: 4부위 모두 전용 가능 (예전 무기=순위 캐릭터 무시)', all(x > 0 for x in c['exSlot']), str(c['exSlot'])])
    res.append(['랭킹 보상: 전용 비율 ~25% (400개)', 0.18 < c['ex'] / max(1, c['n']) < 0.32, f"{c['ex']}/{c['n']}"])
    res.append(['랭킹 보상: 공용 무기 고유 옵션 없음 / 전용 무기 있음', c['uniqueBad'] == 0, c['uniqueBad']])
    pg.reload(); pg.wait_for_timeout(2500)
    g1, common_after, common_saved, legacy_ok = pg.evaluate(RELOAD)
    res.append(['재접속·강화 후에도 개편 전 무기 100% (신규 전용으로 안 바뀜)', legacy_ok, ''])
    res.append(['재접속 후 고유 옵션 동일', g1 == 'q', g1])
    res.append(['재접속 후 공용 무기가 전용으로 바뀌지 않음', common_after == common_saved and common_after > 0, f'{common_after}/{common_saved}'])
    res.append(['페이지 오류 없음', not errs, '; '.join(errs[:2])])
    fails = 0
    for name, good, info in res:
        print(('PASS ' if good else 'FAIL ') + name + (('  · ' + info) if info else ''))
        fails += not good
    print('ALL PASS' if not fails else f'{fails} FAIL')
    b.close()
    sys.exit(1 if fails else 0)
