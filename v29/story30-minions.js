// 스토리 영입전 전용 부하 (2026-12-14, Juyeop_Story_Claude_v3.zip README "v3 모션 적용 우선" 기준).
// - 데이터: story30-src/enemies.js (MINIONS: 이름·키·처치 목표·동시 상한·예고/쿨타임·행동 설명), 그림: assets/motion/<미션>.webp + story30-src/motion.js (StoryMotion).
// - 적 종류 'sm30_<미션>' 을 ECFG 에 등록하고, 행동은 specialEnemy19 에 끼운 전용 AI, 그림은 BossSprites.draw/drawDead 에 끼운다.
//   공포·매혹은 skill-rework.js fearStep 이 더 바깥에서 먼저 처리한다.
// - 판정 거리·반경은 원본 맵 픽셀 × StoryMaps30.K. 체력·피해·속도는 "임시 QA 값"(README: 잡몹은 기본 공격 2~3회, 일반전 30~45초 목표).
// - 대건 미로 추격자 'smc30_daegeon' 은 그림만 수련생(이동 동작만), 움직임은 기존 미로 추격 로직 그대로.
(() => {
  'use strict';
  if (typeof MINIONS === 'undefined' || typeof StoryMotion === 'undefined') { console.error('[스토리 부하] enemies.js·motion.js 가 없어 건너뜀'); return; }
  const K = () => window.StoryMaps30?.K || 1.5;
  const H_K = () => K();    // 그림 키(원본 52~64) × 맵 배율 → 동기(v29 키 약 96)와 같은 비율 (2026-12-14 화면 비교로 확인)
  const HP = 220;           // 동기 기본 공격(71·71·106) 2~3회. 임시 QA 값
  const DEF = Object.fromEntries(MINIONS.map(d => [d.mission, d]));
  // 판정(원본 px) · 피해 · 이동 속도. type 별 행동은 아래 ACT. 피해는 임시 QA 값
  const SK = {
    hyeongon:          { type: 'ring',   reach: 80,  r: 76,  dmg: 60, spd: 96 },
    eunsuk:            { type: 'melee',  reach: 48,  dmg: 45, spd: 92 },
    giseop:            { type: 'charge', reach: 200, w: 50,  len: 220, dmg: 80, spd: 98, dash: 640 },
    sanghun:           { type: 'ink',    reach: 300, r: 58,  dmg: 60, spd: 82, keep: 170 },
    gyeongsu:          { type: 'ambush', reach: 150, w: 40,  len: 120, dmg: 75, spd: 112, dash: 760 },
    jeongyong:         { type: 'jump',   reach: 180, r: 72,  dmg: 80, spd: 90, air: .5 },
    jaehan:            { type: 'ball',   reach: 330, w: 22,  len: 440, dmg: 60, spd: 94, keep: 190, ball: 560 },
    gyeongchan_escape: { type: 'sonic',  reach: 150, arc: 60, len: 160, dmg: 55, spd: 94 },
    daegeon_trial:     { type: 'kick',   reach: 78,  dmg: 42, spd: 104, gap: .28 },
    eunsuk_burnt:      { type: 'fire',   reach: 260, r: 54,  dmg: 30, spd: 84, life: 2, max: 2, keep: 150 },
  };
  // 원거리 기본 공격 (2026-12-15 사용자: 은숙 미션 부하는 원거리 공격). 고유 스킬과 따로 도는 타이머, 예고 장판 없음. 값은 임시 QA 값
  //   range 원본 px(× K), every 초 간격(+0~0.5 랜덤), wind 쏘기 전 자세, speed px/s(× K)
  const SHOT = {
    eunsuk:       { range: 230, every: 1.7, wind: .3, dmg: 22, speed: 330, col: 'dark' },   // 타락한 신도: 보라 암흑 구체
    eunsuk_burnt: { range: 250, every: 1.6, wind: .3, dmg: 26, speed: 340, col: 'fire' },   // 불타는 신도: 불덩이
  };
  const DIRS = StoryMotion.dirs;
  const atlas = {};
  const kindOf = mission => 'sm30_' + mission;
  const missionOf = kind => typeof kind === 'string' ? (kind.startsWith('sm30_') ? kind.slice(5) : kind.startsWith('smc30_') ? 'daegeon_trial' : null) : null;
  const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
  const FXA = () => window.SkillFX?.api;
  let T = 0;                         // 시뮬레이션 시계 (판정은 이 시계 기준 — 같은 프레임을 여러 번 그려도 중복 판정 없음)
  let balls = [], zones = [], fly = [];

  function register(mission) {
    const k = kindOf(mission), d = DEF[mission], s = SK[mission]; if (!d || !s) throw Error('부하 정의 없음: ' + mission);
    if (!ECFG[k]) {
      ECFG[k] = { name: d.name, hp: HP, spd: s.spd, range: s.reach * K(), dur: 1, hit: .5, damage: 0, def: 0, color: '#c94f43' };
      for (const st of Object.keys(EF)) EIM[k + '_' + st] ??= EIM['bully_' + st];   // 엔진 그리기 경로 진입용(실제 그림은 아래 draw)
    }
    return k;
  }
  function chaserKind() {
    const k = 'smc30_daegeon';
    if (!ECFG[k]) { ECFG[k] = { ...ECFG.swordboy, name: '검은띠 수련생', spd: 120, damage: 0, range: 26 }; for (const st of Object.keys(EF)) EIM[k + '_' + st] ??= EIM['swordboy_' + st]; }
    return k;
  }
  async function load(mission) { if (!atlas[mission]) atlas[mission] = await StoryMotion.load(mission); return atlas[mission]; }
  function release(keepList = []) { for (const k of Object.keys(atlas)) if (!keepList.includes(k)) delete atlas[k]; }

  // ── 상태 ──
  function M_(d) {
    if (d.m30) return d.m30;
    const mission = missionOf(d.kind), dd = DEF[mission];
    return (d.m30 = { mission, act: null, cd: R(.6, (dd?.cooldownSec || 3) * .6), st: 'idle', anim: 0, face: 1, z: 0, hide: false, hunter: false });
  }
  function setSt(M, st) { if (M.st !== st) { M.st = st; M.anim = 0; } }
  function faceTo(d, M, x, y) { const dx = x - d.x; if (Math.abs(dx) > 4) M.face = dx > 0 ? 1 : -1; face19(d, x, y); }
  const ward = () => allies.find(a => a.role === 'ward30' && a.hp > 0);
  const warnCount = () => targs.filter(t => t.m30?.act && t.m30.act.type !== 'shot' && t.m30.act.t < t.m30.act.warn && !t.dead).length;   // 기본 공격은 예고 상한에 안 셈
  const victimsIn = (x, y, r) => [p, ward()].filter(v => v && (v === p ? playerHP > 0 : v.hp > 0) && Math.hypot(v.x - x, v.y - y) <= r + (v === p ? 14 : 18));
  const hit = (v, dmg, proj) => { if (v === p && proj) window.Wear27?.projectile?.(); damageEnemyVictim18(v, dmg); };
  function blocked(x, y) { return !valid14(x, y, 3) || !!window.StoryProps30?.shot(x, y, 40); }   // 벽 또는 차량·책상·상자(맞히면 피해)

  // 2026-12-14 사용자: 보호전 부하는 은숙을 우선 공격, 멀리 있는 플레이어는 노리지 않는다.
  // 플레이어가 AGGRO 안으로 들어와 막으면 그 부하만 플레이어와 싸우고, AGGRO×LEAVE 밖으로 멀어지면 다시 은숙에게.
  const AGGRO = 170, LEAVE = 1.6;
  function target(d, M) {
    const w = ward(); if (!w) return p;
    const dp = Math.hypot(p.x - d.x, p.y - d.y), r = AGGRO * K();
    if (M.onPlayer) { if (dp > r * LEAVE || playerHP <= 0) M.onPlayer = false; } else if (dp < r && playerHP > 0) M.onPlayer = true;
    return M.onPlayer ? p : w;
  }

  // ── 행동 시작 ──
  function begin(d, M, tg) {
    const s = SK[M.mission], dd = DEF[M.mission], k = K(), ang = Math.atan2(tg.y - d.y, tg.x - d.x);
    const a = { type: s.type, t: 0, warn: dd.warningSec, ang, tx: tg.x, ty: tg.y, tg, x0: d.x, y0: d.y, done: 0 };
    faceTo(d, M, tg.x, tg.y);
    if (s.type === 'charge' || s.type === 'ambush') { a.len = s.len * k; a.w = s.w * k; }
    if (s.type === 'ball') { a.len = s.len * k; a.w = s.w * k; }
    if (s.type === 'ink' || s.type === 'fire') { a.r = s.r * k; }
    if (s.type === 'ring') { a.r = s.r * k; a.tx = d.x; a.ty = d.y; }
    if (s.type === 'jump') {
      const l = Math.min(Math.hypot(tg.x - d.x, tg.y - d.y), s.reach * k), q = StoryMaps30.free(d.x + Math.cos(ang) * l, d.y + Math.sin(ang) * l, 24) || { x: d.x, y: d.y };
      a.tx = q.x; a.ty = q.y; a.r = s.r * k;   // 바위 안 착지 금지 → 빈 자리로
    }
    if (s.type === 'sonic') { a.len = s.len * k; a.half = s.arc / 2 * Math.PI / 180; }
    if (s.type === 'kick') { a.reach = s.reach * k; }
    if (s.type === 'ambush') M.hide = false;
    M.act = a; M.cd = dd.cooldownSec + R(0, .6);
    setSt(M, 'idle');
  }
  const ANIM = { shot: 'attack', ring: 'special', melee: 'attack', charge: 'special', ink: 'special', ambush: 'special', jump: 'special', ball: 'special', sonic: 'special', kick: 'attack', fire: 'special' };
  // ── 행동 진행 ──
  function tickAct(d, M, dt) {
    const a = M.act, s = SK[M.mission], A = FXA(); a.t += dt;
    const lead = ANIM[a.type] === 'special' ? .3 : .25;        // README: 특수 3열이 예고 끝에 맞게 0.3초 앞서 재생
    if (M.st !== ANIM[a.type] && a.t >= a.warn - lead) setSt(M, ANIM[a.type]);
    if (a.t < a.warn) { if (a.type === 'jump') tickJumpAir(d, M, a, s); return; }
    switch (a.type) {
      case 'shot':
        if (!a.done) {
          a.done = 1; const S = SHOT[M.mission], tg = a.tg, ang = Math.atan2(tg.y - d.y, tg.x - d.x), ux = Math.cos(ang), uy = Math.sin(ang);   // 쏘는 순간 다시 조준
          balls.push({ x: d.x + ux * 20, y: d.y + uy * 12, ux, uy, left: S.range * K() * 1.25, owner: d.id, dmg: S.dmg, speed: S.speed * K(), spin: 0, orb: S.col });
        }
        if (a.t >= a.warn + .18) end(M); break;
      case 'ring':
        if (!a.done) { a.done = 1; for (const v of victimsIn(a.tx, a.ty, a.r)) hit(v, s.dmg); A?.groundRing(a.tx, a.ty, 10, a.r, .35, 'electric'); A?.sparks(a.tx, a.ty - 30, 14, 320, 'electric'); for (let i = 0; i < 5; i++) { const an = R(0, TAU); A?.bolt(a.tx, a.ty - 40, a.tx + Math.cos(an) * a.r, a.ty + Math.sin(an) * a.r * .6, 'electric', 3, .16); } }
        if (a.t >= a.warn + .35) end(M); break;
      case 'melee':
        if (!a.done) { a.done = 1; const v = a.tg; if (v && (v === p || v.hp > 0) && Math.hypot(v.x - d.x, v.y - d.y) <= s.reach * K() + 22) { hit(v, s.dmg); A?.sparks(v.x, v.y - 40, 6, 220, 'violet'); } }
        if (a.t >= a.warn + .3) end(M); break;
      case 'charge': case 'ambush': {
        const sp = (s.dash || 600) * dt, ux = Math.cos(a.ang), uy = Math.sin(a.ang);
        if (!a.stop) {
          const nx = d.x + ux * sp, ny = d.y + uy * sp;
          if (!valid14(nx, ny, 18)) a.stop = 1; else { d.x = nx; d.y = ny; a.moved = (a.moved || 0) + sp; if (a.moved >= a.len) a.stop = 1; }   // 벽에 닿으면 정지
          d.runT += dt; if (Math.random() < 20 * dt) A?.dust(d.x, d.y, 1, { ang: a.ang + Math.PI, spread: .5, sp: 90 });
          if (!a.done && Math.hypot(p.x - d.x, p.y - d.y) < a.w / 2 + 22) { a.done = 1; hit(p, s.dmg); A?.sparks(p.x, p.y - 40, 8, 260, a.type === 'charge' ? 'pink' : 'teal'); }
          const w = ward(); if (w && !a.doneW && Math.hypot(w.x - d.x, w.y - d.y) < a.w / 2 + 22) { a.doneW = 1; hit(w, s.dmg); }
        }
        if (a.stop && a.t >= a.warn + .25) end(M); break;
      }
      case 'ink':
        if (!a.done) { a.done = 1; for (const v of victimsIn(a.tx, a.ty, a.r)) hit(v, s.dmg, true); A?.blob(a.tx, a.ty, a.r * .8, 'ink', 1.1); for (let i = 0; i < 10; i++) { const an = R(0, TAU), v = R(60, 200); A?.part({ kind: 'drop', x: a.tx, y: a.ty - 16, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .5 - 120, r: R(.5, .9), life: R(.35, .6), pal: 'ink', g: 520, drag: .6 }); } }
        if (a.t >= a.warn + .3) end(M); break;
      case 'jump':
        if (!a.done) { a.done = 1; M.z = 0; d.x = a.tx; d.y = a.ty; for (const v of victimsIn(a.tx, a.ty, a.r)) hit(v, s.dmg); A?.groundRing(a.tx, a.ty, 10, a.r, .35, 'white'); A?.dust(a.tx, a.ty, 14, { sp: 200, r: 12 }); try { if (enabled('shake')) { shakeLife = .14; shakeT = .14; shakeAmp = 3; } } catch (_) { } }
        if (a.t >= a.warn + .35) end(M); break;
      case 'ball':
        if (!a.done) { a.done = 1; const ux = Math.cos(a.ang), uy = Math.sin(a.ang); balls.push({ x: d.x + ux * 24, y: d.y + uy * 14, ux, uy, left: a.len, owner: d.id, dmg: s.dmg, speed: s.ball, spin: 0 }); setSt(M, 'idle'); }   // 발사 직후 공격 포즈 종료
        if (a.t >= a.warn + .15) end(M); break;
      case 'sonic':
        if (!a.done) {
          a.done = 1; fly.push({ type: 'sonic', x: d.x, y: d.y, ang: a.ang, half: a.half, len: a.len, t: 0, dur: .35 });
          for (const v of [p, ward()]) if (v && inCone(d, a, v) && clearLine15(d.x, d.y, v.x, v.y, 4)) hit(v, s.dmg);   // 문·벽 너머 차단
        }
        if (a.t >= a.warn + .35) end(M); break;
      case 'kick':
        for (const [k, at] of [[1, a.warn], [2, a.warn + s.gap]]) if (a.done < k && a.t >= at) {
          a.done = k; const ux = Math.cos(a.ang), uy = Math.sin(a.ang);   // 두 번째 타는 첫 방향 고정
          for (const v of [p, ward()]) { if (!v) continue; const rx = v.x - d.x, ry = v.y - d.y, l = Math.hypot(rx, ry) || 1; if (l <= a.reach + 18 && (rx * ux + ry * uy) / l > .3) hit(v, s.dmg); }
          A?.swoosh?.(d.x, d.y - 40, a.ang - 1, a.ang + .6, 46, 8, 'white', .16, .5); if (k === 2) setSt(M, 'attack');
        }
        if (a.t >= a.warn + s.gap + .3) end(M); break;
      case 'fire':
        if (!a.done) { a.done = 1; zones.push({ x: a.tx, y: a.ty, r: a.r, t: 0, life: s.life, owner: d.id, dmg: s.dmg }); A?.groundRing(a.tx, a.ty, 10, a.r, .3, 'fire'); }
        if (a.t >= a.warn + .3) end(M); break;
    }
  }
  function tickJumpAir(d, M, a, s) {   // 예고 마지막 air 초 동안 실제로 날아간다 (README: 백곰은 점프 높이를 그리기 좌표에 반영)
    const t0 = a.warn - s.air; if (a.t < t0) return;
    const u = Math.min(1, (a.t - t0) / s.air); d.x = a.x0 + (a.tx - a.x0) * u; d.y = a.y0 + (a.ty - a.y0) * u; M.z = 4 * u * (1 - u) * 90;
  }
  function inCone(d, a, v) { const rx = v.x - d.x, ry = v.y - d.y, l = Math.hypot(rx, ry); if (l > a.len + 16) return false; const da = Math.atan2(ry, rx) - a.ang; return Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= a.half; }
  function end(M) { M.act = null; M.z = 0; setSt(M, 'idle'); }
  function cancel(d) { const M = d.m30; if (!M) return; if (M.act?.type === 'jump' && M.act.t >= M.act.warn - SK.jeongyong.air) { const q = StoryMaps30.free(d.x, d.y, 24); if (q) { d.x = q.x; d.y = q.y; } } M.act = null; M.z = 0; }

  // ── 매 프레임 AI ──
  function step(d, dt) {
    if (!missionOf(d.kind) || d.kind.startsWith('smc30_')) return false;
    if (!(dt > 0)) return true;
    const M = M_(d);
    if (enemyMode === 'showcase') { setSt(M, 'idle'); return true; }
    if (d.stop > 0) return true;
    M.anim += dt;
    if (d.stun > 0) { cancel(d); setSt(M, 'hurt'); return true; }
    M.cd = Math.max(0, M.cd - dt);
    if (SHOT[M.mission]) M.sc = (M.sc ?? R(.8, 1.6)) - dt;
    if (M.act) { tickAct(d, M, dt); return true; }
    if (d.flash > 0 && M.st !== 'hurt') setSt(M, 'hurt');
    if (M.st === 'hurt' && M.anim < .19) return true;
    if (buffs.stealth) { setSt(M, 'idle'); d.phase = 'idle'; return true; }
    const s = SK[M.mission], tg = target(d, M), dist = Math.hypot(tg.x - d.x, tg.y - d.y), reach = s.reach * K();
    const zonesBusy = s.type === 'fire' && zones.length + targs.filter(t => t.m30?.act?.type === 'fire').length >= s.max;
    if (s.type === 'ambush') M.hide = dist > reach * 1.25;   // 멀리서는 반투명 이동, 가까워지면 모습을 드러내고 기습
    if (dist <= reach && !M.cd && !zonesBusy && warnCount() < 2 && clearLine15(d.x, d.y, tg.x, tg.y, 6)) { begin(d, M, tg); return true; }
    const S = SHOT[M.mission];   // 고유 스킬을 못 쓸 때 사거리 안이면 원거리 기본 공격
    if (S && M.sc <= 0 && dist <= S.range * K() && clearLine15(d.x, d.y, tg.x, tg.y, 6)) {
      M.sc = S.every + R(0, .5); M.act = { type: 'shot', t: 0, warn: S.wind, tg, done: 0 }; faceTo(d, M, tg.x, tg.y); setSt(M, 'attack'); return true;
    }
    if (s.keep && dist < s.keep * K() && clearLine15(d.x, d.y, tg.x, tg.y, 6)) { faceTo(d, M, tg.x, tg.y); setSt(M, 'idle'); d.phase = 'idle'; return true; }   // 원거리형은 거리 유지
    if (dist <= Math.max(36, reach * .6) && M.cd) { faceTo(d, M, tg.x, tg.y); setSt(M, 'idle'); d.phase = 'idle'; return true; }
    walk19(d, tg.x, tg.y, dt, s.spd * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1));
    for (const o of targs) {   // 겹침 방지: 가까운 부하끼리 살짝 밀어냄
      if (o === d || !o.m30 || o.dead) continue; const dx = d.x - o.x, dy = d.y - o.y, l = Math.hypot(dx, dy);
      if (l < 44) { const k = (44 - l) * Math.min(1, 6 * dt), ux = l > .1 ? dx / l : Math.cos(d.id), uy = l > .1 ? dy / l : Math.sin(d.id); move14(d, ux * k, uy * k); }
    }
    if (d.phase === 'run') { setSt(M, 'move'); const dx = tg.x - d.x; if (Math.abs(dx) > 4) M.face = dx > 0 ? 1 : -1; } else setSt(M, 'idle');
    return true;
  }
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);
  const scalePrev = enemyScale19; enemyScale19 = d => missionOf(d?.kind) ? 1.05 : scalePrev(d);   // 체력바·그림자·상태 아이콘 높이를 부하 키에 맞춤

  // 투사체·장판
  function tickWorld(dt) {
    if (!(dt > 0)) return; T += dt;
    for (const b of balls) {
      const sp = Math.min(b.left, b.speed * dt); b.spin += dt * 18;
      for (let i = 0; i < sp && b.left > 0;) { const v = Math.min(8, sp - i); b.x += b.ux * v; b.y += b.uy * v; b.left -= v; i += v;
        if (blocked(b.x, b.y)) { b.left = 0; FXA()?.dust(b.x, b.y, 6, { sp: 120 }); break; }   // 벽(차량 자리)에 막힘
        const v2 = victimsIn(b.x, b.y, 10)[0]; if (v2) { hit(v2, b.dmg, true); FXA()?.sparks(b.x, b.y - 30, 6, 240, 'white'); b.left = 0; break; } }
    }
    balls = balls.filter(b => b.left > 0);
    // 화염 장판: 반경 안이면 0.5초마다 1회. 여러 장판이 겹쳐도 한 번만(중첩 피해 금지)
    for (const z of zones) z.t += dt;
    zones = zones.filter(z => z.t < z.life && targs.some(t => t.id === z.owner && !t.dead && t.hp > 0));   // 주인이 죽으면 장판도 해제
    for (const v of [p, ward()]) { if (!v) continue; const inside = zones.find(z => Math.hypot(v.x - z.x, (v.y - z.y) / .62) <= z.r);
      if (inside) { v.fire30 = (v.fire30 || 0) + dt; if (v.fire30 >= .5) { v.fire30 -= .5; hit(v, inside.dmg); } } else v.fire30 = .5; }
    for (const f of fly) f.t += dt; fly = fly.filter(f => f.t < f.dur);
    if (zones.length && Math.random() < 30 * dt) { const z = zones[Math.floor(Math.random() * zones.length)], an = R(0, TAU), rr = R(0, z.r); FXA()?.part({ kind: 'flame', x: z.x + Math.cos(an) * rr, y: z.y + Math.sin(an) * rr * .62, vx: R(-10, 10), vy: R(-70, -40), r: R(5, 8), life: R(.3, .5), pal: 'fire', g: -40 }); }
  }
  const stepPrev = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !pending14 && !ended14) tickWorld(dt); return stepPrev(dt); };
  function clearAll() { balls = []; zones = []; fly = []; for (const t of targs) if (t.m30) { t.m30.act = null; t.m30.z = 0; } }
  const resetPrev = reset14; reset14 = function () { clearAll(); return resetPrev.apply(this, arguments); };

  // ── 그리기 ──
  function draw(g, d, kind, z, dead) {
    const mission = missionOf(kind), img = atlas[mission]; if (!img) return false;
    const M = d.m30 || { st: d.phase === 'run' ? 'move' : 'idle', anim: d.runT || 0, face: 1, z: 0 };
    let act = M.st, sec = M.anim, dir;
    if (kind.startsWith('smc30_')) { act = 'move'; sec = d.runT || 0; }    // 미로 추격자는 이동 동작만
    if (dead) { act = 'death'; sec = 1.25 - d.dead; }
    if (act === 'move') dir = DIRS[((d.dir | 0) % 8 + 8) % 8];
    else dir = M.face < 0 ? 'W' : 'E';                                      // 이동 외에는 좌우 그림
    const hgt = DEF[mission].height * H_K();
    g.save(); if (M.hide) g.globalAlpha *= .32;
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    StoryMotion.draw(g, img, 0, -(M.z || 0), hgt, act, dir, Math.max(0, sec));
    g.restore(); void z; return true;
  }
  if (window.BossSprites) {
    const bd = BossSprites.draw, bdd = BossSprites.drawDead;
    BossSprites.draw = function (g, d, kind, z) { return missionOf(kind) ? draw(g, d, kind, z, false) || bd.apply(this, arguments) : bd.apply(this, arguments); };
    BossSprites.drawDead = function (g, d, kind, z) {
      if (!missionOf(kind)) return bdd.apply(this, arguments);
      if (!atlas[missionOf(kind)]) return false;
      g.save(); g.globalAlpha = Math.min(1, d.dead / .45); g.translate(d.x, d.y); draw(g, d, kind, z, true); g.restore(); return true;   // 마지막 컷에서 사라짐
    };
  }
  // 바닥 예고 (맵 위, 캐릭터 아래)
  const mapPrev = drawMap14;
  drawMap14 = function () {
    const r = mapPrev.apply(this, arguments);
    if (!targs.some(t => t.m30) && !zones.length) return r;
    const g = c; g.save();
    for (const z of zones) { const k = Math.min(1, z.t / .2) * Math.min(1, (z.life - z.t) / .3); g.globalAlpha = .55 * k; g.fillStyle = '#ff5a1f'; g.beginPath(); g.ellipse(z.x, z.y, z.r, z.r * .62, 0, 0, TAU); g.fill(); g.globalAlpha = .9 * k; g.strokeStyle = '#ffc04a'; g.lineWidth = 3; g.stroke(); }
    for (const d of targs) {
      const a = d.m30?.act; if (!a || d.dead || a.t >= a.warn || a.type === 'shot') continue;
      const q = Math.max(0, Math.min(1, a.t / a.warn)), col = { ring: '#ffd21f', melee: '#b46bff', charge: '#ff4fa3', ink: '#8a7ad6', ambush: '#22c2b5', jump: '#e8f2ff', ball: '#ff8a1f', sonic: '#ff5a5a', kick: '#ff8a1f', fire: '#ff5a1f' }[a.type];
      g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.5;
      const circle = (x, y, r) => { g.globalAlpha = .18 + .22 * q; g.beginPath(); g.ellipse(x, y, r * q, r * q * .62, 0, 0, TAU); g.fill(); g.globalAlpha = .85; g.beginPath(); g.ellipse(x, y, r, r * .62, 0, 0, TAU); g.stroke(); };
      if (a.type === 'ring' || a.type === 'ink' || a.type === 'jump' || a.type === 'fire') circle(a.tx, a.ty, a.r);
      else if (a.type === 'charge' || a.type === 'ambush' || a.type === 'ball') {
        g.save(); g.translate(d.x, d.y); g.rotate(a.ang); g.globalAlpha = .14 + .24 * q; g.fillRect(0, -a.w / 2, a.len * q, a.w); g.globalAlpha = .85;
        if (a.type === 'ball') { g.setLineDash([10, 8]); g.beginPath(); g.moveTo(0, 0); g.lineTo(a.len, 0); g.stroke(); g.setLineDash([]); } else g.strokeRect(0, -a.w / 2, a.len, a.w);
        g.restore();
      } else if (a.type === 'sonic') { g.globalAlpha = .16 + .24 * q; g.beginPath(); g.moveTo(d.x, d.y); g.arc(d.x, d.y, a.len * q, a.ang - a.half, a.ang + a.half); g.closePath(); g.fill(); g.globalAlpha = .85; g.beginPath(); g.moveTo(d.x, d.y); g.arc(d.x, d.y, a.len, a.ang - a.half, a.ang + a.half); g.closePath(); g.stroke(); }
      else if (a.type === 'kick' || a.type === 'melee') { const rr = a.type === 'kick' ? a.reach : SK.eunsuk.reach * K(); g.globalAlpha = .16 + .24 * q; g.beginPath(); g.moveTo(d.x, d.y); g.arc(d.x, d.y, rr, a.ang - .7, a.ang + .7); g.closePath(); g.fill(); }
    }
    g.restore(); g.globalAlpha = 1; return r;
  };
  // 공중: 축구공, 날아가는 먹물, 음파
  const airPrev = drawGun15;
  drawGun15 = function () {
    const r = airPrev.apply(this, arguments);
    const g = c; g.save();
    for (const b of balls) if (b.orb) {   // 원거리 기본 공격 구체 (보라 암흑 / 불덩이)
      const fire = b.orb === 'fire', y = b.y - 30, gl = g.createRadialGradient(b.x, y, 1, b.x, y, 16);
      gl.addColorStop(0, fire ? '#fff3b0' : '#f3dcff'); gl.addColorStop(.35, fire ? '#ff8a1f' : '#a24bff'); gl.addColorStop(1, fire ? 'rgba(255,60,0,0)' : 'rgba(80,0,140,0)');
      g.fillStyle = '#0005'; g.beginPath(); g.ellipse(b.x, b.y, 7, 3, 0, 0, TAU); g.fill();
      g.fillStyle = gl; g.beginPath(); g.arc(b.x, y, 16, 0, TAU); g.fill();
      g.globalAlpha = .45; g.fillStyle = fire ? '#ff6a1f' : '#8a3dff'; g.beginPath(); g.arc(b.x - b.ux * 12, y - b.uy * 12, 8, 0, TAU); g.fill(); g.globalAlpha = 1;   // 꼬리
    }
    for (const b of balls) if (!b.orb) { g.fillStyle = '#0006'; g.beginPath(); g.ellipse(b.x, b.y, 9, 4, 0, 0, TAU); g.fill(); g.save(); g.translate(b.x, b.y - 26); g.rotate(b.spin); g.fillStyle = '#fff'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 10, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(0, 0, 3.6, 0, TAU); g.fill(); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU; g.beginPath(); g.arc(Math.cos(an) * 8, Math.sin(an) * 8, 1.8, 0, TAU); g.fill(); } g.restore(); }
    for (const d of targs) {   // 쭈꾸미 먹물: 예고 마지막 0.4초에 그림의 분사 끝(머리 위)에서 목표로 날아감
      const a = d.m30?.act; if (!a || a.type !== 'ink' || d.dead || a.t >= a.warn || a.t < a.warn - .4) continue;
      const u = (a.t - (a.warn - .4)) / .4, sx = d.x, sy = d.y - 60, x = sx + (a.tx - sx) * u, y = sy + (a.ty - sy) * u - Math.sin(u * Math.PI) * 120;
      g.fillStyle = '#2b2450'; g.strokeStyle = '#07060f'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 11, 9, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#8a7ad6'; g.beginPath(); g.arc(x - 3, y - 3, 3, 0, TAU); g.fill();
    }
    for (const f of fly) if (f.type === 'sonic') { const u = f.t / f.dur; g.globalAlpha = 1 - u; g.strokeStyle = '#ff6a6a'; for (let i = 0; i < 3; i++) { const rr = f.len * Math.min(1, u * 1.2 + i * .15); g.lineWidth = 4 - i; g.beginPath(); g.arc(f.x, f.y - 40, rr, f.ang - f.half, f.ang + f.half); g.stroke(); } }
    g.restore(); g.globalAlpha = 1; return r;
  };

  window.StoryMinions30 = { DEF, SK, register, chaserKind, load, release, clearAll, cancel, kindOf, missionOf, M: M_, get balls() { return balls; }, get zones() { return zones; } };
})();
