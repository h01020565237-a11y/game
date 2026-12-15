// 현곤 경기장 14~19웨이브 소환사 2명과 소환수 (2026-12-13, 챗지피티 11~30 패키지 + 2차 확정 디자인).
// 등장: 14~16웨이브 로사(뱀 소환), 17~19웨이브 로사·로이(독가스 소환) 혼합. 기존 경기장 적 사이에 섞여 나온다.
// 소환사: 중거리 유지 → 소환 예고 0.8초 → 소환구 투척 → 떨어진 자리에 소환수. 직접 공격 없음.
//   소환사 1명당 소환수 1마리, 전장 전체 소환수 최대 4마리, 소환 간격 8초. 소환사가 죽으면 날아가던 소환구도 사라지고 더는 소환 안 함.
//   벽 안·플레이어 발밑(60px 안)에는 소환하지 않는다.
// 독가스: 떠다니며 거리 유지 → 부풀기 예고 0.7초 → 목표 자리에 독가스 2.5초, 0.5초마다 0.15D. 공격 간격 4초, 이동 0.75V.
//   독가스가 겹쳐도 한 장판 피해만. 장판 밖으로 나오면 다음 틱부터 피해 없음.
// 뱀: 기어서 쫓아옴 → 웅크리기 예고 0.45초 → 물기 0.65D + 출혈 3초(1초마다 0.12D). 공격 간격 2.2초, 이동 1.1V.
//   회피·무적으로 피하면 출혈 없음. 출혈은 쌓이지 않고 남은 시간만 갱신.
// 소환수 처치는 웨이브 목표·골드에 안 들어감 (반복 파밍 방지).
// 그림: 소환사는 기존 유지. 소환수는 첨부 GLB에서 추출한 8방향 2D 포즈를 사용.
// 기준값(경기장 환산): D=26, V=205. 체력은 요청서에 없어 임시값.
(() => {
  'use strict';
  const STAGE = 1;   // STAGES17 의 현곤 경기장
  const D = 26, V = 205, GAS = 'arena_gas', SNAKE = 'arena_snake';
  const TRAINERS = {
    arena_snake_trainer: { name: '로사', minion: SNAKE, from: 14, color: '#c2407e' },
    arena_gas_trainer: { name: '로이', minion: GAS, from: 17, color: '#8f6cc9' },
  };
  for (const [k, t] of Object.entries(TRAINERS)) {
    ECFG[k] = { name: t.name, hp: 170, spd: 96, range: 70, dur: 1, hit: .5, damage: 0, def: .04, color: t.color };
    ECFG[k + '_elite'] = { ...ECFG[k], name: '정예 ' + t.name, spd: 96 * 1.15 };
  }
  ECFG[GAS] = { name: '독가스', hp: 110, spd: .75 * V, range: 70, dur: 1, hit: .5, damage: 0, def: 0, color: '#86b04a' };
  ECFG[SNAKE] = { name: '뱀', hp: 110, spd: 1.1 * V, range: 70, dur: 1, hit: .5, damage: 0, def: 0, color: '#3f8a7a' };
  const SUMMON = { first: 3, every: 8, wind: .8, hold: .3, fly: .45, perOwner: 1, total: 4, keep: [200, 320], noFeet: 60 };
  const CLOUD = { first: 1.5, every: 4, wind: .7, life: 2.5, tick: .5, damage: .15 * D, r: 72, reach: 260, keep: [140, 220] };
  const BITE = { first: 1, every: 2.2, wind: .45, total: .8, reach: 46, range: 60, half: .9, damage: .65 * D, bleed: 3, bleedTick: 1, bleedDamage: .12 * D };
  const SHARE = 0.2, LIMIT = 2;   // 일반 등장 중 소환사 비율, 종류마다 동시에 최대 2명
  enemyLoad.then(() => { for (const k of [...Object.keys(TRAINERS), GAS, SNAKE]) for (const s of Object.keys(EF)) EIM[k + '_' + s] ??= EIM['arena_card_fan_' + s]; });

  const kindOf = d => typeof d?.kind==='string'?baseKind18(d.kind):'', isTrainer = d => !!TRAINERS[kindOf(d)], isMinion = d => kindOf(d) === GAS || kindOf(d) === SNAKE;
  window.isArenaSummon36=d=>isTrainer(d)||isMinion(d);
  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () {
    if (map14 !== STAGE || refWave17(waveNo) >= 20 || Math.random() >= SHARE) return spawnPrev();
    const pool = Object.keys(TRAINERS).filter(k => refWave17(waveNo) >= TRAINERS[k].from && targs.filter(d => eligible(d) && kindOf(d) === k).length < LIMIT);
    if (!pool.length) return spawnPrev();
    const d = spawnEnemy(pool[Math.floor(Math.random() * pool.length)]); if (d) normalSpawns18++; return d || spawnPrev();
  };
  const deathPrev = enemyDeath;
  enemyDeath = function (d) { if (isMinion(d) && !d.counted) { d.counted = true; deathFragments15(d); return; } return deathPrev(d); };

  let orbs = [], clouds = [], poisonT = 0, poisonShow = 0, bleedT = 0, bleedTick = 0;
  const victims = () => [p, ...allies.filter(a => a.hp > 0 && a.t > 0 && a.role !== 'healer' && !a.o.ghost)];
  function summonSpot(d) {
    const dx = p.x - d.x, dy = p.y - d.y, len = Math.hypot(dx, dy) || 1, base = Math.atan2(dx, dy);
    for (const [k, off] of [[.55, 0], [.45, .5], [.45, -.5], [.35, 1], [.35, -1], [.25, 1.6], [.25, -1.6]]) {
      const a = base + off, r = Math.max(70, len * k), x = d.x + Math.sin(a) * r, y = d.y + Math.cos(a) * r;
      if (valid14(x, y, 18) && Math.hypot(x - p.x, y - p.y) >= SUMMON.noFeet && !targs.some(t => eligible(t) && Math.hypot(t.x - x, t.y - y) < 30)) return { x, y };
    }
    return null;
  }
  const minionCount = owner => targs.filter(t => eligible(t) && isMinion(t) && (owner == null || t.owner === owner)).length + orbs.filter(o => owner == null || o.owner === owner).length;
  const away = (d, dist, spd, dt) => { let dx = (d.x - p.x) / (dist || 1), dy = (d.y - p.y) / (dist || 1); if (!valid14(d.x + dx * 30, d.y + dy * 30, 20)) [dx, dy] = [-dy, dx]; enemyMove14(d, dx, dy, spd * dt, p); d.phase = 'run'; d.runT += dt; };

  function stepTrainer(d, dt, e, tempo) {
    d.cool = d.cool ?? SUMMON.first;
    if (d.sm) {
      const a = d.sm; a.t += dt * tempo;
      if (a.t >= SUMMON.wind && !d.hitDone) {   // 투척 순간 (그림도 이때 던지는 자세로 바뀜)
        d.hitDone = true; const spot = summonSpot(d);
        if (spot && minionCount(d.id) < SUMMON.perOwner && minionCount() < SUMMON.total) orbs.push({ sx: d.x + Math.sin(d.angle) * 20, sy: d.y + Math.cos(d.angle) * 20, x: spot.x, y: spot.y, t: 0, owner: d.id, kind: TRAINERS[kindOf(d)].minion });
      }
      if (a.t >= SUMMON.wind + SUMMON.hold) { d.sm = null; d.phase = 'idle'; d.t = 0; }
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (!d.cool && dist <= SUMMON.keep[1] + 40 && clear && minionCount(d.id) < SUMMON.perOwner && minionCount() < SUMMON.total && summonSpot(d)) {
      face19(d, p.x, p.y); d.phase = 'attack'; d.t = 0; d.hitDone = false; d.sm = { t: 0 }; d.cool = SUMMON.every; return;
    }
    if (dist < SUMMON.keep[0]) { away(d, dist, spd, dt); face19(d, p.x, p.y); return; }
    if (dist <= SUMMON.keep[1] && clear) { face19(d, p.x, p.y); d.phase = 'idle'; return; }
    walk19(d, p.x, p.y, dt, spd);
  }
  function stepGas(d, dt, e, tempo) {
    d.cool = d.cool ?? CLOUD.first; d.runT += dt;   // 떠 있는 흔들림
    if (d.puff) {
      d.puff.t += dt * tempo;
      if (d.puff.t >= CLOUD.wind) { clouds.push({ x: d.puff.x, y: d.puff.y, t: CLOUD.life, owner: d.id }); d.puff = null; d.phase = 'idle'; d.cool = CLOUD.every; }
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (!d.cool && dist <= CLOUD.reach && clear) { face19(d, p.x, p.y); d.phase = 'attack'; d.hitDone = false; d.puff = { t: 0, x: p.x, y: p.y }; return; }
    if (dist < CLOUD.keep[0]) { away(d, dist, spd, dt); return; }
    if (dist <= CLOUD.keep[1] && clear) { face19(d, p.x, p.y); d.phase = 'idle'; return; }
    walk19(d, p.x, p.y, dt, spd);
  }
  function stepSnake(d, dt, e, tempo) {
    d.cool = d.cool ?? BITE.first;
    if (d.bite) {
      const a = d.bite; a.t += dt * tempo;
      if (a.t >= BITE.wind && !d.hitDone) {
        d.hitDone = true;
        const dx = p.x - d.x, dy = p.y - d.y, dist = Math.hypot(dx, dy), diff = Math.abs(((Math.atan2(dx, dy) - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (dist <= BITE.range + (p.r || 16) && diff <= BITE.half) {
          const dodged = evade14 > 0 || buffs.invuln;
          damageEnemyVictim18(p, BITE.damage * a.factor);
          if (!dodged) { bleedT = BITE.bleed; ring(p.x, p.y, 18, '#d8283a', .25); }   // 같은 출혈은 시간만 갱신
        }
      }
      if (a.t >= BITE.total) { d.bite = null; d.phase = 'idle'; d.t = 0; d.cool = BITE.every - BITE.total; }   // 물기 시작부터 다음 물기까지 2.2초
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (dist <= BITE.reach + (p.r || 16) && clear) {
      if (!d.cool) { face19(d, p.x, p.y); d.phase = 'attack'; d.t = 0; d.hitDone = false; d.bite = { t: 0, angle: d.angle, factor: d.kind.endsWith('_elite') ? 1.25 : 1 }; return; }
      face19(d, p.x, p.y); d.phase = 'idle'; return;
    }
    walk19(d, p.x, p.y, dt, spd);
  }
  function step(d, dt) {
    if (!isTrainer(d) && !isMinion(d)) return false;
    if (!(dt > 0)) return true;
    if (enemyMode === 'showcase') { d.phase = 'idle'; return true; }
    if (d.stop > 0) return true;
    if (d.stun > 0) { d.sm = d.puff = d.bite = null; d.phase = 'idle'; d.t = 0; return true; }
    const e = ECFG[d.kind], tempo = (d.rhythm18 > 0 ? 1.18 : 1) * (d.kind.endsWith('_elite') ? 1.15 : 1);
    d.rhythm18 = Math.max(0, (d.rhythm18 || 0) - dt); if (d.cool != null) d.cool = Math.max(0, d.cool - dt);
    if (buffs.stealth && !d.sm && !d.puff && !d.bite) { d.phase = 'idle'; return true; }
    (kindOf(d) === GAS ? stepGas : kindOf(d) === SNAKE ? stepSnake : stepTrainer)(d, dt, e, tempo); return true;
  }
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);

  function tick(dt) {
    if (!(dt > 0)) return;
    for (const o of orbs) {
      if (!targs.some(t => t.id === o.owner && eligible(t))) { o.t = -1; continue; }   // 소환사가 죽으면 소환 취소
      o.t += dt; if (o.t < SUMMON.fly) continue;
      o.t = -1; if (minionCount() - orbs.length >= SUMMON.total) continue;
      if (!ECFG[o.kind] || !Number.isFinite(o.x) || !Number.isFinite(o.y) || !valid14(o.x,o.y,18)) continue;
      const g = spawnEnemy(o.kind, o.x, o.y, o.owner); if (g) { g.cool = o.kind === GAS ? CLOUD.first : BITE.first; g.arenaMinion36=true; g.dir=0; g.angle=0; g.runT=0; g.phase='idle'; face19(g,p.x,p.y); ring(o.x, o.y, 34, '#b18be0', .35); }
    }
    orbs = orbs.filter(o => o.t >= 0);
    for (const g of clouds) g.t -= dt;
    clouds = clouds.filter(g => g.t > 0);
    // 독가스: 겹쳐도 한 장판만, 플레이어가 장판 안에 있으면 0.5초마다 한 번
    const inside = clouds.some(g => Math.hypot(p.x - g.x, (p.y - g.y) / .7) <= CLOUD.r);
    if (inside) { poisonT += dt; if (poisonT >= CLOUD.tick) { poisonT -= CLOUD.tick; damageEnemyVictim18(p, CLOUD.damage); poisonShow = 1.2; } } else poisonT = 0;
    for (const a of victims()) if (a !== p) { const g = clouds.find(g => Math.hypot(a.x - g.x, (a.y - g.y) / .7) <= CLOUD.r); if (g) { a.gasT = (a.gasT || 0) + dt; if (a.gasT >= CLOUD.tick) { a.gasT -= CLOUD.tick; damageEnemyVictim18(a, CLOUD.damage); } } else a.gasT = 0; }
    poisonShow = Math.max(0, poisonShow - dt);
    // 출혈: 1초마다
    if (bleedT > 0) { bleedT = Math.max(0, bleedT - dt); bleedTick += dt; if (bleedTick >= BITE.bleedTick) { bleedTick -= BITE.bleedTick; damageEnemyVictim18(p, BITE.bleedDamage); } } else bleedTick = 0;
  }
  const stepPrev = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !pending14 && !exit14 && !travel17 && !ended14) tick(dt); stepPrev(dt); };
  const clearAll = () => { orbs = []; clouds = []; poisonT = 0; poisonShow = 0; bleedT = 0; bleedTick = 0; };
  const resetPrev = reset14; reset14 = function () { clearAll(); resetPrev(); };
  const advancePrev = advance14; advance14 = function () { clearAll(); advancePrev(); };

  // 바닥: 독가스 장판(판정과 같은 타원), 부풀기 예고, 물기 예고(부채꼴), 소환 자리 예고
  const mapPrev = drawMap14; drawMap14 = function () {
    mapPrev(); const now = performance.now() / 1000;
    for (const g of clouds) {
      const fade = Math.min(1, g.t / .3, (CLOUD.life - g.t) / .2 + .2);
      c.save(); c.globalAlpha = .55 * fade; c.fillStyle = '#7fb83a55'; c.strokeStyle = '#9ad14a'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(g.x, g.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.globalAlpha = .35 * fade; c.fillStyle = '#b6e06a';
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + now * .8, r = CLOUD.r * (.35 + .3 * ((i * 37) % 10) / 10); c.beginPath(); c.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * .7 - 6, 12 + 4 * Math.sin(now * 3 + i), 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    for (const d of targs) {
      if (!eligible(d)) continue;
      if (d.puff) { const q = Math.min(1, d.puff.t / CLOUD.wind); c.save(); c.strokeStyle = '#9ad14a'; c.fillStyle = '#7fb83a'; c.globalAlpha = .15; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .35; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r * q, CLOUD.r * .7 * q, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .7; c.setLineDash([6, 5]); c.lineWidth = 2; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
      if (d.bite && !d.hitDone) { const q = Math.min(1, d.bite.t / BITE.wind), ang = Math.PI / 2 - d.bite.angle, r = BITE.range; c.save(); c.fillStyle = '#ff3b30'; c.globalAlpha = .12; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r, ang - BITE.half, ang + BITE.half); c.closePath(); c.fill(); c.globalAlpha = .3; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r * q, ang - BITE.half, ang + BITE.half); c.closePath(); c.fill(); c.restore(); }
      if (d.sm && !d.hitDone) { const q = Math.min(1, d.sm.t / SUMMON.wind); c.save(); c.globalAlpha = .35 + .4 * q; c.strokeStyle = '#c59cff'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y - 40, 10 + 8 * q, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
    for (const o of orbs) { c.save(); c.globalAlpha = .45; c.strokeStyle = '#c59cff'; c.setLineDash([5, 5]); c.beginPath(); c.arc(o.x, o.y, 26, 0, Math.PI * 2); c.stroke(); c.restore(); }
  };
  // 공중: 날아가는 소환구, 플레이어 상태(독·출혈) 표시
  const tag = (text, color, k, row) => { c.save(); c.globalAlpha = Math.min(1, k); c.fillStyle = '#1e1a1acc'; c.beginPath(); c.roundRect(p.x - 22 + row * 46 - (row ? 23 : 0), p.y - 112, 44, 16, 6); c.fill(); c.fillStyle = color; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.fillText(text, p.x + row * 46 - (row ? 23 : 0), p.y - 100); c.restore(); };
  const gunPrev = drawGun15; drawGun15 = function () {
    gunPrev(); if (travel17 || exit14) return;
    for (const o of orbs) { const q = Math.min(1, o.t / SUMMON.fly), x = o.sx + (o.x - o.sx) * q, y = o.sy + (o.y - o.sy) * q - 70 * Math.sin(q * Math.PI) - 30 * (1 - q); c.save(); c.shadowColor = '#b07cff'; c.shadowBlur = 12; c.fillStyle = '#c9a6ff'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f3eaff'; c.beginPath(); c.arc(x - 2, y - 2, 3, 0, Math.PI * 2); c.fill(); c.restore(); }
    const shows = []; if (poisonShow > 0) shows.push(['독', '#b6e06a', poisonShow * 2]); if (bleedT > 0) shows.push([`출혈 ${Math.ceil(bleedT)}`, '#ff6b78', 1]);
    shows.forEach(([t, col, k], i) => tag(t, col, k, shows.length > 1 ? i : 0));
  };

  // 임시 그림 (정식 그림 전까지). 독가스 = 둥근 연기 덩어리 + 가는 노란 눈. 뱀 = 청록 몸통 + 주황 배 + 짧은 꼬리.
  function drawGas(cx, d, z, dead) {
    const t = performance.now() / 1000 + (d.id || 0), bob = Math.sin(d.runT * 3 + d.id) * 4, swell = d.puff ? 1 + .25 * Math.min(1, d.puff.t / CLOUD.wind) : 1, k = z * .9 * swell;
    const spread = dead ? 1 + (1 - Math.min(1, d.dead / 1.25)) * 1.5 : 1;
    cx.save(); cx.translate(0, -34 * z + bob);
    cx.fillStyle = '#00000022'; cx.beginPath(); cx.ellipse(0, 34 * z - bob, 18 * z, 6 * z, 0, 0, Math.PI * 2); cx.fill();
    const blobs = [[0, 0, 17], [-13, 4, 11], [13, 3, 12], [-6, -11, 10], [8, -10, 9], [0, 10, 11]];
    for (const [i, [bx, by, br]] of blobs.entries()) { const w = Math.sin(t * 2 + i) * 1.5; cx.fillStyle = i % 2 ? '#6f8f3a' : '#7a6a9e'; cx.strokeStyle = '#2a1f25'; cx.lineWidth = 2; cx.beginPath(); cx.arc(bx * k * spread, by * k * spread, (br + w) * k, 0, Math.PI * 2); cx.fill(); cx.stroke(); }
    for (const [i, [bx, by, br]] of blobs.entries()) { cx.fillStyle = i % 2 ? '#a7c95c' : '#a493c9'; cx.beginPath(); cx.arc((bx - 2) * k * spread, (by - 3) * k * spread, br * .55 * k, 0, Math.PI * 2); cx.fill(); }
    if (!dead) { cx.fillStyle = '#ffe14a'; for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(s * 6 * k, -2 * k, 3.6 * k, 1.6 * k, s * .35, 0, Math.PI * 2); cx.fill(); } }
    cx.restore();
  }
  function drawSnake(cx, d, z, dead) {
    const a = d.angle || 0, fx = Math.sin(a), fy = Math.cos(a) * .55, side = fx < 0 ? -1 : 1, k = z * .85;
    const strike = d.bite ? (d.bite.t < BITE.wind ? -.35 * d.bite.t / BITE.wind : Math.max(0, 1 - (d.bite.t - BITE.wind) / .2)) : 0;   // 웅크렸다가 앞으로 튀어나감
    const wig = dead ? 0 : Math.sin(d.runT * 9) * (d.phase === 'run' ? 5 : 1.5), pts = [];
    for (let i = 0; i < 9; i++) { const s = i / 8, back = (1 - s) * 34 - s * 0, perp = Math.sin(s * 5 + d.runT * 8) * wig; pts.push([(-fx * back + fy * perp) * k, (-fy * back - fx * perp * .5) * k - (dead ? 3 : 8 * s) * k]); }
    const hx = pts[8][0] + fx * (10 + 16 * strike) * k, hy = pts[8][1] + fy * (10 + 16 * strike) * k - (dead ? 0 : 6 + 6 * Math.max(0, -strike)) * k;
    cx.save(); cx.fillStyle = '#00000022'; cx.beginPath(); cx.ellipse(0, 2, 24 * z, 7 * z, 0, 0, Math.PI * 2); cx.fill();
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    const path = () => { cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) cx.lineTo(q[0], q[1]); cx.lineTo(hx, hy); };
    cx.strokeStyle = '#2a1f25'; cx.lineWidth = 15 * k; path(); cx.stroke();
    cx.strokeStyle = '#3f8a7a'; cx.lineWidth = 11 * k; path(); cx.stroke();
    cx.strokeStyle = '#f0a04b'; cx.lineWidth = 4 * k; path(); cx.stroke();
    cx.fillStyle = '#2a1f25'; for (let i = 1; i < 8; i += 2) { cx.beginPath(); cx.arc(pts[i][0], pts[i][1] - 3 * k, 2.2 * k, 0, Math.PI * 2); cx.fill(); }
    cx.fillStyle = '#3f8a7a'; cx.strokeStyle = '#2a1f25'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(hx, hy, 11 * k, 8 * k, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    if (!dead) { cx.fillStyle = '#fff2a8'; cx.beginPath(); cx.arc(hx + side * 4 * k, hy - 3 * k, 2.6 * k, 0, Math.PI * 2); cx.fill(); cx.fillStyle = '#2a1f25'; cx.fillRect(hx + side * 4 * k - .8, hy - 5 * k, 1.6, 4 * k); }
    if (strike > .2 && !dead) { cx.strokeStyle = '#ffffff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(hx + fx * 8 * k, hy - 2 * k); cx.lineTo(hx + fx * 12 * k, hy + 4 * k); cx.stroke(); }
    cx.restore();
  }
  // Original uploaded GLBs -> 48x48 cells, 8 directions, rows idle/move/attack/faint.
  // No 3D runtime or extra attack hitboxes. Retain the old drawing as a load-error fallback.
  const minionSheets36 = { [GAS]: new Image(), [SNAKE]: new Image() };
  minionSheets36[GAS].src = 'assets/menu21/arena_gas36.png';
  minionSheets36[SNAKE].src = 'assets/menu21/arena_snake36.png';
  function drawMinion36(cx,d,z,dead,kind,fallback){
    const im=minionSheets36[kind];
    if(failedMinionArt36.has(kind)||!im.complete||im.naturalWidth!==384||im.naturalHeight!==192){fallback(cx,d,z,dead);return;}
    z=Number.isFinite(z)&&z>0?z:1;const gas=kind===GAS,dir=((Math.round(Number.isFinite(d.dir)?d.dir:(Number.isFinite(d.angle)?d.angle:0)/(Math.PI/4))%8)+8)%8;
    let row=0,dx=0,dy=0,stretch=1,wide=(gas?82:94)*z;
    if(dead){row=3;dy=gas?-3*z:0;}
    else if(gas){
      dy=(-13+Math.sin((d.runT||0)*3+(d.id||0))*3)*z;
      if(d.puff){const q=Math.min(1,d.puff.t/CLOUD.wind);row=q>.38?2:0;stretch=1+.16*q;}
      else row=Math.floor((d.runT||0)*4)%2;
    }else{
      if(d.bite){const q=d.bite.t;row=q>=BITE.wind?2:0;const strike=q<BITE.wind?-.25*q/BITE.wind:Math.max(0,1-(q-BITE.wind)/.2);dx=Math.sin(d.bite.angle)*12*z*strike;dy=Math.cos(d.bite.angle)*6*z*strike;stretch=q<BITE.wind?1-.12*q/BITE.wind:1;}
      else if(d.phase==='run'){row=Math.floor((d.runT||0)*8)%2;dx=Math.sin((d.runT||0)*10)*1.4*z;dy=Math.sin((d.runT||0)*8)*1.1*z;}
    }
    const k=wide/48;
    cx.save();
    try {
      cx.imageSmoothingEnabled=false;
      cx.fillStyle='#24202c33';cx.beginPath();cx.ellipse(0,0,(gas?19:24)*z,6*z,0,Math.PI*2);cx.fill();
      cx.drawImage(im,dir*48,row*48,48,48,dx-24*k*stretch,dy-34*k*stretch,wide*stretch,wide*stretch);
    } catch(e) { failedMinionArt36.add(kind); console.warn('[소환수 이미지 오류]',kind,e); }
    finally { cx.restore(); }
    if(failedMinionArt36.has(kind))fallback(cx,d,z,dead);
  }
  const failedMinionArt36 = new Set();
  const MINION_ART = {
    [GAS]:(cx,d,z,dead)=>drawMinion36(cx,d,z,dead,GAS,drawGas),
    [SNAKE]:(cx,d,z,dead)=>drawMinion36(cx,d,z,dead,SNAKE,drawSnake)
  };
  // The snake/gas do not have humanoid frame manifests. Draw them directly, without EIM,
  // BossSprites, EnemyArt wrappers, or temporary action19 flags. Keep health bars in world space.
  const drawEnemyPrev = drawEnemy;
  function drawArenaMinion36(d){
    if(d.dead<0||!Number.isFinite(d.x)||!Number.isFinite(d.y))return;
    const kind=kindOf(d),dead=d.dead>0,z=1;
    c.save();try{
      c.translate(d.x,d.y);
      if(dead)c.globalAlpha*=Math.min(1,d.dead/.5);
      if(!dead&&d.flash>0)c.filter='brightness(2.8)';
      MINION_ART[kind](c,d,z,dead);
    }finally{c.restore();}
    if(dead)return;
    const y=d.y-70,w=38,ratio=Number.isFinite(d.max)&&d.max>0?Math.max(0,Math.min(1,d.hp/d.max)):0;
    c.save();try{
      c.fillStyle='#402d2b';c.fillRect(d.x-w/2,y,w,5);
      c.fillStyle='#c94f43';c.fillRect(d.x-w/2+1,y+1,(w-2)*ratio,3);
      c.font='bold 11px system-ui';c.textAlign='center';c.strokeStyle='#302b26';c.lineWidth=3;
      c.strokeText(ECFG[kind].name,d.x,y-3);c.fillStyle='#fff4d9';c.fillText(ECFG[kind].name,d.x,y-3);
    }finally{c.restore();}
  }
  drawEnemy = function(d){
    if(isMinion(d))return drawArenaMinion36(d);
    if(!isTrainer(d)||d.action19)return drawEnemyPrev(d);
    d.action19=true;try{return drawEnemyPrev(d);}finally{delete d.action19;}
  };
  window.qaSummoner = { summon: SUMMON, cloud: CLOUD, bite: BITE, trainers: TRAINERS, state: () => ({ orbs: orbs.length, clouds: clouds.length, minions: minionCount(), bleed: bleedT, artFallback:[...failedMinionArt36] }) };
})();
