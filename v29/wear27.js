// wear27.js — 방어구·신발·장신구 (비무기 장비) 데이터·저장·능력치·전투 연결.
// 자료: Juyeop_Renewal_Claude_All_v2.zip 02_Gear/balance.json (초기안 draft-1, data/gear_balance_draft1.json 사본).
// 규칙 (사용자 결정 2026-12-13):
//  - 무기만 캐릭터에 귀속. 비무기 30종은 모든 캐릭터가 착용 가능.
//  - 희귀 이상은 획득 시 CFG.exclusiveChance 확률로 '전용' → 13명 전체 중 무작위 1명에게 귀속.
//  - 전용은 같은 등급 공용보다 주능력치·효과 모두 CFG.exclusiveMul 배.
//  - 무기와 동일한 강화 확률 및 하락 규칙, 주능력치에만 반영 (초기안 5장).
// 저장: menu21.js 의 save26.wear (골드·제련 조각은 무기와 공유). 외형은 바꾸지 않는다.
(() => {
  'use strict';
  // ── 설정값 (밸런스 미확정: 여기만 고치면 됨) ──────────────────────────
  const CFG = {
    exclusiveChance: 0.30,   // 희귀 이상 획득 시 전용 확률
    exclusiveFrom: 2,        // 이 등급(희귀)부터 전용 추첨
    exclusiveMul: 1.25,      // 전용 배율 (주능력치·효과)
    step: 0.05,              // 강화 1단계당 주능력치 +5%
    maxLv: 10,
    gold: [100, 180, 300, 450, 650, 900, 1250, 1700, 2300, 3100],
    stones: [1, 2, 3, 5, 7, 10, 14, 19, 25, 32],
    lowHp: 0.40,             // 가죽 재킷 조건
    cdrCap: 20,              // 쿨감 상한, 초과분은 스킬 피해로 전환
    // 웨이브 판 종료 정산 (사용자 결정 2026-12-13): 클리어한 웨이브만 센다, 한 판에 한 번.
    // 재료 = 기존 처치 드롭(고급·희귀·영웅 제작 재료)을 저장 + 클리어 보너스 조금 더.
    clearMats: { every: { 고급: 1 }, every5: { 희귀: 1 }, every10: { 영웅: 1 } },
    // 완제품은 낮은 확률. [이상 클리어, 굴림 수, [일반, 고급, 희귀, 영웅] 가중치]. 전설·레이드는 레이드 보상 몫.
    dropChance: 0.20,        // 굴림 1회당 장비가 나올 확률
    dropTable: [[30, 3, [0, 20, 50, 30]], [20, 2, [0, 40, 45, 15]], [10, 2, [40, 40, 20, 0]], [1, 1, [70, 30, 0, 0]]],
  };
  // 공방 제작 (초안 4장 레시피). 품목·등급을 골라 +0 확정 제작, 보관함으로 (자동 착용 없음).
  // 전설·레이드는 레이드 보상 전용이라 제작 목록에서 뺀다.
  // 제작은 추첨 없음 (사용자 결정 2026-12-13): 희귀 이상은 공용/전용을 직접 고르고, 전용은 지금 고른 캐릭터에 귀속, 골드·재료 ×1.5.
  CFG.recipes = [{ gold: 300 }, { gold: 800, 고급: 6 }, { gold: 2000, 희귀: 8 }, { gold: 4500, 영웅: 10 }, {gold:0,parts:30}, {gold:0,parts:50}];
  CFG.craftExclusiveCostMul = 1.5;
  // 전설·레이드는 무조건 추첨제 (사용자 결정 2026-12-13): 제작·선택 불가, 획득(grant) 때만 공용/전용 추첨.
  // 레이드 보상을 붙일 때도 grant() 를 거치게 할 것 — owner 를 직접 넣는 경로를 만들지 않는다.
  // 레이드 보물상자 (사용자 결정 2026-12-13):
  //  - 한 판 끝날 때 준 피해 ≥ raidMinDamage 면 기본 상자 (하루 raidDailyLimit 판까지, QA 는 제한 없음)
  //  - 소탕(보스 처치) 성공 시 참여자 전원 기본 상자
  //  - 순위 1~3위 상위 상자, 4~100위 기본 상자 (서버 없음 → QA 지급 창에서 시험)
  //  - 재료·골드 확정, equip 확률로 장비 → 전설:레이드 = 9:1 → 다시 공용/전용 추첨(grant)
  // 상자 내용물은 [최소, 최대] 범위에서 무작위. 수량은 사용자 미확정 임시값.
  // 규칙 (사용자 2026-12-13): 최소값이 4위(기본) < 3위 < 2위 < 1위 — 아래 checkBoxOrder() 가 어기면 콘솔 경고.
  CFG.raidMinDamage = 10000; CFG.raidDailyLimit = 3; CFG.raidQaNoLimit = true; CFG.raidLegendShare = 0.9;
  CFG.raidBoxOrder = ['basic', 'rank3', 'rank2', 'rank1'];   // 낮은 순위 → 높은 순위
  CFG.raidBoxes = {
    basic: { name: '보물상자', gold: [400, 600], stones: [2, 4], mats: { 희귀: [1, 3], 영웅: [0, 1] }, equip: 0.05 },
    rank3: { name: '3위 보물상자', gold: [800, 1200], stones: [5, 7], mats: { 희귀: [3, 4], 영웅: [1, 2] }, equip: 0.10 },
    rank2: { name: '2위 보물상자', gold: [1100, 1600], stones: [6, 9], mats: { 희귀: [4, 5], 영웅: [2, 3] }, equip: 0.10 },
    rank1: { name: '1위 보물상자', gold: [1500, 2200], stones: [8, 12], mats: { 희귀: [5, 7], 영웅: [3, 4] }, equip: 0.10 },
  };
  (function checkBoxOrder() {
    const o = CFG.raidBoxOrder.map(k => CFG.raidBoxes[k]), keys = ['gold', 'stones', ...Object.keys(o[0].mats)];
    const min = (b, k) => (k in b ? b[k] : b.mats[k])[0];
    for (let i = 1; i < o.length; i++) for (const k of keys) if (!(min(o[i], k) > min(o[i - 1], k)))
      console.warn(`[wear27] 레이드 상자 최소값 순서 위반: ${o[i].name} ${k} ${min(o[i], k)} ≤ ${o[i - 1].name} ${min(o[i - 1], k)}`);
  })();
  const MATS = ['고급', '희귀', '영웅'];
  const GRADES = ['일반', '고급', '희귀', '영웅', '전설', '레이드'];
  const SLOTS = ['armor', 'shoes', 'accessory'];
  const SLOT_NAMES = { weapon: '무기', armor: '방어구', shoes: '신발', accessory: '장신구' };
  const MAIN = { armor: 'hp', shoes: 'move', accessory: 'cdr' };
  // 등급별 주능력치 % [체력, 이동, 쿨감] (+0 기준) / 효과 배율
  const MAIN_PCT = [[5, 2, 2], [10, 3, 4], [15, 4, 6], [20, 6, 8], [23, 8, 10], [30, 10, 12]];
  const EFFECT_MUL = [0.35, 0.5, 0.65, 0.8, 1, 1.1];
  const CAPS = { defense: 15, dodge: 10, move: 25, cdr: 20, crit: 25, critDmg: 100, ult: 25, direct: 18, heal: 25, dashLen: 15, dashCD: 10, stun: 30, slow: 35, shield: 10 };
  // 치명타 (사용자 결정 2026-12-13): 확률·피해를 능력치로 두고, 장비 말고도 강화석 등 다른 출처가 addStatSource 로 더할 수 있게 한다.
  // 기본 확률 0%, 기본 치명타 피해 150% (= 1.5배). critDmg 는 150% 위에 더해지는 %p.
  CFG.critBaseChance = 0; CFG.critBaseDamage = 150;
  // 분해 (사용자 결정 2026-12-13): 등급별 재료, 전용 ×1.5 (올림), 강화에 쓴 제련 조각 50% 환급 (내림). 착용 중이면 불가.
  CFG.dismantle = [{ gold: 50 }, { 고급: 2 }, { 희귀: 2 }, { 영웅: 2 }, { 영웅: 6 }, { 영웅: 10 }];
  CFG.dismantleExclusiveMul = 1.5; CFG.dismantleStoneRefund = 0.5;
  const LABEL = {
    hp: '최대 체력', move: '이동속도', cdr: '스킬 쿨타임 감소', def: '받는 피해 감소', lowHpDef: '체력 40% 이하 받는 피해 감소',
    rangedDef: '투사체 피해 감소', skill: '스킬 피해', basic: '기본 공격 피해', melee: '근접 기본 공격 피해', elite: '정예·보스 대상 피해',
    mob: '일반 적 대상 피해', dodge: '회피율', heal: '받는 회복량', dashLen: '대시 거리', dashCD: '대시 재사용 감소', stun: '기절 시간 감소',
    slow: '둔화 완화', crit: '치명타 확률', critDmg: '치명타 피해', ult: '궁극기 충전', shield: '시작 보호막',
  };
  // 지금 전투에 해당 시스템이 없어 수치만 표시하는 효과 (2026-12-13: 모두 연결됨)
  const UNSUPPORTED = new Set();
  // id, 이름, 부위, 효과, 공용 전설 기준값(%)
  const ITEMS = [
    ['armor_01', '주엽공고 교복', 'def', 3], ['armor_02', '검은 정장', 'skill', 5], ['armor_03', '버건디 후드티', 'dodge', 4],
    ['armor_04', '가죽 재킷', 'lowHpDef', 6], ['armor_05', '야구 점퍼', 'basic', 6], ['armor_06', '보호 조끼', 'rangedDef', 6],
    ['armor_07', '검은띠 도복', 'melee', 7], ['armor_08', '공업 실습복', 'elite', 5], ['armor_09', '급식실 앞치마', 'heal', 10],
    ['armor_10', '체육복', 'move', 3],
    ['shoes_01', '러닝화', 'move', 3], ['shoes_02', '정장 구두', 'skill', 4], ['shoes_03', '축구화', 'dashLen', 12],
    ['shoes_04', '군화', 'stun', 25], ['shoes_05', '삼선 슬리퍼', 'dodge', 3], ['shoes_06', '농구화', 'dashCD', 8],
    ['shoes_07', '안전화', 'def', 3], ['shoes_08', '캔버스화', 'basic', 4], ['shoes_09', '노란 장화', 'slow', 30],
    ['shoes_10', '학교 실내화', 'heal', 8],
    ['accessory_01', '톱니바퀴 목걸이', 'basic', 6], ['accessory_02', '루비 반지', 'crit', 5], ['accessory_03', '물방울 귀걸이', 'heal', 12],
    ['accessory_04', '손목시계', 'ult', 10], ['accessory_05', '가죽 팔찌', 'def', 3], ['accessory_06', '복주머니', 'shield', 8],
    ['accessory_07', '교표 배지', 'elite', 6], ['accessory_08', '학생증', 'mob', 8], ['accessory_09', '졸업 반지', 'skill', 6],
    ['accessory_10', '클로버 목걸이', 'dodge', 4],
  ].map(([id, name, effect, base]) => ({ id, name, effect, base, slot: id.split('_')[0], icon: `assets/gear/${id}.png` }));
  const BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i]));

  // ── 저장 ────────────────────────────────────────────────────────────
  let getSave = null, persistSave = () => { }, version = 0;
  const actors = () => Object.keys(window.QAActor?.names || {}).filter(k => k !== 'jichan');
  // 저장 칸이 사라져도(초기화·외부 수정) 전투가 멈추지 않게 다시 만든다.
  const W = () => { const s = getSave(); if (!s.wear) attach(getSave, persistSave); return s.wear; };
  const validInst = i => i && typeof i.id === 'string' && BY_ID[i.item] && Number.isInteger(i.grade) && i.grade >= 0 && i.grade < GRADES.length
    && Number.isInteger(i.lv) && i.lv >= 0 && i.lv <= CFG.maxLv && (i.owner == null || typeof i.owner === 'string');
  // Freeze the guaranteed-upgrade prices independently of future balance changes.
  function refundWear31(s) {
    const api = window.Save26;
    if (!api || api.transferQA || s.wearRefund31) return;
    const result = api.tx(() => {
      const gold = [100,180,300,450,650,900,1250,1700,2300,3100];
      const stones = [1,2,3,5,7,10,14,19,25,32];
      const receipt = { gold: 0, shards: 0, levels: {} };
      const ids = new Set();
      for (const i of s.wear.bag) {
        if (!validInst(i) || ids.has(i.id) || i.lv > gold.length) throw Error('invalid wear');
        ids.add(i.id);
        if (!i.lv) continue;
        receipt.levels[i.id] = i.lv;
        for (let j = 0; j < i.lv; j++) {
          receipt.gold += gold[j];
          receipt.shards += stones[j];
        }
        i.lv = 0;
      }
      s.gold += receipt.gold;
      s.shards += receipt.shards;
      s.wearRefund31 = receipt;
      return receipt;
    });
    if (!result.ok) {
      setTimeout(() => alert('강화 초기화와 환급을 저장하지 못했습니다. 다른 게임 탭을 닫고 다시 접속해 주세요.'), 0);
    } else if (result.value.gold) {
      const r = result.value;
      setTimeout(() => alert('방어구·장신구·신발 ' + Object.keys(r.levels).length + '개 강화 초기화 완료 (+0)\n골드 +' + r.gold.toLocaleString() + ' · 제련 조각 +' + r.shards.toLocaleString() + '\n이제 무기와 같은 강화 확률이 적용됩니다.'), 0);
    }
  }
  function attach(getter, persist) {
    getSave = getter; persistSave = persist || persistSave;
    const s = getSave(); let w = s.wear;
    if (!w || !Array.isArray(w.bag) || typeof w.equip !== 'object' || !Number.isInteger(w.seq)) {
      // 첫 지급: 30종 일반 +0 각 1개 (무기 QA 지급과 같은 방식)
      w = { v: 1, seq: 0, bag: [], equip: {} };
      if(window.Save26?.transferQA!==false) for (const it of ITEMS) w.bag.push({ id: 'w' + (++w.seq), item: it.id, grade: 0, lv: 0, owner: null });
      s.wear = w; persistSave();
    }
    refundWear31(s);
    w = s.wear; // tx rollback replaces nested objects
    w.bag = w.bag.filter(validInst);
    const m = w.mats && typeof w.mats === 'object' ? w.mats : {}; w.mats = Object.fromEntries(MATS.map(k => [k, Number.isInteger(m[k]) && m[k] > 0 ? m[k] : 0]));
    for (const a of Object.keys(w.equip)) for (const sl of SLOTS) {
      const it = w.bag.find(i => i.id === w.equip[a]?.[sl]);
      if (w.equip[a]?.[sl] && (!it || BY_ID[it.item].slot !== sl || (it.owner && it.owner !== a))) delete w.equip[a][sl];
    }
    version++;
  }
  const save = () => { version++; return persistSave(); };
  const bag = () => getSave() ? W().bag : [];
  const inst = id => bag().find(i => i.id === id) || null;
  const def = i => i && BY_ID[i.item];
  const wearer = id => { const e = W().equip; return Object.keys(e).find(a => SLOTS.some(s => e[a][s] === id)) || null; };
  const equipped = actor => { const e = W().equip[actor] || {}; const r = {}; for (const s of SLOTS) r[s] = inst(e[s]); return r; };
  const canWear = (actor, i) => !!i && (!i.owner || i.owner === actor);

  function equip(actor, id) {
    const i = inst(id); if (!i) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    if (!canWear(actor, i)) return { ok: false, msg: `${actorName(i.owner)} 전용 장비입니다.` };
    const other = wearer(id); if (other && other !== actor) return { ok: false, msg: `${actorName(other)}이(가) 착용 중입니다.` };
    const e = W().equip; (e[actor] = e[actor] || {})[def(i).slot] = id; save(); return { ok: true };
  }
  function unequip(actor, slot) { const e = W().equip[actor]; if (e && e[slot]) { delete e[slot]; save(); } return { ok: true }; }

  // ── 수치 ────────────────────────────────────────────────────────────
  const exMul = i => (i.owner ? CFG.exclusiveMul : 1);
  const mainPct = (i, lv = i.lv) => MAIN_PCT[i.grade][SLOTS.indexOf(def(i).slot)] * (1 + CFG.step * lv) * exMul(i);
  const effectPct = i => def(i).base * EFFECT_MUL[i.grade] * exMul(i);
  // 착용 세트 → 합산·상한 적용
  // 장비 밖 능력치 출처 (예: 나중의 강화석·각인). fn(actor) → { crit: 3, critDmg: 10, ... } (% 단위, LABEL 키)
  const statSources = [];
  function addStatSource(fn) { if (typeof fn === 'function') { statSources.push(fn); version++; } }
  function calc(list, actor) {
    const raw = {}; for (const k in LABEL) raw[k] = 0;
    for (const i of list) if (i) { raw[MAIN[def(i).slot]] += mainPct(i); raw[def(i).effect] += effectPct(i); }
    for (const fn of statSources) { let r = null; try { r = fn(actor); } catch (_) { } if (r) for (const k in r) if (k in raw && Number.isFinite(r[k])) raw[k] += r[k]; }
    const weaponStats = window.weaponStatsSource36?.(actor)||{};
    for(const k in weaponStats) if(k in raw && Number.isFinite(weaponStats[k])) raw[k] += weaponStats[k];
    const cap = (k, c) => Math.min(raw[k], c);
    const out = {
      raw,
      hp: raw.hp, move: cap('move', CAPS.move), cdr: cap('cdr', CFG.cdrCap), skillOverflow: Math.max(0, raw.cdr - CFG.cdrCap),
      dodge: cap('dodge', CAPS.dodge), heal: cap('heal', CAPS.heal), dashLen: cap('dashLen', CAPS.dashLen), dashCD: cap('dashCD', CAPS.dashCD),
      stun: cap('stun', CAPS.stun), slow: cap('slow', CAPS.slow), shield: cap('shield', CAPS.shield), ult: cap('ult', CAPS.ult),
      crit: Math.min(CAPS.crit, CFG.critBaseChance + raw.crit), critDamage: CFG.critBaseDamage + Math.min(CAPS.critDmg, raw.critDmg),
    };
    out.defense = (projectile, lowHp) => Math.min(CAPS.defense, raw.def + (projectile ? raw.rangedDef : 0) + (lowHp ? raw.lowHpDef : 0));
    out.direct = (kind, elite, melee) => Math.min(CAPS.direct,
      (kind === 'basic' ? raw.basic + (melee ? raw.melee : 0) : raw.skill + out.skillOverflow) + (elite ? raw.elite : raw.mob));
    return out;
  }
  const statsFor = (actor, swap = null) => {
    const e = equipped(actor); if (swap) e[swap.slot] = swap.item; return calc(SLOTS.map(s => e[s]), actor);
  };
  let liveKey = '', liveStats = null;
  function live() {
    if (!getSave()) return null; const a = window.QAActor?.active, k = a + ':' + version + ':' + (window.weaponStatsKey36?.(a)||'');
    if (k !== liveKey) { liveKey = k; liveStats = statsFor(a); } return liveStats;
  }
  // index.html 이 부르는 배율: 장비가 없거나 모듈이 안 붙었으면 1
  function mul(k) {
    const s = live(); if (!s) return 1;
    switch (k) {
      case 'hp': return 1 + s.hp / 100;
      case 'move': return 1 + s.move / 100;
      case 'cdr': return 1 / (1 - s.cdr / 100);          // 쿨타임 감소 = 회복 속도 증가
      case 'dashCD': return 1 - s.dashCD / 100;
      case 'dashLen': return 1 + s.dashLen / 100;
      case 'ult': return 1 + s.ult / 100;                // 궁극기(R) 재사용 대기 회복 속도
      case 'stun': return 1 - s.stun / 100;              // 기절 시간
    } return 1;
  }
  // 치명타 판정: 배율(1 또는 critDamage/100)을 돌려준다
  function critRoll(rnd = Math.random) { const s = live(); return s && s.crit > 0 && rnd() < s.crit / 100 ? s.critDamage / 100 : 1; }

  // ── 강화 ────────────────────────────────────────────────────────────
  const upgradeCost = i => i.lv >= CFG.maxLv ? null : { gold: CFG.gold[i.lv], stones: CFG.stones[i.lv] };
  function upgrade(id) {
    const i = inst(id), s = getSave(); if (!i) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    const c = upgradeCost(i); if (!c) return { ok: false, msg: '최대 단계입니다.' };
    if (s.gold < c.gold || s.shards < c.stones) return { ok: false, msg: '재화가 부족합니다.' };
    if (!window.Save26.transferQA && !s.wearRefund31) return { ok: false, msg: '환급 저장 후 다시 시도하세요.' };
    const next = window.Save26.rollUpgrade(i.lv);
    s.gold -= c.gold; s.shards -= c.stones; i.lv = next; save(); return { ok: true, lv: i.lv };
  }

  // ── 분해 ────────────────────────────────────────────────────────────
  function dismantleGain(i) {
    if (!i) return null; const base = CFG.dismantle[i.grade] || {}, m = i.owner ? CFG.dismantleExclusiveMul : 1, out = { gold: 0, stones: 0, mats: {} };
    for (const [k, n] of Object.entries(base)) { const v = Math.ceil(n * m); if (k === 'gold') out.gold = v; else out.mats[k] = v; }
    let spent = 0; for (let l = 0; l < i.lv; l++) spent += CFG.stones[l];
    out.stones = Math.floor(spent * CFG.dismantleStoneRefund); return out;
  }
  function dismantle(id) {
    const i = inst(id), s = getSave(); if (!i) return { ok: false, msg: '장비를 찾을 수 없습니다.' };
    const who = wearer(id); if (who) return { ok: false, msg: `${actorName(who)}이(가) 착용 중이라 분해할 수 없습니다.` };
    const g = dismantleGain(i), w = W();
    w.bag.splice(w.bag.indexOf(i), 1); s.gold += g.gold; s.shards += g.stones; for (const [k, n] of Object.entries(g.mats)) w.mats[k] += n;
    save(); return { ok: true, gain: g };
  }
  const gainText = g => [g.gold && `골드 +${g.gold}`, ...Object.entries(g.mats).map(([k, n]) => `${k} 재료 +${n}`), g.stones && `제련 조각 +${g.stones}`].filter(Boolean).join(' · ') || '없음';

  // ── 획득 ────────────────────────────────────────────────────────────
  function grant(itemId, grade, rnd = Math.random) {
    if (!BY_ID[itemId] || !(grade >= 0 && grade < GRADES.length)) return null;
    const w = W(); let owner = null;
    if (grade >= CFG.exclusiveFrom && rnd() < CFG.exclusiveChance) { const all = actors(); owner = all[Math.floor(rnd() * all.length)] || null; }
    const i = { id: 'w' + (++w.seq), item: itemId, grade, lv: 0, owner }; w.bag.push(i); save(); return i;
  }
  function grantRandom(slot, grade, rnd = Math.random) {
    const pool = ITEMS.filter(i => !slot || i.slot === slot); return grant(pool[Math.floor(rnd() * pool.length)].id, grade, rnd);
  }

  // ── 웨이브 판 종료 정산 ──────────────────────────────────────────────
  // cleared: 클리어한 웨이브 수, killMats: 이번 판 처치로 주운 재료 {고급,희귀,영웅}. 결과 문구를 돌려준다.
  function settleWave(cleared, killMats = {}, rnd = Math.random) {
    if (!getSave()) return ''; const w = W(), got = { 고급: 0, 희귀: 0, 영웅: 0 }, c = CFG.clearMats;
    for (const k of MATS) got[k] += Math.max(0, Math.floor(killMats[k] || 0));
    if (cleared > 0) {
      for (const [k, n] of Object.entries(c.every)) got[k] += n * cleared;
      for (const [k, n] of Object.entries(c.every5)) got[k] += n * Math.floor(cleared / 5);
      for (const [k, n] of Object.entries(c.every10)) got[k] += n * Math.floor(cleared / 10);
    }
    for (const k of MATS) w.mats[k] += got[k];
    const items = [], row = CFG.dropTable.find(r => cleared >= r[0]);
    if (row) for (let r = 0; r < row[1]; r++) {
      if (rnd() >= CFG.dropChance) continue;
      const wt = row[2], sum = wt.reduce((a, b) => a + b, 0); let q = rnd() * sum, g = wt.findIndex(v => (q -= v) < 0);
      const it = grantRandom(null, g < 0 ? 0 : g, rnd); if (it) { it.isNew = true; items.push(it); }
    }
    if(save()!==false && items.length)window.Renew30?.showBoxes25?.("웨이브 · 장비 획득",items.map(item=>({item})));
    const mt = MATS.filter(k => got[k]).map(k => `${k} +${got[k]}`).join(' ');
    const it = items.map(i => `${GRADES[i.grade]} ${def(i).name}${i.owner ? '(' + actorName(i.owner) + ' 전용)' : ''}`).join(', ');
    return `클리어 ${cleared}웨이브 · 재료 ${mt || '없음'}${items.length ? ' · 장비 획득: ' + it : ''}`;
  }
  const mats = () => (getSave() ? { ...W().mats } : { 고급: 0, 희귀: 0, 영웅: 0 });
  // 다른 모듈(미션 보상 등)이 재료를 줄 때 쓰는 입구
  function addMats(add) { if (!getSave()) return false; const w = W(); for (const [k, n] of Object.entries(add || {})) if (MATS.includes(k) && Number.isInteger(n) && n > 0) w.mats[k] += n; save(); return true; }

  // ── 레이드 보물상자 ─────────────────────────────────────────────────
  function openBox(type, rnd = Math.random) {
    const b = CFG.raidBoxes[type], s = getSave(); if (!b || !s) return null; const w = W();
    let item = null;
    // 2026-12-14: 전설·레이드 무기를 얻을 곳이 없어서, 레이드 상자 장비도 일일 상자·어달밤과 같은 무기/비무기 섞기(Renew30.grantGear) 사용
    let weapon = null;
    if (rnd() < b.equip) {
      const g = rnd() < CFG.raidLegendShare ? 4 : 5;
      if (window.Renew30?.grantGear) { const r = Renew30.grantGear(g, rnd); if (r.kind === 'weapon') weapon = r; else item = inst(r.ref); }
      else item = grantRandom(null, g, rnd);   // grant 가 공용/전용 추첨
    }
    if (item) item.isNew = true;
    const roll = ([lo, hi]) => lo + Math.floor(rnd() * (hi - lo + 1));
    const gold = roll(b.gold), stones = roll(b.stones), mats = Object.fromEntries(Object.entries(b.mats).map(([k, r]) => [k, roll(r)]));
    s.gold += gold; s.shards += stones; for (const [k, n] of Object.entries(mats)) w.mats[k] += n;
    save();
    return { type, name: b.name, gold, stones, mats, item, weapon };
  }
  const boxText = r => `${r.name}: 골드 +${r.gold} · 제련 조각 +${r.stones} · ${Object.entries(r.mats).filter(([, n]) => n).map(([k, n]) => `${k} +${n}`).join(' ')}`
    + (r.item ? ` · 장비 ${GRADES[r.item.grade]} ${def(r.item).name}${r.item.owner ? '(' + actorName(r.item.owner) + ' 전용)' : '(공용)'}` : '')
    + (r.weapon ? ` · 무기 ${GRADES[r.weapon.grade]} ${r.weapon.name}` : '');
  const kstDay = (now = Date.now()) => new Date(now + 9 * 3600000).toISOString().slice(0, 10);
  // 레이드 한 판 정산 (raid-core finish 에서 한 번). killed: 이 판에서 보스 처치.
  function settleRaid({ boss, dealt = 0, killed = false } = {}, rnd = Math.random) {
    if (!getSave()) return ''; const w = W(), day = kstDay();
    if (!w.raid || w.raid.day !== day || !Number.isInteger(w.raid.runs)) w.raid = { day, runs: 0 };
    const boxes=[];
    function basic(){const b=openBox('basic',rnd);boxes.push(b);return boxText(b)}
    const out = [], counted = CFG.raidQaNoLimit || w.raid.runs < CFG.raidDailyLimit;
    if (dealt >= CFG.raidMinDamage) {
      if (counted) { w.raid.runs++; out.push(basic()); }
      else out.push(`오늘 보상 ${CFG.raidDailyLimit}판 완료 · 상자 없음`);
    } else out.push(`피해 ${CFG.raidMinDamage.toLocaleString()} 미만 · 상자 없음`);
    if (killed && dealt > 0) out.push('소탕 ' + basic());
    if(save()!==false && boxes.some(b=>b.item||b.weapon))window.Renew30?.showBoxes25?.('레이드 · 장비 획득',boxes);
    return out.join(' / ');
  }

  // ── 공방 제작 ───────────────────────────────────────────────────────
  // owner: 전용으로 만들 캐릭터 id (없으면 공용). 전용은 희귀 이상만.
  const craftCost = (grade, owner = null) => {
    const r = CFG.recipes[grade]; if (!r) return null; if (owner && (grade < CFG.exclusiveFrom || r.parts)) return null;
    const m = owner ? CFG.craftExclusiveCostMul : 1; return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, Math.ceil(v * m)]));
  };
  // 부족한 항목 목록 (비어 있으면 제작 가능)
  function craftShort(grade, owner = null) {
    const c = craftCost(grade, owner), s = getSave(); if (!c || !s) return ['제작 불가 등급'];
    if (c.parts) return (s.gearParts32?.[grade] || 0) >= c.parts ? [] : [GRADES[grade]+' 장비 조각'];
    const out = []; if (s.gold < c.gold) out.push('골드');
    for (const k of MATS) if ((c[k] || 0) > W().mats[k]) out.push(k + ' 재료'); return out;
  }
  function craftParts32(key,grade,weapon,c) {
    const s=getSave(), w=W();
    const r=window.Save26.tx(()=>{
      if (!(s.gearParts32?.[grade]>=c.parts)) throw Error('parts');
      s.gearParts32[grade]-=c.parts;
      const i=weapon ? {id:'q'+(++s.seq),type:key,grade,lv:0,isNew:true} :
        {id:'w'+(++w.seq),item:key,grade,owner:null,lv:0,isNew:true};
      (weapon?s.bag:w.bag).push(i);
      version++;
      return i;
    });
    return r.ok?{ok:true,item:r.value}:{ok:false,msg:'제작 실패 · 조각 차감 없음'};
  }
  function craft(itemId, grade, owner = null) {
    if (!BY_ID[itemId]) return { ok: false, msg: '품목을 찾을 수 없습니다.' };
    if (owner && !actors().includes(owner)) return { ok: false, msg: '캐릭터를 찾을 수 없습니다.' };
    const c = craftCost(grade, owner); if (!c) return { ok: false, msg: owner ? '전용은 희귀 이상만 제작할 수 있습니다.' : '이 등급은 제작할 수 없습니다.' };
    const short = craftShort(grade, owner); if (short.length) return { ok: false, msg: short.join('·') + ' 부족' };
    if(c.parts)return craftParts32(itemId,grade,false,c);
    // 차감과 발급을 한 번에 저장 (중간 실패 시 되돌림)
    const s = getSave(), w = W(), snap = { gold: s.gold, mats: { ...w.mats }, seq: w.seq, n: w.bag.length };
    try {
      s.gold -= c.gold; for (const k of MATS) w.mats[k] -= c[k] || 0;
      const i = { id: 'w' + (++w.seq), item: itemId, grade, lv: 0, owner: owner || null, isNew: true }; w.bag.push(i); save();
      return { ok: true, item: i };
    } catch (e) { s.gold = snap.gold; w.mats = snap.mats; w.seq = snap.seq; w.bag.length = snap.n; return { ok: false, msg: '제작 실패 · 복구됨' }; }
  }
  // 무기 제작 (2026-12-15): 비무기와 같은 레시피(일반~영웅), 공용/전용 없음(무기는 캐릭터별 착용 규칙 WEAPON_PLAN30 이 대신함).
  // 결과는 무기 보관함 save26.bag 에 renew30 grantGear 와 같은 모양으로 넣는다.
  function craftWeapon(type, grade) {
    const s = getSave(); if (!s || typeof weapons === 'undefined' || type === 'fist' || !weapons.includes(type)) return { ok: false, msg: '무기를 찾을 수 없습니다.' };
    const c = craftCost(grade); if (!c) return { ok: false, msg: '이 등급은 제작할 수 없습니다.' };
    const short = craftShort(grade); if (short.length) return { ok: false, msg: short.join('·') + ' 부족' };
    if(c.parts)return craftParts32(type,grade,true,c);
    const w = W(), snap = { gold: s.gold, mats: { ...w.mats }, seq: s.seq, n: s.bag.length };
    try {
      s.gold -= c.gold; for (const k of MATS) w.mats[k] -= c[k] || 0;
      const i = { id: 'q' + (++s.seq), type, grade, lv: 0, isNew: true }; s.bag.push(i); save();
      return { ok: true, item: i };
    } catch (e) { s.gold = snap.gold; w.mats = snap.mats; s.seq = snap.seq; s.bag.length = snap.n; return { ok: false, msg: '제작 실패 · 복구됨' }; }
  }

  // ── 표시용 ──────────────────────────────────────────────────────────
  const actorName = a => (window.QAActor?.names?.[a] || a || '').split(' (')[0];
  const pct = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d) + '%';

  // ── 전투 연결 (index.html·각 모듈 뒤에 로드됨) ───────────────────────
  const isElite = d => !!(d && (d.boss18 || d.boss || (typeof d.kind === 'string' && (d.kind.endsWith('_elite') || ['teacher', 'costumeBoss', 'jichanWave', 'giseopBoss'].includes(d.kind)))
    || (typeof raid16 !== 'undefined' && raid16 && raid16.d === d)));
  // weapon·raid16·p·playerHP 는 index.html 의 전역 let (window 속성이 아님) → 이름으로 직접 참조
  const meleeWeapon = () => { const w = (window.wbase30 || (x => x))((typeof weapon === 'string' && weapon) || 'fist'); return !(['pistol', 'rifle', 'sniper', 'staff', 'book'].includes(w) || w.startsWith('shuriken')); };
  let shieldLeft = 0, projectileHit = false;
  const sayAt = (text, color) => { try { skillFx.push({ type: 'text', x: p.x, y: p.y - 95, t: .8, life: .8, color, text }); } catch (_) { } };
  function hook() {
    if (typeof hitBasic === 'function') {
      const prev = hitBasic;
      hitBasic = function (d, e, a, dx, dy, index, profile, heavy, finisher, baseDamage) {
        const s = live(); if (s) baseDamage *= 1 + s.direct('basic', isElite(d), meleeWeapon()) / 100;
        const prior=d.crit35, mult=Number.isFinite(baseDamage)?critRoll():1;
        d.crit35=mult>1;if(d.crit35)baseDamage*=mult;
        try{return prev.call(this, d, e, a, dx, dy, index, profile, heavy, finisher, baseDamage);}finally{d.crit35=prior;}
      };
    }
    if (typeof skillHit === 'function') {
      const prev = skillHit;
      skillHit = function (d, num, a, o) {
        const s = live(); if (s && num) num *= 1 + s.direct('skill', isElite(d), false) / 100;
        const prior=d.crit35, mult=num?critRoll():1;
        d.crit35=mult>1;if(d.crit35)num*=mult;
        try{return prev.call(this, d, num, a, o);}finally{d.crit35=prior;}
      };
    }
    if (typeof stunPlayer19 === 'function') {
      const prev = stunPlayer19; stunPlayer19 = function (t) { return prev.call(this, Number.isFinite(t) ? t * mul('stun') : t); };
    }
    if (typeof skillDamageToPlayer === 'function') {
      const prev = skillDamageToPlayer;
      skillDamageToPlayer = function (amount) {
        let v = prev.call(this, amount); const s = live(); const proj = projectileHit; projectileHit = false;
        if (!s || !(v > 0)) return v;
        if (s.dodge > 0 && Math.random() < s.dodge / 100) { sayAt('회피', '#9fd8ff'); return 0; }
        const low = typeof playerHP === 'number' && playerHP <= maxHP14() * CFG.lowHp;
        v = Math.round(v * (1 - s.defense(proj, low) / 100));
        if (shieldLeft > 0) { const a = Math.min(shieldLeft, v); shieldLeft -= a; v -= a; }
        return v;
      };
    }
    if (typeof heal === 'function') {
      const prev = heal; heal = function (frac) { const s = live(); return prev.call(this, s ? frac * (1 + s.heal / 100) : frac); };
    }
    if (typeof skillMoveSpeed === 'function') {
      // 레이드 얕은 물 둔화만 완화 (스킬 자체 감속·버프는 그대로)
      const prev = skillMoveSpeed;
      skillMoveSpeed = function () {
        const v = prev.call(this), s = live(), RC = window.RaidCore, R = RC?.R;
        if (!s || !s.slow || !R || R.key !== 'jichan') return v;
        const w = RC.waterAt(p.x, p.y); if (!(w < 1)) return v;
        return v / w * (1 - (1 - w) * (1 - s.slow / 100));
      };
    }
    if (typeof resetEnemy === 'function') {
      const prev = resetEnemy;
      resetEnemy = function () {
        const r = prev.apply(this, arguments); const s = live();
        shieldLeft = s && s.shield ? Math.round(maxHP14() * s.shield / 100) : 0;
        try { playerHP = maxHP14(); } catch (_) { }
        return r;
      };
    }
  }
  hook();

  window.Wear27 = {
    CFG, GRADES, SLOTS, SLOT_NAMES, MAIN, LABEL, UNSUPPORTED, ITEMS, BY_ID, CAPS,
    attach, bag, inst, def, wearer, equipped, canWear, equip, unequip,
    mainPct, effectPct, statsFor, calc, live, mul, upgradeCost, upgrade, grant, grantRandom, settleWave, mats, MATS, craftCost, craftShort, craft, craftWeapon, openBox, boxText, settleRaid,
    dismantle, dismantleGain, gainText, critRoll, addStatSource, addMats,
    actorName, pct, isElite,
    projectile() { projectileHit = true; },
    shield: () => shieldLeft,
    // QA: 강제 보호막·테스트 리셋
    _setShield(v) { shieldLeft = v; },
  };
  // menu21.js 가 먼저 로드되어 있으면 바로 연결
  if (window.Save26) attach(window.Save26.get, window.Save26.persist);
})();
