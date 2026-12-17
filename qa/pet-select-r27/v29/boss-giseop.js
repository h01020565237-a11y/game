// 40웨이브 보스 기섭 (부산항). 그림은 아군 기섭을 구운 것(assets/bosses/giseop_boss) + 붉은 오라(boss-sprites.js).
// 공격: 연속 사격(조준선 예고) · 수류탄(바닥 경고 원) · 엄폐 사격(컨테이너 옆으로 옮겨 4연발)
//       · 크레인 낙하(바닥 경고 사각형 3곳 → 컨테이너 낙하, 잠깐 뒤 사라져 길을 막지 않음) · 광역 난사(체력 50% 이하).
// 수치는 모두 QA 임시값.
(() => {
  'use strict';
  const KIND = 'giseopBoss';
  const CFG = {
    shot: { speed: 560, damage: 30, radius: 22, lift: 46 },
    burst: { dur: 1.35, aim: 0.55, beats: [0.55, 0.78, 1.01], range: 430, cooldown: 1.7 },
    grenade: { dur: 1.05, range: 380, flight: 0.55, fuse: 0.85, radius: 82, damage: 70, cooldown: 6.5 },
    spray: { dur: 2.3, from: 0.5, every: 0.2, ways: 3, turn: 2.4, damage: 22, cooldown: 14, below: 0.5 },
    // 엄폐: 보스 근처 장애물 옆에서 플레이어가 보이는 자리로 옮긴 뒤 쏜다. 이동은 최대 walk 초 (오래 숨지 않음)
    cover: { dur: 1.3, aim: 0.45, beats: [0.45, 0.65, 0.85, 1.05], range: 450, cooldown: 9, first: 5, search: 420, walk: 2.5, gap: 36, from: [200, 430] },
    // 크레인: 플레이어 자리 + 주변 2곳. warn 동안 경고, fall 동안 떨어짐, linger 동안 바닥에 남았다가 사라진다 (충돌 없음)
    crane: { dur: 1.05, cast: 0.63, drops: 3, warn: 1.5, fall: 0.3, linger: 1.0, w: 130, h: 66, spread: 150, damage: 90, cooldown: 15, first: 8 },
    keep: [160, 400],   // 이 거리 안이면 물러나고, 밖이면 다가간다
  };
  Object.assign(ECFG, { [KIND]: { name: '기섭', hp: 6500, spd: 86, range: CFG.burst.range, dur: 1.35, hit: .55, damage: CFG.shot.damage, color: '#d8443a' } });
  // 방어: 평소 12%. 엄폐 사격 중(coverBurst)에는 받는 피해를 추가로 절반 (= 방어 56%).
  // 기본 공격·스킬 피해 계산이 모두 ECFG[kind].def 를 읽으므로 여기 한 곳에서 처리한다. 기섭 보스는 한 번에 하나뿐.
  const DEF = .12, COVER_TAKEN = .5;
  const inCover = d => d.kind === KIND && !d.dead && d.action19?.type === 'coverBurst';
  Object.defineProperty(ECFG[KIND], 'def', { enumerable: true, get: () => targs.some(inCover) ? 1 - (1 - DEF) * COVER_TAKEN : DEF });
  bossKinds18[40] = KIND;
  // 그림을 못 불러왔을 때만 쓰는 예비 그림 (기존 사람 적)
  enemyLoad.then(() => { for (const s of Object.keys(EF)) EIM[KIND + '_' + s] ??= EIM['bully_' + s]; });

  let shots = [], grenades = [], cranes = [];
  // 엄폐 자리: 장애물 사방 둘레의 점 중 걸을 수 있고, 플레이어와 거리가 알맞고, 플레이어가 보이며, 보스와 가까운 곳
  function coverSpot(d) {
    const c = CFG.cover, W = worldW(), H = worldH(); let best = null;
    for (const [x0, y0, x1, y1] of MAP14[map14].rects) {
      const l = x0 * W - c.gap, r = x1 * W + c.gap, t = y0 * H - c.gap, b = y1 * H + c.gap, mx = (l + r) / 2, my = (t + b) / 2;
      for (const [x, y] of [[l, t], [mx, t], [r, t], [r, my], [r, b], [mx, b], [l, b], [l, my]]) {
        const toBoss = Math.hypot(x - d.x, y - d.y), toPlayer = Math.hypot(x - p.x, y - p.y);
        if (toBoss > c.search || toPlayer < c.from[0] || toPlayer > c.from[1] || !valid14(x, y, 20) || !clearLine15(x, y, p.x, p.y, 3)) continue;
        if (!best || toBoss < best.cost) best = { x, y, cost: toBoss };
      }
    }
    return best;
  }
  function dropCranes() {
    const c = CFG.crane, list = [[p.x, p.y]];
    for (let i = 0; list.length < c.drops && i < 30; i++) { const a = Math.random() * Math.PI * 2, x = p.x + Math.cos(a) * c.spread, y = p.y + Math.sin(a) * c.spread * .7; if (valid14(x, y, 10) && list.every(q => Math.hypot(q[0] - x, q[1] - y) > 110)) list.push([x, y]); }
    for (const [x, y] of list) cranes.push({ x, y, t: 0, done: false });
  }
  const cfgOf = type => type === 'coverBurst' ? CFG.cover : CFG.burst;
  const alive = id => targs.some(d => d.id === id && eligible(d));
  const ahead = (d, angle, dist) => [d.x + Math.sin(angle) * dist, d.y + Math.cos(angle) * dist];
  function fire(d, angle, damage) {
    const [x, y] = ahead(d, angle, 30);
    shots.push({ x, y, vx: Math.sin(angle) * CFG.shot.speed, vy: Math.cos(angle) * CFG.shot.speed, damage, owner: d.id, life: 1.4 });
  }
  function throwGrenade(d) {
    const g = CFG.grenade, q=d.action19||nearestVictim20(d),l = Math.hypot(q.x - d.x, q.y - d.y), k = l > g.range ? g.range / l : 1;
    grenades.push({ sx: d.x, sy: d.y, tx: d.x + (q.x - d.x) * k, ty: d.y + (q.y - d.y) * k, t: 0, owner: d.id });
  }

  // 공격 진행: 시간·방향은 기존 tickBossAction19 가 맡고, 여기서는 발사 순간만 처리한다.
  function tickAction(d, dt) {
    const a = d.action19, before = a.t;
    if (a.type === 'spray') a.angle += CFG.spray.turn * dt;
    tickBossAction19(d, dt);
    const crossed = at => before < at && a.t >= at;
    if (a.type === 'burst' || a.type === 'coverBurst') { a.hits ??= 0; for (const at of cfgOf(a.type).beats) if (crossed(at)) { fire(d, a.angle, CFG.shot.damage); a.hits++; } }
    if (a.type === 'grenade' && crossed(CFG.grenade.dur * .63)) throwGrenade(d);
    if (a.type === 'crane' && crossed(CFG.crane.dur * CFG.crane.cast)) dropCranes();
    if (a.type === 'spray') {
      a.hits ??= 0; const s = CFG.spray;
      for (let at = s.from; at < s.dur - .1; at += s.every) if (crossed(at)) { for (let k = 0; k < s.ways; k++) fire(d, a.angle + k * Math.PI * 2 / s.ways, s.damage); a.hits++; }
    }
  }
  function think(d, dt) {
    d.cool = Math.max(0, d.cool - dt);
    const first = { sprayCD: 3, grenadeCD: 4, coverCD: CFG.cover.first, craneCD: CFG.crane.first };
    for (const k of ['shotCD', 'grenadeCD', 'sprayCD', 'coverCD', 'craneCD']) d[k] = Math.max(0, (d[k] ?? first[k] ?? 0) - dt);
    if (d.action19) { d.cover = null; tickAction(d, dt); return; }
    const target20=nearestVictim20(d);const l = Math.hypot(target20.x - d.x, target20.y - d.y), clear = clearLine15(d.x, d.y, target20.x, target20.y, 3);
    if (buffs.stealth&&target20===p) { d.phase = 'idle'; d.cover = null; return; }
    if (d.hp <= d.max * CFG.spray.below && !d.sprayCD) { mark19(d, 'spray', CFG.spray.dur, 520, Math.PI); ring(d.x, d.y, 95, '#ff4a3a', .5); d.sprayCD = CFG.spray.cooldown; return; }
    if (!d.craneCD) { mark19(d, 'crane', CFG.crane.dur, 0, Math.PI); d.craneCD = CFG.crane.cooldown; return; }
    // 엄폐 자리로 이동 중: 닿거나 시간이 다 되면 그 자리에서 쏜다
    if (d.cover) {
      d.cover.t += dt;
      if (Math.hypot(d.cover.x - d.x, d.cover.y - d.y) > 14 && d.cover.t < CFG.cover.walk) { walk19(d, d.cover.x, d.cover.y, dt, ECFG[KIND].spd * 1.35); return; }
      d.cover = null; mark19(d, 'coverBurst', CFG.cover.dur, CFG.cover.range, .2); return;
    }
    if (!d.coverCD) { const s = coverSpot(d); d.coverCD = CFG.cover.cooldown; if (s) { d.cover = { x: s.x, y: s.y, t: 0 }; return; } }
    if (!d.grenadeCD && l <= CFG.grenade.range) { mark19(d, 'grenade', CFG.grenade.dur, CFG.grenade.range, Math.PI); d.grenadeCD = CFG.grenade.cooldown; return; }
    if (l < CFG.keep[0]) { const dx = (d.x - target20.x) / (l || 1), dy = (d.y - target20.y) / (l || 1); enemyMove14(d, dx, dy, ECFG[KIND].spd * dt, target20); d.phase = 'run'; d.runT += dt; face19(d, target20.x, target20.y); return; }
    if (l > CFG.keep[1] || !clear) { walk19(d, target20.x, target20.y, dt, ECFG[KIND].spd); return; }
    if (!d.shotCD && !d.cool) { mark19(d, 'burst', CFG.burst.dur, CFG.burst.range, .2); d.shotCD = CFG.burst.cooldown; return; }
    face19(d, target20.x, target20.y); d.phase = 'idle';
  }
  function tickExtras(dt) {
    for (const s of shots) {
      if (!alive(s.owner)) { s.life = 0; continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if (!valid14(s.x, s.y, 4)) { s.life = 0; window.PortProps?.shot(s.x, s.y); }   // 상자·드럼통이면 맞음
      else {const q=combatVictims20().find(q=>Math.hypot(q.x-s.x,q.y-s.y)<=CFG.shot.radius);if(q){if(q===p)window.Wear27?.projectile();damageEnemyVictim18(q,s.damage);s.life=0;}}
    }
    shots = shots.filter(s => s.life > 0);
    const g = CFG.grenade;
    for (const n of grenades) {
      n.t += dt;
      if (n.t >= g.flight + g.fuse && !n.done) {
        n.done = true; ring(n.tx, n.ty, g.radius, '#ff7a3d', .35);
        if(alive(n.owner))for(const q of combatVictims20())if(Math.hypot(q.x-n.tx,q.y-n.ty)<=g.radius)damageEnemyVictim18(q,g.damage);
      }
    }
    grenades = grenades.filter(n => !n.done && alive(n.owner));
    const k = CFG.crane;
    for (const q of cranes) {
      q.t += dt;
      if (!q.done && q.t >= k.warn + k.fall) {
        q.done = true; ring(q.x, q.y, k.w * .6, '#c9a46a', .35); if (enabled('shake')) { shakeLife = shakeLife = Math.max(shakeLife || 0, .22); shakeT = .22; shakeAmp = Math.max(shakeAmp, 6); }
        for(const v of combatVictims20())if(Math.abs(v.x-q.x)<=k.w/2&&Math.abs(v.y-q.y)<=k.h/2)damageEnemyVictim18(v,k.damage);
      }
    }
    // 보스가 죽어도 이미 떨어지는 컨테이너는 끝까지 (경고 중이면 취소)
    cranes = cranes.filter(q => q.t < k.warn + k.fall + k.linger && (q.t >= k.warn || targs.some(d => d.kind === KIND && eligible(d))));
  }

  // 기존 흐름에 끼우기
  const special = specialEnemy19; specialEnemy19 = function (d, dt) { if (d.kind !== KIND || enemyMode === 'showcase') return special(d, dt); think(d, dt); return true; };
  const immune = immune19; immune19 = d => immune(d) || d?.kind === KIND;
  const scale = enemyScale19; enemyScale19 = d => d.kind === KIND ? 1.62 : scale(d);
  const step = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !pending14 && !travel17 && !exit14 && !ended14) tickExtras(enemyReal19 || dt); step(dt); };
  const clearAll = () => { shots = []; grenades = []; cranes = []; };
  const reset = reset14; reset14 = function () { clearAll(); reset(); };
  const advance = advance14; advance14 = function () { clearAll(); advance(); };

  // 바닥: 조준선과 수류탄 경고 원 (캐릭터 밑에)
  const floor = drawMap14; drawMap14 = function () {
    floor();
    for (const d of targs) {
      const a = d.kind === KIND && !d.dead && d.action19;
      const b = a && (a.type === 'burst' || a.type === 'coverBurst') && cfgOf(a.type);
      if (b && a.t < b.beats.at(-1)) {
        const [x, y] = ahead(d, a.angle, b.range), q = Math.min(1, a.t / b.aim);
        c.save(); c.globalAlpha = .25 + .45 * q; c.strokeStyle = '#ff3b30'; c.lineWidth = a.t < b.aim ? 2 + 3 * q : 2; c.setLineDash(a.t < b.aim ? [10, 8] : []);
        c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(x, y); c.stroke(); c.restore();
      }
      // 엄폐 중: 피해 감소 표시 (파란 방패 고리)
      if (inCover(d)) {
        const pulse = .5 + .5 * Math.sin(a.t * 10);
        c.save(); c.strokeStyle = '#5ab4ff'; c.fillStyle = '#5ab4ff'; c.globalAlpha = .18; c.beginPath(); c.ellipse(d.x, d.y, 58, 34, 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = .55 + .35 * pulse; c.lineWidth = 3; c.stroke(); c.restore();
      }
      // 엄폐 자리로 뛰는 중: 목적지 표시
      if (d.kind === KIND && !d.dead && d.cover) { c.save(); c.globalAlpha = .5; c.strokeStyle = '#ff7a3d'; c.lineWidth = 2; c.setLineDash([6, 6]); c.beginPath(); c.ellipse(d.cover.x, d.cover.y, 26, 15, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
    // 크레인 낙하 경고: 사각 그림자가 점점 진해지고 테두리가 빨라지게 깜빡임
    const k = CFG.crane;
    for (const q of cranes) {
      if (q.t >= k.warn + k.fall) continue;
      const f = Math.min(1, q.t / k.warn), blink = .5 + .5 * Math.sin(q.t * (8 + 16 * f));
      c.save(); c.translate(q.x, q.y); c.fillStyle = '#ff3b30'; c.globalAlpha = .10 + .2 * f; c.fillRect(-k.w / 2, -k.h / 2, k.w, k.h);
      c.globalAlpha = .45 + .45 * blink; c.strokeStyle = '#ff5a3a'; c.lineWidth = 3; c.setLineDash([12, 7]); c.strokeRect(-k.w / 2, -k.h / 2, k.w, k.h);
      c.globalAlpha = .3; c.fillStyle = '#000'; c.fillRect(-k.w / 2 * f, -k.h / 2 * f, k.w * f, k.h * f); c.restore();
    }
    const g = CFG.grenade;
    for (const n of grenades) {
      const q = Math.min(1, n.t / (g.flight + g.fuse)), blink = .5 + .5 * Math.sin(n.t * (8 + 14 * q));
      c.save(); c.fillStyle = '#ff3b30'; c.globalAlpha = .10 + .16 * q; c.beginPath(); c.ellipse(n.tx, n.ty, g.radius, g.radius * .62, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = .45 + .4 * blink; c.strokeStyle = '#ff5a3a'; c.lineWidth = 3; c.stroke();
      c.globalAlpha = .35; c.beginPath(); c.ellipse(n.tx, n.ty, g.radius * q, g.radius * .62 * q, 0, 0, Math.PI * 2); c.fill(); c.restore();
    }
  };
  // 공중: 총알과 날아가는 수류탄
  const air = drawGun15; drawGun15 = function () {
    air(); const g = CFG.grenade, k = CFG.crane;
    // 떨어지는 컨테이너 (위에서 내려와 바닥에 잠깐 남았다가 흐려짐)
    for (const q of cranes) {
      if (q.t < k.warn) continue;
      const f = Math.min(1, (q.t - k.warn) / k.fall), drop = (1 - f * f) * 420, fade = q.done ? Math.max(0, 1 - (q.t - k.warn - k.fall) / k.linger) : 1, w = k.w, h = 74, depth = k.h;
      c.save(); c.globalAlpha = fade; c.translate(q.x, q.y - drop);
      // 바닥 발자국(w × depth)의 앞쪽 아래 모서리가 y0. 앞면 높이 h, 윗면은 발자국 깊이만큼.
      const y0 = depth / 2, top = y0 - h - depth;
      c.fillStyle = '#b8443a'; c.fillRect(-w / 2, top, w, depth);            // 윗면
      c.fillStyle = '#9c3328'; c.fillRect(-w / 2, y0 - h, w, h);             // 앞면
      c.strokeStyle = '#6e241c'; c.lineWidth = 2;
      for (let x = -w / 2 + 13; x < w / 2 - 4; x += 13) { c.beginPath(); c.moveTo(x, y0 - h + 6); c.lineTo(x, y0 - 6); c.stroke(); }
      c.strokeStyle = '#4a1712'; c.lineWidth = 3; c.strokeRect(-w / 2, top, w, h + depth); c.beginPath(); c.moveTo(-w / 2, y0 - h); c.lineTo(w / 2, y0 - h); c.stroke();
      if (!q.done) { c.strokeStyle = '#2b2b2b'; c.lineWidth = 2; c.beginPath(); c.moveTo(-w * .3, top); c.lineTo(0, top - 50); c.lineTo(w * .3, top); c.moveTo(0, top - 50); c.lineTo(0, top - 700); c.stroke(); }
      c.restore();
    }
    for (const s of shots) {
      const a = Math.atan2(s.vy, s.vx);
      c.save(); c.translate(s.x, s.y - CFG.shot.lift); c.rotate(a);
      c.fillStyle = '#ffcf5a'; c.shadowColor = '#ff5a2a'; c.shadowBlur = 10; c.fillRect(-12, -2.5, 24, 5); c.restore();
      ellipse(s.x, s.y, 5, 2, '#22272b55');
    }
    for (const n of grenades) {
      if (n.t >= g.flight) { c.save(); c.translate(n.tx, n.ty - 6); c.fillStyle = '#3d4a2e'; c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.fill(); c.restore(); continue; }
      const q = n.t / g.flight, x = n.sx + (n.tx - n.sx) * q, y = n.sy + (n.ty - n.sy) * q, h = 40 + Math.sin(q * Math.PI) * 90;
      ellipse(x, y, 7, 3, '#22272b66');
      c.save(); c.translate(x, y - h); c.rotate(q * 9); c.fillStyle = '#3d4a2e'; c.strokeStyle = '#1d2418'; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 8, 0, Math.PI * 2); c.fill(); c.stroke(); c.restore();
    }
  };
  window.qaGiseop = { cfg: CFG, coverSpot, state: () => ({ shots: shots.length, grenades: grenades.length, cranes: cranes.length }) };
})();
