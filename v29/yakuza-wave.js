// 부산항 31~39웨이브 야쿠자 5종. 그림은 enemy-art.js(assets/enemies/yakuza_*.webp), 여기서는 출현표와 행동만 정한다.
// 공격은 모두 예고(바닥 부채꼴·조준선) → 판정 순서. 수치는 QA 임시값.
// 단장은 원화대로 사격 + 주변 강화 (요청서의 근접 대신, 2026-12-13 확정).
(() => {
  'use strict';
  const STAGE = 3;   // STAGES17 의 부산항
  const KINDS = {
    yakuza_brawler: { name: '조직원', hp: 210, spd: 96, def: .06, color: '#3a3438' },
    yakuza_club: { name: '각목패', hp: 185, spd: 126, def: .04, color: '#d9d4cf' },
    yakuza_axe: { name: '도끼맨', hp: 420, spd: 60, def: .15, color: '#8a6a55' },
    yakuza_gunner: { name: '총잡이', hp: 170, spd: 88, def: .04, color: '#2b2a30' },
    yakuza_captain: { name: '단장', hp: 380, spd: 84, def: .10, color: '#efe6da' },
  };
  // 공격: wind = 예고 시간, hits = 판정 시각들, total = 전체, range·half = 판정 범위(부채꼴 반각)
  const MOVES = {
    combo: { wind: .42, hits: [.42, .64], total: 1.0, range: 66, half: .8, damage: 16, cool: .55 },
    swing: { wind: .38, hits: [.38], total: .95, range: 84, half: .9, damage: 30, cool: .6 },
    lunge: { wind: .45, hits: [.70], total: 1.05, range: 72, half: .7, damage: 34, dash: [.45, .70], speed: 620, cool: 5 },
    slam: { wind: .85, hits: [.85], total: 1.65, range: 108, half: 1.0, damage: 62, cool: 1.1 },
    shot: { wind: .70, hits: [.70], total: 1.15, range: 330, half: .12, damage: 34, cool: 1.8, gun: true },
    command: { wind: .60, hits: [.60], total: 1.10, range: 240, half: Math.PI, cool: 8, buff: 4 },
  };
  const SHOT = { speed: 520, radius: 21, lift: 44 };
  // 웨이브별 출현표 (같은 이름이 여러 번 = 더 자주). 동시에 너무 많으면 빼는 종류: 최대 수
  const POOLS = [
    { to: 33, kinds: ['yakuza_brawler', 'yakuza_brawler', 'yakuza_brawler', 'yakuza_club', 'yakuza_club'] },
    { to: 36, kinds: ['yakuza_brawler', 'yakuza_brawler', 'yakuza_club', 'yakuza_club', 'yakuza_axe', 'yakuza_gunner'] },
    { to: 40, kinds: ['yakuza_brawler', 'yakuza_brawler', 'yakuza_club', 'yakuza_axe', 'yakuza_gunner', 'yakuza_captain'] },
  ];
  const LIMIT = { yakuza_gunner: 3, yakuza_axe: 3, yakuza_captain: 1 };

  // 설정 등록 (정예는 기존 일반 적과 같은 규칙)
  for (const [k, v] of Object.entries(KINDS)) {
    ECFG[k] = { ...v, range: 70, dur: 1, hit: .5, damage: 0 };
    ECFG[k + '_elite'] = { ...ECFG[k], name: '정예 ' + v.name, spd: v.spd * 1.25 };
  }
  enemyLoad.then(() => { for (const k of Object.keys(KINDS)) for (const s of Object.keys(EF)) EIM[k + '_' + s] ??= EIM['bully_' + s]; });   // 그림 실패 시 예비

  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () {
    if (map14 !== STAGE) return spawnPrev();
    const live = targs.filter(eligible), count = k => live.filter(d => baseKind18(d.kind) === k).length;
    let pool = (POOLS.find(p => refWave17(waveNo) <= p.to) || POOLS.at(-1)).kinds.filter(k => !(count(k) >= (LIMIT[k] ?? 99)));
    if (!pool.length) pool = ['yakuza_brawler'];
    const k = pool[Math.floor(Math.random() * pool.length)], elite = eliteWave18 !== waveNo || eliteTurn30(normalSpawns18);
    const d = spawnEnemy(k + (elite ? '_elite' : '')); if (d) { normalSpawns18++; if (elite) eliteWave18 = waveNo; } return d;
  };

  let shots = [];
  const victims = () => [p, ...allies.filter(a => a.hp > 0 && a.t > 0 && a.role !== 'healer' && !a.o.ghost)];
  function begin(d, type) { const q=nearestVictim20(d);face19(d,q.x,q.y); const m = MOVES[type]; d.phase = 'attack'; d.t = 0; d.hitDone = false; d.yk = { type, t: 0, n: 0, angle: d.angle, ...m }; }
  function strike(d, a, factor) {
    if (a.gun) { shots.push({ x: d.x + Math.sin(a.angle) * 28, y: d.y + Math.cos(a.angle) * 28, dx: Math.sin(a.angle), dy: Math.cos(a.angle), left: a.range + 40, damage: a.damage * factor, owner: d.id }); return; }
    if (a.buff) {
      for (const o of targs) if (o !== d && !o.prop && eligible(o) && Math.hypot(o.x - d.x, o.y - d.y) <= a.range) { o.rhythm18 = Math.max(o.rhythm18 || 0, a.buff); ring(o.x, o.y, 22, '#ffd36a', .3); }
      ring(d.x, d.y, a.range, '#ffd36a', .45); return;
    }
    for(const q of combatVictims20())if(victimIn20(d,a,q))damageEnemyVictim18(q,a.damage*factor);
  }
  function act(d, dt, e, factor) {
    const a = d.yk; a.t += dt;
    if (a.dash && a.t > a.dash[0] && a.t <= a.dash[1]) { enemyMove14(d, Math.sin(a.angle), Math.cos(a.angle), a.speed * dt, { x: d.x + Math.sin(a.angle) * 99, y: d.y + Math.cos(a.angle) * 99 }); d.runT += dt; }
    while (a.n < a.hits.length && a.t >= a.hits[a.n]) { a.n++; d.hitDone = true; strike(d, a, factor); }
    if (a.t >= a.total) { d.yk = null; d.phase = 'idle'; d.t = 0; }
  }
  function step(d, dt) {
    const k = baseKind18(d.kind); if (!KINDS[k]) return false;
    if (!(dt > 0)) return true;   // 시간이 거꾸로/비정상이면 이번 프레임은 건너뜀
    if (enemyMode === 'showcase') { d.phase = 'idle'; return true; }
    if (d.stop > 0) return true;
    if (d.stun > 0) { d.yk = null; d.phase = 'idle'; d.t = 0; return true; }
    const e = ECFG[d.kind], elite = d.kind.endsWith('_elite'), factor = elite ? 1.25 : 1, tempo = d.rhythm18 > 0 ? 1.18 : 1;
    d.rhythm18 = Math.max(0, (d.rhythm18 || 0) - dt); d.cool = Math.max(0, d.cool - dt); d.special = Math.max(0, (d.special ?? 3) - dt);
    if (d.yk) { act(d, dt * tempo * (elite ? 1.15 : 1), e, factor); return true; }
    const target20=nearestVictim20(d);
    if (buffs.stealth&&target20===p) { d.phase = 'idle'; return true; }
    const dist = Math.hypot(target20.x - d.x, target20.y - d.y), clear = clearLine15(d.x, d.y, target20.x, target20.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    const use = type => { begin(d, type); d.cool = MOVES[type].cool; return true; };
    if (k === 'yakuza_captain' && !d.special && targs.some(o => o !== d && !o.prop && eligible(o) && Math.hypot(o.x - d.x, o.y - d.y) <= MOVES.command.range)) { d.special = MOVES.command.cool; return use('command'); }
    if (k === 'yakuza_gunner' || k === 'yakuza_captain') {
      const [min, max] = k === 'yakuza_gunner' ? [170, 320] : [140, 280];
      if (dist < min) { let dx = (d.x - target20.x) / (dist || 1), dy = (d.y - target20.y) / (dist || 1); if (!valid14(d.x + dx * 30, d.y + dy * 30, 20)) [dx, dy] = [-dy * (d.side || 1), dx * (d.side || 1)]; enemyMove14(d, dx, dy, spd * dt, target20); face19(d, target20.x, target20.y); d.phase = 'run'; d.runT += dt; return true; }
      if (dist <= max && clear) { if (!d.cool) return use('shot'); face19(d, target20.x, target20.y); d.phase = 'idle'; return true; }
      walk19(d, target20.x, target20.y, dt, spd); return true;
    }
    const melee = { yakuza_brawler: 'combo', yakuza_club: 'swing', yakuza_axe: 'slam' }[k], reach = MOVES[melee].range;
    if (k === 'yakuza_club' && !d.special && dist > 110 && dist < 190 && clear) { d.special = MOVES.lunge.cool; return use('lunge'); }
    if (dist <= reach && clear) { if (!d.cool) return use(melee); face19(d, target20.x, target20.y); d.phase = 'idle'; return true; }
    // 각목패는 멀리 있을 때 옆으로 돌아 들어온다
    if (k === 'yakuza_club' && dist > 150) { const s = d.side || 1, ux = (target20.x - d.x) / dist, uy = (target20.y - d.y) / dist; walk19(d, target20.x - uy * s * 120, target20.y + ux * s * 120, dt, spd); return true; }
    walk19(d, target20.x, target20.y, dt, spd); return true;
  }
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);

  function tickShots(dt) {
    if (!(dt > 0)) return;
    for (const b of shots) {
      const move = Math.min(b.left, SHOT.speed * dt);
      for (let i = 0; i < move && b.left > 0;) {
        const v = Math.min(8, move - i); b.x += b.dx * v; b.y += b.dy * v; b.left -= v; i += v;
        if (!valid14(b.x, b.y, 3)) { b.left = 0; window.PortProps?.shot(b.x, b.y); break; }   // 상자·드럼통이면 맞음
        const hit = victims().find(a => Math.hypot(a.x - b.x, a.y - b.y) < SHOT.radius);
        if (hit) { if (hit === p) window.Wear27?.projectile(); damageEnemyVictim18(hit, b.damage); ring(b.x, b.y, 14, '#ffb35a', .16); b.left = 0; }
      }
    }
    shots = shots.filter(b => b.left > 0);
  }
  const stepPrev = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !pending14 && !exit14 && !travel17 && !ended14) tickShots(dt); stepPrev(dt); };
  const resetPrev = reset14; reset14 = function () { shots = []; resetPrev(); };
  const advancePrev = advance14; advance14 = function () { shots = []; advancePrev(); };

  // 예고: 근접은 바닥 부채꼴(차오름), 총은 점선 조준선, 지휘는 금색 원
  const mapPrev = drawMap14; drawMap14 = function () {
    mapPrev();
    for (const d of targs) {
      const a = d.yk; if (!a || !eligible(d) || a.t >= a.wind) continue;
      const q = Math.max(0, Math.min(1, a.t / a.wind)), ang = Math.PI / 2 - a.angle;
      c.save();
      if (a.gun) { c.globalAlpha = .3 + .5 * q; c.strokeStyle = '#ff3b30'; c.lineWidth = 1.5 + 2 * q; c.setLineDash([9, 7]); c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + Math.sin(a.angle) * a.range, d.y + Math.cos(a.angle) * a.range); c.stroke(); }
      else if (a.buff) { c.globalAlpha = .25 + .35 * q; c.strokeStyle = '#ffd36a'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y, a.range * q, 0, Math.PI * 2); c.stroke(); }
      else {
        const r = a.dash ? a.range + a.speed * (a.dash[1] - a.dash[0]) : a.range;
        c.fillStyle = '#ff3b30'; c.globalAlpha = .12; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r, ang - a.half, ang + a.half); c.closePath(); c.fill();
        c.globalAlpha = .28; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r * q, ang - a.half, ang + a.half); c.closePath(); c.fill();
        c.globalAlpha = .55; c.strokeStyle = '#ff5a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r, ang - a.half, ang + a.half); c.closePath(); c.stroke();
      }
      c.restore();
    }
  };
  const gunPrev = drawGun15; drawGun15 = function () {
    gunPrev(); if (travel17 || exit14) return;
    for (const b of shots) { c.save(); c.translate(b.x, b.y - SHOT.lift); c.rotate(Math.atan2(b.dy, b.dx)); c.fillStyle = '#ffd76a'; c.shadowColor = '#ff6a2a'; c.shadowBlur = 8; c.fillRect(-10, -2, 20, 4); c.restore(); }
  };
  window.qaYakuza = { kinds: KINDS, moves: MOVES, pools: POOLS, shots: () => shots.length };
})();
