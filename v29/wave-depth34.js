// wave-depth34.js — 21웨이브부터 정예·보스 추가 패턴 (2026-12-15 사용자 요청: "21웨이브부터 AI 수준이나 보스 & 정예 패턴을 바꿀 필요가 있어"). wave-ai30.js 뒤에 로드.
// 기존 공격은 그대로 두고, 쉬는 틈에 아래 패턴을 끼워 넣는다.
//   구조: 위험 구역(HZ: 원·줄·퍼지는 고리·탄) ← 패턴(MOVES: 언제 어떤 구역을 만드는지) ← 배정표(CFG.elite / CFG.boss)
// 규칙: 모든 공격은 바닥 예고 뒤에 판정. 예고가 끝나기 전에 조준이 고정된다. 회차가 올라가도 예고 시간은 줄이지 않고 쉬는 시간만 줄인다 (기획서 1장).
// 수치는 모두 임시값 → CFG 만 고치면 된다. 피해에는 웨이브 공격 배율(waveAtk30)이 따로 곱해진다.
// 끄기: localStorage juyeop.qa.waveDepth34 = 'off'
(() => {
  'use strict';
  const TAU = Math.PI * 2, RED = '#ff3b30';
  const CFG = {
    on: true, from: 21,
    elite: {
      cd: [[81, 4.2], [41, 4.8], [31, 5.5], [26, 6.2], [21, 7]], first: [1.5, 3.5], range: 400,
      pool: [[31, ['charge', 'slam', 'fan', 'drop']], [26, ['charge', 'slam', 'fan']], [21, ['charge', 'slam']]],
      moves: [[41, 2], [21, 1]],          // 한 정예가 번갈아 쓰는 패턴 수
      together: 2, gap: .45,              // 동시에 예고하는 정예 수, 예고 사이 최소 간격(초)
    },
    // 보스: 체력 구간(100~65 / 65~35 / 35~0%)마다 쓰는 패턴과 쉬는 시간. 1회차 10·20웨이브 보스는 그대로(21부터 적용).
    boss: {
      phases: [.65, .35], first: 3,
      jichanWave: { cd: [5.5, 4.2, 3], moves: [['jump', 'cans'], ['jump', 'cans', 'rush'], ['jump', 'rush', 'cans', 'jump2']] },
      giseopBoss: { cd: [6, 4.8, 3.6], moves: [['snipe'], ['snipe', 'call'], ['snipe2', 'call', 'bombard']] },
      teacher: { cd: [5.5, 4.2, 3], moves: [['chalk', 'rush'], ['chalk', 'rush', 'shout'], ['chalk2', 'rush', 'shout']] },
      costumeBoss: { cd: [5.5, 4.2, 3.2], moves: [['balls'], ['balls', 'call'], ['balls2', 'call']] },
    },
    // 2회차부터 다른 구역 적이 지원군으로 섞인다 (앞 맵에는 원거리·돌진 적이 없어 협공이 안 됨). share = 비율, max = 동시에 최대 수
    guest: { from: 41, share: .25, max: 5, kinds: [['yakuza_gunner', 'arena_card_fan', 'paengo_drunk'], ['yakuza_club', 'paengo_drunk', 'yakuza_gunner'], ['yakuza_gunner', 'yakuza_club', 'arena_card_fan'], ['paengo_dancer', 'arena_scientist', 'paengo_drunk']] },
    loopCd: .9,                           // 회차마다 보스 쉬는 시간 ×0.9 (바닥 .7)
    dmg: { charge: 62, slam: 72, fan: 34, drop: 58, jump: 110, wave: 60, cans: 62, rush: 85, snipe: 130, bombard: 70, chalk: 36, shout: 70, balls: 60 },
  };
  try { if (localStorage.getItem('juyeop.qa.waveDepth34') === 'off') CFG.on = false; } catch (_) { }
  const NAMES = { charge: '돌진', slam: '강타', fan: '부채 사격', drop: '연속 투하', jump: '점프 공격', jump2: '연속 점프', cans: '콜라캔 투척', rush: '돌진', snipe: '저격', snipe2: '연속 저격', call: '지원 호출', bombard: '무차별 포격', chalk: '분필 난사', chalk2: '분필 연사', shout: '호통', balls: '몬스터볼 난사', balls2: '몬스터볼 폭격' };
  const by = rows => rows.find(([w]) => waveNo >= w)?.[1];
  const rnd = (a, b) => a + Math.random() * (b - a), clamp01 = v => Math.max(0, Math.min(1, v));
  const on = () => CFG.on && enemyMode === 'wave' && waveNo >= CFG.from && !window.raidWorld && !window.StoryRun30?.active?.();
  const dirTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const V = () => window.WaveAI30?.P || { vx: 0, vy: 0 };
  const ahead=(t,d)=>{const q=d?.act34?.target20|| (d?nearestVictim20(d):p);if(q!==p)return {x:q.x,y:q.y};const v=V(),x=p.x+v.vx*t,y=p.y+v.vy*t;return valid14(x,y,18)?{x,y}:{x:p.x,y:p.y};};   // 플레이어가 t초 뒤 있을 자리
  const victims = () => [p, ...allies.filter(a => a.hp > 0 && a.t > 0  && !a.o.ghost)];
  const sfx = (n, vol = .7) => window.Sfx33?.play(n, { vol, gap: 120 });
  const shake = (t, a) => { if (enabled('shake')) { shakeLife = shakeT = Math.max(shakeT || 0, t); shakeAmp = Math.max(shakeAmp || 0, a); } };

  // ── 위험 구역 ────────────────────────────────────────────
  let HZ = [];
  const add = o => { HZ.push({ t: 0, ...o }); return HZ.at(-1); };
  const circle = (d, x, y, r, wind, dmg, o = {}) => add({ k: 'circle', owner: d.id, x, y, r, wind, dmg, ...o });
  const lane = (d, ang, len, w, wind, dmg, o = {}) => add({ k: 'lane', owner: d.id, src: d, x: d.x, y: d.y, ang, len, w, wind, dmg, ...o });
  const wave = (d, x, y, max, dmg) => add({ k: 'ring', owner: d.id, x, y, r: 40, max, v: 250, w: 20, dmg, hit: new Set() });
  const bolt = (d, ang, dmg, spd = 330, left = 430) => add({ k: 'bolt', owner: d.id, x: d.x + Math.cos(ang) * 24, y: d.y + Math.sin(ang) * 24, dx: Math.cos(ang), dy: Math.sin(ang), spd, left, dmg });
  const hurt = (v, n, projectile) => { if (v === p && projectile) window.Wear27?.projectile(); damageEnemyVictim18(v, n); };
  const inLane = (z, q, pad = 12) => { const dx = q.x - z.x, dy = q.y - z.y, u = dx * Math.cos(z.ang) + dy * Math.sin(z.ang); return u > -10 && u < z.len && Math.abs(dy * Math.cos(z.ang) - dx * Math.sin(z.ang)) < z.w + pad; };
  function laneLength(x, y, ang, max) { let l = 0; for (; l < max; l += 14) if (!valid14(x + Math.cos(ang) * l, y + Math.sin(ang) * l, 3)) break; return Math.max(60, l); }
  const STEP = {
    circle(z, dt) {
      z.t += dt; if (z.t < z.wind) return true;
      ring(z.x, z.y, z.r, z.col || '#ff9a5a', .28); sfx('boom', z.r > 100 ? .8 : .45); if (z.r > 100) shake(.2, 5);
      if (z.dmg) for (const v of victims()) if (Math.hypot(v.x - z.x, v.y - z.y) <= z.r) hurt(v, z.dmg);
      z.done?.(); return false;
    },
    lane(z, dt) {
      z.t += dt;
      if (z.track && z.t < z.wind - z.lock) { const q = ahead(.12,z.src), a = dirTo(z.src, q); z.ang = a; z.x = z.src.x; z.y = z.src.y; z.len = laneLength(z.x, z.y, a, z.max); }
      if (z.t < z.wind) return true;
      if (z.dmg && !z.fired) { z.fired = true; sfx('shot_sniper', .9); shake(.12, 4); for (const v of victims()) if (inLane(z, v)) hurt(v, z.dmg, true); }
      return z.dmg ? z.t < z.wind + .16 : false;
    },
    ring(z, dt) {
      z.r += z.v * dt;
      for (const v of victims()) if (!z.hit.has(v) && Math.abs(Math.hypot(v.x - z.x, v.y - z.y) - z.r) < z.w && clearLine15(z.x, z.y, v.x, v.y, 2)) { z.hit.add(v); hurt(v, z.dmg); }
      return z.r < z.max;
    },
    bolt(z, dt) {
      const n = Math.min(z.left, z.spd * dt);
      for (let i = 0; i < n;) { const s = Math.min(8, n - i); z.x += z.dx * s; z.y += z.dy * s; i += s; if (!valid14(z.x, z.y, 3)) return false; const v = victims().find(q => Math.hypot(q.x - z.x, q.y - z.y) < 21); if (v) { hurt(v, z.dmg, true); ring(z.x, z.y, 15, '#ffb35a', .16); return false; } }
      return (z.left -= n) > 0;
    },
  };

  // ── 패턴: start(적) → { total, pose(보스 그림), at:[[초, 함수]…], move(dt, 진행) } ─────────────
  const barrage = (d, n, every, wind, r, dmg, o = {}) => Array.from({ length: n }, (_, i) => [.35 + i * every, () => {
    const target=d.act34?.target20||nearestVictim20(d),q=i%3===2?{x:target.x+rnd(-120,120),y:target.y+rnd(-80,80)}:ahead(wind*.55,d); circle(d, q.x, q.y, r, wind, dmg, o);
  }]);
  function dash(d, wind, time, speed, w, dmg, again = 0) {   // 줄 예고 → 돌진. again = 이어서 다시 조준하는 횟수
    const one = wind + time + .25, hit = new Set(); let ang = 0;
    const aim = () => { hit.clear(); const q = ahead(.25,d); ang = dirTo(d, q); lane(d, ang, speed * time + 30, w, wind, 0); face19(d, q.x, q.y); };
    return { total: one * (again + 1) + .3, at: Array.from({ length: again + 1 }, (_, i) => [i * one, aim]),
      move(dt, t) { const u = t % one; if (t >= one * (again + 1) || u < wind || u > wind + time) return; d.phase = 'run'; d.runT += dt * 1.6;
        enemyMove14(d, Math.cos(ang), Math.sin(ang), speed * dt, { x: d.x + Math.cos(ang) * 99, y: d.y + Math.sin(ang) * 99 });
        for (const v of victims()) if (!hit.has(v) && Math.hypot(v.x - d.x, v.y - d.y) < w + 18) { hit.add(v); hurt(v, dmg); ring(v.x, v.y, 20, '#ff8a5a', .2); } } };
  }
  function leap(d, times, ringMax) {   // 뛰어올라 예측 자리에 착지 → 퍼지는 충격파
    const one = 1.35, air = [.35, 1.05]; let from, to;
    return { total: one * times + .25, pose: 'jichanHit', fly: t => { const u = (t % one - air[0]) / (air[1] - air[0]); return t < one * times && u > 0 && u < 1 ? Math.sin(u * Math.PI) * 130 : 0; },
      at: Array.from({ length: times }, (_, i) => [i * one, () => {
        const q = ahead(.6,d); from = { x: d.x, y: d.y }; to = valid14(q.x, q.y, 22) ? q : from; face19(d, to.x, to.y);
        circle(d, to.x, to.y, 112, air[1], CFG.dmg.jump, { done: () => wave(d, to.x, to.y, ringMax, CFG.dmg.wave) });
      }]),
      move(dt, t) { const u = clamp01((t % one - air[0]) / (air[1] - air[0])); if (from && t < one * times) { d.x = from.x + (to.x - from.x) * u; d.y = from.y + (to.y - from.y) * u; } } };
  }
  const fan = (d, n, half, dmg, spd) => { const a = dirTo(d,d.act34?.target20||nearestVictim20(d)); for (let i = 0; i < n; i++) bolt(d, a + (n > 1 ? (i / (n - 1) * 2 - 1) * half : 0), dmg, spd); sfx('shot', .7); };
  const snipe = (d, n) => ({ total: 1.25 * n + .35, pose: 'burst', at: Array.from({ length: n }, (_, i) => [i * 1.25, () => lane(d, dirTo(d,d.act34?.target20||nearestVictim20(d)), 400, 14, 1.15, CFG.dmg.snipe, { track: true, lock: .35, max: 760 })]) });
  const reinforce = kinds => d => ({ total: 1, pose: d.kind === 'costumeBoss' ? 'snorlax' : 'crane', at: [[.6, () => {
    if (targs.filter(q => eligible(q) && q.owner === d.id).length >= 2) return;
    kinds.forEach((k, i) => { const m = spawnNear19(d, k, i * Math.PI * 2 / kinds.length, 95); if (m) ring(m.x, m.y, 40, '#ffd36a', .4); });
  }]] });
  const MOVES = {
    charge: d => dash(d, .7, .38, 640, 26, CFG.dmg.charge),
    slam: d => ({ total: 1.35, at: [[0, () => circle(d, d.x, d.y, 122, .9, CFG.dmg.slam)]] }),
    fan: d => ({ total: 1.2, warn: { wind: .7, half: .5, range: 300 }, at: [[.7, () => fan(d, 5, .5, CFG.dmg.fan)]] }),
    drop: d => ({ total: 1.5, at: barrage(d, 3, .35, .95, 60, CFG.dmg.drop, { fall: 'can' }) }),
    jump: d => leap(d, 1, 300), jump2: d => leap(d, 3, 230),
    cans: d => ({ total: 2, pose: 'jichanHit', at: barrage(d, 5, .28, .95, 66, CFG.dmg.cans, { fall: 'can' }) }),
    rush: d => dash(d, .75, .5, 620, 34, CFG.dmg.rush, 1),
    snipe: d => snipe(d, 1), snipe2: d => snipe(d, 3),
    call: d => reinforce(d.kind === 'giseopBoss' ? ['yakuza_brawler_elite', 'yakuza_club'] : ['arena_bug_catcher', 'arena_bug_catcher_elite'])(d),
    bombard: d => ({ total: 2.6, pose: 'crane', at: barrage(d, 8, .24, 1, 70, CFG.dmg.bombard, { fall: 'shell' }) }),
    chalk: d => ({ total: 1.5, pose: 'cue', warn: { wind: .75, half: .7, range: 330 }, at: [[.75, () => fan(d, 7, .7, CFG.dmg.chalk)]] }),
    chalk2: d => ({ total: 2.1, pose: 'cue', warn: { wind: .75, half: .7, range: 330 }, at: [[.75, () => fan(d, 7, .7, CFG.dmg.chalk)], [1.1, () => fan(d, 6, .6, CFG.dmg.chalk)], [1.45, () => fan(d, 7, .7, CFG.dmg.chalk)]] }),
    shout: d => ({ total: 1.8, pose: 'belt', at: [[0, () => circle(d, d.x, d.y, 100, .9, CFG.dmg.shout, { done: () => wave(d, d.x, d.y, 340, CFG.dmg.wave) })]] }),
    balls: d => ({ total: 2, pose: 'ball', at: barrage(d, 5, .28, .95, 62, CFG.dmg.balls, { fall: 'ball' }) }),
    balls2: d => ({ total: 2.8, pose: 'ball', at: barrage(d, 9, .24, .95, 62, CFG.dmg.balls, { fall: 'ball' }) }),
  };

  // ── 배정·진행 ────────────────────────────────────────────
  const isElite = d => !d.boss18 && !d.prop && d.kind.endsWith('_elite') && !isCostume18(d.kind) && !window.isArenaSummon36?.(d);
  const busy = d => d.action19 || d.yk || d.pg || d.arena20 || d.cover || d.phase === 'attack' || d.intro19 > 0;
  let lastStart = 9, clock = 0;
  const acting = () => targs.filter(d => d.act34 && eligible(d) && !d.boss18).length;
  const bossWarns = () => boss18 && eligible(boss18) && (boss18.act34 || boss18.action19);
  function phaseOf(d) { const k = d.hp / d.max, [a, b] = CFG.boss.phases; return k > a ? 0 : k > b ? 1 : 2; }
  function start(d, type) {
    const m = MOVES[type](d); const q=nearestVictim20(d);d.act34={type,t:0,n:0,...m,target20:q};d.phase='attack';d.t=0;d.hitDone=true;face19(d,q.x,q.y);
    if (!d.boss18) lastStart = clock;
  }
  function tryStart(d, dt) {
    const B = d.boss18 && CFG.boss[d.kind], E = isElite(d); if (!B && !E) return false;
    d.cd34 = (d.cd34 ?? (B ? CFG.boss.first : rnd(...CFG.elite.first))) - dt;
    if (B) {
      const ph = phaseOf(d);
      if ((d.ph34 ?? 0) < ph) { d.ph34 = ph; d.n34 = 0; d.cd34 = Math.min(d.cd34, .6); ring(d.x, d.y, 130, RED, .6); skillFx.push({ type: 'text', x: d.x, y: d.y - 150, t: 1.1, life: 1.1, color: '#ff8a7a', text: ph === 2 ? '격분!' : '흥분!' }); }
      if (d.cd34 > 0 || busy(d) || buffs.stealth) return false;
      const set = B.moves[ph]; d.n34 = (d.n34 ?? 0); start(d, set[d.n34++ % set.length]);
      d.cd34 = B.cd[ph] * Math.max(.7, Math.pow(CFG.loopCd, loop17(waveNo) - 1)); return true;
    }
    if (d.cd34 > 0 || busy(d) || buffs.stealth) return false;
    if (acting() >= CFG.elite.together || clock - lastStart < CFG.elite.gap || bossWarns()) return false;
    const q=nearestVictim20(d),l=Math.hypot(q.x-d.x,q.y-d.y);if(l>CFG.elite.range||!clearLine15(d.x,d.y,q.x,q.y,4)) return false;
    const pool = by(CFG.elite.pool), n = by(CFG.elite.moves); d.n34 = (d.n34 ?? 0);
    const type = pool[(d.id + d.n34 % n) % pool.length]; if (type === 'slam' && l > 150 || type === 'charge' && l < 70) return false;
    d.n34++; start(d, type); d.cd34 = by(CFG.elite.cd) + rnd(0, 1.2); return true;
  }
  function act(d, dt) {
    const a = d.act34; a.t += dt; d.phase = 'attack'; d.hitDone = true; d.t = Math.min(.98, a.t / a.total) * (ECFG[d.kind].dur || 1);
    while (a.n < a.at.length && a.t >= a.at[a.n][0]) a.at[a.n++][1]();
    a.move?.(dt, a.t);
    if (a.t >= a.total) { d.act34 = null; d.phase = 'idle'; d.t = 0; d.cool = Math.max(d.cool || 0, .35); }
    return true;
  }
  const specialPrev = specialEnemy19;
  specialEnemy19 = function (d, dt) {
    if (!on()) { d.act34 = null; return specialPrev.apply(this, arguments); }
    if (d.act34) return act(d, dt > 0 ? dt : 0);
    if (dt > 0 && tryStart(d, dt)) return true;
    return specialPrev.apply(this, arguments);
  };
  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () {
    const G = CFG.guest;
    if (on() && waveNo >= G.from && Math.random() < G.share && targs.filter(d => d.guest34 && eligible(d)).length < G.max) {
      const set = G.kinds[map14] || G.kinds[0], d = spawnEnemy(set[Math.floor(Math.random() * set.length)]); if (d) { d.guest34 = true; normalSpawns18++; } return d;
    }
    return spawnPrev.apply(this, arguments);
  };
  const stepPrev = enemyStep;
  enemyStep = function (dt) {
    const r = stepPrev.apply(this, arguments), real = enemyReal19 || dt;
    if (HZ.length && !on()) HZ = [];
    if (real > 0 && on() && !enemyPause && !enemyFailed && !pending14 && !exit14 && !travel17 && !ended14) {
      clock += real; const ids = new Set(targs.filter(eligible).map(d => d.id)), now = HZ; HZ = [];
      const keep = now.filter(z => ids.has(z.owner) && STEP[z.k](z, real)); HZ = keep.concat(HZ);   // 판정 중 새로 생긴 구역(충격파)도 유지
    }
    return r;
  };
  const clear = () => { HZ = []; lastStart = -9; clock = 0; };
  const resetPrev = reset14; reset14 = function () { clear(); return resetPrev.apply(this, arguments); };
  const advPrev = advance14; advance14 = function () { clear(); return advPrev.apply(this, arguments); };

  // ── 그리기: 바닥 예고 ─────────────────────────────────────
  const floorPrev = drawMap14;
  drawMap14 = function () {
    floorPrev.apply(this, arguments); if (!on()) return;
    for (const z of HZ) {
      const q = clamp01(z.t / (z.wind || 1)); c.save(); c.fillStyle = RED; c.strokeStyle = '#ff5a3a';
      if (z.k === 'circle') {
        c.globalAlpha = .13; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.fill(); c.globalAlpha = .3; c.beginPath(); c.arc(z.x, z.y, z.r * q, 0, TAU); c.fill();
        c.globalAlpha = .7; c.lineWidth = 2.5; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke();
      } else if (z.k === 'lane') {
        c.translate(z.x, z.y); c.rotate(z.ang);
        if (z.fired) { c.globalAlpha = 1 - (z.t - z.wind) / .16; c.fillStyle = '#ffe9b0'; c.fillRect(0, -z.w * .6, z.len, z.w * 1.2); c.fillStyle = '#fff'; c.fillRect(0, -z.w * .25, z.len, z.w * .5); }
        else { const locked = !z.track || z.t >= z.wind - z.lock; c.globalAlpha = locked ? .3 : .12; c.fillRect(0, -z.w, z.len * (z.track ? 1 : q), z.w * 2); c.globalAlpha = .65; c.lineWidth = locked ? 2.5 : 1.5; if (!locked) c.setLineDash([10, 8]); c.strokeRect(0, -z.w, z.len, z.w * 2); }
      } else if (z.k === 'ring') {
        c.globalAlpha = .75 * (1 - z.r / z.max * .5); c.lineWidth = z.w; c.strokeStyle = '#ff7a4a'; c.beginPath(); c.arc(z.x, z.y, z.r, 0, TAU); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffe2b0'; c.beginPath(); c.arc(z.x, z.y, z.r + z.w * .5, 0, TAU); c.stroke();
      }
      c.restore();
    }
    for (const d of targs) {   // 부채 예고
      const a = d.act34, w = a?.warn; if (!w || !eligible(d) || a.t >= w.wind) continue; const q = a.t / w.wind, g = dirTo(d,d.act34?.target20||nearestVictim20(d));
      c.save(); c.fillStyle = RED; c.strokeStyle = '#ff5a3a'; c.globalAlpha = .12 + .16 * q; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, w.range, g - w.half, g + w.half); c.closePath(); c.fill(); c.globalAlpha = .6; c.lineWidth = 2; c.stroke(); c.restore();
    }
  };
  // ── 그리기: 날아가는 것 ───────────────────────────────────
  const airPrev = drawGun15;
  drawGun15 = function () {
    airPrev.apply(this, arguments); if (!on() || travel17 || exit14) return;
    for (const z of HZ) {
      if (z.k === 'bolt') { c.save(); c.translate(z.x, z.y - 40); c.rotate(Math.atan2(z.dy, z.dx)); c.fillStyle = 'rgba(255,90,42,.45)'; c.fillRect(-14, -5.5, 28, 11); c.fillStyle = '#fff3d2'; c.fillRect(-11, -3, 22, 6); c.restore(); ellipse(z.x, z.y, 5, 2, '#22272b55'); }
      else if (z.k === 'circle' && z.fall && z.wind - z.t < .5) {
        const h = (z.wind - z.t) / .5 * 330; c.save(); c.translate(z.x, z.y - h - 10); c.rotate(z.t * 9);
        if (z.fall === 'ball' && ballIm15.complete && ballIm15.naturalWidth) c.drawImage(ballIm15, -15, -15, 30, 30);
        else if (z.fall === 'can') { c.fillStyle = '#cf2027'; c.fillRect(-9, -14, 18, 28); c.fillStyle = '#e2e3e1'; c.fillRect(-9, -14, 18, 4); c.fillRect(-9, 10, 18, 4); }
        else { c.fillStyle = '#3d4a2e'; c.strokeStyle = '#1d2418'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 8, 15, 0, 0, TAU); c.fill(); c.stroke(); }
        c.restore();
      }
    }
    for (const d of targs) {   // 패턴 이름
      const a = d.act34; if (!a || !eligible(d) || a.t > 1.1) continue; const y = d.y - 95 * enemyScale19(d) - 20;
      c.save(); c.font = `bold ${d.boss18 ? 15 : 12}px system-ui`; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#241d23'; c.strokeText(NAMES[a.type], d.x, y); c.fillStyle = d.boss18 ? '#ffb0a0' : '#ffe08a'; c.fillText(NAMES[a.type], d.x, y); c.restore();
    }
  };
  // 점프 높이, 보스 공격 그림(기존 공격 동작을 빌려 씀)
  const enemyPrev = drawEnemy;
  drawEnemy = function (d) {
    const h = d.act34?.fly?.(d.act34.t) || 0; if (!(h > 0) || d.dead > 0) return enemyPrev.apply(this, arguments);
    ellipse(d.x, d.y, 30, 10, '#22272b55'); c.save(); c.translate(0, -h); try { return enemyPrev.apply(this, arguments); } finally { c.restore(); }
  };
  if (window.BossSprites) {
    const draw = BossSprites.draw;
    BossSprites.draw = function (g, d) {
      const a = d?.act34; if (!a?.pose || d.dead > 0 || d.phase === 'run') return draw.apply(this, arguments);
      const real = d.action19; d.action19 = { type: a.pose, t: a.t, dur: a.total, angle: d.angle, range: 0, half: 0 };
      try { return draw.apply(this, arguments); } finally { d.action19 = real; }
    };
  }

  // 측정용: 자리 (x, y) 가 T초 뒤 얼마나 위험한지 (자동 플레이 봇이 읽음)
  function risk(x, y, T) {
    let s = 0; const q = { x, y };
    for (const z of HZ) {
      if (z.k === 'circle' && Math.hypot(x - z.x, y - z.y) < z.r + 18) s += 30 + 30 * clamp01(z.t / z.wind);
      else if (z.k === 'lane' && inLane(z, q, 26)) s += 50;
      else if (z.k === 'ring' && Math.abs(Math.hypot(x - z.x, y - z.y) - (z.r + z.v * T)) < z.w + 16) s += 45;
      else if (z.k === 'bolt' && Math.hypot(x - z.x - z.dx * z.spd * T, y - z.y - z.dy * z.spd * T) < 42) s += 40;
    }
    return s;
  }
  window.Depth34 = { CFG, MOVES: Object.keys(MOVES), risk, state: () => ({ hz: HZ.map(z => z.k), acting: targs.filter(d => d.act34).map(d => d.kind + ':' + d.act34.type) }), force: (d, type) => start(d, type) };
})();
