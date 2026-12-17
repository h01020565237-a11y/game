// pet30.js — 현곤 소환수 영구 성장 (사용자 결정 2026-12-15)
// - 기본 5계열 외 신규 계열은 어달밤 주문에서만 획득, 중복은 진화 조각으로 확정 변환
// - 공용 진화 조각: 웨이브 보스 처치·월드 레이드 정산 때 70%
// - 도감에서 조각 30 → 1차, 추가 80 → 최종 진화 영구 해금
// - 웨이브: 항상 기본형 시작, 계열 카드 Lv.3 → 1차, Lv.5 → 최종 (해금한 단계까지만). 재료 카드 조합(evo_21~29) 제거
// - 레이드: 해금한 최종 형태로 바로 출전
// - 편성: 캐릭터 화면 "소환수 편성" (웨이브·레이드 공용)
// 저장: save26.pet30 = { owned:[계열], shards, unlock:{계열:0|1|2} }. index.html 이후, wear27/renew30 다음에 로드.
(() => {
  'use strict';
  const CFG = {
    // 사용자 확정 2026-12-15
    unlockCost: [20, 60],            // 1차, 최종(추가)
    dropChance: 0.7,                 // 웨이브 보스·레이드 보스 처치
    bossShards: { 10: [1, 2], 20: [2, 3], 30: [3, 4], 40: [4, 5] },   // 이 웨이브 보스만, 단계별 하루 첫 처치만 기회
    raidShards: [4, 8],              // 레이드 보스 처치했을 때만
    dupShards: 5,                    // 중복 소환수 → 조각 (100%)
    shopChance: [0.02, 0.05, 0.10, 0.15],  // 어달밤 메뉴별 소환수 확률
  };
  const BASE = defaultTeam16.slice();
  const FAMILY = ['전기', '화염', '물', '식물', '회복 탱커', '고스트', '냉기 공격', '초능력', '방어'];   // familyKeys16 순서
  const famName = f => FAMILY[familyKeys16.indexOf(f)] || f;
  const roll = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
  const iconOf = name => { const k = Object.keys(summonNames15).find(k => summonNames15[k] === name); return k ? `assets/summon_icons/summon_${k}.png` : ''; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const toast = m => window.Renew30?.toast ? Renew30.toast(m) : alert(m);
  const found = name => { try { window.Renew30?.found?.('pets', name); } catch (_) { } };

  function st() {
    const s = Save26.get(); let p = s.pet30;
    if (!p || typeof p !== 'object' || !Array.isArray(p.owned)) p = s.pet30 = { owned: [], shards: 0, unlock: {} };
    if (!Number.isFinite(p.shards)) p.shards = 0; if (!p.unlock || typeof p.unlock !== 'object') p.unlock = {};
    return p;
  }
  const owns = f => BASE.includes(f) || st().owned.includes(f);
  const maxStage = f => Math.max(0,(families16[f]?.names.length||1)-1);
  const unlocked = f => Math.max(0, Math.min(maxStage(f), st().unlock[f] | 0));
  const shopPool = () => familyKeys16.filter(f => !BASE.includes(f));
  const shopPoolSize = () => shopPool().length;
  const visibleOwned = f => owns(f) && (!BASE.includes(f) || !window.Story30 || Story30.has('hyeongon'));
  const discoveredForms = () => familyKeys16.filter(visibleOwned).flatMap(f=>families16[f].names.slice(0,unlocked(f)+1));

  // 예전 보유(웨이브 10·15·20·25 해금, juyeop.qa16.team)를 한 번 옮기고 owned16 을 저장값에 맞춘다
  function sync() {
    const p = st(); let dirty = false;
    for (const f of owned16) if (!BASE.includes(f) && !p.owned.includes(f)) { p.owned.push(f); dirty = true; }
    owned16.clear(); for (const f of BASE.concat(p.owned)) if (families16[f]) owned16.add(f);
    if (!validTeam16(team16)) { team16 = BASE.slice(); saveTeam16(); }
    if (dirty) Save26.persist();
  }

  // ── 전투 규칙 ──────────────────────────────────────────────
  const raid = () => typeof enemyMode === 'string' && enemyMode.startsWith('raid_');
  stage16 = function (f) {
    const u = unlocked(f), l = level14(summonId16(f)), s = raid() ? u : Math.min(u, l >= 5 ? 2 : l >= 3 ? 1 : 0);
    if (s === 2 && !levels14[evolution16(f)]) levels14[evolution16(f)] = 1;   /* 최종 진화 = 진화 카드 효과 자동 (petStats16 이 stage16 다음에 읽음) */
    return s;
  };
  // 최종 진화 = 예전 진화 카드 효과(evo_21~29)를 자동으로 켬. 카드로는 안 나옴
  const evoOn = f => { if (stage16(f) === 2) levels14[evolution16(f)] = 1; };
  const el = eligible14; eligible14 = function (a) { if (/^evo_2[1-9]$/.test(a.id)) return false; return el.apply(this, arguments); };
  const sel = select14; select14 = function (id) {
    const ok = sel.apply(this, arguments);
    if (ok && /^summon_0[1-9]$/.test(id)) { const f = familyKeys16[+id.slice(7) - 1]; if (f) { evoOn(f); refreshPets16(); } }
    return ok;
  };
  const rp = refreshPets16; refreshPets16 = function () { if (QAActor.active === 'hyeongon') for (const f of team16) evoOn(f); /* 웨이브·레이드 모두 */ return rp.apply(this, arguments); };

  // ── 진화 조각 획득 ─────────────────────────────────────────
  // 웨이브 판 버퍼 [{tier, n}]: 정상 정산 때만 저장 (포기하면 사라지고 그날 기회도 안 씀)
  let run = [];
  const today = () => window.Renew30?.kstDay ? Renew30.kstDay() : new Date().toISOString().slice(0, 10);
  const daily = () => { const p = st(), d = today(); if (!p.daily || p.daily.day !== d) p.daily = { day: d, tiers: [] }; return p.daily; };
  const rs = reset; reset = function () { run = []; return rs.apply(this, arguments); };
  // 자발적 포기(menu21 abandon30 → Mission28.dropRun): 이번 판 기회 전부 미사용
  if (window.Mission28?.dropRun) { const dr = Mission28.dropRun; Mission28.dropRun = function () { run = []; return dr.apply(this, arguments); }; }
  const pd = enemyDeath; enemyDeath = function () {
    pd.apply(this, arguments); bossCheck();
  };
  // 처치 때는 "기회"만 기록. 추첨·지급은 최종 정산(사망 포함, menu21 result14 → settleWave) 때 한 번
  function bossCheck() {
    try { if (enemyMode === 'wave' && !window.StoryRun30?.active() && boss18 && boss18.hp <= 0 && !boss18.pet30) { boss18.pet30 = 1; if (CFG.bossShards[waveNo] && !daily().tiers.includes(waveNo) && !run.includes(waveNo)) run.push(waveNo); } } catch (_) { }
  }
  function settleRun() {
    if (!run.length) return '';
    const dl = daily(), out = []; let n = 0;
    for (const t of run) { if (dl.tiers.includes(t)) continue; dl.tiers.push(t); const k = Math.random() < CFG.dropChance ? roll(CFG.bossShards[t]) : 0; n += k; out.push(`${t}웨이브 보스 ${k ? '+' + k : '꽝'}`); }
    run = [];                                  // 같은 판 두 번 정산 방지
    if (!out.length) return '';
    st().shards += n; Save26.persist();        // 조각·하루 기록을 한 번에 저장
    return `진화 조각 추첨: ${out.join(', ')}`;
  }
  const sw = Wear27.settleWave; Wear27.settleWave = function () {
    const note = sw.apply(this, arguments), t = settleRun();
    return t ? (note ? note + ' · ' : '') + t : note;
  };
  const sr = Wear27.settleRaid; Wear27.settleRaid = function (o) {
    let loot = sr.apply(this, arguments); const R = window.RaidCore?.R;
    if (R) { if (R.pet30) return loot; R.pet30 = true; }   // 한 판 한 번
    if (o?.killed) { const k = Math.random() < CFG.dropChance ? roll(CFG.raidShards) : 0; if (k) { st().shards += k; Save26.persist(); } loot = (loot ? loot + ' · ' : '') + `진화 조각 추첨: 레이드 보스 ${k ? '+' + k : '꽝'}`; }
    return loot;
  };
  // 어달밤: renew30 shopRoll 이 Save26.tx 안에서 부른다. null 이면 원래 결과
  function shopRoll(i, rnd = Math.random) {
    if (!(rnd() < (CFG.shopChance[i] || 0))) return null;
    const pool = shopPool(); if (!pool.length) return null; const f = pool[Math.floor(rnd() * pool.length)], p = st(), name = families16[f].names[0];
    if (p.owned.includes(f)) { p.shards += CFG.dupShards; return { grade: -1, name: `진화 조각 +${CFG.dupShards}`, icon: iconOf(name), sub: `${name}(중복) → 진화 조각` }; }
    p.owned.push(f); found(name);
    return { grade: -1, name, icon: iconOf(name), sub: `새 소환수 · ${famName(f)} 계열 · 현곤 소환수 편성에서 사용` };
  }

  // ── 도감: 진화 해금 ────────────────────────────────────────
  function unlock(f) {
    if (!visibleOwned(f)) return toast('아직 없는 소환수입니다.');
    const u = unlocked(f); if (u >= maxStage(f)) return; const c = CFG.unlockCost[u];
    if (st().shards < c) return toast(`진화 조각이 부족합니다 (${st().shards} / ${c})`);
    const r = Save26.tx(() => { const p = st(); if (p.shards < c) throw Error('shards'); p.shards -= c; p.unlock[f] = u + 1; });
    if (!r.ok) return toast('저장 실패 · 다시 시도하세요.');
    const name = families16[f].names[u + 1]; found(name); toast(`${name} 해금 · ${u ? '최종' : '1차'} 진화`);
  }
  function unlockHtml() {
    const p = st();
    return `<div class="pet30u"><p class="pet30h"><b>진화 조각 ${p.shards}</b> <small>획득: 웨이브 10·20·30·40 보스(단계별 하루 첫 처치)·레이드 보스 처치 ${Math.round(CFG.dropChance * 100)}% · 어달밤 중복 소환수</small><button type="button" class="b30 qaOnly30" data-pet30="qa">QA 조각 +100</button></p><div class="pet30list">${familyKeys16.filter(visibleOwned).map(f => {
      const u = unlocked(f), n = families16[f].names, c = CFG.unlockCost[u];
      return `<div class="pet30row"><img src="${esc(iconOf(n[u]))}" alt=""><span><b>${esc(n[u])}</b><small>${famName(f)} · ${['기본형', '1차 진화', '최종 진화'][u]} 해금</small></span>${u < maxStage(f) ? `<button type="button" class="b30 ${p.shards >= c ? 'main30' : ''}" data-pet30="u:${f}" ${p.shards<c?'disabled':''}>${u ? '최종' : '1차'} 해금 · 조각 ${c}</button>` : maxStage(f)===0?'<em>진화 없음</em>':'<em>해금 완료</em>'}</div>`;
    }).join('')}</div></div>`;
  }

  // ── 캐릭터 화면: 소환수 편성 ────────────────────────────────
  const SLOT = ['Q · 동행 소환', 'E · 선택 소환', 'R · 소환 1', 'R · 소환 2', 'R · 소환 3'];
  const fits = (i, f) => i >= 0 && i < 5 && owns(f) && !!families16[f];
  const DESC = {electric:'전기탄 · 3회마다 연쇄 전기 피해',fire:'화염탄 · 폭발과 화상',water:'물탄 · 관통 물줄기',leaf:'잎사귀탄 · 범위 제어',heal:'두 번째 탱커 · 최저 공격력 · 5초마다 주변 아군 회복',ghost:'암흑탄 · 추가 피해와 약화',ice:'냉기탄 · 5초마다 추가 냉기 피해 및 일반 적 1.3초 빙결 (보스 면역)',psychic:'균형형 · 초능력탄과 최대 3명 범위 공격',tank:'최고 체력 · 도발 및 근거리 공격'};
  function presentation(actor,i,s) {
    if(actor!=='hyeongon'||i>1||!s)return null;
    const f=team16[i], preview=window.menuQA21?.petPreview?.();
    const st=preview?(preview==='raid'?unlocked(f):0):stage16(f);
    const name=families16[f].names[st]||families16[f].names[0];
    const desc=(i===0?'상시 동행':'20초간 소환')+' · '+DESC[f];
    return {id:'skill_hyeongon_'+i+'_'+f+'_'+st,display_name:name+' 소환',description:desc,icon:iconOf(name),cooldown:s.cd,charges:s.charges||1,detail:desc+' · 기본 쿨타임 '+s.cd+'초',cast_dialogue:''};
  }
  for(const i of [0,1]) Object.defineProperty(baseSkills.hyeongon[i],'name',{configurable:true,get(){return form16(team16[i])+' 소환';}});
  function teamHtml() {
    return `<div class="pet30box" role="dialog" aria-label="현곤 소환수 편성"><h3>현곤 소환수 편성 <small>웨이브·레이드 공용</small></h3>${SLOT.map((s, i) => `<div class="pet30slot"><b>${s}</b><div>${familyKeys16.filter(f => owns(f) && fits(i, f)).map(f => {
      const u = unlocked(f), name = families16[f].names[u];
      return `<button type="button" class="pet30chip ${team16[i] === f ? 'on' : ''}" data-pet30="t:${i}:${f}" title="${esc(name)}"><img src="${esc(iconOf(name))}" alt=""><span>${esc(families16[f].names[0])}<small>${famName(f)}${u ? ' · ' + (u === 2 ? '최종' : '1차') + ' 해금' : ''}</small></span></button>`;
    }).join('')}</div></div>`).join('')}<p class="pet30note">웨이브는 기본형으로 시작해 계열 카드 Lv.3·Lv.5에서 해금한 단계까지 진화합니다. 레이드는 해금한 최종 형태로 바로 출전합니다. 새 소환수는 어달밤 주문, 진화 해금은 소환수 도감에서.</p><footer><button type="button" class="b30 main30" data-pet30="close">확인</button></footer></div>`;
  }
  let box = null;
  function openTeam() { sync(); box?.remove(); box = document.createElement('div'); box.className = 'pet30layer'; box.innerHTML = teamHtml(); document.body.append(box); }
  function setSlot(i, f) {
    if (!fits(i, f)) return; const next = team16.slice(), j = next.indexOf(f); if (j === i) return;
    if (j >= 0) { if (!fits(j, next[i])) return; next[j] = next[i]; }
    next[i] = f; if (!validTeam16(next)) return;
    team16 = next; saveTeam16(); try { refreshPets16(); } catch (_) { }
    if(box) box.innerHTML = teamHtml(); try { skillHUD(); } catch (_) {} window.menuQA21?.refresh?.();
  }

  document.addEventListener('click', e => {
    if (e.target.closest('[data-act21="pet30:team"]')) { openTeam(); return; }
    const b = e.target.closest('[data-pet30]'); if (!b) return; const [k, a, c] = b.dataset.pet30.split(':');
    if (k === 'close') { box?.remove(); box = null; window.menuQA21?.refresh?.(); }
    else if (k === 't') setSlot(+a, c);
    else if (k === 'u' || k === 'qa') {
      if (k === 'u') unlock(a); else if (window.QAMode?.on) { st().shards += 100; Save26.persist(); }
      document.querySelector('[data-act21="book30:pets"]')?.click();   // 도감 다시 그리기
    }
  });
  const css = document.createElement('style');
  css.textContent = `.pet30layer{position:fixed;inset:0;z-index:9000;background:#15120f99;display:flex;align-items:center;justify-content:center;padding:12px}
.pet30box{background:#ebe6dc;color:#15120f;border:3px solid #15120f;box-shadow:6px 6px 0 #15120f;max-width:720px;width:100%;max-height:92vh;overflow:auto;padding:14px}
.pet30box h3{margin:0 0 10px;font-size:20px}.pet30box h3 small{font-size:12px;font-weight:400;margin-left:6px}
.pet30slot{margin:8px 0}.pet30slot>b{display:block;font-size:13px;margin-bottom:4px}.pet30slot>div{display:flex;flex-wrap:wrap;gap:6px}
.pet30chip{display:flex;align-items:center;gap:6px;background:#fff;border:2px solid #15120f;padding:4px 8px 4px 4px;cursor:pointer;color:#15120f;font:inherit;font-size:12px;text-align:left}
.pet30chip.on{background:#15120f;color:#fff}.pet30chip img{width:34px;height:34px;object-fit:contain}.pet30chip small{display:block;font-size:10px;opacity:.75}
.pet30note{font-size:12px;line-height:1.5;margin:10px 0}.pet30box footer{text-align:right}
.pet30u{margin:8px 0}.pet30h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 6px}.pet30h small{opacity:.75}
.pet30list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px}
.pet30row{display:flex;align-items:center;gap:8px;background:#fff;border:2px solid #15120f;padding:4px 6px}.pet30row img{width:40px;height:40px;object-fit:contain}
.pet30row span{flex:1}.pet30row small{display:block;font-size:11px;opacity:.75}.pet30row em{font-size:12px}`;
  document.head.append(css);

  try { sync(); } catch (e) { console.warn('[pet30] sync', e); }
  window.Pet30 = { _bossCheck: bossCheck, _run: () => run.slice(), CFG, st, sync, unlock, unlockHtml, shopRoll, shopPoolSize, discoveredForms, openTeam, setSlot, unlocked, owns, presentation };
})();
