// 월드 레이드 지찬 (라이브 D:\game\index.html 15898~15965행 jcPattern·jcTele·jcExtraTick·raidTick 을 옮김).
// 수치·순서는 라이브 그대로. 거리·속도만 RaidCore.K(1.5)로 환산, 시간·피해는 그대로.
// 그림: v29 웨이브 지찬 카툰(boss-sprites.js 'jichanWave') ×2 크기 + 보라 오라.
(() => {
  'use strict';
  const RC = window.RaidCore, K = RC.K, { dist, angDelta } = RC;
  const KIND = 'raidJichan';
  const NAMES = { gas: '접근 금지', slam: '내려찍기', change: '방향 전환', spin: '회전 돌격', jump: '점프 공격', cans: '콜라캔 투척' };
  const J = {
    spd: .5 * 136 * K, r: 70,
    chase: 146 * K,
    tele: { change: 1.8, spin: .55, other: 1.1, ult: [3, 2.7, 2.4, 2.1] },
    gas: { n: 3, off: 98 * K, r: 75 * K, life: 8, v: 52.5 * K, tick: .5, dmg: 100, poison: 2 },
    slam: { r: 185 * K, dmg: 820, pet: 580 },
    change: { r: 340 * K, arc: .65, dmg: 720, pet: 500, twistAt: .8 },
    ult: { dmg: 1750, pet: 1050, rad: [100, 85, 70, 60].map(v => v * K), target: [220, 230, 245, 250].map(v => v * K), reach: 270 * K },
    spin: { max: 900 * K, min: 120 * K, speed: 470 * K, r: 110 * K, dmg: 660, pet: 220, push: 380 * K },
    jump: { dur: .8, inner: 145 * K, outer: 235 * K, dmg: 950, pet: 325, stun: 2, push: 110 * K, h: 135 * K },
    cans: { dur: 1.5, every: .3, fly: .9, r: 76 * K, dmg: 430, pet: 150, stun: 1, spread: [640 * K, 440 * K], gap: 100 * K },
    rest: 5, cc: 15, combo: [.1, .2, .35, .5],
  };
  // 휴식(나 좀 쉴게…) 중 받는 피해 2배 = 방어 -1. 평타·스킬 피해 계산이 ECFG[kind].def 를 읽는다.
  Object.assign(ECFG, { [KIND]: { name: '지찬', hp: RC.CFG.hp, spd: J.spd, range: 0, dur: 1, hit: .6, damage: 0, color: '#a586ce' } });
  Object.defineProperty(ECFG[KIND], 'def', { enumerable: true, get: () => { const b = RC.R?.boss; return b?.kind === KIND && b.rest > 0 && b.restWhy === 'sleep' ? -1 : 0; } });

  function dailyPool(day) {   // 라이브 jcDailyPool: 날짜로 6개 중 3개
    let seed = 2166136261; for (const ch of day + '-jichan-v1') seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619) >>> 0;
    const a = Object.keys(NAMES); for (let i = a.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = seed % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, 3);
  }
  const kstDay = () => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10);
  const mult = () => 1;   // 월드 레이드: 남은 보스 체력에 관계없이 동일한 공격 피해

  function nextPattern(R, b) {
    if (b.forced) { const k = b.forced; b.forced = null; return k; }
    if (b.queued) { const k = b.queued; b.queued = null; b.inCombo = true; return k; }
    b.inCombo = false; const i = b.patternN++ % 6;
    if (i === 5) return 'ultimate'; if (i === 3) return 'sleep';
    return R.pool[R.poolN++ % R.pool.length];
  }
  function afterNormal(R, b, kind) {
    if (!NAMES[kind] || b.inCombo) return 1.7; const next = b.patternN % 6; if (next === 3 || next === 5) return 1.7;
    const opts = R.pool.filter(k => k !== kind);
    if (opts.length && Math.random() < J.combo[RC.phase() - 1]) { b.queued = opts[Math.floor(Math.random() * opts.length)]; return .45; }
    return 1.7;
  }
  function rushPath(b, ang) {
    let best = null;
    for (const off of [0, Math.PI / 8, -Math.PI / 8, Math.PI / 4, -Math.PI / 4, Math.PI / 2, -Math.PI / 2, Math.PI]) {
      const a = ang + off, dx = Math.cos(a), dy = Math.sin(a); let len = 0;
      for (let d = 6; d <= J.spin.max; d += 6) { if (!RC.valid(b.x + dx * d, b.y + dy * d, b.r)) break; len = d; }
      const q = { ang: a, x: b.x + dx * len, y: b.y + dy * len, len }; if (!best || q.len > best.len) best = q; if (len >= J.spin.min) return q;
    }
    return best;
  }
  // 궁극기 안전지대 3곳 (라이브 raidSafeZones). 플레이어가 실제로 걸어갈 수 있는 곳만.
  function safeZones(R) {
    const ph = RC.phase(), rad = J.ult.rad[ph - 1], target = J.ult.target[ph - 1], G = R.geo, cand = [];
    const add = (x, y) => { if (RC.valid(x, y, 24) && RC.valid(x, y, Math.min(50 * K, rad * .6))) cand.push({ x, y, r: rad }); };
    for (let y = 0; y < G.h; y += 75 * K) for (let x = 0; x < G.w; x += 75 * K) add(x, y);
    for (const d of [260, 245, 230, 215, 200, 180, 155, 125, 95, 65]) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12; add(p.x + Math.cos(a) * d * K, p.y + Math.sin(a) * d * K); }
    const gasNear = q => R.gas.some(g => g.t > 0 && dist(g, q) < g.r + 25);
    const cost = q => Math.abs(dist(p, q) - target) + (gasNear(q) ? 250 : 0);
    const reach = cand.filter(q => dist(p, q) <= J.ult.reach && dist(p, q) > rad + 25 && RC.pathClear(p, q)).sort((a, b) => cost(a) - cost(b));
    const fallback = cand.filter(q => RC.pathClear(p, q)).sort((a, b) => dist(a, p) - dist(b, p));
    const zones = [reach[0] || fallback.find(q => dist(q, p) <= J.ult.reach) || { x: p.x, y: p.y, r: rad }];
    while (zones.length < 3) { let best = null, bd = -1; for (const q of cand) { const d = Math.min(...zones.map(z => dist(z, q))); if (d > bd && d >= rad * 2 + 12 && dist(q, p) > rad + 20 && !gasNear(q)) { best = q; bd = d; } } if (!best) break; zones.push(best); }
    return zones;
  }
  function startTele(R, b, kind) {
    const target20=nearestVictim20(b);const ang = Math.atan2(target20.y - b.y, target20.x - b.x), ph = RC.phase();
    const t = kind === 'ultimate' ? J.tele.ult[ph - 1] : kind === 'change' ? J.tele.change : kind === 'spin' ? J.tele.spin : J.tele.other;
    const a = { kind, t, dur: t, ang };
    if (kind === 'ultimate') { a.safes = safeZones(R); a.facing = b.dir; RC.say('다 나가!! · 가까운 안전지대로!', t); }
    if (kind === 'jump') a.target = RC.freeSpot(target20.x, target20.y, b.r) || { x: b.x, y: b.y };
    if (kind === 'spin') { const q = rushPath(b, ang); a.ang = q.ang; a.target = { x: q.x, y: q.y }; }
    if (kind === 'cans') {
      a.targets = [{ x: target20.x, y: target20.y }];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 25; j++) { const x = target20.x + (Math.random() - .5) * J.cans.spread[0], y = target20.y + (Math.random() - .5) * J.cans.spread[1]; if (RC.valid(x, y, 20) && a.targets.every(z => Math.hypot(z.x - x, z.y - y) > J.cans.gap)) { a.targets.push({ x, y }); break; } }
      while (a.targets.length < 3) a.targets.push(RC.freeSpot(target20.x + (a.targets.length === 1 ? -150 : 150) * K, target20.y, 16) || { x: target20.x, y: target20.y });
    }
    if (kind !== 'ultimate') RC.say(NAMES[kind], 1.1);
    RC.face(b, a.ang); b.tele = a;
  }
  // 예고가 끝난 순간
  function release(R, b, a) {
    const d = dist(b, p), toP = Math.atan2(p.y - b.y, p.x - b.x), m = mult();
    if (['spin', 'jump', 'cans'].includes(a.kind)) { const dur = a.kind === 'spin' ? J.spin.max / J.spin.speed : a.kind === 'jump' ? J.jump.dur : J.cans.dur; b.extra = { ...a, t: dur, dur, from: { x: b.x, y: b.y }, mult: m, hits: new Set(), landed: new Set(), thrown: new Set() }; return; }
    if (a.kind === 'gas') for (let i = 0; i < J.gas.n; i++) { const v = i * 2.094 + a.ang, x = b.x + Math.cos(v) * J.gas.off, y = b.y + Math.sin(v) * J.gas.off; R.gas.push({ x, y, r: J.gas.r, t: J.gas.life, vx: Math.cos(v) * J.gas.v, vy: Math.sin(v) * J.gas.v }); }
    if (a.kind === 'slam') { if (d < J.slam.r) RC.hurt(J.slam.dmg * m); RC.hurtPets(J.slam.pet * m * .5, q => dist(b, q) < J.slam.r); RC.shake(6); }
    if (a.kind === 'change') { if (d < J.change.r && Math.abs(angDelta(toP, a.ang)) < J.change.arc) RC.hurt(J.change.dmg * m); RC.hurtPets(J.change.pet * m * .5, q => dist(b, q) < J.change.r && Math.abs(angDelta(Math.atan2(q.y - b.y, q.x - b.x), a.ang)) < J.change.arc); }
    if (a.kind === 'ultimate') { if (!a.safes.some(z => dist(z, p) <= z.r)) RC.hurt(J.ult.dmg * m); RC.hurtPets(J.ult.pet * m, q => !a.safes.some(z => dist(z, q) <= z.r)); RC.shake(8); }
    R.impact = { kind: a.kind, x: b.x, y: b.y, t: .65, ang: a.ang, safes: a.safes };
    b.cd = afterNormal(R, b, a.kind);
  }
  function tickExtra(R, b, dt) {
    const a = b.extra; a.t = Math.max(0, a.t - dt); const u = 1 - a.t / a.dur;
    if (a.kind === 'spin') {
      const dx = a.target.x - b.x, dy = a.target.y - b.y, n = Math.hypot(dx, dy), step = Math.min(n, J.spin.speed * dt);
      if (n > 1) { const sl = Math.max(1, Math.ceil(step / 7)); for (let j = 0; j < sl; j++) { const nx = b.x + dx / n * step / sl, ny = b.y + dy / n * step / sl; if (!RC.valid(nx, ny, b.r)) { a.t = 0; break; } b.x = nx; b.y = ny; } b.dir = Math.floor((a.dur - a.t) * 16) % 8; b.moving = true; b.runT = (b.runT || 0) + dt * 3; }
      for (const q of [p, ...RC.pets()]) {
        if (dist(b, q) > J.spin.r + 16) continue;
        if (!a.hits.has(q)) { const hit = q === p ? RC.hurt(J.spin.dmg * a.mult) : (damageEnemyVictim18(q, J.spin.pet * a.mult), true); if (hit) a.hits.add(q); }
        if (a.hits.has(q)) { RC.push(q, Math.cos(a.ang), Math.sin(a.ang), J.spin.push * dt); if (q === p) stunPlayer19(.12); }
      }
      if (n < 5) a.t = 0;
    }
    if (a.kind === 'jump') { b.x = a.from.x + (a.target.x - a.from.x) * u; b.y = a.from.y + (a.target.y - a.from.y) * u; b.lift = Math.sin(u * Math.PI) * J.jump.h; }
    if (a.kind === 'cans') {
      const e = a.dur - a.t;
      a.targets.forEach((z, i) => {
        if (!a.thrown.has(i) && e >= i * J.cans.every) a.thrown.add(i);
        if (a.landed.has(i) || e < J.cans.fly + i * J.cans.every) return; a.landed.add(i);
        if (dist(z, p) < J.cans.r) RC.hurt(J.cans.dmg * a.mult, { stun: J.cans.stun, label: '뇌진탕' });
        RC.hurtPets(J.cans.pet * a.mult, q => dist(z, q) < J.cans.r); R.rings.push({ x: z.x, y: z.y, r: J.cans.r, t: .5 }); RC.shake(3);
      });
    }
    if (a.t > 0) return;
    if (a.kind === 'jump') {
      b.lift = 0; const q = RC.freeSpot(a.target.x, a.target.y, b.r) || a.from; b.x = q.x; b.y = q.y;
      const dd = dist(b, p); if (dd <= J.jump.inner) RC.hurt(J.jump.dmg * a.mult, { stun: J.jump.stun, label: '경직' }); else if (dd <= J.jump.outer && RC.hurt(J.jump.dmg * a.mult * .35)) RC.push(p, p.x - b.x, p.y - b.y, J.jump.push);
      RC.hurtPets(J.jump.pet * a.mult, q2 => dist(b, q2) <= J.jump.inner);
      R.rings.push({ x: b.x, y: b.y, r: J.jump.inner, t: .6 }, { x: b.x, y: b.y, r: J.jump.outer, t: .6 }); RC.shake(10);
    }
    b.extra = null; b.cd = afterNormal(R, b, a.kind); R.impact = { kind: a.kind, x: b.x, y: b.y, t: .45 };
  }

  function tick(R, dt) {
    const b = R.boss;
    R.impact && (R.impact.t -= dt); for (const r of R.rings) r.t -= dt; R.rings = R.rings.filter(r => r.t > 0);
    b.cc = Math.max(0, b.cc - dt);
    // 독가스: 벽에 튕기며 떠다님. 0.5초마다 100 + 공격력 -20% 2초
    R.gasTick = Math.max(0, R.gasTick - dt); let poisoned = false;
    for (const g of R.gas) { g.t -= dt; const nx = g.x + g.vx * dt, ny = g.y + g.vy * dt; if (!RC.valid(nx, g.y, 20)) g.vx *= -1; else g.x = nx; if (!RC.valid(g.x, ny, 20)) g.vy *= -1; else g.y = ny; if (g.t > 0 && dist(g, p) < g.r * .8) poisoned = true; }
    if (poisoned && R.gasTick <= 0) { R.gasTick = J.gas.tick; if (RC.hurt(J.gas.dmg)) { if (!(R.poisonUntil > R.t)) RC.text(p.x, p.y - 110, '중독 · 공격력 -20%', '#b2ee6c'); R.poisonUntil = R.t + J.gas.poison; buff('damage', J.gas.poison, .8); } }
    for (const q of RC.pets()) if ((q.gasNext ?? -1) <= R.t && R.gas.some(g => g.t > 0 && dist(g, q) < g.r * .8)) { q.gasNext = R.t + .5; damageEnemyVictim18(q, J.gas.dmg * .25); }
    R.gas = R.gas.filter(g => g.t > 0);
    const ph = RC.phase(); if (R.lastPhase && ph > R.lastPhase) RC.say('지찬이 화났다! · 페이즈 ' + ph, 1.6); R.lastPhase = ph;
    if (b.rest > 0) { b.rest = Math.max(0, b.rest - dt); b.extra = null; return; }
    if (b.extra) { tickExtra(R, b, dt); return; }
    if (b.tele) {
      const a = b.tele; a.t -= dt;
      if (a.kind === 'change' && !a.changed && a.t <= J.change.twistAt) { a.changed = true; a.ang += Math.floor(Math.random() * 8) * Math.PI / 4; RC.face(b, a.ang); }
      if (a.t > 0) return; b.tele = null; release(R, b, a); return;
    }
    if (R.impact?.kind === 'ultimate' && R.impact.t > 0) return;
    if (playerStunned()) { /* 보스는 계속 */ }
    b.cd -= dt;
    if (b.cd > 0) {const q=nearestVictim20(b);if(dist(b,q)>J.chase&&(!buffs.stealth||q!==p))RC.walkTo(b,q.x,q.y,dt,J.spd);else RC.face(b,Math.atan2(q.y-b.y,q.x-b.x));return;}
    const kind = nextPattern(R, b);
    if (kind === 'sleep') { rest(R, b, 'sleep'); return; }
    startTele(R, b, kind);
  }
  const playerStunned = () => false;
  function rest(R, b, why) { b.tele = null; b.extra = null; b.rest = J.rest; b.restWhy = why; b.cc = J.cc; b.cd = 1.4; RC.say(why === 'sleep' ? '나 좀 쉴게… · 받는 피해 2배' : '치킨 먹는 중…', 2); }

  // ---------- 그림 ----------
  let proxy = { kind: 'jichanWave', x: 0, y: 0, dir: 0, angle: 0, phase: 'idle', runT: 0, hp: 1, dead: 0, stun: 0, action19: null };
  function pose(R, b) {
    if (proxy.owner !== b) proxy = { ...proxy, owner: b, hp: b.hp, dead: 0, deathAt: null, action19: null, pose19: null };
    proxy.hp = b.hp;
    if (b.hp <= 0) {
      proxy.deathAt ??= performance.now();
      proxy.dead = Math.max(.001, 1.25 - (performance.now() - proxy.deathAt) / 1000);
    } else { proxy.dead = 0; proxy.deathAt = null; }
    proxy.dir = b.dir || 0; proxy.angle = b.ang ? Math.atan2(Math.cos(b.ang), Math.sin(b.ang)) : 0; proxy.phase = b.moving ? 'run' : 'idle'; proxy.runT = b.runT || 0; proxy.action19 = null;
    const a = b.tele, imp = R.impact?.t > 0 ? R.impact : null;
    if (a) { const T = a.dur; proxy.action19 = { type: ['gas','ultimate'].includes(a.kind) ? 'gas' : 'jichanHit', t: T - a.t, dur: T / .63, hit: false, angle: proxy.angle }; proxy.phase = 'attack'; }
    else if (!b.tele && imp && imp.kind === 'ultimate' && !b.extra) { proxy.action19 = { type: 'gas', t: .63 + Math.max(0,.65 - imp.t)*.55, dur: 1, hit: false, angle: proxy.angle }; proxy.phase = 'attack'; }
    else if (b.extra?.kind === 'jump') { const T = b.extra.dur; proxy.action19 = { type: 'jichanHit', t: T - b.extra.t, dur: T / .63, hit: false, angle: proxy.angle }; proxy.phase = 'attack'; }
    else if (b.extra?.kind === 'spin') { proxy.action19 = { type: 'gas', t: .45, dur: 1, hit: false, angle: proxy.angle }; proxy.phase = 'attack'; }
    else if (!b.tele && imp && imp.kind !== 'ultimate' && imp.kind !== 'gas' && !b.extra) { const T = .65; proxy.action19 = { type: 'jichanHit', t: Math.min(T / .63 - .01, T + (.65 - imp.t)), dur: T / .63, hit: false, angle: proxy.angle }; proxy.phase = 'attack'; }
    else if (b.extra?.kind === 'cans') { const e = b.extra.dur - b.extra.t; proxy.action19 = { type: 'jichanHit', t: (e % .3) / .3 * .63 * 1.2, dur: 1.2, hit: false, angle: proxy.angle }; }
  }
  function drawBoss(R, b) {
    pose(R, b); BossSprites.update([proxy], 1 / 60, 0);
    const lift = b.lift || 0, sleep = b.rest > 0;
    ellipse(b.x, b.y, 95 * (1 - lift / 400), 30 * (1 - lift / 400), '#1d142899');
    const body = { x: b.x, y: b.y - lift };
    const paint = g => { if (!window.RaidHD?.draw(g, proxy, 'jichan', RC.CFG.bossScale) && !BossSprites.draw(g, proxy, 'jichanWave', RC.CFG.bossScale)) { g.fillStyle = '#8c769d'; g.beginPath(); g.ellipse(0, -150, 90, 150, 0, 0, Math.PI * 2); g.fill(); } };
    RC.drawWithAura(body, paint, R.t, RC.phase() > 2 ? 1.35 : 1);
    c.save(); c.textAlign = 'center'; c.font = 'bold 22px sans-serif'; c.fillStyle = '#ffdcad';
    c.fillText(sleep ? (b.restWhy === 'sleep' ? '💤 ' : '🍗 ') + Math.ceil(b.rest) + '초' : '', b.x, b.y - 330);
    if (sleep && b.restWhy === 'sleep') { c.fillStyle = '#a9e0ff'; c.font = 'bold 30px sans-serif'; c.fillText('Z z z', b.x + 90, b.y - 300 - Math.sin(R.t * 3) * 8); }
    c.restore();
  }
  function ringFill(x, y, r, fill, stroke, lw = 3) { c.beginPath(); c.ellipse(x, y, r, r, 0, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
  const fogCanvas = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; const x = cv.getContext('2d'), v = x.createRadialGradient(48, 48, 3, 48, 48, 46); v.addColorStop(0, '#d5ff8cc9'); v.addColorStop(.35, '#94db38aa'); v.addColorStop(.7, '#4da83255'); v.addColorStop(1, '#37751800'); x.fillStyle = v; x.fillRect(0, 0, 96, 96); return cv; })();
  function drawFloor(R) {
    const b = R.boss, a = b.tele, ex = b.extra;
    c.save();
    // 충격 고리
    const imp = R.impact?.t > 0 ? R.impact : null;
    if (imp && imp.kind !== 'gas') { const u = 1 - imp.t / .65; c.globalAlpha = (1 - u) * .65; c.strokeStyle = '#eeb2ff'; c.lineWidth = 7 * (1 - u) + 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(imp.x, imp.y, 25 + u * (imp.kind === 'ultimate' ? 430 * K : 185 * K) + i * 20, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1; }
    for (const r of R.rings) { c.globalAlpha = r.t / .6; c.strokeStyle = '#ffb3a0'; c.lineWidth = 5; c.beginPath(); c.arc(r.x, r.y, r.r, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1;
    // 가스
    for (const g of R.gas) { const fade = Math.min(1, g.t / .7); for (let i = 0; i < 12; i++) { const u = i * 2.399 + R.t * .28, rad = g.r * (.16 + .30 * (i % 4) / 3), sz = g.r * (.85 + .25 * Math.sin(R.t * 1.4 + i)); c.globalAlpha = fade * .72; c.drawImage(fogCanvas, g.x + Math.cos(u) * rad - sz / 2, g.y + Math.sin(u) * rad * .7 - sz / 2, sz, sz); } } c.globalAlpha = 1;
    // 예고
    const T = ex || a;
    if (T?.kind === 'spin') { c.lineWidth = 220 * K; c.strokeStyle = '#ff454542'; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(T.target.x, T.target.y); c.stroke(); ringFill(T.target.x, T.target.y, J.spin.r, '#ff45453b', '#ff776e'); }
    if (T?.kind === 'jump') { ringFill(T.target.x, T.target.y, J.jump.outer, '#ffb04126', '#ffd07b'); ringFill(T.target.x, T.target.y, J.jump.inner, '#ff454553', '#ff776e'); }
    if (T?.kind === 'cans') T.targets.forEach((z, i) => { if (!ex || !ex.landed.has(i)) ringFill(z.x, z.y, J.cans.r, '#ff45453b', '#ff776e'); });
    if (a?.kind === 'slam') ringFill(b.x, b.y, J.slam.r, '#f4415144', '#ff7a70');
    if (a?.kind === 'change') { c.beginPath(); c.moveTo(b.x, b.y); c.arc(b.x, b.y, J.change.r, a.ang - J.change.arc, a.ang + J.change.arc); c.closePath(); c.fillStyle = '#f4415144'; c.fill(); c.strokeStyle = '#ff7a70'; c.lineWidth = 3; c.stroke(); }
    if (a?.kind === 'gas') ringFill(b.x, b.y, 175 * K, '#9be76e33', '#b2ef64');
    if (a?.kind === 'ultimate') {
      c.save(); c.fillStyle = '#8f1fbe44'; c.beginPath(); c.rect(0, 0, R.geo.w, R.geo.h); for (const z of a.safes) { c.moveTo(z.x + z.r, z.y); c.arc(z.x, z.y, z.r, 0, Math.PI * 2, true); c.closePath(); } c.fill('evenodd');
      const q = 1 - a.t / a.dur; c.strokeStyle = '#f2a0ff'; c.lineWidth = 8; c.globalAlpha = .9; c.beginPath(); c.arc(b.x, b.y, 90 + q * 145 * K, 0, Math.PI * 2); c.stroke(); c.restore();
      for (const z of a.safes) { const gr = c.createRadialGradient(z.x, z.y, 0, z.x, z.y, z.r); gr.addColorStop(0, '#1376c854'); gr.addColorStop(.8, '#39c9ff4a'); gr.addColorStop(1, '#73eaff90'); ringFill(z.x, z.y, z.r, gr, '#a9f5ff', 4); }
    }
    c.restore();
  }
  function drawAir(R) {
    const ex = R.boss.extra; if (ex?.kind !== 'cans') return;
    ex.targets.forEach((z, i) => {
      if (ex.landed.has(i)) return; const u = Math.max(0, Math.min(1, (ex.dur - ex.t - i * J.cans.every) / J.cans.fly)); if (u <= 0) return;
      const x = ex.from.x + (z.x - ex.from.x) * u, y = ex.from.y + (z.y - ex.from.y) * u - Math.sin(u * Math.PI) * 220 - 200 * (1 - u);
      c.save(); c.translate(x, y); c.rotate(u * 12); c.fillStyle = '#cf2027'; c.fillRect(-12, -20, 24, 40); c.fillStyle = '#e2e3e1'; c.fillRect(-12, -20, 24, 5); c.fillRect(-12, 15, 24, 5); c.fillStyle = '#fff'; c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.fillText('COLA', 0, 3); c.restore();
    });
  }

  // ---------- 아이템: 에너지 드링크·치킨·궁극기 충전팩 (라이브 지찬 보급 테이블) ----------
  function useItem(id, R) {
    const b = R.boss;
    if (id === 2) {
      if (b.cc > 0 || b.rest > 0) { RC.say('지찬이 행동 제어 면역 중!', 1.4); return false; }
      if (dist(b, p) > 380 * K) { RC.say('치킨은 지찬 가까이에서 써야 해!', 1.4); return false; }
      rest(R, b, 'chicken'); RC.text(b.x, b.y - 300, '🍗', '#ffdb96'); return true;
    }
    return undefined;   // 1·4 는 공통 처리
  }

  RC.register('jichan', {
    kind: KIND, name: '지찬', radius: J.r, drops: [1, 2, 4], intro: '지찬이 레이드 시작!',
    // 입장 연출 (대사는 초안 · 사용자 확인 전). gate = 철문 열린 구멍 (정규화)
    introScene: { from: 'sofa', to: [.50, .45], gate: [.435, .735, .565, .865], lines: ['…누가 내 낮잠을 깨워?', '방해하지 마. 시끄러워.', '귀찮게… 금방 끝내 주지.'] },
    patterns: [...Object.keys(NAMES), 'sleep', 'ultimate'], patternNames: { ...NAMES, sleep: '휴식', ultimate: '다 나가!!' },
    // 입장 화면 안내 (수치는 위 J 그대로). off = 오늘 안 나오는 패턴
    guide(day) {
      const pool = dailyPool(day || kstDay()), G = {
        gas: ['☁', `독가스 ${J.gas.n}덩이를 뿜는다. 안에 있으면 0.5초마다 ${J.gas.dmg} 피해 + 중독`],
        slam: ['⬇', `주변을 내려찍어 원형 범위에 ${J.slam.dmg} 피해`],
        change: ['↩', `${J.tele.change}초 예고 뒤 앞을 휩쓸다가 방향을 튼다. ${J.change.dmg} 피해`],
        spin: ['🌀', `회전하며 돌격. ${J.spin.dmg} 피해 + 밀쳐냄`],
        jump: ['⤴', `뛰어올라 도넛 모양으로 착지. ${J.jump.dmg} 피해 + ${J.jump.stun}초 기절`],
        cans: ['🥫', `${J.cans.dur}초 동안 콜라캔 연속 투척. ${J.cans.dmg} 피해 + ${J.cans.stun}초 기절`],
      };
      return [...Object.keys(NAMES).map(k => ({ icon: G[k][0], name: NAMES[k], desc: G[k][1], off: !pool.includes(k) })),
        { icon: '💤', name: '휴식', desc: `패턴 사이 ${J.rest}초 쉰다. 이때 받는 피해 2배 — 몰아칠 기회` },
        { icon: '‼', name: '다 나가!!', desc: `전체 공격 ${J.ult.dmg}. 바닥에 뜨는 가까운 안전지대로 피하세요`, hot: true },
        { icon: '🔥', name: '분노', desc: '체력이 줄수록 페이즈가 오르고 피해가 12%씩 늘어난다' }];
    },
    setup(R) {
      const b = R.boss; Object.assign(b, { cd: 1.2, patternN: 0, rest: 0, cc: 0, tele: null, extra: null, lift: 0 });
      R.gas = []; R.rings = []; R.gasTick = 0; R.poolN = 0;
      R.pool = window.raidQAJichanAll ? Object.keys(NAMES) : dailyPool(kstDay());
      BossSprites.load('jichan_wave'); window.RaidHD?.load('jichan');
      RC.say('오늘의 지찬: ' + R.pool.map(k => NAMES[k]).join(' · '), 3);
    },
    tick, drawBoss, drawFloor, drawAir, useItem,
    danger: q => { const R = RC.R; return R.gas.some(g => dist(g, q) < g.r); },
    status: R => { const b = R.boss; return `페이즈 ${RC.phase()} · ${b.tele ? (NAMES[b.tele.kind] || '다 나가!!') + ' 준비' : b.rest > 0 ? (b.restWhy === 'sleep' ? '휴식 · 받는 피해 2배' : '치킨 먹는 중') : '추적'}${R.poisonUntil > R.t ? ' · 중독' : ''}`; },
    force(R, k) { const b = R.boss; b.tele = b.extra = null; b.rest = 0; if (k === 'sleep') rest(R, b, 'sleep'); else { b.forced = k; b.cd = 0; } },
    qaState: R => ({ pool: R.pool, tele: R.boss.tele?.kind || null, extra: R.boss.extra?.kind || null, rest: R.boss.rest, gas: R.gas.length }),
  });
})();

