// 스토리 캐릭터 보스 패턴 (2026-12-14) — 라이브(D:\game index.html) ENDLESS_BOSSES·endlessBossAI·fireBossPat·gcBossAI·DG_BOSS 이식.
// 대상: story30-run.js 의 sb30_<who> 보스 (상훈·경수·정용·재한·은숙·경찬·대건·타락한 은숙). 기섭(giseopBoss)·이승우(teacher)는 원래 패턴 그대로.
// 구조(라이브와 같음): 패턴 = 예고(바닥 표시) → 발동. 체력 60%↓ 1단계(궁극기 섞임·부하 2명), 30%↓ 2단계(광폭화: 예고·간격 ×0.7).
//   기본 패턴을 차례로, 1단계부터 3번에 1번은 궁극기 패턴. 패턴이 없을 때는 엔진 기본 근접 AI(추적·평타).
// 거리·반경·탄속은 라이브 px × 맵 배율(K=1.5), 피해는 라이브 값 × CFG.dmgK (QA 임시값).
(() => {
  'use strict';
  const RUN = () => window.StoryRun30, MAPS = () => window.StoryMaps30, FXA = () => window.SkillFX?.api;
  const K = () => MAPS()?.K || 1.5, TAU = Math.PI * 2;
  const CFG = { dmgK: .8, tele: [.6, 1], ultTele: [1, 1.5], gap: 1.2, chainTele: .45, enrage: .7, healCap: .15, storySlow: 1.15, first: 2.2, addsCap: 4 };
  // ── 라이브 패턴표 (그대로 옮김) ──
  const PAT = {
    eunsuk: { basic: [{ k: 'light', n: 12, dmg: 55, waves: 2, ph: { 1: { waves: 3 }, 2: { n: 16 } } }, { k: 'aoeHeal', radius: 260, amount: .05, adds: .3 }, { k: 'barrage', n: 3, dmg: 60, slow: 1.5 }],
      ult: [{ k: 'zone', radius: 150, dmg: 45, dur: 5 }, { k: 'light', n: 20, dmg: 60, waves: 4, spin: true }], idleHeal: { after: 4, perSec: .01 }, rec: { aoeHeal: .65 } },
    sanghun: { basic: [{ k: 'puddle', n: 2, radius: 90, dmg: 40, dur: 6, ph: { 1: { n: 3 }, 2: { n: 4 } } }, { k: 'traps', n: 4, dmg: 180, radius: 70, ph: { 1: { n: 6 }, 2: { n: 8 } } }, { k: 'ring', n: 10, dmg: 60 }],
      ult: [{ k: 'traps', n: 10, dmg: 220, radius: 80, map: true }, { k: 'puddle', n: 5, radius: 100, dmg: 45, dur: 7, map: true }], rec: { traps: .55 } },
    gyeongsu: { basic: [{ k: 'stealth', dmg: 260 }, { k: 'cone', dmg: 180, radius: 120, arc: 120 }, { k: 'stealth', dmg: 260, ph: { 2: { dmg: 320 } } }],
      ult: [{ k: 'clones', n: 4 }], rec: { slam: .65 } },   // 분신 8 → 4 (스토리 부하 그림 사용, 화면 밀도)
    jeongyong: { basic: [{ k: 'slam', dmg: 150, chainDmg: .75, radius: 100, jump: true, times: 2, chainTele: .85, chainTeleEnr: .75, ph: { 1: { times: 3 }, 2: { times: 4 } } }, { k: 'charge', dmg: 240, dist: 360, speed: 420, rest: 1.4 }, { k: 'heal', amount: .08, dur: 2.5 }],
      ult: [{ k: 'shock', dmg: 260, radius: 150, waveDmg: 160, waves: 2, max: 460, speed: 300, width: 30, gaps: 3, ph: { 2: { waves: 3 } } }], rec: { slam: 1, charge: .9, heal: .65 } },
    jaehan: { basic: [{ k: 'barrage', n: 3, spread: .38, dmg: 90, repeat: 2, ph: { 2: { repeat: 3 } } }, { k: 'blastLine', n: 5, step: 75, dmg: 140, radius: 60, gap: .18, ph: { 1: { n: 6 }, 2: { lines: 2 } } }, { k: 'curve', dmg: 120 }],
      ult: [{ k: 'barrage', n: 3, spread: .38, dmg: 160, big: true, blast: 90, repeat: 3 }, { k: 'blastLine', n: 6, step: 75, dmg: 160, radius: 65, gap: .16, lines: 3 }], rec: { blastLine: .65 } },
    fallen: { basic: [{ k: 'slam', dmg: 240, radius: 125, rest: 1.4 }, { k: 'barrage', n: 3, dmg: 160, slow: 1.5 }, { k: 'zone', radius: 100, dmg: 65, dur: 3 }],
      ult: [{ k: 'ring', n: 16, dmg: 110, waves: 3, spin: true }, { k: 'slam', dmg: 300, radius: 190 }], rec: { slam: .75 }, banner: ['은숙: 나도 안 지켜!', '은숙: 야! 진짜 다 죽었어!!'] },
  };
  // 경찬(라이브 gcBossAI): 로우킥(가까울 때, 2번에 1번)·열창, 체력 60%↓ 한 번 "항복" 3초 무적 → 큰 반격
  const GC = { kick: { r: 86, dmg: 500, stun: .7, t: .55 }, song: { r: 140, dmg: 330, stun: 0, t: .8 }, reach: 155, near: 85, cd: 1.6, cdEnr: 1, surrender: 3, counter: { r: 160, dmg: 900, stun: 1 }, spd: 150 };   // 이동 100 → 150 (2026-12-14: 1.5배 교실에서 10초 넘게 못 다가옴)
  // 대건(라이브 DG_BOSS.final): 주먹·발차기, Q 분노(5초), E 방어(체력 70%↓, 받는 피해 -25%·회복), R 회전 내려찍기
  const DG = { punch: 104, kick: 159, kickChance: .25, cycle: .8, reach: 80, kickReach: 104, pWind: .45, kWind: .6, qcd: 14, qFirst: 5, qDur: 5, qBonus: .6, ecd: 25, eFirst: 10, eHp: .7, eDur: 5, eReduce: .25, eHeal: .03, rcd: 12, rFirst: 7, rTele: 1.2, rRadius: 120, rDmg: 352, rRange: 420, spd: 96 };

  let shots = [], hz = [], texts = [], slowT = 0, clock = 0;
  const who = d => typeof d?.kind === 'string' && d.kind.startsWith('sb30_') ? d.kind.slice(5) : null;
  const on = () => !!RUN()?.active();
  const phase = d => { const f = d.hp / d.max; return f > .6 ? 0 : f > .3 ? 1 : 2; };
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angDiff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const hitP = (dmg, proj) => { if (playerHP <= 0) return; if (proj) window.Wear27?.projectile?.(); damageEnemyVictim18(p, dmg * CFG.dmgK); };
  const say = (x, y, text, color = '#fff') => texts.push({ x, y, text, color, t: 0, life: .9 });
  function banner(text) { try { stageBanner17.innerHTML = `<small>BOSS</small><strong>${text}</strong><span></span>`; stageBanner17.hidden = false; bannerLife17 = 1.4; } catch (_) { } }
  function free(x, y, r = 30) { return MAPS()?.free(x, y, r) || null; }
  function inMap(x, y) { const g = MAPS()?.cur; return g ? { x: Math.max(40, Math.min(g.w - 40, x)), y: Math.max(40, Math.min(g.h - 40, y)) } : { x, y }; }

  function S_(d) {
    return d.bs30 || (d.bs30 = { pat: 0, patT: CFG.first, phaseDone: 0, tele: null, charge: null, chainAfter: null, channel: null, hidden: 0, rush: 0, recover: 0, healed: 0, lastHP: d.hp, hurtAt: -9, hurtNow: false, anim: 0,
      gcCD: 1.2, gcN: 0, gcCast: null, gcImmune: 0, gcUlt: false, dg: { q: DG.qFirst, e: DG.eFirst, r: DG.rFirst, atk: .6, rage: 0, guard: 0, swing: null } });
  }
  function heal(d, S, amt) { const cap = d.max * CFG.healCap; if (S.healed >= cap || amt <= 0) return; const got = Math.min(amt, cap - S.healed, d.max - d.hp); if (got > 0) { d.hp += got; d.whiteHP = Math.max(d.whiteHP || 0, d.hp); S.healed += got; } }
  function recovery(d, S, w, kind, left = 1) { const t = left <= 1 ? PAT[w]?.rec?.[kind] || 0 : 0; if (!t) return; S.recover = Math.max(S.recover, t); say(d.x, d.y - 120, '공격 기회!', '#ffe09a'); }
  function pattern(d, P0) { const ph = phase(d); if (!P0.ph) return P0; const P = { ...P0 }; for (let i = 1; i <= ph; i++) if (P0.ph[i]) Object.assign(P, P0.ph[i]); return P; }
  function anim(d, S) { S.anim = .4; d.phase = 'attack'; d.t = 0; }

  // ── 예고 ──
  function trapSpots(P) {
    const k = K(), g = MAPS().cur, out = [];
    for (let i = 0; i < P.n; i++) {
      if (P.map) out.push({ x: 120 * k + Math.random() * (g.w - 240 * k), y: 120 * k + Math.random() * (g.h - 240 * k) });
      else { const a = Math.random() * TAU, r = i === 0 ? 0 : (60 + Math.random() * 120) * k; out.push(inMap(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r)); }
    }
    if (P.map) out[0] = { x: p.x, y: p.y };
    return out;
  }
  function blastSpots(d, P, ang) {
    const k = K(), out = [], lines = P.lines || 1, g = MAPS().cur;
    for (let l = 0; l < lines; l++) { const v = ang + (l - (lines - 1) / 2) * .5; for (let i = 1; i <= P.n; i++) { const x = d.x + Math.cos(v) * P.step * k * i, y = d.y + Math.sin(v) * P.step * k * i; if (x < 20 || y < 20 || x > g.w - 20 || y > g.h - 20) break; out.push({ x, y, i }); } }
    return out;
  }
  function startTele(d, S, P, tele, left) {
    face19(d, p.x, p.y); d.phase = 'idle';
    const ang = Math.atan2(p.y - d.y, p.x - d.x);
    const land = P.jump ? free(p.x, p.y, 34) : null;
    const tx = land?.x ?? (P.jump || P.k === 'traps' ? p.x : d.x), ty = land?.y ?? (P.jump || P.k === 'traps' ? p.y : d.y);
    const spots = P.k === 'traps' || P.k === 'puddle' ? trapSpots(P) : P.k === 'blastLine' ? blastSpots(d, P, ang) : null;
    S.tele = { P, t: tele, dur: tele, ang, x: tx, y: ty, spots, left };
  }
  function chainTele(d, P) { const enr = phase(d) === 2; return P.chainTele ? (enr ? (P.chainTeleEnr ?? P.chainTele * CFG.enrage) : P.chainTele) : CFG.chainTele * (enr ? CFG.enrage : 1); }

  // ── 발동 (라이브 fireBossPat) ──
  function fire(d, S, w) {
    const T = S.tele, { P, ang } = T, k = K(), A = FXA(); S.tele = null; anim(d, S);
    if (!['charge', 'rush', 'heal', 'stealth'].includes(P.k)) recovery(d, S, w, P.k, T.left || 1);
    if (P.k === 'charge') S.chainAfter = { P, left: T.left || 1 };
    else if ((T.left || 1) > 1 && playerHP > 0 && d.hp > 0) startTele(d, S, P, chainTele(d, P), T.left - 1);
    switch (P.k) {
      case 'slam': {
        if (P.jump) { const q = free(T.x, T.y, 34) || d; d.x = q.x; d.y = q.y; }
        const mul = P.chainDmg && (T.left || 1) < (P.times || 1) ? P.chainDmg : 1;
        if (dist(d, p) <= P.radius * k + 14) hitP(P.dmg * mul);
        A?.groundRing(d.x, d.y, 10, P.radius * k, .4, w === 'fallen' ? 'violet' : 'white'); A?.dust?.(d.x, d.y, 10); shakeLife = Math.max(shakeLife || 0, .2); shakeT = .2; shakeAmp = Math.max(shakeAmp || 0, 7);
        break;
      }
      case 'charge': S.charge = { vx: Math.cos(ang), vy: Math.sin(ang), speed: (P.speed || 540) * k, left: P.dist * k, dmg: P.dmg, hit: false, rest: P.rest }; break;
      case 'cone':
        if (dist(d, p) <= P.radius * k + 14 && angDiff(Math.atan2(p.y - d.y, p.x - d.x), ang) <= P.arc * Math.PI / 360) hitP(P.dmg);
        A?.swoosh(d.x, d.y - 30, ang - P.arc * Math.PI / 360, ang + P.arc * Math.PI / 360, P.radius * k, 10, 'teal', .25); break;
      case 'ring': for (let wv = 0; wv < (P.waves || 1); wv++) later(wv * .35, () => { for (let i = 0; i < P.n; i++) { const v = ang + i * TAU / P.n + (P.spin ? wv * .2 : 0); shot(d, v, 220, 520, P.dmg, 9, w === 'fallen' ? '#b46bff' : '#d39bff'); } }); break;
      case 'barrage': for (let r = 0; r < (P.repeat || 1); r++) later(r * .3, () => { const a2 = Math.atan2(p.y - d.y, p.x - d.x); for (let i = 0; i < P.n; i++) shot(d, a2 + (i - (P.n - 1) / 2) * (P.spread || .28), 300, 560, P.dmg, P.big ? 14 : 8, w === 'jaehan' ? '#ffffff' : '#d39bff', { slow: P.slow, blast: P.blast, ball: w === 'jaehan' }); }); break;
      case 'curve': for (const side of [-1, 1]) shot(d, ang - side * .7, 280, 600, P.dmg, 10, '#ffffff', { turn: side * 1.4, ball: true }); break;
      case 'traps': for (const s of T.spots) hz.push({ kind: 'trap', x: s.x, y: s.y, r: P.radius * k, t: 0, dmg: P.dmg, col: '210,91,124' }); break;
      case 'puddle': for (const s of T.spots) hz.push({ kind: 'pool', x: s.x, y: s.y, r: P.radius * k, life: P.dur, tick: .5, tickT: .5, dmg: P.dmg, slow: true, col: '70,40,110' }); break;
      case 'zone': hz.push({ kind: 'pool', x: d.x, y: d.y, r: P.radius * k, life: P.dur, tick: .5, tickT: .5, dmg: P.dmg, follow: d, col: w === 'fallen' ? '120,40,170' : '92,184,255' }); break;
      case 'heal': S.channel = { t: P.dur, dur: P.dur, amount: P.amount }; say(d.x, d.y - 130, '회복 중… 공격해서 끊어!'); break;
      case 'stealth': S.hidden = 1.1; S.ambush = P.dmg; break;
      case 'clones': adds(d, P.n, true); break;
      case 'light': for (let wv = 0; wv < (P.waves || 1); wv++) later(wv * .4, () => { for (let i = 0; i < P.n; i++) { const v = ang + i * TAU / P.n + wv * (P.spin ? .26 : Math.PI / P.n); shot(d, v, 200, 540, P.dmg, 10, '#fff3a8', { light: true }); } }); break;
      case 'aoeHeal': heal(d, S, d.max * P.amount); for (const o of targs) if (o !== d && !o.dead && o.hp > 0 && o.m30 && dist(o, d) <= P.radius * k) o.hp = Math.min(o.max, o.hp + o.max * P.adds);
        A?.groundRing(d.x, d.y, 10, P.radius * k, .6, 'leaf'); say(d.x, d.y - 130, '광역 회복!', '#9cff9c'); break;
      case 'blastLine': for (const s of T.spots) hz.push({ kind: 'trap', x: s.x, y: s.y, r: P.radius * k, t: .12 + s.i * P.gap, dmg: P.dmg, col: '255,150,60' }); break;
      case 'shock':
        if (dist(d, p) <= P.radius * k + 14) hitP(P.dmg);
        A?.groundRing(d.x, d.y, 10, P.radius * k, .45, 'white'); shakeLife = Math.max(shakeLife || 0, .25); shakeT = .25; shakeAmp = Math.max(shakeAmp || 0, 9);
        for (let wv = 0; wv < (P.waves || 1); wv++) { const gaps = Array.from({ length: P.gaps || 0 }, (_, j) => ang + Math.PI / 3 + j * TAU / (P.gaps || 1) + wv * .6); hz.push({ kind: 'shock', x: d.x, y: d.y, r: (P.radius * .6 - wv * 90) * k, max: P.max * k, speed: P.speed * k, w: P.width * k, gaps, gapW: .42, dmg: P.waveDmg, done: false }); }
        break;
    }
  }
  const timers = [];
  function later(t, fn) { timers.push({ t, fn }); }
  function shot(d, ang, spd, range, dmg, r, color, o = {}) { const k = K(); shots.push({ x: d.x, y: d.y - 30, vx: Math.cos(ang) * spd * k, vy: Math.sin(ang) * spd * k, left: range * k, dmg, r: r * 1.3, color, ...o }); }
  function adds(d, n, clone) {
    const R = RUN().run, kind = R?.mission && window.StoryMinions30?.register(R.mission); if (!kind) return;
    let have = targs.filter(t => t.bsAdd && !t.dead && t.hp > 0).length;
    for (let i = 0; i < n && have < CFG.addsCap; i++, have++) {
      const v = i / n * TAU, q = free((clone ? p : d).x + Math.cos(v) * 160, (clone ? p : d).y + Math.sin(v) * 160, 22); if (!q) continue;
      const e = spawnEnemy(kind, q.x, q.y); if (!e) continue;
      e.hp = e.max = e.whiteHP = Math.round((ECFG[kind]?.hp || 220) * (clone ? .5 : 1)); e.story30 = -2; e.bsAdd = true;   // 단계 처치 수에 안 셈 · 보스가 쓰러지면 같이 물러남
      e.counted = true;
      FXA()?.smoke(q.x, q.y - 20, 5, 'white', { r: 12 });
    }
  }

  // ── 보스 한 프레임 (true = 이번 프레임은 패턴이 몸을 움직임 / false = 엔진 기본 추적·평타) ──
  function step(d, dt) {
    const w = who(d); if (!w || !on() || d.dead || d.hp <= 0) return false;
    if ((d.stun > 0 || d.stop > 0) && !d.bs30?.gcImmune) return false;   // 기절·정지 중엔 패턴 멈춤 (엔진 처리)
    const S = S_(d), ph = phase(d), enr = ph === 2 ? CFG.enrage : 1;
    S.hurtNow = d.hp < S.lastHP - .5; if (S.hurtNow) S.hurtAt = clock;
    if (S.anim > 0) { S.anim -= dt; d.t = (d.t || 0) + dt; }
    if (w === 'gyeongchan') { const r = gcStep(d, S, dt, ph); S.lastHP = d.hp; return r; }
    if (w === 'daegeon') { const r = dgStep(d, S, dt, ph); S.lastHP = d.hp; return r; }
    const B = PAT[w]; if (!B) return false;
    while (S.phaseDone < ph) { S.phaseDone++; banner(B.banner?.[S.phaseDone - 1] || (S.phaseDone === 1 ? '보스 궁극기 단계!' : '보스 광폭화!')); if (S.phaseDone === 1) adds(d, 2, false); }
    if (B.idleHeal && clock - S.hurtAt > B.idleHeal.after) heal(d, S, d.max * B.idleHeal.perSec * dt);
    S.lastHP = d.hp;
    if (S.channel) {
      const C = S.channel;
      if (S.hurtNow) { S.channel = null; recovery(d, S, w, 'heal'); say(d.x, d.y - 130, '회복 끊김!'); }
      else { heal(d, S, d.max * C.amount * dt / C.dur); if (Math.random() < 8 * dt) FXA()?.motes(d.x, d.y - 50, 1, 'leaf'); if ((C.t -= dt) <= 0) { S.channel = null; recovery(d, S, w, 'heal'); } d.phase = 'idle'; return true; }
    }
    if (S.charge) { chargeStep(d, S, dt); return true; }
    if (S.hidden > 0) {
      S.hidden -= dt;
      if (S.hidden <= 0) {   // 플레이어 등 뒤에 나타나 기습
        const fx = Math.sin(p.dir * Math.PI / 4 || 0), fy = Math.cos(p.dir * Math.PI / 4 || 0), q = free(p.x - fx * 60 * K(), p.y - fy * 60 * K(), 34) || d;
        d.x = q.x; d.y = q.y; face19(d, p.x, p.y);
        S.tele = { P: { k: 'slam', dmg: S.ambush, radius: 70 }, t: .4, dur: .4, x: d.x, y: d.y, ang: Math.atan2(p.y - d.y, p.x - d.x), left: 1 };
        say(d.x, d.y - 140, '!', '#ff5a5a');
      }
      return true;
    }
    if (S.tele) { S.tele.t -= dt; if (S.tele.t <= 0) fire(d, S, w); else d.phase = 'idle'; return true; }
    if (S.recover > 0) { S.recover -= dt; d.phase = 'idle'; return true; }
    S.patT -= dt / CFG.storySlow;
    if (S.patT <= 0 && playerHP > 0) {
      const list = ph >= 1 && S.pat % 3 === 2 ? B.ult : B.basic, P = pattern(d, list[S.pat % list.length]); S.pat++;
      const ult = list === B.ult, [t0, t1] = P.tele || (ult ? CFG.ultTele : CFG.tele), tele = (t0 + Math.random() * (t1 - t0)) * enr;
      startTele(d, S, P, tele, P.times || 1);
      S.patT = tele + (P.rest || CFG.gap) * enr + .8 + (P.times > 1 ? (P.times - 1) * ((P.chainTele || CFG.chainTele) + .6) : 0);
      return true;
    }
    return false;
  }
  function chargeStep(d, S, dt) {
    const c = S.charge, st = c.speed * dt, nx = d.x + c.vx * st, ny = d.y + c.vy * st;
    d.phase = 'run'; d.runT = (d.runT || 0) + dt * 2; face19(d, d.x + c.vx * 10, d.y + c.vy * 10);
    if (!valid14(nx, ny, 30)) { c.left = 0; shakeLife = Math.max(shakeLife || 0, .12); shakeT = .12; shakeAmp = Math.max(shakeAmp || 0, 5); } else { d.x = nx; d.y = ny; c.left -= st; }
    if (!c.hit && dist(d, p) < 34 * K() + 20) { c.hit = true; hitP(c.dmg); }
    if (Math.random() < 25 * dt) FXA()?.dust?.(d.x, d.y, 1);
    if (c.left <= 0) {
      S.charge = null; S.patT = Math.max(S.patT, c.rest || 1);
      const C = S.chainAfter; S.chainAfter = null;
      if (C && C.left > 1 && playerHP > 0) startTele(d, S, C.P, chainTele(d, C.P), C.left - 1); else recovery(d, S, who(d), 'charge');
    }
  }

  // ── 경찬 (라이브 gcBossAI) ──
  function gcStep(d, S, dt, ph) {
    const k = K(); S.gcCD = Math.max(0, S.gcCD - dt / CFG.storySlow); face19(d, p.x, p.y);
    if (S.gcImmune > 0) {   // "항복": 무적(체력 고정) 후 반격
      S.gcImmune = Math.max(0, S.gcImmune - dt); d.hp = S.lockHP; d.phase = 'idle';
      S.tele = { P: { k: 'slam', radius: GC.counter.r }, x: d.x, y: d.y, t: S.gcImmune, dur: GC.surrender, ang: 0 };
      if (!S.gcImmune) { S.tele = null; gcStrike(d, GC.counter); S.gcCD = 2.2; banner('경찬: 속았지?'); }
      return true;
    }
    if (S.gcCast) { const c = S.gcCast; c.t -= dt; d.phase = 'idle'; S.tele.t = c.t; if (c.t <= 0) { S.gcCast = null; S.tele = null; gcStrike(d, c); S.gcCD = ph === 2 ? GC.cdEnr : GC.cd; } return true; }
    if (ph > 0 && !S.gcUlt) { S.gcUlt = true; S.gcImmune = GC.surrender; S.lockHP = d.hp; banner('경찬: 나 항복! 항복!!'); return true; }
    const dd = dist(d, p);
    if (dd > 77 * k) {
      const x0 = d.x, y0 = d.y; walk19(d, p.x, p.y, dt, GC.spd);
      if (Math.hypot(d.x - x0, d.y - y0) < GC.spd * dt * .3 && S.gcCD <= 0) {   // 라이브처럼: 길이 막히면 가까운 책상을 부숨
        const b = targs.filter(q => q.sp30 && q.sp30.alive && !q.sp30.fixed && dist(q, d) < 95 * k).sort((x, y) => dist(x, d) - dist(y, d))[0];
        if (b) { window.StoryProps30?.shot(b.x, b.y, 350); anim(d, S); S.gcCD = .9; }
      }
    } else d.phase = 'idle';
    if (S.gcCD <= 0 && dd < GC.reach * k && (typeof clearLine15 !== 'function' || clearLine15(d.x, d.y, p.x, p.y, 3))) {
      const kick = dd < GC.near * k && (++S.gcN % 2 === 1), c = { ...(kick ? GC.kick : GC.song) };
      S.gcCast = c; S.tele = { P: { k: 'slam', radius: c.r }, x: d.x, y: d.y, t: c.t, dur: c.t, ang: 0 }; banner(kick ? '경찬: 선빵 로우킥!' : '경찬: 경찬이의 열창!');
    }
    return true;
  }
  function gcStrike(d, c) {
    const k = K(); anim(d, S_(d));
    if (dist(d, p) <= c.r * k + 14) { hitP(c.dmg); if (c.stun) stunPlayer19(c.stun); }
    for (const q of targs) if (q.sp30 && q.sp30.alive && !q.sp30.fixed && dist(q, d) <= c.r * k + 30) window.StoryProps30?.shot(q.x, q.y, 350);   // 책상도 부숨
    FXA()?.groundRing(d.x, d.y, 10, c.r * k, .35, 'pink'); FXA()?.sparks?.(d.x, d.y - 40, 10, 260, 'pink');
  }

  // ── 대건 (라이브 DG_BOSS.final 요약) ──
  function dgStep(d, S, dt, ph) {
    const k = K(), G = S.dg, dd = dist(d, p); face19(d, p.x, p.y);
    G.q -= dt; G.e -= dt; G.r -= dt; G.atk -= dt; G.rage = Math.max(0, G.rage - dt);
    if (G.guard > 0) { G.guard -= dt; if (S.hurtNow) d.hp += (S.lastHP - d.hp) * DG.eReduce; heal(d, S, d.max * DG.eHeal * dt / DG.eDur); }
    if (S.tele) { S.tele.t -= dt; d.phase = 'idle'; if (S.tele.t <= 0) { const T = S.tele; S.tele = null; const q = free(T.x, T.y, 34) || d; d.x = q.x; d.y = q.y; anim(d, S);
      if (dist(d, p) <= DG.rRadius * k + 14) hitP(DG.rDmg); FXA()?.groundRing(d.x, d.y, 10, DG.rRadius * k, .4, 'white'); shakeLife = Math.max(shakeLife || 0, .22); shakeT = .22; shakeAmp = Math.max(shakeAmp || 0, 8); S.recover = 1.2; } return true; }
    if (S.recover > 0) { S.recover -= dt; d.phase = 'idle'; return true; }
    if (G.swing) { const s = G.swing; s.t -= dt; d.phase = 'idle'; if (s.t <= 0) { G.swing = null; anim(d, S); if (dist(d, p) <= s.reach * k + 14) hitP(s.dmg * (G.rage > 0 ? 1 + DG.qBonus : 1)); FXA()?.sparks?.(d.x + Math.cos(s.ang) * 50, d.y - 40 + Math.sin(s.ang) * 30, 6, 220, 'white'); } return true; }
    if (G.r <= 0 && dd < DG.rRange * k) { G.r = DG.rcd; const l = Math.min(dd, DG.rRange * k), a = Math.atan2(p.y - d.y, p.x - d.x), q = free(d.x + Math.cos(a) * l, d.y + Math.sin(a) * l, 34) || p; S.tele = { P: { k: 'slam', radius: DG.rRadius }, x: q.x, y: q.y, t: DG.rTele, dur: DG.rTele, ang: a }; banner('대건: 공중 회전 내려찍기!'); return true; }
    if (G.q <= 0) { G.q = DG.qcd; G.rage = DG.qDur; banner('대건: 기합!'); say(d.x, d.y - 130, '분노', '#ff7a5a'); }
    if (G.e <= 0 && d.hp / d.max <= DG.eHp) { G.e = DG.ecd; G.guard = DG.eDur; banner('대건: 방어 자세'); say(d.x, d.y - 130, '방어 · 회복', '#9cd7ff'); }
    const reach = DG.kickReach * k;
    if (dd > DG.reach * k) walk19(d, p.x, p.y, dt, DG.spd * (G.rage > 0 ? 1.3 : 1));
    else d.phase = 'idle';
    if (G.atk <= 0 && dd <= reach + 10) {
      const kick = Math.random() < DG.kickChance; G.atk = DG.cycle * (ph === 2 ? CFG.enrage : 1);
      G.swing = { t: kick ? DG.kWind : DG.pWind, reach: kick ? DG.kickReach : DG.reach, dmg: kick ? DG.kick : DG.punch, ang: Math.atan2(p.y - d.y, p.x - d.x), kick };
      S.tele = null;
    }
    return true;
  }

  // ── 공통 진행: 탄·바닥 위험·지연 실행 ──
  function tick(dt) {
    if (!on()) { if (shots.length || hz.length || timers.length) clearAll(); return; }
    clock += dt; slowT = Math.max(0, slowT - dt);
    if (!targs.some(d => who(d) && !d.dead && d.hp > 0)) for (const d of targs) if (d.bsAdd && !d.dead) { d.dead = .6; d.hp = 0; d.counted = true; }
    for (let i = timers.length - 1; i >= 0; i--) { if ((timers[i].t -= dt) <= 0) { const f = timers[i].fn; timers.splice(i, 1); try { f(); } catch (e) { console.error(e); } } }
    for (const b of shots) {
      if (b.turn) { const sp = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx) + b.turn * dt; b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; }
      const st = Math.hypot(b.vx, b.vy) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.left -= st;
      if (!valid14(b.x, b.y + 30, 3) || window.StoryProps30?.shot(b.x, b.y + 30, 40)) { if (b.blast) blast(b); b.left = 0; continue; }
      if (Math.hypot(p.x - b.x, p.y - 40 - b.y) < b.r + 16) { hitP(b.dmg, true); if (b.slow) slowT = Math.max(slowT, b.slow); if (b.blast) blast(b); b.left = 0; }
    }
    shots = shots.filter(b => b.left > 0);
    for (const h of hz) {
      if (h.follow) { h.x = h.follow.x; h.y = h.follow.y; if (h.follow.dead) h.life = 0; }
      if (h.kind === 'trap') { h.t -= dt; if (h.t <= 0 && !h.done) { h.done = true; h.life = .3; if (Math.hypot(p.x - h.x, p.y - h.y) <= h.r + 14) hitP(h.dmg); FXA()?.groundRing(h.x, h.y, 8, h.r, .3, 'pink'); FXA()?.dust?.(h.x, h.y, 5); } if (h.done) h.life -= dt; }
      else if (h.kind === 'pool') { h.life -= dt; const inside = Math.hypot(p.x - h.x, p.y - h.y) <= h.r + 10; if (inside && h.slow) slowT = Math.max(slowT, .2); if ((h.tickT -= dt) <= 0) { h.tickT = h.tick; if (inside) hitP(h.dmg); } }
      else if (h.kind === 'shock') {
        const prev = h.r; h.r += h.speed * dt; const dp = Math.hypot(p.x - h.x, p.y - h.y);
        if (!h.done && dp >= prev - h.w && dp <= h.r + h.w) { const a = Math.atan2(p.y - h.y, p.x - h.x); if (!h.gaps.some(g => angDiff(a, g) < h.gapW)) { h.done = true; hitP(h.dmg); } }
        h.life = h.r < h.max ? 1 : 0;
      }
    }
    hz = hz.filter(h => h.kind === 'trap' ? (!h.done || h.life > 0) : h.life > 0);
    for (const t of texts) t.t += dt; texts = texts.filter(t => t.t < t.life);
  }
  function blast(b) { const r = b.blast * K(); if (Math.hypot(p.x - b.x, p.y - 40 - b.y) <= r + 14) hitP(b.dmg * .6); FXA()?.groundRing(b.x, b.y + 30, 8, r, .3, 'orange'); }
  function clearAll() { shots = []; hz = []; texts = []; timers.length = 0; slowT = 0; for (const d of targs) if (d.bs30) d.bs30 = null; }

  // ── 그리기 ──
  function teleDraw(d) {
    const S = d.bs30, T = S?.tele; if (!T || d.dead) return; const P = T.P, k = K(), q = 1 - Math.max(0, T.t) / (T.dur || 1);
    c.save(); c.lineWidth = 3;
    const red = a => `rgba(255,70,60,${a})`;
    const circ = (x, y, r) => { c.beginPath(); c.ellipse(x, y, r, r * .62, 0, 0, TAU); c.fillStyle = red(.12 + .18 * q); c.fill(); c.strokeStyle = red(.7); c.setLineDash([10, 7]); c.stroke(); c.setLineDash([]); c.beginPath(); c.ellipse(x, y, r * q, r * q * .62, 0, 0, TAU); c.fillStyle = red(.22); c.fill(); };
    if (P.k === 'slam' || P.k === 'shock') circ(T.x, T.y, (P.radius || 100) * k);
    else if (P.k === 'traps' || P.k === 'puddle' || P.k === 'blastLine') for (const s of T.spots || []) circ(s.x, s.y, P.radius * k);
    else if (P.k === 'cone') { c.beginPath(); c.moveTo(d.x, d.y); c.ellipse(d.x, d.y, P.radius * k, P.radius * k * .62, 0, T.ang - P.arc * Math.PI / 360, T.ang + P.arc * Math.PI / 360); c.closePath(); c.fillStyle = red(.15 + .2 * q); c.fill(); c.strokeStyle = red(.7); c.stroke(); }
    else if (P.k === 'charge') { const L = P.dist * k, w = 60; c.translate(d.x, d.y); c.rotate(T.ang); c.fillStyle = red(.12 + .2 * q); c.fillRect(0, -w / 2, L, w); c.strokeStyle = red(.7); c.setLineDash([10, 7]); c.strokeRect(0, -w / 2, L, w); c.setLineDash([]); c.fillStyle = red(.25); c.fillRect(0, -w / 2, L * q, w); }
    else if (P.k === 'aoeHeal' || P.k === 'heal') { const r = (P.radius || 90) * k; c.beginPath(); c.ellipse(d.x, d.y, r, r * .62, 0, 0, TAU); c.strokeStyle = 'rgba(120,255,140,.8)'; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]); }
    else if (P.k === 'zone') circ(d.x, d.y, P.radius * k);
    else { c.beginPath(); c.ellipse(d.x, d.y, 70 * q + 20, (70 * q + 20) * .62, 0, 0, TAU); c.strokeStyle = red(.8); c.stroke(); c.translate(d.x, d.y); c.rotate(T.ang); c.fillStyle = red(.7); c.beginPath(); c.moveTo(90, 0); c.lineTo(66, -12); c.lineTo(66, 12); c.closePath(); c.fill(); }
    c.restore();
  }
  function hzDraw() {
    for (const h of hz) {
      c.save();
      if (h.kind === 'pool') { const a = Math.min(1, h.life * 2); c.globalAlpha = .55 * a; c.beginPath(); c.ellipse(h.x, h.y, h.r, h.r * .62, 0, 0, TAU); c.fillStyle = `rgba(${h.col},.75)`; c.fill(); c.strokeStyle = `rgba(${h.col},1)`; c.lineWidth = 3; c.stroke(); }
      else if (h.kind === 'trap' && !h.done) { c.beginPath(); c.ellipse(h.x, h.y, h.r, h.r * .62, 0, 0, TAU); c.fillStyle = `rgba(${h.col},.28)`; c.fill(); c.strokeStyle = `rgba(${h.col},.9)`; c.lineWidth = 3; c.setLineDash([8, 6]); c.stroke(); }
      else if (h.kind === 'shock') { c.lineWidth = h.w; c.strokeStyle = 'rgba(255,220,120,.75)'; const n = 48; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, mid = (a0 + a1) / 2; if (h.gaps.some(g => angDiff(mid, g) < h.gapW)) continue; c.beginPath(); c.ellipse(h.x, h.y, h.r, h.r * .62, 0, a0, a1); c.stroke(); } }
      c.restore();
    }
  }
  const mapPrev = drawMap14;
  drawMap14 = function () { mapPrev.apply(this, arguments); if (!on()) return; hzDraw(); for (const d of targs) if (d.bs30) teleDraw(d); };
  const airPrev = drawGun15;
  drawGun15 = function () {
    airPrev.apply(this, arguments); if (!on()) return;
    for (const b of shots) {
      c.save();
      if (b.ball) { c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#222'; c.beginPath(); c.arc(b.x, b.y, b.r * .35, 0, TAU); c.fill(); }
      else { c.shadowColor = b.color; c.shadowBlur = 14; c.fillStyle = b.color; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(b.x, b.y, b.r * .45, 0, TAU); c.fill(); }
      c.restore();
    }
    for (const t of texts) { const q = t.t / t.life; c.save(); c.globalAlpha = Math.min(1, 2 * (1 - q)); c.font = 'bold 22px sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#000b'; c.fillStyle = t.color; c.strokeText(t.text, t.x, t.y - q * 30); c.fillText(t.text, t.x, t.y - q * 30); c.restore(); }
  };
  const drawPrev = drawEnemy;
  drawEnemy = function (d) {
    const S = d?.bs30;
    if (S?.hidden > 0) return;                                  // 경수 은신
    if (S?.gcImmune > 0 || S?.dg?.guard > 0 || S?.channel) { const col = S.gcImmune > 0 ? 'rgba(255,255,255,.5)' : S.channel ? 'rgba(120,255,140,.45)' : 'rgba(120,200,255,.45)'; c.save(); c.beginPath(); c.ellipse(d.x, d.y - 50, 60, 80, 0, 0, TAU); c.fillStyle = col; c.globalAlpha = .5 + .2 * Math.sin(clock * 10); c.fill(); c.restore(); }
    if (S?.dg?.rage > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .35; c.fillStyle = '#ff5a3a'; c.beginPath(); c.ellipse(d.x, d.y - 50, 55, 75, 0, 0, TAU); c.fill(); c.restore(); }
    return drawPrev.apply(this, arguments);
  };

  // ── 엔진 연결 ──
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);
  const stepPrev = enemyStep;
  enemyStep = function (dt) { if (on() && !enemyPause && !enemyFailed && !ended14 && !pause14) tick(enemyReal19 || dt); else if (!on() && (shots.length || hz.length)) clearAll(); stepPrev.apply(this, arguments); };
  const msPrev = skillMoveSpeed; skillMoveSpeed = function () { return msPrev.apply(this, arguments) * (slowT > 0 && on() ? .6 : 1); };   // 먹물 웅덩이·둔화탄
  const resetPrev = reset14; reset14 = function () { clearAll(); return resetPrev.apply(this, arguments); };

  window.StoryBosses30 = { CFG, PAT, GC, DG, clearAll, state: () => ({ shots: shots.length, hz: hz.map(h => h.kind), slowT, bosses: targs.filter(d => d.bs30).map(d => ({ kind: d.kind, hp: Math.round(d.hp), pat: d.bs30.pat, tele: d.bs30.tele?.P.k || null, hidden: d.bs30.hidden > 0, charge: !!d.bs30.charge, channel: !!d.bs30.channel })) }) };
})();
