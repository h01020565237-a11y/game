// 스킬 리뉴얼 2차 (v29, 2026-12-13, 사용자 요청).
// skill-fx.js 다음에 불러온다. 바뀐 스킬은 여기서 baseSkills 를 교체하고, 그림은 SkillFX 부품 + 이 파일의 발광 불꽃 엔진으로 그린다.
// - 기섭: 공포 아이콘, 지원 사격 = 야쿠자 형님 4명(31~40웨이브 그림)이 몇 초간 주변 적 사격
// - 타락한 은숙: E = 맞은 적마다 팡팡팡 암흑 폭발, R = 지정 영역 보라 불기둥 (라이브 FFX 방식)
// - 정용 R·대건 R: 순간이동 대신 실제 도약 궤적 (대건은 공중 360° 회전 후 착지)
// - 지영: Q = 120° 부채꼴 충격파(최대 4명), R = 1.5초 지속 X자 빔
// - 윤곤: Q = 전방 부채꼴 불 뿜기, E = 서비스 안주(회복·공격력·이속), R = 끓는 나베를 엎어 바닥에 국물
// - 상훈 R: 시전 순간 대상 최대 8명 고정 → 두 번 타격 (표시 추가)
// - 경수: E = 숨긴 표창 최대 4개 투척, R 분신 = 각자 체력, 적이 가까운 분신을 때림
// - 재한 E: 슬라이딩 태클 자세(skill_slide) + 땅 긁힘
// - 공통: 스킬 버튼 꾹 눌러 방향 지정, 탭하면 스킬 사거리 안의 적에게
// - 코스튬 보이 소환수 도발: 범위 안 플레이어는 조작 불가, 소환수에게 걸어가 공격
// 수치 중 "임시"라고 적은 것은 기획 확정 전 QA 값이다.
(() => {
  'use strict';
  const X = window.SkillFX;
  if (!X || !X.api) { console.error('[스킬 리뉴얼] skill-fx.js 가 없어 건너뜀'); return; }
  const { FX, STYLE, api: A } = X;
  const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const W = () => worldW(), H = () => worldH();
  const inWorld = (x, y) => ({ x: cl(x, 62, W() - 62), y: cl(y, 104, H() - 46) });
  const angOf = a => Math.atan2(a.dy, a.dx);
  const shake = (t, amp) => { try { if (enabled('shake')) { shakeLife = t; shakeT = t; shakeAmp = amp; } } catch (e) { } };
  const alive = d => d && !d.dead && d.hp > 0;

  // ---------- 수치 ----------
  const N = {
    bro: { dur: 4, shots: 4, dmg: 250, range: 330, every: .8 },          // 라이브 SKILL_DATA.runner.r
    fallenE: { range: 320, r: 75, max: 3, dmg: 360, weak: 3 },                // 밸런스 보정
    fallenR: { range: 340, r: 110, max: 5, dmg: 850, windup: .55 },        // 밸런스 보정
    jy: { range: 210, half: 60, max: 4, dmg: 420, stun: .8, chance: .2 },   // 밸런스 조정 (수호형)
    jyR: { tick: .15, hits: 10, dmg: 125, range: 600, width: 130, max: 5, turn: 3.5 }, // 밸런스 조정 (수호형)
    ygQ: { range: 155, half: 40, dmg: 350, burn: 3 },                       // 라이브 yungon.q (화상 = 초당 50, 출혈 처리 재사용)
    ygE: { heal: .10, dur: 6, atk: 1.15, spd: 1.10 },                       // 라이브 yungon.e
    shuri: { n: 5, range: 320, dmg: 240, speed: 820 },                      // 밸런스 조정 (기동형)
    cloneHP: 300,                                                           // 임시: 분신 체력
    leapJY: { H: 95, t0: .12, t1: .74 },                                    // 정용 강습 도약
    leapDG: { H: 110, t0: .06, t1: .6 },                                    // 대건 공중 회전 (라이브 jumpT .6 / 1.1초, 높이 110)
    lockR: 300,                                                             // 상훈 촉수 난무 대상 반경 (180 → 300, 2026-12-14: 먹물탄 사거리 360 거리에서 쓰면 빈 시전이 되던 문제)
  };

  // =====================================================================
  // 1. 발광 불꽃 엔진 (라이브 타락한 은숙 FFX 를 색상 바꿔 쓰도록 옮김)
  // =====================================================================
  const GP = { parts: [], streaks: [], frags: [], rings: [], pillars: [], ults: [], max: 650 };
  const SPR = new Map();
  function mkSprite(col, inner) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, col(1)); g.addColorStop(inner, col(.55)); g.addColorStop(1, col(0)); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return cv; }
  function sprites(h) {
    let s = SPR.get(h); if (s) return s;
    const C = (dh, sat, l, a) => `hsla(${h + dh},${sat}%,${l}%,${a})`;
    s = { C, smoke: mkSprite(a => C(0, 55, 15, a), .5), mid: mkSprite(a => C(0, 95, 58, a), .35), hi: mkSprite(a => C(15, 100, 76, a), .4), core: mkSprite(a => C(35, 100, 95, a), .5) };
    SPR.set(h, s); return s;
  }
  const HUE = { dark: 278, fire: 18, moon: 268 };
  const gs = (s, x, y, r, a) => { if (r < .3 || a <= 0) return; c.globalAlpha = Math.min(1, a); c.drawImage(s, x - r, y - r, r * 2, r * 2); };
  function flame(h, x, y, vx, vy, r, life, f) { if (GP.parts.length < GP.max) GP.parts.push(Object.assign({ h, x, y, vx, vy, r, life, max: life }, f)); }
  function gBurst(h, x, y, n, s0, s1, r0, r1) { for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(s0, s1); flame(h, x, y, Math.cos(a) * s, Math.sin(a) * s * .6 - 40, R(r0, r1), R(.25, .5)); } }
  function gSparks(h, x, y, n, sp) { for (let i = 0; i < n; i++) { const a = R(0, TAU), s = R(.55, 1) * sp; GP.streaks.push({ h, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .7, life: .22, max: .22 }); } }
  function gRing(h, x, y, r0, r1, dur) { GP.rings.push({ h, kind: 'ground', x, y, r0, r1, t: 0, dur }); }
  function gPop(h, x, y, s) { GP.rings.push({ h, kind: 'pop', x, y, s, t: 0, dur: .15 }); }
  function gDarkBurst(x, y, k, h = HUE.dark) {
    const cy = y - 16;
    for (let i = 0; i < 14; i++) { const a = R(0, TAU), sp = R(40, 120) * k; flame(h, x, cy, Math.cos(a) * sp, Math.sin(a) * sp * .6 - 20, R(10, 16) * k, R(.5, .8), { sm: 1 }); }
    gBurst(h, x, cy, Math.round(22 * k), 60, 200 * k, 5 * k, 9 * k); gSparks(h, x, cy, 10, 320 * k); gPop(h, x, cy, 1.2 * k); gRing(h, x, y, 10, 70 * k, .35);
  }
  function gPillar(x, y, k, h = HUE.dark) { GP.pillars.push({ h, x, y, s: k, t: 0, dur: .75 }); gRing(h, x, y, 8, 50 * k, .35); gPop(h, x, y - 10, .8 * k); }
  function gTick(dt) {
    for (const pl of GP.pillars) { pl.t += dt; if (pl.t < pl.dur * .7) for (let k = 0; k < 4; k++) flame(pl.h, pl.x + R(-8, 8) * pl.s, pl.y - R(0, 6), R(-20, 20), -R(380, 560) * pl.s, R(9, 15) * pl.s, R(.25, .4), { np: 1 }); }
    GP.pillars = GP.pillars.filter(q => q.t < q.dur);
    GP.ults = GP.ults.filter(u => (u.t += dt) < u.W + 1.35);
    GP.parts = GP.parts.filter(q => { q.life -= dt; if (q.life <= 0) return false; q.x += q.vx * dt; q.y += q.vy * dt; if (!q.np) { const dr = q.drag ?? (q.sm ? 2 : 3); q.vx *= 1 - dr * dt; q.vy = q.vy * (1 - dr * dt) - (q.lift ?? (q.sp ? 15 : 70)) * dt; } return true; });
    GP.streaks = GP.streaks.filter(q => { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - 6 * dt; q.vy *= 1 - 6 * dt; return q.life > 0; });
    GP.frags = GP.frags.filter(q => { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 500 * dt; q.a += q.va * dt; return q.life > 0; });
    GP.rings = GP.rings.filter(r => (r.t += dt) < r.dur);
  }
  // 바닥: 마법진, 충격파
  function gDrawGround() {
    c.save();
    for (const u of GP.ults) drawUltCircle(u);
    c.globalCompositeOperation = 'lighter';
    for (const r of GP.rings) if (r.kind === 'ground') {
      const k = r.t / r.dur, rr = r.r0 + (r.r1 - r.r0) * k, S = sprites(r.h);
      c.globalAlpha = 1; c.beginPath(); c.ellipse(r.x, r.y, Math.max(.1, rr), Math.max(.1, rr * .5), 0, 0, TAU); c.fillStyle = S.C(0, 90, 55, .25 * (1 - k)); c.fill(); c.strokeStyle = S.C(15, 100, 76, 1 - k); c.lineWidth = 5 * (1 - k) + .5; c.stroke();
    }
    c.restore();
  }
  // 위: 연기(일반) → 발광(가산) 순서. 밝은 바닥에서도 묻히지 않게 어두운 연기를 먼저 깐다.
  function gDraw() {
    if (!GP.parts.length && !GP.pillars.length && !GP.frags.length && !GP.streaks.length && !GP.rings.length) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const pl of GP.pillars) {
      const S = sprites(pl.h), k = pl.t / pl.dur, env = Math.sin(Math.min(1, k / .15) * Math.PI / 2) * (1 - Math.max(0, (k - .55) / .45)), s = pl.s, Hc = 150 * s * (.55 + .45 * Math.min(1, k / .2));
      c.save(); c.translate(pl.x, pl.y); c.scale(1, .5); gs(S.hi, 0, 0, 30 * s, env * .9); c.restore();
      c.save(); c.translate(pl.x, pl.y - Hc / 2); c.scale(1, Hc / (30 * s)); gs(S.mid, 0, 0, 15 * s, env * .9); gs(S.core, 0, 0, 7 * s, env); c.restore();
    }
    c.globalCompositeOperation = 'source-over';
    for (const r of GP.rings) if (r.kind === 'implode') { const k = r.t / r.dur; gs(sprites(r.h).smoke, r.x, r.y, (30 - 20 * k) * r.s, .95); }
    for (const q of GP.parts) { if (q.sp) continue; const S = sprites(q.h), k = q.life / q.max, r = q.r * (.4 + .6 * k); if (q.sm) gs(S.smoke, q.x, q.y, q.r * (1 + (1 - k) * 1.3) * 1.5, .75 * k); else if (!q.nosmoke) gs(S.smoke, q.x, q.y + 1, r * 1.5, .55 * k); }
    c.globalCompositeOperation = 'lighter';
    for (const r of GP.rings) if (r.kind === 'implode') { const k = r.t / r.dur; gs(sprites(r.h).mid, r.x, r.y, (36 - 20 * k) * r.s, .5); }
    for (const q of GP.parts) { if (q.sp || q.sm) continue; const k = q.life / q.max; gs(sprites(q.h).mid, q.x, q.y, q.r * (.4 + .6 * k) * 1.3, .9 * k); }
    for (const q of GP.parts) { if (q.sm) continue; const S = sprites(q.h), k = q.life / q.max; if (q.sp) gs(S.hi, q.x, q.y, q.r * 1.8, k); else if (k > .35) gs(S.hi, q.x, q.y, q.r * (.4 + .6 * k) * .8, k); }
    for (const q of GP.parts) { if (q.sm) continue; const S = sprites(q.h), k = q.life / q.max; if (q.sp) gs(S.core, q.x, q.y, q.r * .8, k); else if (k > .6) gs(S.core, q.x, q.y, q.r * (.4 + .6 * k) * .42, 1); }
    c.globalCompositeOperation = 'source-over';
    for (const f of GP.frags) { const S = sprites(f.h), k = f.life / f.max; c.save(); c.translate(f.x, f.y); c.rotate(f.a); c.globalAlpha = Math.min(1, k * 1.6); c.beginPath(); c.moveTo(f.s, 0); c.lineTo(-f.s * .6, -f.s * .5); c.lineTo(-f.s * .4, f.s * .5); c.closePath(); c.fillStyle = S.C(15, 100, 80, 1); c.fill(); c.strokeStyle = S.C(0, 60, 22, .7); c.lineWidth = 1; c.stroke(); c.restore(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const s of GP.streaks) { const k = s.life / s.max; c.strokeStyle = sprites(s.h).C(30, 100, 92, k); c.lineWidth = 2.4 * k + .4; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x - s.vx * .05, s.y - s.vy * .05); c.stroke(); }
    for (const r of GP.rings) if (r.kind === 'pop') { const S = sprites(r.h), k = r.t / r.dur; gs(S.core, r.x, r.y, (16 + 34 * k) * r.s, 1 - k); gs(S.mid, r.x, r.y, (30 + 40 * k) * r.s, (1 - k) * .8); }
    c.restore(); c.globalAlpha = 1;
  }
  // 타락한 은숙 R 선딜 마법진: 원 두 겹 + 회전 눈금 (별 모양 없이)
  function drawUltCircle(u) {
    const S = sprites(u.h), t = u.t, Rr = u.R, Wd = u.W, rev = Math.min(1, t / Wd), a = t < Wd + .95 ? 1 : Math.max(0, 1 - (t - Wd - .95) / .4);
    const pulse = t > Wd && t < Wd + .3 ? 1 + Math.sin((t - Wd) / .3 * Math.PI) * .8 : 1;
    c.save(); c.translate(u.x, u.y);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, Rr); g.addColorStop(0, S.C(0, 90, 35, .3 * a * rev)); g.addColorStop(.8, S.C(0, 90, 45, .2 * a * rev)); g.addColorStop(1, S.C(0, 90, 45, 0));
    c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(0, 0, Rr, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const strokes = (w, al) => {
      c.lineWidth = w; c.strokeStyle = S.C(15, 100, 75, Math.min(1, al * a));
      c.beginPath(); c.arc(0, 0, Rr, -Math.PI / 2, -Math.PI / 2 + TAU * rev); c.stroke();
      c.beginPath(); c.arc(0, 0, Rr * .82, Math.PI / 2, Math.PI / 2 + TAU * rev); c.stroke();
      c.beginPath(); c.arc(0, 0, Rr * .42, -t * 2, -t * 2 + TAU * rev); c.stroke();
    };
    strokes(12, .2 * pulse); strokes(2.6, .95 * pulse);
    c.strokeStyle = S.C(25, 100, 85, .75 * a); c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 48; i++) { if (i / 48 > rev || i % 4 === 3) continue; const an = i / 48 * TAU + t * .7; c.moveTo(Math.cos(an) * Rr * .86, Math.sin(an) * Rr * .86); c.lineTo(Math.cos(an) * Rr * .94, Math.sin(an) * Rr * .94); }
    c.stroke(); c.restore();
  }

  // =====================================================================
  // 2. 스킬 교체
  // =====================================================================
  const RW = { waves: [], beams: [], breaths: [], nabes: [], plates: [], scrapes: [], locks: null, ghosts: [] };
  const setSkill = (actor, i, name, cd, dur, motion, color, run, extra = {}) => { baseSkills[actor][i] = S(name, cd, dur, motion, color, run, extra); };
  const style = (name, o) => { STYLE[name] = o; };

  // ---- 기섭 R: 형님들 ----
  const BRO_KINDS = ['yakuza_gunner', 'yakuza_captain', 'yakuza_gunner', 'yakuza_captain'];
  const BRO_SLOTS = [[-1.1, 72], [1.1, 72], [-2.3, 86], [2.3, 86]];
  setSkill('giseop', 2, '지원 사격', 26, .5, 'cast', C.white, a => {
    const base = angOf(a);
    BRO_KINDS.forEach((kind, i) => {
      const [ao, dist] = BRO_SLOTS[i], q = inWorld(p.x + Math.cos(base + ao) * dist, p.y + Math.sin(base + ao) * dist);
      const view = { kind, angle: Math.atan2(a.dx, a.dy), phase: 'idle', hitDone: false, runT: 0, hp: 1, id: 90000 + i, t: 0, dir: 0 };
      allies.push({ id: ++allySerial, name: '형님', role: 'bro', t: N.bro.dur + .45, damage: 0, interval: 1, next: 99, color: C.gold, x: q.x, y: q.y, hp: 1, o: { ghost: true, bro: true }, a, dir: 0, run: 0, shots: 0, age: 0, attackT: 0, moving: false, pending: null,
        bro: { kind, view, base, slot: [ao, dist], fire: .35 + i * .17, shots: 0, atk: 0, tg: null, age: 0, out: false } });
      A.smoke(q.x, q.y - 24, 10, 'white', { r: 16, sp: 90 }); A.groundRing(q.x, q.y, 6, 44, .4, 'gold'); A.motes(q.x, q.y - 40, 8, 'gold', { sp: 120 });
    });
    shake(.12, 3);
  }, { at: 1 });
  style('지원 사격', { pal: 'gold', cast: 'heart', hit: 'spark' });
  function tickBros(dt) {
    for (const m of allies) {
      if (!m.o.bro || m.t <= 0) continue;
      const B = m.bro, v = B.view; B.age += dt; B.atk = Math.max(0, B.atk - dt); B.fire -= dt;
      // 자리: 처음 정한 방향 기준으로 플레이어 주변
      const goal = inWorld(p.x + Math.cos(B.base + B.slot[0]) * B.slot[1], p.y + Math.sin(B.base + B.slot[0]) * B.slot[1]);
      const dx = goal.x - m.x, dy = goal.y - m.y, l = Math.hypot(dx, dy);
      if (B.atk <= 0) { if (l > 26) { const sp = Math.min(l, 240 * dt); m.x += dx / l * sp; m.y += dy / l * sp; v.phase = 'run'; v.runT += dt; v.angle = Math.atan2(dx, dy); } else v.phase = 'idle'; }
      const tg = near(m.x, m.y, N.bro.range)[0];
      if (tg && B.fire <= 0 && B.shots < N.bro.shots && m.t > .5 && B.atk <= 0) { v.angle = Math.atan2(tg.x - m.x, tg.y - m.y); v.phase = 'attack'; v.hitDone = false; B.atk = .5; B.tg = tg.id; B.fire = N.bro.every; }
      if (v.phase === 'attack') {
        if (!v.hitDone && B.atk <= .34) {
          v.hitDone = true; const d = targs.find(x => x.id === B.tg && alive(x)) || tg;
          if (d) {
            const ux = d.x - m.x, uy = d.y - m.y, ll = Math.hypot(ux, uy) || 1;
            shot({ ...m.a, x: m.x, y: m.y, dx: ux / ll, dy: uy / ll }, N.bro.dmg, N.bro.range + 40, { speed: 950, kind: 'bullet' });
            A.star(m.x + ux / ll * 30, m.y - 40 + uy / ll * 16, .45, 'gold', .1); A.smoke(m.x + ux / ll * 26, m.y - 38, 1, 'white', { r: 8, life: .35 }); B.shots++;
          }
        }
        if (B.atk <= 0) v.phase = 'idle';
      }
      if (!B.out && m.t < .4) { B.out = true; A.smoke(m.x, m.y - 26, 10, 'white', { r: 16, sp: 90 }); A.motes(m.x, m.y - 40, 6, 'gold'); }
    }
    const views = allies.filter(m => m.o.bro && m.t > 0).map(m => m.bro.view);
    if (views.length && window.EnemyArt) EnemyArt.update(views, dt);
  }
  function drawBro(m) {
    const B = m.bro, fade = Math.min(1, B.age / .2, m.t / .4);
    c.save(); c.globalAlpha = Math.max(0, fade);
    // 아군 표시: 금색 발밑 원 (적 야쿠자와 구분)
    c.save(); c.translate(m.x, m.y); c.scale(1, .42); c.lineWidth = 5; c.strokeStyle = '#4a2a00'; c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#ffd36a'; c.setLineDash([7, 5]); c.lineDashOffset = -FX.time * 30; c.stroke(); c.restore();
    ellipse(m.x, m.y, 19 * 1.3, 6 * 1.3, '#41463166');
    c.save(); c.translate(m.x, m.y);
    const ok = window.EnemyArt && EnemyArt.draw(c, B.view, B.kind, 1.3);
    if (!ok) { ellipse(0, -22, 15, 13, '#2b2a30'); ellipse(-4, -26, 7, 5, '#ffffff55'); }
    c.restore();
    c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = '#2b1a00'; c.strokeText('형님', m.x, m.y - 118); c.fillStyle = '#ffd36a'; c.fillText('형님', m.x, m.y - 118);
    c.restore();
  }

  // ---- 기섭 E: 공포 아이콘 (그림만) ----
  function drawFearIcons() {
    for (const d of targs) {
      if (!alive(d) || !(d.fear > 0)) continue;
      const z = enemyScale19(d), x = d.x + Math.sin(FX.time * 40 + d.id) * 1.2, y = d.y - Math.round(93 * z) - 20 + Math.sin(FX.time * 5 + d.id) * 2;
      const a = Math.min(1, d.fear / .3);
      c.save(); c.translate(x, y); c.globalAlpha = a;
      if (d.charm) {   // 매혹: 분홍 하트
        c.scale(1.05, 1.05); c.beginPath(); c.moveTo(0, 7); c.bezierCurveTo(-18, -6, -7, -16, 0, -6); c.bezierCurveTo(7, -16, 18, -6, 0, 7); c.closePath();
        c.lineWidth = 4; c.strokeStyle = '#4a0d2c'; c.stroke(); c.fillStyle = '#ff4fa3'; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-6, -5, 3, 2, -.6, 0, TAU); c.fill();
      } else {         // 공포: 질린 얼굴 + 식은땀 + 떨림 선
        c.lineJoin = 'round'; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#1f0b3d'; c.stroke(); c.fillStyle = '#b48cff'; c.fill();
        c.fillStyle = '#7d4fd0'; c.beginPath(); c.arc(0, 0, 11, Math.PI * .1, Math.PI * .9); c.fill();
        c.fillStyle = '#fff'; c.strokeStyle = '#1f0b3d'; c.lineWidth = 1.5; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 4.2, -2, 3.2, 4, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#1f0b3d'; c.beginPath(); c.arc(s * 4.2, -1.5, 1.1, 0, TAU); c.fill(); c.fillStyle = '#fff'; }
        c.beginPath(); c.moveTo(-5, 6); for (let i = 1; i <= 5; i++) c.lineTo(-5 + i * 2, 6 + (i % 2 ? -1.6 : 0)); c.lineWidth = 1.6; c.strokeStyle = '#1f0b3d'; c.stroke();
        c.beginPath(); c.moveTo(12, -9); c.quadraticCurveTo(16, -3, 12.5, -1); c.quadraticCurveTo(9, -3, 12, -9); c.fillStyle = '#8fd3ff'; c.fill(); c.lineWidth = 1.2; c.strokeStyle = '#06264a'; c.stroke();
        c.lineCap = 'round'; c.lineWidth = 2; c.strokeStyle = '#d0a6ff'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 16, -6); c.lineTo(s * 19, -9); c.moveTo(s * 17, 0); c.lineTo(s * 21, 0); c.stroke(); }
      }
      c.restore();
    }
  }

  // ---- 기섭 E: 위압 = 라이브 연출 (2026-12-14 사용자 요청) ----
  // 라이브 runner.e: 시전 위치에 effect-011(붉은 눈 그림자) 0.75초 페이드 + 대상마다 "공포"/"약화" 글자 + 공포 중 보라 입자.
  // 수치는 v29 그대로 (반경 160, 최대 6명, 공포 3초, 받는 피해 증가 4초). 보스·정예는 immune19 → 공포 없이 약화만.
  const FEAR_ART = new Image(); FEAR_ART.src = 'assets/effects/fear-live.webp';
  RW.fears = [];
  setSkill('giseop', 1, '위압', 12, .7, 'power', C.violet, a => {
    RW.fears.push({ x: p.x, y: p.y, t: 0, dur: .75, size: 160 * 2 });
    for (const d of near(p.x, p.y, 160).filter(d => !d.prop).slice(0, 6)) {
      skillHit(d, 0, a, { fear: 3, vulnerable: 4 });
      skillFx.push({ type: 'text', x: d.x, y: d.y - Math.round(93 * enemyScale19(d)) - 6, t: .7, life: .7, color: '#ff88b9', text: immune19(d) ? '약화' : '공포' });
    }
    shake(.12, 3);
  });
  style('위압', { pal: 'violet', cast: 'heart' });
  function drawFearArt(f) {
    if (!FEAR_ART.naturalWidth) return;
    c.save(); c.globalAlpha = cl(1 - f.t / f.dur, 0, 1);
    c.drawImage(FEAR_ART, f.x - f.size / 2, f.y - f.size * .65, f.size, f.size * .75);
    c.restore();
  }
  // 공포 상태 적의 행동: 모든 적 AI(기본·야쿠자·팽고·소환사…)보다 먼저 가로챈다.
  // 원인: 기본 enemyStep 은 specialEnemy19(전용 AI) 와 공격 진행 중 분기 뒤에서야 fear 를 봐서, 전용 AI 적·공격 중 적에게는 공포가 안 걸렸다.
  // 공포: 기섭 반대쪽으로 도망, 매혹(Q 하트): 기섭 쪽으로 멍하니 걸어옴. 둘 다 공격·예약 행동 취소.
  function fearStep(d, dt) {
    if (!(d.fear > 0) || immune19(d) || enemyMode === 'showcase' || !(dt > 0)) return false;
    if (d.stop > 0 || d.stun > 0) return false;           // 경직·기절은 원래 처리
    d.yk = d.pg = d.sm = d.puff = d.bite = d.action19 = null; d.hitDone = true;
    let ux = d.x - p.x, uy = d.y - p.y; const l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
    if (d.charm) { ux = -ux; uy = -uy; if (l < 46) { d.phase = 'idle'; d.t = 0; return true; } }
    const spd = (ECFG[d.kind]?.spd || 80) * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1) * dt;
    const ox = d.x, oy = d.y; move14(d, ux * spd, uy * spd);
    if (Math.hypot(d.x - ox, d.y - oy) < spd * .3) { const s = d.side || 1; move14(d, -uy * s * spd, ux * s * spd); }   // 벽에 막히면 옆으로
    d.angle = Math.atan2(ux, uy); d.dir = (Math.round(d.angle / (Math.PI / 4)) + 8) % 8;
    d.phase = 'run'; d.t = 0; d.runT = (d.runT || 0) + dt;
    return true;
  }
  // 다른 스크립트(레이드·스토리 등)가 specialEnemy19 를 나중에 덮어써도 맨 바깥에 오도록 load 뒤에 건다.
  addEventListener('load', () => { const prev = specialEnemy19; specialEnemy19 = (d, dt) => fearStep(d, dt) || prev(d, dt); });

  // ---- 타락한 은숙 E·R ----
  setSkill('fallen', 1, '암흑 낙인', 12, .75, 'cast', C.violet, a => {
    const q = point(a, N.fallenE.range), list = near(q.x, q.y, N.fallenE.r).slice(0, N.fallenE.max);
    const spots = list.length ? list : [{ x: q.x, y: q.y, none: true }];
    if(weapon==='rodDark' && window.ClassicFX35){
      spots.forEach((d,j)=>schedule(j*.07,()=>{
        if(!d.none&&!alive(d))return;
        ClassicFX35.burst(d);
        if(!d.none)skillHit(d,N.fallenE.dmg,a,{vulnerable:N.fallenE.weak});
      }));return;
    }
    spots.forEach((d, j) => {
      [[0, 0], [-16, 8], [14, 5]].forEach(([ox, oy], k) => {
        const go = () => {
          const x = (d.none ? q.x : d.x) + ox, y = (d.none ? q.y : d.y) + oy, s = k === 2 ? 1.15 : .85;
          if (k && !d.none && !alive(d)) return;
          gDarkBurst(x, y, s); if (k) shake(.08, 2);
          if (k === 0 && !d.none) skillHit(d, N.fallenE.dmg, a, { vulnerable: N.fallenE.weak });
        };
        const t = j * .07 + k * .18;
        if (k) schedule(t - .06, () => GP.rings.push({ h: HUE.dark, kind: 'implode', x: (d.none ? q.x : d.x) + ox, y: (d.none ? q.y : d.y) + oy - 16, t: 0, dur: .06, s: 1 }));
        schedule(t, go);
      });
    });
    if (!list.length) gRing(HUE.dark, q.x, q.y, 10, N.fallenE.r, .4);
  });
  style('암흑 낙인', { pal: 'dark', cast: 'dark', hit: 'glow' });
  setSkill('fallen', 2, '암흑 폭발', 28, 1, 'cast', C.violet, a => {
    const q = point(a, N.fallenR.range), Rr = N.fallenR.r, Wd = N.fallenR.windup;
    GP.ults.push({ h: HUE.dark, x: q.x, y: q.y, R: Rr, W: Wd, t: 0 });
    schedule(Wd - .02, () => { for (let i = 0; i < 40; i++) { const an = R(0, TAU); flame(HUE.dark, q.x + Math.cos(an) * Rr, q.y + Math.sin(an) * Rr, 0, R(-120, -60), R(2, 3), R(.3, .6), { sp: 1 }); } });
    schedule(Wd, () => {
      const pts = [[0, 0]].concat([0, 1, 2, 3, 4, 5].map(k => { const an = -Math.PI / 2 + k * Math.PI / 3; return [Math.cos(an) * Rr * .62, Math.sin(an) * Rr * .62]; }));
      pts.forEach(([dx, dy], i) => { const go = () => gPillar(q.x + dx, q.y + dy, i === 0 ? 1.35 : 1); i ? schedule(i * .07, go) : go(); });
      for (let i = 0; i < 6; i++) schedule(.48 + i * .06, () => { const an = R(0, TAU), r = R(.25, .85) * Rr; gPillar(q.x + Math.cos(an) * r, q.y + Math.sin(an) * r, .7); });
      for (const d of near(q.x, q.y, Rr).slice(0, N.fallenR.max)) { skillHit(d, N.fallenR.dmg, a, { heavy: true }); gPop(HUE.dark, d.x, d.y - 40, .9); }
      shake(.3, 6);
    });
  }, { at: 0 });
  style('암흑 폭발', { pal: 'dark', cast: 'dark', hit: 'glow' });

  // ---- 정용 R·대건 R: 도약 ----
  function startLeap(a, range, spec, land) {
    const q = point(a, range), dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy);
    if (l > 4) { a.dx = dx / l; a.dy = dy / l; face(dx * 100, dy * 100); a.dir = p.dir; }
    a.leap = { x0: p.x, y0: p.y, x1: q.x, y1: q.y, H: spec.H, t0: spec.t0, t1: spec.t1, h: 0, u: 0, land, landed: false };
    A.dust(p.x, p.y, 10, { sp: 120 }); A.groundRing(p.x, p.y, 8, 40, .3, 'white');
    RW.ghosts.push({ x: q.x, y: q.y, r: 140, t: 0, a });   // 착지 예고 원
  }
  function tickLeap(a) {
    const L = a.leap; if (!L || L.landed) return;
    const q = a.t / a.s.dur, u = cl((q - L.t0) / (L.t1 - L.t0), 0, 1), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
    L.u = u; L.h = 4 * u * (1 - u) * L.H;
    if (u > 0) { p.x = L.x0 + (L.x1 - L.x0) * e; p.y = L.y0 + (L.y1 - L.y0) * e; }
    if (q >= L.t1) { L.landed = true; L.h = 0; p.x = L.x1; p.y = L.y1; RW.ghosts = RW.ghosts.filter(g => g.a !== a); L.land(a); }
  }
  setSkill('jeongyong', 2, '강습', 25, .95, 'power', C.red, a => startLeap(a, 240, N.leapJY, a => {
    A.explosion(p.x, p.y, 140, 'red', 'orange'); A.crater(p.x, p.y, 140); shake(.3, 7);
    for (const d of near(p.x, p.y, 140)) skillHit(d, Math.hypot(d.x - p.x, d.y - p.y) <= 70 ? 1400 : 600, a, { stun: 1, heavy: true });
    buff('guard', 3, .30);
  }), { at: 0, speed: 0 });
  setSkill('daegeon', 2, '공중 회전', 22, 1.1, 'flip', C.red, a => startLeap(a, 280, N.leapDG, a => {
    area(a, p.x, p.y, 140, 1500, 8, { heavy: true }); shake(.32, 8); A.dust(p.x, p.y, 18, { sp: 220, r: 14 });
  }), { at: 0, speed: 0 });
  style('공중 회전', { pal: 'orange', cast: 'power', area: 'slam', hit: 'star' });

  // ---- 지영 Q: 120° 부채꼴 충격파 ----
  setSkill('jiyoung', 0, '초승달', 7, .65, 'punch', C.violet, a => {
    const ang = angOf(a), half = N.jy.half * Math.PI / 180;
    const hit = near(p.x, p.y, N.jy.range + 20).filter(d => { const da = Math.atan2(d.y - p.y, d.x - p.x) - ang; return Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= half; }).slice(0, N.jy.max);
    for (const d of hit) skillHit(d, N.jy.dmg, a, { stun: N.jy.stun, chance: N.jy.chance });
    RW.waves.push({ x: p.x, y: p.y, ang, half, r: N.jy.range, t: 0, dur: .38, seed: Math.random() * 99 });
    for (let i = 0; i < 16; i++) { const an = ang + R(-half, half), v = R(240, 520); A.part({ kind: 'glow', x: p.x + Math.cos(an) * 30, y: p.y - 30 + Math.sin(an) * 18, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .7, r: R(2, 3.4), life: R(.25, .4), pal: 'moon', drag: 3 }); }
    shake(.1, 3);
  }, { at: .5 });
  // 라이브 jyDrawWave 그대로 (초승달 띠가 사거리 끝까지 커지며 옅어짐) + 잉크 테두리 한 줄
  function drawWave(w) {
    const u = w.t / w.dur, e = 1 - Math.pow(1 - u, 3), rr = 26 + (w.r - 26) * e, a = Math.pow(1 - u, 1.2), h = w.half;
    c.save(); c.translate(w.x, w.y - 12); c.rotate(w.ang); c.scale(1, 1);
    c.globalAlpha = .55 * a; c.lineWidth = 10 + 18 * (1 - u); c.strokeStyle = '#1a1640'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, rr, -h * .92, h * .92); c.stroke();
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
    const gr = c.createRadialGradient(0, 0, 0, 0, 0, rr); gr.addColorStop(0, '#7d1fd000'); gr.addColorStop(.75, `rgba(150,60,240,${.16 * a})`); gr.addColorStop(1, `rgba(200,120,255,${.28 * a})`);
    c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, -h, h); c.closePath(); c.fill();
    c.strokeStyle = `rgba(199,125,255,${.28 * a})`; c.lineWidth = 14 + 28 * (1 - u); c.beginPath(); c.arc(0, 0, rr, -h * .92, h * .92); c.stroke();
    c.strokeStyle = `rgba(176,77,255,${.9 * a})`; c.lineWidth = 6 + 22 * (1 - u); c.beginPath(); c.arc(0, 0, rr, -h * .92, h * .92); c.stroke();
    c.strokeStyle = `rgba(255,242,255,${a})`; c.lineWidth = 3 + 3 * (1 - u); c.beginPath(); c.arc(0, 0, rr, -h * .8, h * .8); c.stroke();
    c.strokeStyle = `rgba(190,110,255,${.45 * a})`; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, rr * .72, -h * .7, h * .7); c.stroke();
    c.fillStyle = `rgba(236,200,255,${a})`;
    for (let i = 0; i < 7; i++) { const s = Math.sin(w.seed + i * 12.9898) * 43758.5453, f = s - Math.floor(s), an = (f * 2 - 1) * h, rd = rr * (.82 + .25 * ((s * 7) % 1 + 1) % 1); c.beginPath(); c.arc(Math.cos(an) * rd, Math.sin(an) * rd, 2.2 + 2 * (1 - u), 0, TAU); c.fill(); }
    c.restore();
  }

  // ---- 지영 R: X자 빔 1.5초 ----
  setSkill('jiyoung', 2, '교차 광선', 25, 1.5, 'power', C.violet, a => {
    a.beam = { ang: angOf(a), t: 0, count: 0, manual: !!a.manual };
    RW.beams.push(a.beam); shake(.15, 3);
  }, { at: 0, speed: .5 });
  style('교차 광선', { pal: 'moon', cast: 'moon', hit: 'twinkle' });
  function tickBeam(a, dt) {
    const s = a.beam; if (!s || s.done) return; s.t += dt; s.x = p.x; s.y = p.y;
    if (!s.manual) {   // 자동 조준일 때만 앞쪽 가까운 적을 천천히 따라간다 (이동 방향으로는 돌지 않음)
      const d = near(p.x, p.y, N.jyR.range).find(d => { const da = Math.atan2(d.y - p.y, d.x - p.x) - s.ang; return Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < 1.1; });
      if (d) { const ta = Math.atan2(d.y - p.y, d.x - p.x), da = Math.atan2(Math.sin(ta - s.ang), Math.cos(ta - s.ang)); s.ang += cl(da, -N.jyR.turn * dt, N.jyR.turn * dt); }
    }
    a.dx = Math.cos(s.ang); a.dy = Math.sin(s.ang); face(a.dx * 100, a.dy * 100);
    const ux = a.dx, uy = a.dy;
    while (s.count < N.jyR.hits && s.t >= s.count * N.jyR.tick) {
      s.count++;
      const list = targs.filter(d => { if (!alive(d)) return false; const rx = d.x - p.x, ry = d.y - p.y, al = rx * ux + ry * uy; return al >= 0 && al <= N.jyR.range && Math.abs(rx * uy - ry * ux) <= N.jyR.width / 2 + 16; }).sort((m, n) => Math.hypot(m.x - p.x, m.y - p.y) - Math.hypot(n.x - p.x, n.y - p.y)).slice(0, N.jyR.max);
      for (const d of list) skillHit(d, N.jyR.dmg, a, {});
      s.flash = .08;
    }
    s.flash = Math.max(0, (s.flash || 0) - dt);
    if (Math.random() < .8) { const k = R(.1, 1) * N.jyR.range; A.part({ kind: 'glow', x: p.x + ux * k + R(-20, 20), y: p.y - 36 + uy * k + R(-14, 14), vx: ux * 300, vy: uy * 300 - 20, r: R(1.8, 3), life: R(.15, .3), pal: 'moon', drag: 2 }); }
  }
  function drawBeamX(s) {
    if (s.done) return; const L = N.jyR.range, w = N.jyR.width, t = FX.time, fl = .75 + .25 * Math.sin(t * 40), grow = Math.min(1, s.t / .12), end = Math.max(0, Math.min(1, (1.5 - s.t) / .2));
    const Lr = L * grow, al = end;
    c.save(); c.translate(s.x, s.y - 36); c.rotate(s.ang);
    // 0) 바닥 그림자 띠 + 잉크 테두리 (밝은 바닥에서도 형태가 보이게)
    c.globalAlpha = .35 * al; c.fillStyle = '#1a1640'; c.beginPath(); c.roundRect(14, -w * .42, Lr, w * .84, w * .4); c.fill();
    // 1) 넓은 빛 띠
    c.globalCompositeOperation = 'lighter';
    const gr = c.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, 'rgba(125,31,208,0)'); gr.addColorStop(.3, 'rgba(176,77,255,.6)'); gr.addColorStop(.5, 'rgba(255,242,255,.95)'); gr.addColorStop(.7, 'rgba(176,77,255,.6)'); gr.addColorStop(1, 'rgba(125,31,208,0)');
    c.globalAlpha = fl * .4 * al; c.fillStyle = gr; c.fillRect(14, -w / 2, Lr, w);
    // 2) 엇갈리는 두 줄기 (X 를 계속 이어 만든다) — 잉크 → 보라 → 흰 심
    const amp = w * .36, kx = TAU / 150, ph = t * 14;
    const path = sgn => { c.beginPath(); for (let x = 14; x <= Lr; x += 6) { const y = sgn * amp * Math.sin(x * kx - ph) * Math.min(1, (x - 14) / 40); x === 14 ? c.moveTo(x, y) : c.lineTo(x, y); } };
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = .7 * al; c.strokeStyle = '#1a1640'; c.lineWidth = 15; for (const sg of [1, -1]) { path(sg); c.stroke(); }
    c.globalCompositeOperation = 'lighter';
    for (const sg of [1, -1]) for (const [lw, col] of [[26, 'rgba(150,60,255,.35)'], [12, 'rgba(200,120,255,.85)'], [4.5, 'rgba(255,245,255,1)']]) { c.globalAlpha = al; c.strokeStyle = col; c.lineWidth = lw * fl; path(sg); c.stroke(); }
    // 3) 엇갈리는 지점마다 X 섬광
    for (let x = 14 + ((ph / kx) % (Math.PI / kx)); x < Lr; x += Math.PI / kx) {
      const r = 11 + 6 * Math.sin(t * 30), g2 = c.createRadialGradient(x, 0, 0, x, 0, r * 2.2); g2.addColorStop(0, 'rgba(255,255,255,.95)'); g2.addColorStop(1, 'rgba(190,90,255,0)');
      c.globalAlpha = al; c.fillStyle = g2; c.beginPath(); c.arc(x, 0, r * 2.2, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,250,255,.9)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x - r, -r); c.lineTo(x + r, r); c.moveTo(x - r, r); c.lineTo(x + r, -r); c.stroke();
    }
    // 4) 손끝 구슬 + 끝 섬광
    const pu = 1 + .15 * Math.sin(t * 25) + (s.flash ? .35 : 0);
    A.spr2('#b04dff', '#ffffff', 14, 0, 30 * pu, al); A.spr2('#b04dff', '#ffffff', Lr, 0, 34 * pu * grow, al * .9);
    c.strokeStyle = 'rgba(255,245,255,.8)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + t * 6, r0 = 14 * pu, r1 = 30 * pu; c.beginPath(); c.moveTo(Lr + Math.cos(an) * r0, Math.sin(an) * r0); c.lineTo(Lr + Math.cos(an) * r1, Math.sin(an) * r1); c.stroke(); }
    c.restore(); c.globalAlpha = 1;
  }

  // ---- 윤곤 ----
  setSkill('yungon', 0, '화염 분사', 8, .7, 'power', C.red, a => {
    const ang = angOf(a), half = N.ygQ.half * Math.PI / 180;
    RW.breaths.push({ ang, half, t: 0, dur: .5 });
    const hit = near(p.x, p.y, N.ygQ.range + 18).filter(d => { const da = Math.atan2(d.y - p.y, d.x - p.x) - ang; return Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) <= half; });
    for (const d of hit) { skillHit(d, N.ygQ.dmg, a, { bleed: N.ygQ.burn }); d.burnFx = N.ygQ.burn; }
    const m = mouth(ang); gPop(HUE.fire, m.x, m.y, 1.1); gSparks(HUE.fire, m.x, m.y, 10, 320); shake(.12, 3);
  }, { at: .4 });
  style('화염 분사', { pal: 'fire', cast: 'flame', hit: 'burn' });
  const mouth = ang => ({ x: p.x + Math.cos(ang) * 16, y: p.y - 60 + Math.sin(ang) * 8 });
  function tickBreath(b, dt) {
    b.t += dt; if (b.t > b.dur) return;
    const m = mouth(b.ang), n = Math.round(dt * 700);
    for (let i = 0; i < n; i++) {
      const an = b.ang + R(-b.half, b.half), life = R(.24, .4), sp = N.ygQ.range / life * R(.7, 1.05);
      flame(HUE.fire, m.x + R(-3, 3), m.y + R(-3, 3), Math.cos(an) * sp, Math.sin(an) * sp * .62 + 70, R(6, 12) * (1 + b.t * 1.4), life, { np: 1, nosmoke: Math.random() < .6 });
    }
    if (Math.random() < .5) flame(HUE.fire, m.x + Math.cos(b.ang) * R(30, N.ygQ.range), m.y + 40 + Math.sin(b.ang) * R(10, 70), R(-20, 20), R(-80, -40), R(10, 16), R(.4, .7), { sm: 1 });
  }
  function drawBreathGround(b) {   // 바닥에 비치는 부채꼴 불빛 (판정 범위와 같은 크기)
    const k = b.t / b.dur, a = k < .2 ? k / .2 : 1 - (k - .2) / .8, rr = N.ygQ.range * Math.min(1, b.t / .15);
    c.save(); c.translate(p.x, p.y); c.scale(1, .62); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, rr)); g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(.35, 'rgba(255,150,40,' + (.35 * a) + ')'); g.addColorStop(1, 'rgba(255,70,20,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, b.ang - b.half, b.ang + b.half); c.closePath(); c.fill(); c.restore();
  }
  function tickOilSpit(a, dt) {   // 시전 중: 입에서 기름을 뿜는다 (점화 전)
    if (a.done) return; const ang = angOf(a), m = mouth(ang);
    if (Math.random() < 60 * dt) { const an = ang + R(-.35, .35), v = R(160, 280); A.part({ kind: 'drop', x: m.x, y: m.y, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .6 - 50, r: R(.35, .55), life: R(.25, .4), pal: 'gold', g: 380, drag: 1 }); }
  }
  setSkill('yungon', 1, '서비스 안주', 12, .8, 'cast', C.gold, a => {
    heal(N.ygE.heal); buff('damage', N.ygE.dur, N.ygE.atk); buff('speed', N.ygE.dur, N.ygE.spd);
    RW.plates.push({ t: 0, dur: 1 });
    A.groundRing(p.x, p.y, 10, 70, .5, 'orange'); A.shapes('plus', p.x, p.y - 60, 4, 'leaf', { up: 70, g: -20 });
  }, { at: .25 });
  style('서비스 안주', { pal: 'orange', cast: 'flame' });
  setSkill('yungon', 2, '나베 폭발', 25, .8, 'power', C.red, a => {
    const q = point(a, 320), n = zones.length;
    zone(a, q.x, q.y, 120, 4, 1, 300, { slow: 1.1, slowFactor: .85 });
    const z = zones[n]; if (z) z.rw = true;
    RW.nabes.push({ x: q.x, y: q.y, r: 120, t: 0, dur: 4.4, from: Math.atan2(p.y - q.y, p.x - q.x), seed: Math.random() * 100, z });
  });
  style('나베 폭발', { pal: 'orange', cast: 'flame', zone: 'none', hit: 'burn' });

  // ---- 상훈 R: 시전 순간 대상 고정 ----
  setSkill('sanghun', 2, '촉수 난무', 24, 1.1, 'power', C.violet, a => {
    const ids = a.lock || near(p.x, p.y, N.lockR).slice(0, 8).map(d => d.id);
    for (let i = 0; i < 2; i++) schedule(i * .45, () => {
      for (const d of targs.filter(x => ids.includes(x.id) && alive(x) && Math.hypot(x.x - p.x, x.y - p.y) <= N.lockR + 60)) {
        FX.tentacles.push({ x: d.x + R(-20, -8), y: d.y + 4, h: 80, lean: .8, t: 0, dur: .55, pal: 'violet', grab: true }); A.blob(d.x, d.y + 2, 26, 'ink', .7);
        skillHit(d, 500, a, { heavy: i === 1 }); RW.hitLog.push({ id: d.id, n: i });
      }
      if (i === 1 && RW.locks) RW.locks.until = FX.time + .35;
    });
  });
  RW.hitLog = [];
  function drawLocks() {
    const L = RW.locks; if (!L) return; if (FX.time > L.until) { RW.locks = null; return; }
    for (const d of targs) {
      if (!L.ids.includes(d.id) || !alive(d)) continue;
      const k = Math.min(1, (FX.time - L.t0) / .2), rot = FX.time * 3;
      c.save(); c.translate(d.x, d.y); c.globalAlpha = k;
      c.save(); c.scale(1, .45); c.lineWidth = 6; c.strokeStyle = '#07060f'; c.beginPath(); c.arc(0, 0, 30 - 6 * k, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#d0a6ff'; c.stroke();
      for (let i = 0; i < 4; i++) { const an = rot + i * Math.PI / 2; c.save(); c.rotate(an); c.beginPath(); c.moveTo(34, 0); c.lineTo(44, -6); c.lineTo(44, 6); c.closePath(); c.lineWidth = 4; c.strokeStyle = '#07060f'; c.stroke(); c.fillStyle = '#9b4dff'; c.fill(); c.restore(); }
      c.restore();
      const y = -Math.round(93 * enemyScale19(d)) - 16 + Math.sin(FX.time * 8) * 2;
      c.beginPath(); c.moveTo(0, y + 8); c.lineTo(-7, y - 2); c.lineTo(7, y - 2); c.closePath(); c.lineWidth = 3.5; c.strokeStyle = '#07060f'; c.stroke(); c.fillStyle = '#d0a6ff'; c.fill();
      c.restore();
    }
  }

  // ---- 경수 E: 숨긴 표창 ----
  setSkill('gyeongsu', 1, '숨긴 표창', 7.5, .45, 'punch', C.violet, a => {
    const ang = angOf(a), all = near(p.x, p.y, N.shuri.range);
    const front = all.filter(d => { const da = Math.atan2(d.y - p.y, d.x - p.x) - ang; return Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) < .9; });
    const list = [...front, ...all.filter(d => !front.includes(d))].slice(0, N.shuri.n);
    for (let i = 0; i < N.shuri.n; i++) {
      const d = list[i], an = d ? Math.atan2(d.y - p.y, d.x - p.x) : ang + (i - 1.5) * .22;
      schedule(i * .06, () => { shot({ ...a, x: p.x, y: p.y, dx: Math.cos(an), dy: Math.sin(an) }, N.shuri.dmg, N.shuri.range + 30, { speed: N.shuri.speed, kind: 'shuriken' }); A.sparks(p.x + Math.cos(an) * 20, p.y - 40, 3, 200, 'white'); });
    }
    A.smoke(p.x, p.y - 30, 4, 'violet', { r: 10 });
  }, { at: .35 });
  style('숨긴 표창', { pal: 'violet', cast: 'smoke', hit: 'slash' });
  // 분신: 각자 체력 (적은 index.html 에서 가까운 분신을 노린다)
  { const sk = baseSkills.gyeongsu[2], run0 = sk.run; sk.run = function (a) { const n = allies.length; const r = run0.call(this, a); const chp = Math.max(N.cloneHP, Math.round((typeof maxHP14 === 'function' ? maxHP14() : 2800) * 0.25)); for (const m of allies.slice(n)) if (m.o.clone) { m.hp = m.maxHp = chp; } return r; }; }
  function cloneDeaths() { for (const m of allies) if (m.o.clone && m.hp <= 0 && !m.poof) { m.poof = true; A.smoke(m.x, m.y - 24, 12, 'violet', { r: 16, sp: 110 }); A.motes(m.x, m.y - 30, 8, 'violet'); A.groundRing(m.x, m.y, 6, 40, .35, 'violet'); } }
  function drawCloneBars() {
    for (const m of allies) {
      if (!m.o.clone || m.hp <= 0 || m.t <= 0 || !m.maxHp) continue;
      const x = m.x - 16, y = m.y - 92, k = m.hp / m.maxHp;
      c.fillStyle = '#1f0b3d'; c.fillRect(x - 1, y - 1, 34, 6); c.fillStyle = '#3a2a55'; c.fillRect(x, y, 32, 4); c.fillStyle = k > .35 ? '#b48cff' : '#ff6a7a'; c.fillRect(x, y, 32 * k, 4);
    }
  }

  // ---- 재한 E: 슬라이딩 태클 ----
  setSkill('jaehan', 1, '태클', 7, .55, 'dash', C.gold, a => dash(a, 165, 350, 65, 2, { bleed: 3, chance: .15 }), { at: .12 });
  style('태클', { pal: 'gold', cast: 'kick', dash: 'slide', hit: 'star' });
  function tickSlide(a, dt) {
    if (!a.dash) return; const ang = angOf(a), fx = p.x + a.dx * 26, fy = p.y + a.dy * 10;
    const last = RW.scrapes[RW.scrapes.length - 1];
    if (!last || last.a !== a || Math.hypot(last.x1 - p.x, last.y1 - p.y) > 6) RW.scrapes.push({ a, x0: last && last.a === a ? last.x1 : p.x, y0: last && last.a === a ? last.y1 : p.y, x1: p.x, y1: p.y, t: 0, dur: 1.2, nx: -a.dy, ny: a.dx });
    if (Math.random() < 40 * dt) A.dust(fx, fy, 1, { ang: ang + Math.PI + R(-.6, .6), spread: .4, sp: 150, r: 10 });
    if (Math.random() < 25 * dt) A.part({ kind: 'rock', x: fx, y: fy - 4, vx: a.dx * R(60, 160) + R(-40, 40), vy: -R(80, 160), r: R(1.5, 3), life: R(.35, .5), pal: 'white', g: 600, drag: .4 });
  }
  function drawScrapes() {
    for (const s of RW.scrapes) {
      const k = s.t / s.dur, a = k < .6 ? .55 : .55 * (1 - (k - .6) / .4);
      c.save(); c.globalAlpha = a; c.lineCap = 'round'; c.strokeStyle = '#5a4630';
      for (const off of [-9, 9]) { c.lineWidth = 3.5; c.beginPath(); c.moveTo(s.x0 + s.nx * off, s.y0 + s.ny * off * .5); c.lineTo(s.x1 + s.nx * off, s.y1 + s.ny * off * .5); c.stroke(); }
      c.globalAlpha = a * .6; c.strokeStyle = '#f1e6cc'; c.lineWidth = 1.5; for (const off of [-7, 11]) { c.beginPath(); c.moveTo(s.x0 + s.nx * off, s.y0 + s.ny * off * .5 - 1); c.lineTo(s.x1 + s.nx * off, s.y1 + s.ny * off * .5 - 1); c.stroke(); }
      c.restore();
    }
  }

  // ---- 그 밖의 그림 (윤곤 접시·나베, 착지 예고) ----
  function drawPlate(pl) {
    const k = pl.t / pl.dur, y0 = p.y - 92 - Math.min(1, k * 4) * 18, a = k < .75 ? 1 : 1 - (k - .75) / .25, bite = Math.floor(k * 4);
    c.save(); c.translate(p.x + 30, y0); c.globalAlpha = a; c.rotate(Math.sin(k * 20) * .06); c.scale(1.4, 1.4);
    c.beginPath(); c.ellipse(0, 6, 24, 8, 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = '#2a1d14'; c.stroke(); c.fillStyle = '#f4efe6'; c.fill(); c.fillStyle = '#d8cdb8'; c.beginPath(); c.ellipse(0, 6, 16, 5, 0, 0, TAU); c.fill();
    for (let i = 0; i < 3 - Math.min(2, bite); i++) {   // 꼬치 (먹을수록 줄어든다)
      const x = -10 + i * 10; c.lineWidth = 2; c.strokeStyle = '#7a5a30'; c.beginPath(); c.moveTo(x - 6, 6); c.lineTo(x + 6, -12); c.stroke();
      for (let j = 0; j < 3; j++) { const t2 = .2 + j * .25, xx = x - 6 + 12 * t2, yy = 6 - 18 * t2; c.beginPath(); c.arc(xx, yy, 3.6, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#3d1a00'; c.stroke(); c.fillStyle = j === 1 ? '#7bc043' : '#c8642a'; c.fill(); }
    }
    c.restore();
    if (Math.random() < .15 && k < .8) A.shapes('plus', p.x + R(-20, 20), p.y - R(60, 90), 1, 'orange', { up: 50, g: -20, sp: 20, s: .7 });
  }
  function drawNabe(n) {
    const k = n.t, fall = .22, tip = .2, spill = .35, Rr = n.r;
    const spread = cl((k - fall - tip) / spill, 0, 1), ease = 1 - Math.pow(1 - spread, 3), fade = Math.min(1, (n.dur - k) / .5);
    let s = n.seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    // 국물 웅덩이 (불규칙한 테두리)
    if (spread > 0) {
      c.save(); c.translate(n.x, n.y); c.globalAlpha = fade;
      const rr = Rr * ease, pts = []; for (let i = 0; i < 28; i++) { const an = i / 28 * TAU, w = 1 + .1 * Math.sin(an * 5 + n.seed) + .06 * Math.sin(an * 9 + n.seed * 2); pts.push([Math.cos(an) * rr * w, Math.sin(an) * rr * w * .62]); }
      const blobPath = () => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
      blobPath(); c.lineWidth = 6; c.strokeStyle = '#3b1206'; c.stroke();
      const g = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(1, rr)); g.addColorStop(0, '#e8641f'); g.addColorStop(.7, '#c8401a'); g.addColorStop(1, '#9c2a10'); c.fillStyle = g; c.fill();
      c.globalAlpha = fade * .55; c.fillStyle = '#ffb35a'; c.beginPath(); c.ellipse(-rr * .25, -rr * .18, rr * .35, rr * .1, -.2, 0, TAU); c.fill();
      // 건더기: 두부·파·버섯·어묵
      c.globalAlpha = fade; s = n.seed;
      for (let i = 0; i < 12; i++) {
        const an = rnd() * TAU, rd = Math.sqrt(rnd()) * rr * .8, x = Math.cos(an) * rd, y = Math.sin(an) * rd * .62 + Math.sin(FX.time * 2 + i) * 1.2, kind = i % 4;
        c.save(); c.translate(x, y); c.rotate(rnd() * TAU); c.lineWidth = 2; c.strokeStyle = '#3b1206';
        if (kind === 0) { c.fillStyle = '#fff8ea'; c.fillRect(-4, -4, 8, 8); c.strokeRect(-4, -4, 8, 8); }
        else if (kind === 1) { c.fillStyle = '#7bc043'; c.beginPath(); c.ellipse(0, 0, 4, 2.4, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#d8f0a0'; c.beginPath(); c.ellipse(0, 0, 1.8, 1, 0, 0, TAU); c.fill(); }
        else if (kind === 2) { c.fillStyle = '#b88a5a'; c.beginPath(); c.arc(0, 0, 4.5, Math.PI, 0); c.lineTo(1.5, 3); c.lineTo(-1.5, 3); c.closePath(); c.fill(); c.stroke(); }
        else { c.fillStyle = '#f2d8b0'; c.beginPath(); c.ellipse(0, 0, 5, 3, 0, 0, TAU); c.fill(); c.stroke(); c.strokeStyle = '#e8641f'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, 0, 2.6, 1.4, 0, 0, TAU); c.stroke(); }
        c.restore();
      }
      // 끓는 거품
      for (let i = 0; i < 9; i++) { const ph = (FX.time * 1.3 + i * .37) % 1, an = i * 2.39 + n.seed, rd = rr * (.15 + (i % 4) * .2), bx = Math.cos(an) * rd, by = Math.sin(an) * rd * .62; c.globalAlpha = fade * (ph < .85 ? 1 : (1 - ph) / .15); c.beginPath(); c.arc(bx, by, 2 + ph * 5, 0, TAU); c.lineWidth = 2; c.strokeStyle = '#3b1206'; c.stroke(); c.fillStyle = 'rgba(255,190,110,.8)'; c.fill(); c.fillStyle = '#fff3d0'; c.beginPath(); c.arc(bx - 1, by - 1.5, 1 + ph, 0, TAU); c.fill(); }
      c.restore();
    }
    // 냄비: 떨어짐 → 기울어짐 → 옆으로 누워 국물이 흘러나온 자리
    const potAng = n.from, px = n.x + Math.cos(potAng) * Rr * .55, py = n.y + Math.sin(potAng) * Rr * .55 * .62;
    const drop = cl(k / fall, 0, 1), tilt = cl((k - fall) / tip, 0, 1), lift = (1 - drop * drop) * 160;
    c.save(); c.translate(px, py - lift); c.globalAlpha = fade;
    const side = Math.cos(potAng) < 0 ? 1 : -1;   // 입구가 웅덩이 가운데를 보도록
    c.rotate(side * tilt * 1.45);
    ellipse(0, 6, 34, 9, '#00000033');
    c.lineWidth = 5; c.strokeStyle = '#141414';
    c.beginPath(); c.moveTo(-30, -26); c.lineTo(-26, 4); c.quadraticCurveTo(0, 14, 26, 4); c.lineTo(30, -26); c.closePath(); c.fillStyle = '#3a3a40'; c.fill(); c.stroke();
    c.fillStyle = '#5c5c66'; c.beginPath(); c.ellipse(-12, -10, 6, 12, 0, 0, TAU); c.fill();
    c.beginPath(); c.ellipse(0, -26, 30, 9, 0, 0, TAU); c.fillStyle = tilt < .5 ? '#d8501f' : '#2a2a30'; c.fill(); c.stroke();
    for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(sx * 36, -18, 7, 4, 0, 0, TAU); c.lineWidth = 4; c.stroke(); }
    c.restore();
    // 김
    if (spread > 0 && fade > .3 && Math.random() < .35) A.smoke(n.x + R(-Rr * .6, Rr * .6), n.y + R(-Rr * .3, Rr * .3) - 6, 1, 'white', { up: 50, r: 12, life: .9 });
    if (k > fall && k < fall + .06 && !n.splashed) { n.splashed = true; shake(.18, 5); A.dust(px, py, 12, { sp: 160 }); }
    if (spread > 0 && spread < 1 && Math.random() < .8) { const an = R(0, TAU); A.part({ kind: 'drop', x: n.x + Math.cos(an) * Rr * ease, y: n.y + Math.sin(an) * Rr * ease * .62 - 6, vx: Math.cos(an) * 120, vy: -R(80, 160), r: R(.5, .8), life: .4, pal: 'orange', g: 500, drag: .5 }); }
  }
  function drawLeapMarks() {
    for (const g of RW.ghosts) {
      const a = g.a; if (cast !== a) continue; const k = a.leap ? a.leap.u : 0, rr = g.r;
      c.save(); c.translate(g.x, g.y); c.scale(1, .5);
      c.globalAlpha = .18 + .2 * k; c.fillStyle = '#ff5a3a'; c.beginPath(); c.arc(0, 0, rr * k, 0, TAU); c.fill();
      c.globalAlpha = .9; c.lineWidth = 6; c.strokeStyle = '#3d0808'; c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#ff8a7a'; c.setLineDash([10, 7]); c.lineDashOffset = -FX.time * 40; c.stroke(); c.setLineDash([]);
      c.restore();
    }
  }

  // =====================================================================
  // 3. 조준: 꾹 눌러 방향, 탭하면 사거리 안의 적에게
  // =====================================================================
  // [모양, 사거리, 폭/반각(도)/반경]  self = 조준 없음
  const AIM = {
    '충격권': ['line', 330, 40], '돌진권': ['line', 190, 70], '권폭풍': ['self', 135],
    '회전 베기': ['self', 145], '돌진 베기': ['line', 190, 88], '검기 폭풍': ['self', 240],
    '동행 소환': ['self', 115], '치유 소환': ['self', 0], '총동원': ['self', 0],
    '빛의 구체': ['line', 350, 30], '치유의 빛': ['self', 0], '수호 영역': ['self', 130],
    '매혹탄': ['cone', 340, 12], '위압': ['self', 160], '지원 사격': ['self', 0],
    '먹물탄': ['point', 360, 85], '촉수 포박': ['point', 300, 80], '촉수 난무': ['self', 300],
    '은신': ['self', 0], '숨긴 표창': ['cone', 320, 50], '분신술': ['self', 0],
    '감아차기': ['line', 400, 30], '태클': ['line', 165, 65], '필살 슈팅': ['line', 650, 40],
    '돌격': ['line', 300, 60], '재생': ['self', 0], '강습': ['point', 240, 140],
    '열창': ['self', 140], '로우킥': ['line', 106, 64], '항복 반격': ['self', 160],
    '암흑탄': ['line', 340, 30], '암흑 낙인': ['point', 320, 75], '암흑 폭발': ['point', 340, 110],
    '화염 분사': ['cone', 155, 40], '서비스 안주': ['self', 0], '나베 폭발': ['point', 320, 120],
    '초승달': ['cone', 210, 60], '숙면': ['self', 130], '교차 광선': ['line', 600, 130],
    '전투 각성': ['self', 0], '기도': ['self', 0], '공중 회전': ['point', 280, 140],
  };
  const metaOf = s => (s && AIM[s.name]) || ['self', 0];
  // 탭: 스킬 사거리 안 가장 가까운 적 (없으면 원래 방식)
  function autoAim(s) {
    const m = metaOf(s); if (m[0] === 'self') return null;
    const reach = m[1] + (m[0] === 'point' ? m[2] * .5 : 24), d = near(p.x, p.y, reach)[0]; if (!d) return null;
    const dx = d.x - p.x, dy = d.y - p.y, l = Math.hypot(dx, dy) || 1;
    return { dx: dx / l, dy: dy / l, pt: m[0] === 'point' ? { x: d.x, y: d.y } : null, auto: true };
  }
  let pendingAim = null;
  const castPrev = castSkill;
  castSkill = function (i) {
    if (tauntOn()) return false;   // 도발 중에는 스킬 불가
    if (activeSkills()[i]?.name === '촉수 난무' && !near(p.x, p.y, N.lockR).length) {   // 대상 없으면 쓰지 않음 (쿨타임 소모 방지)
      try { skillFx.push({ type: 'text', x: p.x, y: p.y - 100, t: .8, life: .8, color: '#d0a6ff', text: '범위 안에 적 없음' }); } catch (_) { }
      return false;
    }
    const s = activeSkills()[i], ov = pendingAim || autoAim(s); pendingAim = null;
    const ok = castPrev(i);
    if (ok && cast) {
      if (ov) { cast.dx = ov.dx; cast.dy = ov.dy; aimX = ov.dx; aimY = ov.dy; face(ov.dx * 100, ov.dy * 100); cast.dir = p.dir; if (ov.pt) cast.aimPt = ov.pt; cast.manual = !ov.auto; }
      if (cast.s.name === '촉수 난무') { cast.lock = near(p.x, p.y, N.lockR).slice(0, 8).map(d => d.id); RW.locks = { ids: cast.lock, t0: FX.time, until: FX.time + 3 }; RW.hitLog = []; }
    }
    return ok;
  };
  const pointPrev = point;
  point = function (a, r) {
    if (a && a.aimPt) { const x = a.aimPt.x - p.x, y = a.aimPt.y - p.y, l = Math.hypot(x, y), f = l > r ? r / l : 1; return inWorld(p.x + x * f, p.y + y * f); }
    return pointPrev(a, r);
  };
  const HOLD_MS = 170, DRAG_PX = 14, FULL_PX = 80;
  let hold = null;
  function bindButtons() {
    for (let i = 0; i < 3; i++) {
      const el = document.getElementById('skill' + i); if (!el || el.__rw) continue; el.__rw = true; el.onclick = null;
      el.style.touchAction = 'none';
      el.addEventListener('pointerdown', e => {
        if (el.disabled || e.button > 0) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (_) { }
        hold = { i, pid: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, len: 0, start: performance.now() };
      });
      el.addEventListener('pointermove', e => {
        if (!hold || hold.pid !== e.pointerId) return; const dx = e.clientX - hold.x0, dy = e.clientY - hold.y0, l = Math.hypot(dx, dy);
        hold.len = l; if (l > 3) { hold.dx = dx / l; hold.dy = dy / l; }
      });
      const up = e => {
        if (!hold || hold.pid !== e.pointerId) return; const h = hold; hold = null; el.blur(); if (e.type === 'pointercancel') return;
        const s = activeSkills()[h.i], m = metaOf(s);
        if (h.len > DRAG_PX && m[0] !== 'self') {
          const k = Math.min(1, h.len / FULL_PX);
          pendingAim = { dx: h.dx, dy: h.dy, pt: m[0] === 'point' ? { x: p.x + h.dx * m[1] * Math.max(.15, k), y: p.y + h.dy * m[1] * Math.max(.15, k) } : null, auto: false };
        }
        castSkill(h.i);
      };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
  }
  bindButtons(); setTimeout(bindButtons, 1500);
  function drawAimGuide() {
    if (!hold) return; const held = hold.len > DRAG_PX || performance.now() - hold.start > HOLD_MS; if (!held) return;
    const s = activeSkills()[hold.i], m = metaOf(s); let dx, dy, k = 1;
    if (hold.len > DRAG_PX) { dx = hold.dx; dy = hold.dy; k = Math.max(.15, Math.min(1, hold.len / FULL_PX)); }
    else { const ov = autoAim(s); if (ov) { dx = ov.dx; dy = ov.dy; if (ov.pt) k = Math.min(1, Math.hypot(ov.pt.x - p.x, ov.pt.y - p.y) / m[1]); } else { dx = aimX; dy = aimY; } }
    const ang = Math.atan2(dy, dx), fill = 'rgba(130,210,255,.2)', line = '#e8f6ff', ink = '#0d2240';
    c.save(); c.translate(p.x, p.y); c.lineJoin = 'round';
    const stroke = () => { c.lineWidth = 5; c.strokeStyle = ink; c.globalAlpha = .55; c.stroke(); c.lineWidth = 2; c.strokeStyle = line; c.globalAlpha = .95; c.stroke(); };
    if (m[0] === 'line') { c.rotate(ang); c.beginPath(); c.rect(0, -m[2] / 2, m[1], m[2]); c.fillStyle = fill; c.globalAlpha = 1; c.fill(); stroke(); c.beginPath(); c.moveTo(m[1] - 16, -12); c.lineTo(m[1] + 4, 0); c.lineTo(m[1] - 16, 12); stroke(); }
    else if (m[0] === 'cone') { const h = m[2] * Math.PI / 180; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, m[1], ang - h, ang + h); c.closePath(); c.fillStyle = fill; c.globalAlpha = 1; c.fill(); stroke(); }
    else if (m[0] === 'point') {
      c.save(); c.scale(1, .62); c.beginPath(); c.arc(0, 0, m[1], 0, TAU); c.setLineDash([8, 8]); stroke(); c.setLineDash([]); c.restore();
      const tx = dx * m[1] * k, ty = dy * m[1] * k; c.beginPath(); c.moveTo(0, 0); c.lineTo(tx, ty); c.setLineDash([4, 6]); stroke(); c.setLineDash([]);
      c.save(); c.translate(tx, ty); c.scale(1, .62); c.beginPath(); c.arc(0, 0, m[2], 0, TAU); c.fillStyle = 'rgba(255,120,90,.22)'; c.globalAlpha = 1; c.fill(); stroke(); c.restore();
    } else if (m[1] > 0) { c.scale(1, .62); c.beginPath(); c.arc(0, 0, m[1], 0, TAU); c.fillStyle = fill; c.globalAlpha = 1; c.fill(); stroke(); }
    c.restore(); c.globalAlpha = 1;
  }

  // =====================================================================
  // 4. 도발: 범위 안 플레이어는 조작 불가 → 도발한 소환수에게 걸어가 공격
  // =====================================================================
  const tauntOn = () => playerStun19 <= 0 && !!tauntTarget19();
  const hasPrev = has; let forcing = false;
  has = function (...k) { return forcing ? false : hasPrev(...k); };
  const stepPrev = step;
  step = function (dt) {
    const tg = tauntOn() ? tauntTarget19() : null; if (!tg) return stepPrev(dt);
    const sv = { x: joy14.x, y: joy14.y, mouse, auto }, dx = tg.x - p.x, dy = tg.y - p.y, l = Math.hypot(dx, dy) || 1;
    const reach = (typeof basicProfile === 'function' && basicProfile()?.range) || 60;
    if (l > reach * .8) { joy14.x = dx / l; joy14.y = dy / l; } else joy14.x = joy14.y = 0;
    mouse = false; auto = true; forcing = true;
    try { return stepPrev(dt); } finally { forcing = false; joy14.x = sv.x; joy14.y = sv.y; mouse = sv.mouse; auto = sv.auto; }
  };
  function drawTaunt() {
    const tg = tauntOn() ? tauntTarget19() : null; if (!tg) return;
    c.save(); c.lineCap = 'round'; c.setLineDash([10, 8]); c.lineDashOffset = -FX.time * 60;
    c.globalAlpha = .6; c.lineWidth = 6; c.strokeStyle = '#3f1a00'; c.beginPath(); c.moveTo(p.x, p.y - 30); c.lineTo(tg.x, tg.y - 30); c.stroke();
    c.globalAlpha = .95; c.lineWidth = 2.5; c.strokeStyle = '#ffc27a'; c.stroke(); c.setLineDash([]);
    // 머리 위 분노 표시
    const x = p.x + 16, y = p.y - 118 + Math.sin(FX.time * 10) * 2; c.translate(x, y); c.rotate(.2);
    for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.beginPath(); c.moveTo(3, 3); c.quadraticCurveTo(9, 2, 10, 9); c.lineWidth = 5; c.strokeStyle = '#3d0808'; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#ff5a3a'; c.stroke(); c.restore(); }
    c.restore();
  }

  // =====================================================================
  // 5. 자세: 도약 높이·프레임, 슬라이딩
  // =====================================================================
  const posePrev = skillPose;
  skillPose = function (pose) {
    const r = posePrev(pose); if (!cast) return r; const a = cast, q = cl(a.t / a.s.dur, 0, .9999), name = a.s.name, has_ = st => !!QAActors[QAActor.active]?.frames?.[st];
    if (a.leap) {
      const L = a.leap; r.y = pose.y - L.h; r.dir = a.dir;
      if (name === '공중 회전') { r.state = 'skill_flip'; r.frame = L.landed ? Math.min(15, 13 + Math.floor((q - L.t1) / (1 - L.t1) * 3)) : q < L.t0 ? 0 : 1 + Math.floor(L.u * 11.99); }
      else if (name === '강습') {
        if (q < L.t0) { r.state = 'skill_power'; r.frame = Math.floor(q / L.t0 * 4); }
        else if (!L.landed) { r.state = L.u < .55 ? 'skill_power' : 'skill_dash'; r.frame = L.u < .55 ? 4 + Math.floor(L.u / .55 * 2) : 6 + Math.floor((L.u - .55) / .45 * 4); }
        else { r.state = 'skill_power'; r.frame = Math.min(15, 8 + Math.floor((q - L.t1) / (1 - L.t1) * 8)); }
      }
    } else if (name === '태클' && has_('skill_slide')) { r.state = 'skill_slide'; r.frame = Math.floor(q * 16); r.dir = a.dir; r.armed = false; }
    return r;
  };

  // =====================================================================
  // 6. 매 프레임 · 그리기 연결
  // =====================================================================
  const tickPrev = skillTick;
  skillTick = function (dt) {
    cloneDeaths();
    tickPrev(dt); if (!(dt > 0)) return;
    const a = cast;
    if (a) {
      if (a.leap) tickLeap(a);
      if (a.beam) tickBeam(a, dt);
      if (a.s.name === '화염 분사') tickOilSpit(a, dt);
      if (a.s.name === '태클') tickSlide(a, dt);
      if (a.leap && !a.leap.landed && a.s.name === '공중 회전' && Math.random() < 14 * dt) A.swoosh(p.x, p.y - 40 - a.leap.h, R(0, TAU), 0, 38, 7, 'orange', .16, 1);
      if (a.leap && !a.leap.landed && Math.random() < 20 * dt) A.part({ kind: 'line', x: p.x + R(-14, 14), y: p.y - 40 - a.leap.h + R(-20, 20), vx: -a.dx * 200, vy: 120, life: .12, pal: 'white', drag: 0 });
    }
    RW.ghosts = RW.ghosts.filter(g => g.a === cast);
    for (const b of RW.beams) if (b !== a?.beam) b.done = true;
    RW.beams = RW.beams.filter(b => !b.done);
    for (const w of RW.waves) w.t += dt; RW.waves = RW.waves.filter(w => w.t < w.dur);
    for (const b of RW.breaths) tickBreath(b, dt); RW.breaths = RW.breaths.filter(b => b.t < b.dur);
    for (const n of RW.nabes) n.t += dt; RW.nabes = RW.nabes.filter(n => n.t < n.dur);
    for (const pl of RW.plates) pl.t += dt; RW.plates = RW.plates.filter(pl => pl.t < pl.dur);
    for (const f of RW.fears) f.t += dt; RW.fears = RW.fears.filter(f => f.t < f.dur);
    for (const d of targs) if (d.fear > 0 && !d.charm && alive(d) && Math.random() < dt * 3) A.part({ kind: 'glow', x: d.x + R(-10, 10), y: d.y - Math.round(93 * enemyScale19(d)) + 20, vx: R(-20, 20), vy: -20, r: R(2.5, 3.5), life: .5, pal: 'violet', drag: 1 });   // 라이브 공포 보라 입자
    for (const s of RW.scrapes) s.t += dt; RW.scrapes = RW.scrapes.filter(s => s.t < s.dur).slice(-60);
    for (const d of targs) if (d.burnFx > 0) { d.burnFx -= dt; if (alive(d) && Math.random() < 14 * dt) flame(HUE.fire, d.x + R(-12, 12), d.y - R(20, 60), R(-10, 10), -R(40, 90), R(4, 7), R(.3, .45), { lift: 40 }); }
    if (buffs.speed && moving && Math.random() < 18 * dt && QAActor.active === 'yungon') A.part({ kind: 'line', x: p.x + R(-14, 14), y: p.y - R(10, 60), vx: -aimX * 260, vy: -aimY * 160, life: .14, pal: 'orange', drag: 0 });
    tickBros(dt); gTick(dt);
  };
  const groundPrev = skillDrawGround;
  skillDrawGround = function () {
    const keep = zones; zones = keep.filter(z => !z.rw);
    try { groundPrev(); } finally { zones = keep; }
    c.save(); drawScrapes(); for (const b of RW.breaths) drawBreathGround(b); for (const n of RW.nabes) drawNabe(n); drawLeapMarks(); gDrawGround(); drawAimGuide(); drawTaunt(); c.restore();
  };
  const topPrev = skillDrawTop;
  skillDrawTop = function () {
    topPrev();
    c.save();
    for (const w of RW.waves) drawWave(w);
    for (const b of RW.beams) drawBeamX(b);
    gDraw();
    for (const pl of RW.plates) drawPlate(pl);
    for (const f of RW.fears) drawFearArt(f);
    drawLocks(); drawFearIcons(); drawCloneBars();
    c.restore(); c.globalAlpha = 1;
  };
  const allyPrev = drawAlly15;
  drawAlly15 = function (m) { if (m.o && m.o.bro) return drawBro(m); return allyPrev(m); };

  // 스킬 버튼 이름 갱신 (이름이 바뀐 스킬)
  try { skillHUD(); if (typeof renderSkillTextUI === 'function') renderSkillTextUI(); } catch (e) { }
  if (window.skillQA) skillQA.cast = i => castSkill(i);   // QA 도구도 지금의 시전 경로(조준·대상 고정)를 쓰게
  const reset = () => { for (const k of ['waves', 'beams', 'breaths', 'nabes', 'plates', 'scrapes', 'ghosts', 'hitLog', 'fears']) RW[k].length = 0; RW.locks = null; for (const k of ['parts', 'streaks', 'frags', 'rings', 'pillars', 'ults']) GP[k].length = 0; };
  window.SkillRework = { reset, N, RW, GP, AIM, autoAim, hitLog: () => RW.hitLog, aim: o => { pendingAim = o; } };
})();