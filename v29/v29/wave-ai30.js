// wave-ai30.js — 웨이브 적 생성 간격·생성 방향·접근 AI (2026-12-14, Juyeop_Gear_AI_Claude.md 2장). wave-tune30.js 뒤에 로드.
// 원칙: 기존 이동(enemyMove14 + 길찾기 nav15)·공격 판정은 그대로 두고, 멀리 있는 일반 적의 "목표 지점"만 역할에 따라 바꾼다.
//   가까워지면(ENGAGE 안) 원래대로 플레이어를 직접 추적·공격 → 목표 지점에서 서성이지 않음.
// 대상: 웨이브 모드의 일반 적(보스·코스튬 소환형·스토리 부하·레이드 제외). 스토리·레이드 판에서는 아무것도 안 바꾼다.
// 비교 시험: WaveAI30.CFG.spawn / .dir / .move / .boids.enabled 를 따로 끌 수 있다 (localStorage juyeop.qa.waveAI30 = 'off' 면 전부 끔).
(() => {
  'use strict';
  const CFG = {
    spawn: true, dir: true, move: true,
    // 현재 생존 적 수 → 다음 생성 간격(초). 원래 식(웨이브별)보다 느려지지는 않게 min 을 쓴다.
    interval: [[10, .16], [18, .26], [28, .38], [Infinity, .52]],
    pack: { enabled: true, size: [3, 6], spread: 84, chance: .72 },
    // 생성 방향 (플레이어 진행 방향 기준): 전방 35%, 좌·우 측면 합 40%, 후방 25%. 부채꼴 ±halfDeg
    dirWeights: { front: .35, left: .20, right: .20, back: .25 }, halfDeg: 40,
    // 플레이어와의 거리. 330~760 은 봇 측정에서 너무 빨리 몰려서(W15 생존 37초 → 24초) 480~1000 으로. 원래는 맵 가장자리(대개 1000px+).
    spawnMin: 390, spawnMax: 650,
    // 중후반 근거리 적 역할 비중 (합 1). 잠긴 역할은 직진 추적으로.
    roles: { chase: .40, flank: .20, block: .15, surround: .15, ambush: .10 },
    // 구간별 비중 (2026-12-15, 기획서 6장 표): 21~ 근·원거리 연계, 31~ 포위망·퇴로 차단 위주. [이 웨이브부터, 비중]
    bands: [[31, { chase: .18, flank: .20, block: .24, surround: .26, ambush: .12 }], [21, { chase: .28, flank: .22, block: .20, surround: .18, ambush: .12 }]],
    // 공세(21~): 일정 간격으로 가까운 적 여럿이 느낌표를 띄운 뒤 서로 다른 방향에서 한꺼번에 파고든다. 플레이어 뒤쪽 한 방향은 비워 둔다
    surge: { from: 21, every: [[81, 6.5], [41, 7.5], [31, 9], [21, 11.5]], n: [[41, 4], [31, 3], [21, 2]], wind: .65, time: 2.0, speed: 1.30, cap: 1.08, near: [140, 620], lead: .30 },
    // 공격 후 이탈(11~): 근접 적이 한 번 때리고 옆으로 빠졌다가 다시 들어온다
    hitRun: { from: 11, time: .80, share: .6 },
    // 예측 조준(21~): 원거리 적이 플레이어가 움직이는 쪽을 노린다. 예고가 뜬 뒤에는 방향 고정이라 방향을 바꾸면 피한다
    aim: { from: 21, lead: [[31, .42], [21, .28]] },
    // 보이드(Boids) 3규칙: 웨이브 일반 적 겹침 방지(분리·정렬·응집)
    boids: {
      enabled: true,
      radius: 155,          // 정렬·응집 이웃 탐색 반경(px)
      sepScale: 2.65,       // 분리 기준 배수 (enemyScale19 * 36 * sepScale)
      wSep: 2.40,           // 분리 가중치 (겹침 방지 최우선)
      wAlign: 0.25,         // 정렬 가중치 (일렬 뭉침 완화)
      wCoh: 0.08,           // 응집 가중치 (한 덩어리 방지)
      maxNeighbors: 24,     // 정렬·응집 이웃 검사 상한 (분리는 전수 검사)
      engageFade: 65,       // 플레이어 근접에서도 넓게 분산
      hardScale: 1.15,      // 실제 좌표 하드 충돌 최소 거리 배수
      hardPush: 0.55,       // 프레임당 하드 겹침 해소 비율
    },
    unlock: { flank: 6, block: 11, surround: 16, ambush: 16, rangedPincer: 21, reroll: 31 },
    engage: 150,                       // 이 거리(+적 사거리) 안이면 역할 무시하고 직접 추적
    think: [.45, .75], thinkOff: [1.1, 1.5],   // 목표 갱신 주기 (화면 안 / 밖)
    playerSmooth: .6,                  // 플레이어 이동 방향 평활 (초) — 방향 전환을 즉시 읽지 않게
    flankDist: 150, blockLead: 1.1, blockMax: 260, surroundDist: 150, ambushDist: 170,
    maxSectors: 6,                     // 8방향 중 이만큼 차 있으면 포위 추가 금지 (탈출로)
    fastLimit: 3, fastRatio: .95, playerSpeed: 205,   // 플레이어보다 빠른 적은 이 수까지만
    rerollEvery: 8,
  };
  try { if (localStorage.getItem('juyeop.qa.waveAI30') === 'off') { CFG.spawn = CFG.dir = CFG.move = false; CFG.boids.enabled = false; } } catch (_) { }
  const TAU = Math.PI * 2, rnd = () => Math.random(), lerp = (a, b, t) => a + (b - a) * t;
  const story = () => !!window.StoryRun30?.active?.();
  const active = () => enemyMode === 'wave' && !window.raidWorld && !story();
  const normal = d => d && typeof d.kind === 'string' && !d.prop && !d.boss18 && !d.boss && d !== boss18
    && !isCostume18(d.kind) && !window.isArenaSummon36?.(d) && !d.kind.startsWith('sm30_') && !d.kind.startsWith('sb30_') && !!ECFG[d.kind];
  const ranged = d => ['singer', 'arena_card_fan', 'arena_bug_catcher', 'arena_scientist', 'yakuza_gunner', 'yakuza_captain'].includes(baseKind18(d.kind));

  // ── 공간 분할 그리드(O(N)) + 보이드(Boids) + 하드 겹침 해소 ──
  const boidVel = new Map(), GRID_CELL = 132, gridCells = new Map();
  let gridStamp = -1;
  function gridKey(cx, cy) { return (cx + 512) * 2048 + (cy + 512); }
  function rebuildGrid30() {
    gridCells.clear();
    for (let i = 0; i < targs.length; i++) {
      const o = targs[i];
      if (!normal(o) || o.dead || o.hp <= 0) continue;
      const k = gridKey(Math.floor(o.x / GRID_CELL), Math.floor(o.y / GRID_CELL));
      let arr = gridCells.get(k);
      if (!arr) { arr = []; gridCells.set(k, arr); }
      arr.push(o);
    }
    gridStamp++;
  }
  function forNeighbors30(x, y, fn) {
    const cx = Math.floor(x / GRID_CELL), cy = Math.floor(y / GRID_CELL);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const arr = gridCells.get(gridKey(cx + dx, cy + dy));
        if (!arr) continue;
        for (let i = 0; i < arr.length; i++) fn(arr[i]);
      }
    }
  }
  function sepDistOf(d) {
    const sc = typeof enemyScale19 === 'function' ? enemyScale19(d) : 1.3;
    return Math.max(d.popcorn38 ? 36 : 48, sc * 36 * (d.popcorn38 ? CFG.boids.sepScale * .78 : CFG.boids.sepScale));
  }
  function applyBoids30(d, gx, gy, distToPlayer, sepOnly = false) {
    const B = CFG.boids;
    if (!B?.enabled) return [gx, gy];
    if (d.popcorn38 || d.kind.endsWith('_elite') || d.ai30?.surge > 0 || d.ai30?.back > 0) sepOnly = true;

    const sepDist = sepDistOf(d);
    const r2 = B.radius * B.radius, s2 = sepDist * sepDist;
    let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, nAlign = 0, nCoh = 0, seen = 0;

    forNeighbors30(d.x, d.y, o => {
      if (o === d || o.dead || o.hp <= 0) return;
      let dx = d.x - o.x, dy = d.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 > r2 && d2 > s2) return;
      if (d2 < 1e-4) {
        const ang = ((d.id - o.id) * 1.6180339) % TAU;
        dx = Math.cos(ang); dy = Math.sin(ang); d2 = 1;
      }
      if (d2 < s2) {
        const dist = Math.sqrt(d2), w = (sepDist - dist) / sepDist;
        sx += (dx / dist) * (w * w + w * 0.5);
        sy += (dy / dist) * (w * w + w * 0.5);
      }
      if (!sepOnly && seen < B.maxNeighbors && d2 <= r2 && distToPlayer > B.engageFade) {
        seen++;
        const v = boidVel.get(o.id);
        if (v) { ax += v.x; ay += v.y; nAlign++; }
        cx += o.x; cy += o.y; nCoh++;
      }
    });

    let vx = gx, vy = gy;
    const sl = Math.hypot(sx, sy);
    if (sl > 1e-4) {
      const mag = Math.min(sl * B.wSep, B.wSep * 1.5);
      vx += (sx / sl) * mag;
      vy += (sy / sl) * mag;
    }
    if (!sepOnly && distToPlayer > B.engageFade) {
      const al = Math.hypot(ax, ay);
      if (nAlign > 0 && al > 1e-4) { vx += (ax / al) * B.wAlign; vy += (ay / al) * B.wAlign; }
      if (nCoh > 0) {
        const tx = cx / nCoh - d.x, ty = cy / nCoh - d.y, cl = Math.hypot(tx, ty);
        if (cl > 1e-4) { vx += (tx / cl) * B.wCoh; vy += (ty / cl) * B.wCoh; }
      }
    }
    const vl = Math.hypot(vx, vy) || 1;
    const nx = vx / vl, ny = vy / vl;
    if (!d.popcorn38) boidVel.set(d.id, { x: nx, y: ny });
    return [nx, ny];
  }
  function resolveOverlap30(d) {
    const B = CFG.boids;
    if (!B?.enabled || d.dead || d.hp <= 0) return;
    const myR = Math.max(d.popcorn38 ? 15 : 20, (typeof enemyScale19 === 'function' ? enemyScale19(d) : 1.3) * 18 * (B.hardScale || 1.15));
    let px = 0, py = 0;
    forNeighbors30(d.x, d.y, o => {
      if (o === d || o.dead || o.hp <= 0) return;
      const oR = Math.max(o.popcorn38 ? 15 : 20, (typeof enemyScale19 === 'function' ? enemyScale19(o) : 1.3) * 18 * (B.hardScale || 1.15));
      const minDist = myR + oR;
      let dx = d.x - o.x, dy = d.y - o.y, d2 = dx * dx + dy * dy;
      if (d2 >= minDist * minDist) return;
      if (d2 < 1e-4) {
        const ang = ((d.id - o.id) * 2.399963) % TAU;
        dx = Math.cos(ang); dy = Math.sin(ang); d2 = 1;
      }
      const dist = Math.sqrt(d2), push = (minDist - dist) * (B.hardPush || 0.55) * 0.5;
      px += (dx / dist) * push;
      py += (dy / dist) * push;
    });
    if (px || py) {
      const nx = d.x + px, ny = d.y + py;
      if (typeof valid14 !== 'function' || valid14(nx, ny, 20)) { d.x = nx; d.y = ny; }
    }
  }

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
    P.dt = scaledDt || P.dt;
    if (active()) { trackPlayer(scaledDt); rebuildGrid30(); }
    const before = spawnClock, r = prevStep.apply(this, arguments);
    if (CFG.spawn && active() && spawnClock > before + 1e-6) {
      const cap = window.Perf38?.low ? Math.min(22, 12 + Math.floor(waveNo * .7)) : Math.min(30, 16 + waveNo);
      let alive = 0; for (let i = 0; i < targs.length; i++) if (!targs[i].dead && !targs[i].prop) alive++;
      // 무리(팩) 스폰: 화면 밖 한 방향에서 3~5마리 팝콘 무리로 몰려오기
      if (CFG.pack?.enabled && rnd() < CFG.pack.chance && alive < cap - 2) {
        const extra = Math.min(cap - alive, Math.floor(lerp(CFG.pack.size[0], CFG.pack.size[1] + .99, rnd())) - 1);
        const anchor = targs[targs.length - 1];
        if (anchor && !anchor.dead && !anchor.boss18) {
          for (let k = 0; k < extra; k++) {
            if (typeof room38 === 'function' && !room38(cap)) break;
            const d = spawnNormal18(true);
            if (d) {
              const ang = rnd() * TAU, rad = 28 + rnd() * CFG.pack.spread;
              const nx = anchor.x + Math.cos(ang) * rad, ny = anchor.y + Math.sin(ang) * rad;
              if (typeof valid14 !== 'function' || valid14(nx, ny, 22)) { d.x = nx; d.y = ny; }
              alive++;
            }
          }
        }
      }
      const row = CFG.interval.find(([n]) => alive <= n);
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
    if (clearLine15(x, y, p.x, p.y, 18)) return true;
    // 모바일 렉 방지: 스폰 시 A* 전체 탐색 대신 중간 지점 우회 가능 여부만 빠르게 확인
    const mx = (x + p.x) * .5, my = (y + p.y) * .5, dx = p.y - y, dy = x - p.x, l = Math.hypot(dx, dy) || 1;
    return valid14(mx + dx / l * 90, my + dy / l * 90, 20) || valid14(mx - dx / l * 90, my - dy / l * 90, 20);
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
    const W = waveNo, u = CFG.unlock, R = (CFG.bands.find(([w]) => W >= w) || [0, CFG.roles])[1]; let q = rnd(), role = 'chase';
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
    const cap = CFG.playerSpeed * CFG.fastRatio, mul = 1 + .014 * (Math.min(waveNo, 40) - 1);
    fastIds = new Set(targs.filter(t => !t.dead && normal(t) && (ECFG[t.kind].spd || 0) * mul > cap)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, CFG.fastLimit).map(t => t.id));
  }
  const prevMove = enemyMove14;
  enemyMove14 = function (d, x, y, s, victim = p) {
    // walk19 을 쓰는 적(팽고팽고 신규·부산항 전부)은 p 대신 좌표만 넘긴다 → 같은 자리면 플레이어 추적으로 본다. (전에는 여기서 빠져 31~40 에 접근 AI 가 없었음)
    const atPlayer = victim === p || (!!victim && victim.x === p.x && victim.y === p.y);
    if (!CFG.move || !(atPlayer || d.ai30?.surge > 0 && !d.pg && d.phase !== 'attack') || !active() || !normal(d)) return prevMove.apply(this, arguments);
    const A = d.ai30 || (d.ai30 = { role: roleFor(d), side: rnd() < .5 ? -1 : 1, next: 0, g: null, born: performance.now() });
    // 속도 제한
    const now = performance.now(); if (now > fastT) { fastT = now + 500; refreshFast(); }
    const dt = P.dt || 1 / 60, capS = CFG.playerSpeed * CFG.fastRatio * dt;
    if (s > capS && !fastIds.has(d.id)) s = capS;
    if (A.surge > 0) {   // 공세 중: 맡은 방향으로 파고든다
      const S = CFG.surge, a = A.surgeAng, k = Math.min(1, dist0(d) / 260), gx = p.x + P.vx * S.lead + Math.cos(a) * 95 * k - d.x, gy = p.y + P.vy * S.lead + Math.sin(a) * 95 * k - d.y, gl = Math.hypot(gx, gy) || 1;
      if (A.surge > S.time) return;   // 예고: 제자리
      const [sbx, sby] = applyBoids30(d, gx / gl, gy / gl, dist0(d), true);
      const sr = prevMove.call(this, d, sbx, sby, Math.min(s * S.speed, CFG.playerSpeed * S.cap * dt), { x: d.x + gx, y: d.y + gy });
      resolveOverlap30(d); return sr;
    }
    // 재포위: W31부터 주기적으로 역할 다시 뽑기
    if (waveNo >= CFG.unlock.reroll && now - A.born > CFG.rerollEvery * 1000) { A.born = now; A.role = roleFor(d); A.next = 0; }
    const e = ECFG[d.kind], dist = Math.hypot(p.x - d.x, p.y - d.y);
    const waveEndRush = (typeof enemyGoal === 'number' && typeof enemyKills === 'number') ? ((enemyGoal - enemyKills) <= 5) : false;
    if (waveEndRush) s *= window.ZombieAlly40?.isZombieKind?.(d.kind) ? 1.45 : 1.22;
    else if (d.popcorn38) s *= 1.08;
    if (waveEndRush || d.popcorn38 || A.role === 'chase' || dist < CFG.engage + (e.range || 60)) {
      // 기습 적은 뒤에서 덮칠 때 한 번 느낌표 (화면 안일 때만)
      if (A.role === 'ambush' && !A.alerted && onScreen(d.x, d.y)) { A.alerted = true; window.FX30?.play('alert', d.x, d.y - 120, { follow: d, dy: -120 }); }
      A.g = null;
      const [bvx, bvy] = applyBoids30(d, x, y, dist);
      const cr = prevMove.call(this, d, bvx, bvy, s, victim); resolveOverlap30(d); return cr;
    }
    A.next -= dt;
    if (A.next <= 0) {
      const [lo, hi] = onScreen(d.x, d.y) ? CFG.think : CFG.thinkOff; A.next = lerp(lo, hi, rnd()) * (window.Perf38?.low ? 1.4 : 1);
      let g = goal(d, A);
      if (g && !valid14(g.x, g.y, 20)) g = null;
      A.g = g;
    }
    if (!A.g || Math.hypot(A.g.x - d.x, A.g.y - d.y) < 40) {
      const [bvx, bvy] = applyBoids30(d, x, y, dist);
      const gr = prevMove.call(this, d, bvx, bvy, s, victim); resolveOverlap30(d); return gr;
    }
    const gx = A.g.x - d.x, gy = A.g.y - d.y, gl = Math.hypot(gx, gy) || 1;
    const [bvx, bvy] = applyBoids30(d, gx / gl, gy / gl, dist);
    const r = prevMove.call(this, d, bvx, bvy, s, A.g);
    resolveOverlap30(d);
    d.dir = (Math.round(Math.atan2(bvx, bvy) / (Math.PI / 4)) + 8) % 8;
    return r;
  };

  // ── 공세·공격 후 이탈 (매 스텝, 원래 행동이 끝난 뒤) ──
  const dist0 = d => Math.hypot(p.x - d.x, p.y - d.y), by = (rows, W) => rows.find(([w]) => W >= w)?.[1];
  let surgeT = 5;
  function startSurge() {
    const S = CFG.surge, n = by(S.n, waveNo), pool = targs.filter(d => !d.dead && normal(d) && !ranged(d) && d.ai30 && !d.act34 && d.phase !== 'attack' && dist0(d) > S.near[0] && dist0(d) < S.near[1]);
    if (pool.length < 3) return false;
    const gap = Math.floor(rnd() * 8), open = Array.from({ length: 8 }, (_, i) => i).filter(i => i !== gap);   // 8방향 중 한 칸은 비움
    for (const d of pool.sort((a, b) => dist0(a) - dist0(b)).slice(0, n)) {
      const at = Math.atan2(d.y - p.y, d.x - p.x); open.sort((i, j) => Math.cos(at - j * TAU / 8) - Math.cos(at - i * TAU / 8));
      d.ai30.surgeAng = (open.shift() ?? gap) * TAU / 8; d.ai30.surge = S.wind + S.time; stats.surge = (stats.surge || 0) + 1;
      window.FX30?.play('alert', d.x, d.y - 120, { follow: d, dy: -120 });
    }
    return true;
  }
  function tactics(dt) {
    const W = waveNo, S = CFG.surge, H = CFG.hitRun;
    if (W >= S.from && (surgeT -= dt) <= 0) surgeT = startSurge() ? by(S.every, W) : 1;
    for (const d of targs) {
      const A = d.ai30; if (!A || d.dead) continue;
      if (A.surge > 0) { A.surge -= dt; if (d.phase === 'attack') A.surge = 0; }
      if (W < H.from || ranged(d) || d.kind.endsWith('_elite')) continue;
      if (d.phase === 'attack') { A.struck = true; A.back = 0; continue; }
      if (A.struck) { A.struck = false; if (rnd() < H.share) { A.back = H.time; A.backSide = rnd() < .5 ? -1 : 1; } }
      if (!(A.back > 0) || d.stop > 0 || d.stun > 0 || d.fear > 0) continue;
      A.back -= dt; const l = dist0(d) || 1, ux = (d.x - p.x) / l, uy = (d.y - p.y) / l, a = .95 * A.backSide, vx = ux * Math.cos(a) - uy * Math.sin(a), vy = ux * Math.sin(a) + uy * Math.cos(a), s = Math.min(150, ECFG[d.kind].spd * 1.25) * dt;
      const [hbx, hby] = applyBoids30(d, vx, vy, l, true);
      prevMove.call(window, d, hbx, hby, s, { x: d.x + hbx * 99, y: d.y + hby * 99 }); resolveOverlap30(d); d.phase = 'run'; d.runT += dt;
    }
  }
  const tacticStep = enemyStep;
  enemyStep = function (dt) { const r = tacticStep.apply(this, arguments); if (CFG.move && dt > 0 && active() && !enemyPause && !enemyFailed && !pending14 && !exit14 && !travel17 && !ended14) tactics(dt); return r; };
  const resetPrev = reset14; reset14 = function () { surgeT = 5; boidVel.clear(); return resetPrev.apply(this, arguments); };
  const advPrev = advance14; advance14 = function () { surgeT = Math.max(surgeT, 4); boidVel.clear(); return advPrev.apply(this, arguments); };

  // ── 예측 조준: 사격 예고가 막 시작된 순간에만 방향을 앞쪽으로 ──
  function leadPoint(d, speed) { const L = by(CFG.aim.lead, waveNo) || 0, t = Math.min(L, dist0(d) / speed); return { x: p.x + P.vx * t, y: p.y + P.vy * t }; }
  const aimPrev = specialEnemy19;
  specialEnemy19 = function (d, dt) {
    const y0 = d.yk, r0 = d.arena20, out = aimPrev.apply(this, arguments);
    if (!CFG.move || waveNo < CFG.aim.from || !active() || !normal(d)) return out;
    const a = d.yk && d.yk !== y0 && d.yk.gun ? d.yk : d.arena20 && d.arena20 !== r0 && ['card', 'cards', 'flask', 'poison'].includes(d.arena20.type) ? d.arena20 : null;
    if (a) { const q = leadPoint(d, 470); face19(d, q.x, q.y); a.angle = d.angle; if ('x' in a) { a.x = q.x; a.y = q.y; } }
    return out;
  };
  const singPrev = shootEnemy18;
  shootEnemy18 = function (d, victim, e) { if (CFG.move && active() && waveNo >= CFG.aim.from && victim === p) { const q = leadPoint(d, 360); d.angle = Math.atan2(q.x - d.x, q.y - d.y); } return singPrev.apply(this, arguments); };

  window.WaveAI30 = { CFG, stats, P, roles: () => targs.filter(t => t.ai30 && !t.dead).reduce((o, t) => (o[t.ai30.role] = (o[t.ai30.role] || 0) + 1, o), {}) };
})();