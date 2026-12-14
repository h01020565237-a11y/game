// wave-ai30.js — 웨이브 적 생성 간격·생성 방향·접근 AI (2026-12-14, Juyeop_Gear_AI_Claude.md 2장). wave-tune30.js 뒤에 로드.
// 원칙: 기존 이동(enemyMove14 + 길찾기 nav15)·공격 판정은 그대로 두고, 멀리 있는 일반 적의 "목표 지점"만 역할에 따라 바꾼다.
//   가까워지면(ENGAGE 안) 원래대로 플레이어를 직접 추적·공격 → 목표 지점에서 서성이지 않음.
// 대상: 웨이브 모드의 일반 적(보스·코스튬 소환형·스토리 부하·레이드 제외). 스토리·레이드 판에서는 아무것도 안 바꾼다.
// 비교 시험: WaveAI30.CFG.spawn / .dir / .move 를 따로 끌 수 있다 (localStorage juyeop.qa.waveAI30 = 'off' 면 전부 끔).
(() => {
  'use strict';
  const CFG = {
    spawn: true, dir: true, move: true,
    // 현재 생존 적 수 → 다음 생성 간격(초). 원래 식(웨이브별)보다 느려지지는 않게 min 을 쓴다.
    interval: [[3, .20], [7, .35], [12, .50], [Infinity, .625]],
    // 생성 방향 (플레이어 진행 방향 기준): 전방 35%, 좌·우 측면 합 40%, 후방 25%. 부채꼴 ±halfDeg
    dirWeights: { front: .35, left: .20, right: .20, back: .25 }, halfDeg: 40,
    // 플레이어와의 거리. 330~760 은 봇 측정에서 너무 빨리 몰려서(W15 생존 37초 → 24초) 480~1000 으로. 원래는 맵 가장자리(대개 1000px+).
    spawnMin: 480, spawnMax: 1000,
    // 중후반 근거리 적 역할 비중 (합 1). 잠긴 역할은 직진 추적으로.
    roles: { chase: .40, flank: .20, block: .15, surround: .15, ambush: .10 },
    unlock: { flank: 6, block: 11, surround: 16, ambush: 16, rangedPincer: 21, reroll: 31 },
    engage: 150,                       // 이 거리(+적 사거리) 안이면 역할 무시하고 직접 추적
    think: [.45, .75], thinkOff: [1.1, 1.5],   // 목표 갱신 주기 (화면 안 / 밖)
    playerSmooth: .6,                  // 플레이어 이동 방향 평활 (초) — 방향 전환을 즉시 읽지 않게
    flankDist: 150, blockLead: 1.1, blockMax: 260, surroundDist: 150, ambushDist: 170,
    maxSectors: 6,                     // 8방향 중 이만큼 차 있으면 포위 추가 금지 (탈출로)
    fastLimit: 3, fastRatio: .95, playerSpeed: 205,   // 플레이어보다 빠른 적은 이 수까지만
    rerollEvery: 8,
  };
  try { if (localStorage.getItem('juyeop.qa.waveAI30') === 'off') CFG.spawn = CFG.dir = CFG.move = false; } catch (_) { }
  const TAU = Math.PI * 2, rnd = () => Math.random(), lerp = (a, b, t) => a + (b - a) * t;
  const story = () => !!window.StoryRun30?.active?.();
  const active = () => enemyMode === 'wave' && !window.raidWorld && !story();
  const normal = d => d && typeof d.kind === 'string' && !d.prop && !d.boss18 && !d.boss && d !== boss18
    && !isCostume18(d.kind) && !d.kind.startsWith('sm30_') && !d.kind.startsWith('sb30_') && !!ECFG[d.kind];
  const ranged = d => ['singer', 'arena_card_fan', 'arena_bug_catcher', 'arena_scientist'].includes(baseKind18(d.kind));

  // ── 플레이어 진행 방향 (평활) ──
  const P = { vx: 0, vy: 0, lx: null, ly: null, ang: 0, dt: 1 / 60 };
  function trackPlayer(dt) {
    if (!(dt > 0)) return;
    if (P.lx != null) {
      const vx = (p.x - P.lx) / dt, vy = (p.y - P.ly) / dt, k = Math.min(1, dt / CFG.playerSmooth);
      if (Math.hypot(vx, vy) < 900) { P.vx = lerp(P.vx, vx, k); P.vy = lerp(P.vy, vy, k); }
    }
    P.lx = p.x; P.ly = p.y;
    if (Math.hypot(P.vx, P.vy) > 30) P.ang = Math.atan2(P.vy, P.vx);
    else if (typeof aimX === 'number' && (aimX || aimY)) P.ang = Math.atan2(aimY, aimX);
  }
  const view = () => { const z = cam.z || 1; return { x0: -cam.x / z, y0: -cam.y / z, x1: (960 - cam.x) / z, y1: (600 - cam.y) / z }; };
  const onScreen = (x, y, m = 40) => { const v = view(); return x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m; };

  // ── 생성 간격 ──
  const prevStep = enemyStep;
  enemyStep = function (scaledDt) {
    P.dt = scaledDt || P.dt; if (active()) trackPlayer(scaledDt);
    const before = spawnClock, r = prevStep.apply(this, arguments);
    if (CFG.spawn && active() && spawnClock > before + 1e-6) {   // 이번 스텝에 생성이 있었음 → 원래 간격 대신 생존 수 기준
      const alive = targs.filter(d => !d.dead && !d.prop).length, row = CFG.interval.find(([n]) => alive <= n);
      spawnClock = Math.min(spawnClock, row[1]);
    }
    return r;
  };

  // ── 생성 방향 ──
  function pickSector() {
    const w = CFG.dirWeights; let q = rnd() * (w.front + w.left + w.right + w.back);
    for (const [k, off] of [['front', 0], ['left', -Math.PI / 2], ['right', Math.PI / 2], ['back', Math.PI]]) { if ((q -= w[k]) < 0) return [k, off]; }
    return ['back', Math.PI];
  }
  function reachable(x, y) {
    if (clearLine15(x, y, p.x, p.y, 20)) return true;
    try { return path15(x, y, p.x, p.y).length > 0; } catch (_) { return true; }
  }
  const stats = { spawns: { front: 0, left: 0, right: 0, back: 0, fallback: 0 } };
  const prevPoint = spawnPoint14;
  spawnPoint14 = function () {
    if (!CFG.dir || !active()) return prevPoint.apply(this, arguments);
    const [a, b, c2, d2] = MAP14[map14].bounds, W = worldW(), H = worldH();
    for (let pass = 0; pass < 2; pass++) {
      const [name, off] = pickSector();
      for (let i = 0; i < 24; i++) {
        const ang = P.ang + off + (rnd() * 2 - 1) * CFG.halfDeg * Math.PI / 180, dist = lerp(CFG.spawnMin, CFG.spawnMax, rnd());
        const x = p.x + Math.cos(ang) * dist, y = p.y + Math.sin(ang) * dist, u = x / W, v = y / H;
        if (u < a + .02 || u > c2 - .02 || v < b + .02 || v > d2 - .02) continue;
        if (!valid14(x, y, 24) || targs.some(t => !t.dead && Math.hypot(t.x - x, t.y - y) < 48)) continue;
        if (pass === 0 && i < 16 && onScreen(x, y)) continue;   // 되도록 화면 밖
        if (!reachable(x, y)) continue;
        stats.spawns[name]++; return [x, y];
      }
    }
    stats.spawns.fallback++; return prevPoint.apply(this, arguments);
  };

  // ── 접근 역할 ──
  function roleFor(d) {
    const W = waveNo, u = CFG.unlock, R = CFG.roles; let q = rnd(), role = 'chase';
    for (const [k, w] of Object.entries(R)) { if ((q -= w) < 0) { role = k; break; } }
    if (W < (u[role] || 0)) role = 'chase';
    if (ranged(d)) role = W >= u.rangedPincer ? 'pincer' : 'chase';   // 원거리: W21부터 협공 위치
    return role;
  }
  function sectorsAround() {
    const occ = new Array(8).fill(0);
    for (const t of targs) { if (t.dead || t.prop) continue; const dx = t.x - p.x, dy = t.y - p.y, l = Math.hypot(dx, dy); if (l > 340) continue; occ[(Math.round(Math.atan2(dy, dx) / (TAU / 8)) + 8) % 8]++; }
    return occ;
  }
  function goal(d, A) {
    const fx = Math.cos(P.ang), fy = Math.sin(P.ang), sx = -fy, sy = fx, moving = Math.hypot(P.vx, P.vy) > 40;
    switch (A.role) {
      case 'flank': return { x: p.x + sx * A.side * CFG.flankDist, y: p.y + sy * A.side * CFG.flankDist };
      case 'block': {
        if (!moving) return null;
        const lead = Math.min(CFG.blockMax, Math.hypot(P.vx, P.vy) * CFG.blockLead);
        return { x: p.x + fx * lead, y: p.y + fy * lead };
      }
      case 'surround': {
        const occ = sectorsAround(); if (occ.filter(n => n > 0).length >= CFG.maxSectors) return null;
        const esc = (Math.round(P.ang / (TAU / 8)) + 8) % 8;   // 진행 방향 칸은 비워 둠 (탈출로)
        let best = -1, bv = 1e9;
        for (let i = 0; i < 8; i++) { if (i === esc) continue; const v = occ[i] * 10 + Math.hypot(Math.cos(i * TAU / 8) * CFG.surroundDist + p.x - d.x, Math.sin(i * TAU / 8) * CFG.surroundDist + p.y - d.y) / 100; if (v < bv) { bv = v; best = i; } }
        return { x: p.x + Math.cos(best * TAU / 8) * CFG.surroundDist, y: p.y + Math.sin(best * TAU / 8) * CFG.surroundDist };
      }
      case 'ambush': return { x: p.x - fx * CFG.ambushDist + sx * A.side * 60, y: p.y - fy * CFG.ambushDist + sy * A.side * 60 };
      case 'pincer': {   // 다른 원거리 적과 반대편 측면
        const other = targs.find(t => t !== d && !t.dead && normal(t) && ranged(t) && t.ai30?.role === 'pincer');
        const base = other ? Math.atan2(other.y - p.y, other.x - p.x) + Math.PI : P.ang + A.side * Math.PI / 2;
        return { x: p.x + Math.cos(base) * 190, y: p.y + Math.sin(base) * 190 };
      }
    }
    return null;
  }
  // 플레이어보다 빠른 적 허가 (fastLimit 명) — 가장 가까운 순으로
  let fastIds = new Set(), fastT = 0;
  function refreshFast() {
    const cap = CFG.playerSpeed * CFG.fastRatio, mul = 1 + .014 * (waveNo - 1);
    fastIds = new Set(targs.filter(t => !t.dead && normal(t) && (ECFG[t.kind].spd || 0) * mul > cap)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, CFG.fastLimit).map(t => t.id));
  }
  const prevMove = enemyMove14;
  enemyMove14 = function (d, x, y, s, victim = p) {
    if (!CFG.move || victim !== p || !active() || !normal(d)) return prevMove.apply(this, arguments);
    const A = d.ai30 || (d.ai30 = { role: roleFor(d), side: rnd() < .5 ? -1 : 1, next: 0, g: null, born: performance.now() });
    // 속도 제한
    const now = performance.now(); if (now > fastT) { fastT = now + 500; refreshFast(); }
    const dt = P.dt || 1 / 60, capS = CFG.playerSpeed * CFG.fastRatio * dt;
    if (s > capS && !fastIds.has(d.id)) s = capS;
    // 재포위: W31부터 주기적으로 역할 다시 뽑기
    if (waveNo >= CFG.unlock.reroll && now - A.born > CFG.rerollEvery * 1000) { A.born = now; A.role = roleFor(d); A.next = 0; }
    const e = ECFG[d.kind], dist = Math.hypot(p.x - d.x, p.y - d.y);
    if (A.role === 'chase' || dist < CFG.engage + (e.range || 60)) {
      // 기습 적은 뒤에서 덮칠 때 한 번 느낌표 (화면 안일 때만)
      if (A.role === 'ambush' && !A.alerted && onScreen(d.x, d.y)) { A.alerted = true; window.FX30?.play('alert', d.x, d.y - 120, { follow: d, dy: -120 }); }
      A.g = null; return prevMove.call(this, d, x, y, s, victim);
    }
    A.next -= dt;
    if (A.next <= 0) {
      const [lo, hi] = onScreen(d.x, d.y) ? CFG.think : CFG.thinkOff; A.next = lerp(lo, hi, rnd());
      let g = goal(d, A);
      if (g && !valid14(g.x, g.y, 20)) g = null;
      A.g = g;
    }
    if (!A.g || Math.hypot(A.g.x - d.x, A.g.y - d.y) < 40) return prevMove.call(this, d, x, y, s, victim);
    const gx = A.g.x - d.x, gy = A.g.y - d.y, gl = Math.hypot(gx, gy) || 1;
    const r = prevMove.call(this, d, gx / gl, gy / gl, s, A.g);
    d.dir = (Math.round(Math.atan2(gx, gy) / (Math.PI / 4)) + 8) % 8;
    return r;
  };

  window.WaveAI30 = { CFG, stats, P, roles: () => targs.filter(t => t.ai30 && !t.dead).reduce((o, t) => (o[t.ai30.role] = (o[t.ai30.role] || 0) + 1, o), {}) };
})();
