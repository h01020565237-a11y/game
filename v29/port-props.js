// 부산항(맵 3) 부서지는 상자·드럼통.
// - 상자: 3번 맞으면 부서짐. 그 전까지 이동·총알을 막는 엄폐물(맵 충돌 사각형에 들어감). 떨어뜨리는 것 없음.
// - 드럼통: 한 번 맞으면(적 총알 포함) 1초 깜빡이다 폭발. 주변 적과 플레이어 모두 피해, 근처 상자는 부서지고 드럼통은 연쇄 폭발.
// - 웨이브가 바뀌면 부서진 것을 다시 채운다(그 자리에 사람이 있으면 다음 웨이브로 미룸).
// 플레이어의 기본 공격·모든 스킬로 맞출 수 있도록 적 목록(targs)에 "맞는 몸"을 넣는다(d.prop).
// 처치 수·골드·드랍·생성 한도·스킬 자동 조준에서는 빠진다(index.html, skills.js 의 d.prop 처리). 수치는 QA 임시값.
(() => {
  'use strict';
  const MAP = 3;
  const CFG = {
    crate: { hits: 3, w: 84, depth: 46 },
    drum: { fuse: 1.0, chainFuse: 0.3, w: 56, depth: 34, radius: 125, enemyDamage: 220, playerDamage: 60 },
    drawScale: 0.464,                       // 그림(원본 절반 크기) → 월드. 상자 폭 84
  };
  // 맵 비율 위치. 맵 그림의 고정 물건(컨테이너·상자 더미·드럼 묶음·지게차)과 입구를 피했다. 막히면 그 자리는 건너뜀.
  const SPOTS = [
    ['crate', .36, .42], ['crate', .62, .44], ['crate', .30, .60], ['crate', .50, .68], ['crate', .70, .56], ['crate', .47, .34],
    ['drum', .55, .56], ['drum', .26, .46], ['drum', .78, .42],
  ];
  Object.assign(ECFG, {
    port_crate: { name: '상자', hp: 1e6, spd: 0, range: 0, dur: 1, hit: 1, damage: 0, def: 0, color: '#a87a44' },
    port_drum: { name: '드럼통', hp: 1e6, spd: 0, range: 0, dur: 1, hit: 1, damage: 0, def: 0, color: '#c0392b' },
  });
  enemyLoad.then(() => { for (const s of Object.keys(EF)) for (const k of ['port_crate', 'port_drum']) EIM[k + '_' + s] ??= EIM['bully_' + s]; });

  const art = new Image(); let artReady = false;
  if (window.PortPropsArt) { art.onload = () => { artReady = true; }; art.src = PortPropsArt.img; }

  let props = [], booms = [], builtWave = -1;
  const W = () => worldW(), H = () => worldH();
  const rectOf = q => { const c = CFG[q.type], r = [(q.x - c.w / 2) / W(), (q.y - c.depth / 2) / H(), (q.x + c.w / 2) / W(), (q.y + c.depth / 2) / H()]; r.prop = true; return r; };
  const rects = () => MAP14[MAP].rects;
  const inside = (q, x, y, m = 0) => { const c = CFG[q.type]; return Math.abs(x - q.x) <= c.w / 2 + m && Math.abs(y - q.y) <= c.depth / 2 + m; };

  function place(q) {
    q.alive = true; q.hits = 0; q.fuse = 0; q.wobble = 0; q.rect = rectOf(q); rects().push(q.rect);
    const d = spawnEnemy(q.type === 'crate' ? 'port_crate' : 'port_drum', q.x, q.y);
    d.prop = q; d.counted = true; d.lastHP = d.hp; q.body = d;
  }
  function remove(q) {
    q.alive = false; const i = rects().indexOf(q.rect); if (i >= 0) rects().splice(i, 1);
    if (q.body) { q.body.hp = 0; q.body.dead = .01; q.body.counted = true; q.body = null; }
  }
  function clearAll() { for (const q of props) if (q.alive) remove(q); props = []; booms = []; builtWave = -1; for (let i = rects().length - 1; i >= 0; i--) if (rects()[i].prop) rects().splice(i, 1); }
  function build() {
    clearAll();
    for (const [type, u, v] of SPOTS) {
      const q = { type, x: u * W(), y: v * H(), alive: false };
      if (!valid14(q.x, q.y, Math.max(CFG[type].w, CFG[type].depth) / 2)) continue;   // 고정 물건과 겹치면 건너뜀
      props.push(q); place(q);
    }
    builtWave = waveNo;
  }
  // 웨이브가 바뀌면 부서진 것을 다시 놓는다. 그 자리에 플레이어·적이 있으면 다음 웨이브로 미룸.
  function refill() {
    for (const q of props) if (!q.alive && !inside(q, p.x, p.y, 30) && !targs.some(d => eligible(d) && !d.prop && inside(q, d.x, d.y, 24))) place(q);
    builtWave = waveNo;
  }

  function breakCrate(q) { if (!q.alive) return; remove(q); q.debris = 'crateBroken'; ring(q.x, q.y, 46, '#c89a5a', .3); for (let i = 0; i < 7; i++) booms.push({ chip: true, x: q.x, y: q.y - 20, vx: (Math.random() - .5) * 260, vy: -120 - Math.random() * 160, t: 0, life: .6 }); }
  function ignite(q, fuse) { if (!q.alive || q.fuse) return; q.fuse = fuse; }
  function explode(q) {
    if (!q.alive) return; const c = CFG.drum; remove(q); q.debris = 'drumBroken';
    booms.push({ x: q.x, y: q.y, t: 0, life: .45 });
    if (enabled('shake')) { shakeLife = shakeLife = Math.max(shakeLife || 0, .25); shakeT = .25; shakeAmp = Math.max(shakeAmp, 7); }
    for (const d of targs) if (eligible(d) && !d.prop && Math.hypot(d.x - q.x, d.y - q.y) <= c.radius) autoHit14(d, c.enemyDamage, '#ff7a3d');
    if (Math.hypot(p.x - q.x, p.y - q.y) <= c.radius) damageEnemyVictim18(p, c.playerDamage);
    for (const o of props) if (o.alive && Math.hypot(o.x - q.x, o.y - q.y) <= c.radius + 20) o.type === 'crate' ? breakCrate(o) : ignite(o, c.chainFuse);
  }
  // 한 번 맞음 (같은 프레임에 여러 번 맞아도 1번)
  function hit(q) {
    if (!q.alive) return; q.wobble = .18;
    if (q.type === 'drum') return ignite(q, CFG.drum.fuse);
    if (++q.hits >= CFG.crate.hits) breakCrate(q);
  }

  function tick(dt) {
    if (enemyMode !== 'wave' || map14 !== MAP) { if (props.length) clearAll(); return; }
    if (builtWave < 0) build(); else if (waveNo !== builtWave) refill();
    for (const q of props) {
      if (!q.alive) continue;
      if (!q.body || !targs.includes(q.body)) { const i = rects().indexOf(q.rect); if (i >= 0) rects().splice(i, 1); place(q); }   // 적 목록이 비워졌으면 몸을 다시 넣음
      const d = q.body;
      if (d) {
        if (d.hp < d.lastHP) hit(q);                       // 플레이어 공격·스킬에 맞음
        if (q.body) { d.hp = d.lastHP = d.max; d.x = q.x; d.y = q.y; d.vx = d.vy = 0; d.dead = 0; }   // 밀림·끌림 무시
      }
      q.wobble = Math.max(0, q.wobble - dt);
      if (q.fuse) { q.fuse -= dt; if (q.fuse <= 0) explode(q); }
    }
    for (const b of booms) { b.t += dt; if (b.chip) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 700 * dt; } }
    booms = booms.filter(b => b.t < b.life);
  }

  // 적 총알이 막힌 자리에 상자·드럼통이 있으면 맞은 것으로 (yakuza-wave.js, boss-giseop.js 가 부름)
  function shot(x, y) { const q = props.find(o => o.alive && inside(o, x, y, 8)); if (q) hit(q); return !!q; }

  // 그리기
  function sprite(name, x, y, alpha = 1, dx = 0) {
    const s = CFG.drawScale;
    if (!artReady) { c.save(); c.globalAlpha = alpha; c.fillStyle = name.startsWith('drum') ? '#b83a2c' : '#a87a44'; const w = name.startsWith('drum') ? 56 : 84, h = name.endsWith('Broken') ? 24 : 90; c.fillRect(x - w / 2 + dx, y - h, w, h); c.restore(); return; }
    const [sx, sy, w, h, ax, ay] = PortPropsArt[name];
    c.save(); c.globalAlpha = alpha; c.drawImage(art, sx, sy, w, h, x - ax * s + dx, y - ay * s, w * s, h * s); c.restore();
  }
  const bottom = q => q.y + CFG[q.type].depth / 2;
  function drawBody(q) {
    const dx = q.wobble ? Math.sin(q.wobble * 90) * 3 : 0;
    ellipse(q.x, bottom(q) - 4, CFG[q.type].w * .55, 9, '#0006');
    sprite(q.type, q.x, bottom(q), 1, dx);
    if (q.fuse) {   // 터지기 전: 빨갛게 깜빡임 + 바닥 범위
      const f = 1 - q.fuse / CFG.drum.fuse, on = Math.sin(performance.now() / (70 - 40 * Math.max(0, f))) > 0;
      if (on) { c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55; sprite('drum', q.x, bottom(q), .6, dx); c.restore(); }
    }
  }
  const floor = drawMap14; drawMap14 = function () {
    floor(); if (map14 !== MAP || enemyMode !== 'wave') return;
    for (const q of props) {
      if (!q.alive && q.debris) sprite(q.debris, q.x, bottom(q), .95);
      if (q.alive && q.fuse) {
        const r = CFG.drum.radius; c.save(); c.globalAlpha = .12 + .12 * (1 - q.fuse / CFG.drum.fuse); c.fillStyle = '#ff3b30'; c.beginPath(); c.ellipse(q.x, q.y, r, r * .62, 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = .6; c.strokeStyle = '#ff5a3a'; c.lineWidth = 3; c.setLineDash([10, 7]); c.stroke(); c.restore();
      }
    }
  };
  const draw = drawEnemy; drawEnemy = function (d) { if (!d.prop) return draw(d); if (d.prop.alive && d.prop.body === d) drawBody(d.prop); };
  const air = drawGun15; drawGun15 = function () {
    air();
    for (const b of booms) {
      const q = b.t / b.life;
      if (b.chip) { c.save(); c.fillStyle = '#a87a44'; c.globalAlpha = 1 - q; c.translate(b.x, b.y); c.rotate(b.t * 12); c.fillRect(-7, -2, 14, 4); c.restore(); continue; }
      c.save(); c.globalCompositeOperation = 'lighter';
      const r = CFG.drum.radius * (.4 + .8 * q), g = c.createRadialGradient(b.x, b.y - 30, 4, b.x, b.y - 30, r);
      g.addColorStop(0, `rgba(255,240,180,${1 - q})`); g.addColorStop(.4, `rgba(255,140,40,${.85 * (1 - q)})`); g.addColorStop(1, 'rgba(255,60,20,0)');
      c.fillStyle = g; c.beginPath(); c.arc(b.x, b.y - 30, r, 0, Math.PI * 2); c.fill(); c.restore();
    }
  };

  // 기존 흐름에 끼우기
  const special = specialEnemy19; specialEnemy19 = function (d, dt) { if (d.prop) return true; return special(d, dt); };   // 움직이지 않음
  const immune = immune19; immune19 = d => !!d?.prop || immune(d);
  const death = enemyDeath; enemyDeath = function (d) { if (d.prop) { d.counted = true; return; } return death(d); };   // 처치·골드·드랍 없음
  const step = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !travel17 && !ended14) tick(enemyReal19 || dt); step(dt); };
  const reset = reset14; reset14 = function () { clearAll(); reset(); };

  window.PortProps = { cfg: CFG, shot, state: () => props.map(q => ({ type: q.type, alive: q.alive, hits: q.hits, fuse: +q.fuse.toFixed?.(2) || 0, x: q.x | 0, y: q.y | 0 })), hit: i => hit(props[i]) };
})();
