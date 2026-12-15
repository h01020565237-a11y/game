// 화정 팽고팽고 21~29웨이브 신규 적 2종 (2026-12-13, 챗지피티 11~30 패키지 중 팽고팽고 부분).
// 만취한 아저씨: 비틀비틀 접근 → 방향 고정 예고 0.65초 → 짧은 돌진 0.4초(부딪히면 1회 피해) → 비틀거림 0.9초.
//   병은 그림 소품일 뿐, 병 공격은 넣지 않는다 (요청서대로).
// 댄스 아저씨: 접근 → 춤 예고 0.6초 → 360도 회전 0.8초(범위 안 1회 피해) → 끝나면 주변 일반 적 강화.
//   강화는 탬버린 아저씨와 같은 리듬 강화(rhythm18, 3초)를 쓴다 → 탬버린과 겹쳐도 중첩 안 됨. 자기 자신·보스 제외.
// 기준: 마이크 아저씨 피해 D=26 (부산항·경기장 때와 같은 환산). 체력·속도·범위는 요청서에 없어 마이크 아저씨 기준 임시값.
// 그림: 챗지피티가 그린 8동작 × 5방향 (팽고팽고_신규적/요청도구/gen.js → tools/enemy-art BuildAll). 카툰 그림이 꺼졌을 때만 마이크/탬버린 옛 그림(BORROW).
(() => {
  'use strict';
  const STAGE = 2;   // STAGES17 의 화정 팽고팽고
  const D = 26;
  const KINDS = {
    paengo_drunk: { name: '만취한 아저씨', hp: 165, spd: 90, def: .06, color: '#c9776a' },
    paengo_dancer: { name: '댄스 아저씨', hp: 165, spd: 84, def: .04, color: '#d25aa8' },
  };
  const RUSH = { wind: .65, dash: .4, recover: .9, speed: 520, width: 26, damage: .9 * D, cool: 4, from: 90, to: 230 };
  const SPIN = { wind: .6, spin: .8, range: 82, damage: .8 * D, cool: 5, buffEvery: 8, buffTime: 3, buffRange: 230 };
  // 웨이브별 출현표 (같은 이름이 여러 번 = 더 자주). 기존 마이크·탬버린·노래하는 여성은 그대로 둔다.
  const OLD = ['micman', 'micman', 'micman', 'tambourine', 'singer'];
  const POOLS = [
    { to: 23, kinds: OLD },
    { to: 26, kinds: [...OLD, 'paengo_drunk', 'paengo_drunk'] },
    { to: 30, kinds: [...OLD, 'paengo_drunk', 'paengo_drunk', 'paengo_dancer'] },
  ];
  const LIMIT = { paengo_drunk: 4, paengo_dancer: 2 };

  for (const [k, v] of Object.entries(KINDS)) {
    ECFG[k] = { ...v, range: 70, dur: 1, hit: .5, damage: 0 };
    ECFG[k + '_elite'] = { ...ECFG[k], name: '정예 ' + v.name, spd: v.spd * 1.25 };
  }
  const BORROW = { paengo_drunk: 'micman', paengo_dancer: 'tambourine' };
  enemyLoad.then(() => { for (const k of Object.keys(KINDS)) for (const s of Object.keys(EF)) EIM[k + '_' + s] ??= EIM[BORROW[k] + '_' + s]; });

  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () {
    if (map14 !== STAGE) return spawnPrev();
    const live = targs.filter(eligible), count = k => live.filter(d => baseKind18(d.kind) === k).length;
    let pool = (POOLS.find(p => refWave17(waveNo) <= p.to) || POOLS.at(-1)).kinds.filter(k => !(count(k) >= (LIMIT[k] ?? 99)));
    if (!pool.length) pool = ['micman'];
    const k = pool[Math.floor(Math.random() * pool.length)], elite = eliteWave18 !== waveNo || eliteTurn30(normalSpawns18);
    const d = spawnEnemy(k + (elite ? '_elite' : '')); if (d) { normalSpawns18++; if (elite) eliteWave18 = waveNo; } return d;
  };

  const victims = () => [p, ...allies.filter(a => a.hp > 0 && a.t > 0 && a.role !== 'healer' && !a.o.ghost)];
  const isBoss = o => o === boss18 || /teacher|costumeBoss|jichanWave|giseop/.test(o.kind) || o.boss;
  function begin(d, type) { const q=nearestVictim20(d);face19(d,q.x,q.y); d.phase = 'attack'; d.t = 0; d.hitDone = false; d.pg = { type, t: 0, angle: d.angle, hit: new Set() }; }
  function finish(d) { d.pg = null; d.phase = 'idle'; d.t = 0; }

  function rush(d, a, dt, factor) {
    if (a.t < RUSH.wind) return;   // 예고: 방향 고정, 제자리
    const t = a.t - RUSH.wind;
    if (t < RUSH.dash) {
      d.hitDone = true; d.phase = 'run'; d.runT += dt;
      const sx = Math.sin(a.angle), sy = Math.cos(a.angle), x0 = d.x, y0 = d.y;
      enemyMove14(d, sx, sy, RUSH.speed * dt, { x: d.x + sx * 99, y: d.y + sy * 99 });
      if (Math.hypot(d.x - x0, d.y - y0) < RUSH.speed * dt * .25) a.t = RUSH.wind + RUSH.dash;   // 벽에 막히면 바로 비틀거림
      for (const v of victims()) if (!a.hit.has(v) && Math.hypot(v.x - d.x, v.y - d.y) < RUSH.width + (v.r || 16)) { a.hit.add(v); damageEnemyVictim18(v, RUSH.damage * factor); ring(v.x, v.y, 18, '#ff8a5a', .2); }
      return;
    }
    d.phase = 'idle';   // 비틀거림 (그림은 대기 + 좌우 흔들림)
    if (t >= RUSH.dash + RUSH.recover) { finish(d); d.cool = RUSH.cool; }
  }
  function spin(d, a, dt, factor) {
    if (a.t < SPIN.wind) return;
    const t = a.t - SPIN.wind; d.hitDone = true; d.angle = a.angle + t / SPIN.spin * Math.PI * 2; d.dir = (Math.round(d.angle / (Math.PI / 4)) + 8) % 8;
    for (const v of victims()) if (!a.hit.has(v) && Math.hypot(v.x - d.x, v.y - d.y) <= SPIN.range) { a.hit.add(v); damageEnemyVictim18(v, SPIN.damage * factor); ring(v.x, v.y, 18, '#ff6ad5', .2); }
    if (t < SPIN.spin) return;
    if (!d.buffCD) {   // 춤이 끝나면 주변 일반 적 강화 (8초에 한 번)
      d.buffCD = SPIN.buffEvery;
      for (const o of targs) if (o !== d && !o.prop && eligible(o) && !isBoss(o) && Math.hypot(o.x - d.x, o.y - d.y) <= SPIN.buffRange) { o.rhythm18 = Math.max(o.rhythm18 || 0, SPIN.buffTime); ring(o.x, o.y, 22, '#ff9be6', .3); }
      ring(d.x, d.y, SPIN.buffRange, '#ff9be6', .45);
    }
    finish(d); d.angle = a.angle; d.cool = SPIN.cool;
  }

  function step(d, dt) {
    const k = baseKind18(d.kind); if (!KINDS[k]) return false;
    if (!(dt > 0)) return true;
    if (enemyMode === 'showcase') { d.phase = 'idle'; return true; }
    if (d.stop > 0) return true;
    if (d.stun > 0) { d.pg = null; d.phase = 'idle'; d.t = 0; return true; }
    const e = ECFG[d.kind], elite = d.kind.endsWith('_elite'), factor = elite ? 1.25 : 1, tempo = d.rhythm18 > 0 ? 1.18 : 1;
    d.rhythm18 = Math.max(0, (d.rhythm18 || 0) - dt); d.cool = Math.max(0, (d.cool ?? 2) - dt); d.buffCD = Math.max(0, (d.buffCD || 0) - dt);
    if (d.pg) { const a = d.pg, s = dt * tempo * (elite ? 1.15 : 1); a.t += s; (a.type === 'rush' ? rush : spin)(d, a, s, factor); return true; }
    const target20=nearestVictim20(d);
    if (buffs.stealth&&target20===p) { d.phase = 'idle'; return true; }
    const dist = Math.hypot(target20.x - d.x, target20.y - d.y), clear = clearLine15(d.x, d.y, target20.x, target20.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (k === 'paengo_drunk') {
      if (!d.cool && dist >= RUSH.from && dist <= RUSH.to && clear) { begin(d, 'rush'); return true; }
      if (dist < RUSH.from && !d.cool) { begin(d, 'rush'); return true; }
      // 비틀비틀: 플레이어 쪽으로 가되 좌우로 크게 흔들림
      d.wob = (d.wob ?? (d.id || 0) * 1.7) + dt * 2.3;
      const ux = (target20.x - d.x) / (dist || 1), uy = (target20.y - d.y) / (dist || 1), s = Math.sin(d.wob) * 90;
      if (dist < 70) { face19(d, target20.x, target20.y); d.phase = 'idle'; return true; }
      walk19(d, target20.x - uy * s, target20.y + ux * s, dt, spd); return true;
    }
    if (dist <= SPIN.range * .85 && clear) { if (!d.cool) { begin(d, 'spin'); return true; } face19(d, target20.x, target20.y); d.phase = 'idle'; return true; }
    walk19(d, target20.x, target20.y, dt, spd); return true;
  }
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);

  // 예고: 만취 = 방향 고정 돌진 줄(차오름), 댄스 = 분홍 원(차오름) / 회전 중엔 분홍 궤적
  const mapPrev = drawMap14; drawMap14 = function () {
    mapPrev();
    for (const d of targs) {
      const a = d.pg; if (!a || !eligible(d)) continue;
      c.save();
      if (a.type === 'rush' && a.t < RUSH.wind) {
        const q = Math.min(1, a.t / RUSH.wind), len = RUSH.speed * RUSH.dash + RUSH.width, ang = Math.atan2(Math.cos(a.angle), Math.sin(a.angle));
        c.translate(d.x, d.y); c.rotate(ang);
        c.fillStyle = '#ff3b30'; c.globalAlpha = .12; c.fillRect(0, -RUSH.width, len, RUSH.width * 2);
        c.globalAlpha = .3; c.fillRect(0, -RUSH.width, len * q, RUSH.width * 2);
        c.globalAlpha = .55; c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.strokeRect(0, -RUSH.width, len, RUSH.width * 2);
      } else if (a.type === 'rush' && a.t > RUSH.wind + RUSH.dash) {
        const w = Math.sin(a.t * 18) * 3; c.globalAlpha = .8; c.fillStyle = '#ffe36a'; c.font = 'bold 14px sans-serif'; c.textAlign = 'center'; c.fillText('★ ★', d.x + w, d.y - 92);
      } else if (a.type === 'spin') {
        const q = Math.min(1, a.t / SPIN.wind);
        c.strokeStyle = '#ff6ad5'; c.fillStyle = '#ff3bb0';
        if (a.t < SPIN.wind) { c.globalAlpha = .12; c.beginPath(); c.ellipse(d.x, d.y, SPIN.range, SPIN.range * .65, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .3; c.beginPath(); c.ellipse(d.x, d.y, SPIN.range * q, SPIN.range * .65 * q, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .6; c.lineWidth = 2; c.beginPath(); c.ellipse(d.x, d.y, SPIN.range, SPIN.range * .65, 0, 0, Math.PI * 2); c.stroke(); }
        else { const t = a.t - SPIN.wind, r = SPIN.range; c.globalAlpha = .7; c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(d.x, d.y - 20, r * (.6 + i * .2), r * .4 * (.6 + i * .2), 0, t * 9 + i * 2, t * 9 + i * 2 + 2.2); c.stroke(); } }
      }
      c.restore();
    }
  };
  // 기본 근접 부채꼴 예고(drawEnemy)는 끄고 위의 전용 예고만 보인다 (action19 가 있으면 안 그림. drawEnemy 안에서는 그 용도뿐).
  const drawEnemyPrev = drawEnemy;
  // 그림: 돌진하는 0.4초 동안은 들이받기(attack2), 회전하는 0.8초 내내 회전 춤(attack2). 예고는 attack1, 비틀거림은 대기.
  const activePose = a => a && ((a.type === 'rush' && a.t >= RUSH.wind && a.t < RUSH.wind + RUSH.dash) || (a.type === 'spin' && a.t >= SPIN.wind)) ? 'attack2' : null;
  drawEnemy = function (d) {
    if (!KINDS[baseKind18(d.kind)] || d.action19) return drawEnemyPrev(d);
    d.action19 = true; d.artPose = activePose(d.pg);
    try { return drawEnemyPrev(d); } finally { delete d.action19; delete d.artPose; }
  };
  window.qaPaengo = { kinds: KINDS, rush: RUSH, spin: SPIN, pools: POOLS };
})();
