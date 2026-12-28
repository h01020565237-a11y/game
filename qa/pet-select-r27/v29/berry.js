// 지영의 강아지 '베리' (Berry_Claude_v5.md, 2026-12-13 QA).
// 일반 지영 E「베리야 김현곤 물어!」와 레이드 보스 지영의 소환 패턴이 같이 쓰는 개체 하나.
// - 전투 수치는 CFG 한 곳. 피해·시간·거리 대부분은 요청서의 "QA 초안" 값이고 실전 밸런스는 미검증.
// - 그림: assets/berry/ (tools/berry-bake 로 Berry_Rigged_v5.glb 를 게임 카메라·카툰 화풍 5방향으로 구움, 왼쪽 3방향은 좌우 반전)
// - 베리는 피해를 대신 받지 않고 조준도 가로채지 않는다: allies 에는 그리기 순서용 ghost 대리만 넣는다.
// - 진영(side)·시전자(owner)로 개체를 나눈다. 일반 지영 베리는 플레이어 편, 보스 베리는 적 편.
// 불러오는 순서: skill-rework.js 다음, raid-jiyoung.js 앞. (일반 E 교체·연결은 이 파일 끝)
(() => {
  'use strict';
  const TAU = Math.PI * 2, cl = (v, a, b) => Math.max(a, Math.min(b, v)), R_ = (a, b) => a + Math.random() * (b - a);
  const CFG = {
    scale: .6,                 // 셀 px → 월드 px. 키 약 44px, 몸길이 L ≈ 66px (플레이어의 절반쯤)
    speed: { walk: 120, trot: 210, run: 310 }, runFar: 4,   // runFar: 대상이 이 L 보다 멀면 Run
    appear: .18, vanish: .35, check: .2, flash: .08, hitAnim: .6,
    // 단위 L. at = 턱 닫힘(12f). reach: 요청서 초안 .45 는 시작 거리가 물기 원 가장자리와 같아 0.4초 사이 적이 조금만 움직여도
    // 빗나감(QA 10회 중 1회 적중) → .25 로 보정: 대상 충돌체 가장자리가 물기 원 중심(0.75L)에 오면 시작.
    bite: { fwd: .75, r: .35, reach: .25, mouth: .5, at: .40, back: .45 },
    normal: {
      // dmg: 한 번 물 때 고정 250 (사용자 결정 2026-12-14. 요청서 초안 '지영 공격력 65%' ≈ 54 는 너무 약함). 장비·치명타는 skillHit 에서 붙는다
      prep: .35, life: 10, cd: 22, gap: 1.8, dmg: 250, slow: .20, slowDur: 1.2,
      color: '#ffffff', tint: '#ffb3c7', name: '베리야 김현곤 물어!',
      desc: '베리를 10초간 소환한다. 베리는 적을 추적해 물어뜯고 1.2초간 이동속도를 20% 낮춘다. 적 현곤이 있으면 먼저 쫓는다.',
    },
    boss: {
      tele: 1.2, life: 15, cd: 35, first: 20, retry: 3, gap: 3.5, tries: 3, dmg: 300, dmgRage: 360, slow: .30, slowDur: 1.2,
      warn: .9, dashL: 3, dashTime: .6, petMul: .5, color: '#b65cff',
    },
  };

  // ---------- 그림 ----------
  let MAN = null, IMG = {}, loading = null;
  function load() {
    return loading ??= (async () => {
      try {
        MAN = await (await fetch('assets/berry/manifest.json')).json();
        for (const a of Object.values(MAN.animations)) { const im = new Image(); im.src = 'assets/berry/' + a.image; await im.decode(); IMG[a.image] = im; }
      } catch (e) { MAN = null; console.error('[베리 그림 불러오기 실패]', e); }
    })();
  }
  const L = () => (MAN?.L || 109.2) * CFG.scale;            // 옆모습 코끝~엉덩이 (월드 px)
  const H = () => (MAN?.height || 73.5) * CFG.scale;
  const DIR8 = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'], MIRROR = { NW: 'NE', W: 'E', SW: 'SE' };
  const CAM = .515;   // 굽기 카메라와 같은 기울기 (bake.js 정점 셰이더)
  const dirOf = ang => { const dx = Math.cos(ang), dy = Math.sin(ang), yaw = ((Math.atan2(dx * CAM, dy) % TAU) + TAU) % TAU; return DIR8[Math.round(yaw / (Math.PI / 4)) % 8]; };
  function frameOf(b) {
    const a = MAN.animations[b.anim]; if (!a) return null;
    let t = b.at; if (a.loop) t %= a.duration; else t = Math.min(t, a.duration - 1e-3);
    let i = 0; while (i < a.times.length - 1 && a.times[i + 1] <= t) i++;
    const d = dirOf(b.ang), src = MIRROR[d] || d;
    return { img: IMG[a.image], f: a.frames[src][i], flip: !!MIRROR[d] };
  }
  const tints = new Map();
  function tinted(img, f, color) {
    const key = img.src + f[0] + ',' + f[1] + color; let cv = tints.get(key);
    if (!cv) { cv = document.createElement('canvas'); cv.width = f[2]; cv.height = f[3]; const g = cv.getContext('2d'); g.drawImage(img, f[0], f[1], f[2], f[3], 0, 0, f[2], f[3]); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, f[2], f[3]); tints.set(key, cv); if (tints.size > 300) tints.delete(tints.keys().next().value); }
    return cv;
  }

  // ---------- 소리 (게임 효과음 켜기/끄기를 따른다) ----------
  function audio() {
    try { if (typeof sound15 === 'undefined' || !sound15) return null; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; audio15 ||= new AC(); return audio15.state === 'running' ? audio15 : null; } catch (e) { return null; }
  }
  function noise(ac, dur) { const n = Math.ceil(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = buf; return s; }
  function env(ac, t, peak, a, r) { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.001, t + a + r); g.connect(ac.destination); return g; }
  const SFX = {
    bark() { const ac = audio(); if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = env(ac, t, .22, .01, .13);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(240, t + .12); f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 1.4; o.connect(f).connect(g); o.start(t); o.stop(t + .16);
      const n = noise(ac, .06), nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 1800; n.connect(nf).connect(env(ac, t, .12, .005, .05)); n.start(t); },
    snap() { const ac = audio(); if (!ac) return; const t = ac.currentTime, n = noise(ac, .07), f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2200; n.connect(f).connect(env(ac, t, .35, .002, .06)); n.start(t);
      const o = ac.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(90, t + .05); o.connect(env(ac, t, .12, .002, .05)); o.start(t); o.stop(t + .07); },
    whoosh() { const ac = audio(); if (!ac) return; const t = ac.currentTime, n = noise(ac, .2), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(2400, t + .18); n.connect(f).connect(env(ac, t, .13, .03, .15)); n.start(t); },
  };

  // ---------- 개체 ----------
  // ctx (진영별): targets() 살아 있는 적 목록, priority(d) 현곤 우선 여부, radius(d), valid(x,y,r), clear(a,b) 시야,
  //               strike(d, b) 실제 피해·감속 → 맞았으면 true, owner() 시전자 위치, canAttack() 보스 위험 패턴 중이면 false
  const list = [];
  let serial = 0;
  function spawn(side, ctx, x, y, ang) {
    const P = side === 'boss' ? CFG.boss : CFG.normal;
    const b = { id: ++serial, side, ctx, P, x, y, ang, state: 'bark', st: 0, anim: 'bark', at: 0, life: P.life, age: 0, alpha: 0,
      target: null, checkT: 0, lastBite: -99, tries: 0, flash: 0, auraDim: 0, dustT: 0, fx: [], prints: [], biteN: 0, hits: 0, dealt: 0, gone: false };
    list.push(b); load();
    // 등장: 빛 입자
    for (let i = 0; i < 12; i++) b.fx.push({ k: 'spark', x: x + R_(-20, 20), y: y - R_(5, 40), vx: R_(-40, 40), vy: R_(-70, -20), t: 0, life: R_(.3, .55), c: side === 'boss' ? '#d7a6ff' : i % 2 ? '#ffffff' : CFG.normal.tint });
    return b;
  }
  function setAnim(b, a) { if (b.anim !== a) { b.anim = a; b.at = 0; } }
  function setState(b, s) { b.state = s; b.st = 0; }
  const mouth = (b, k = CFG.bite.mouth) => ({ x: b.x + Math.cos(b.ang) * L() * k, y: b.y + Math.sin(b.ang) * L() * k });
  function alive(b) { return !b.gone && b.state !== 'vanish'; }

  // 대상: 현곤 우선(적대·살아 있음·타격 가능 본체만) → 시야가 보이는 가장 가까운 적 → 아무나 가장 가까운 적
  function pick(b) {
    const T = b.ctx.targets(); if (!T.length) return null;
    const dist = d => Math.hypot(d.x - b.x, d.y - b.y);
    const pri = T.filter(d => b.ctx.priority(d)); if (pri.length) return pri.sort((u, v) => dist(u) - dist(v))[0];
    const seen = T.filter(d => b.ctx.clear(b, d)).sort((u, v) => dist(u) - dist(v));
    return seen[0] || T.sort((u, v) => dist(u) - dist(v))[0];
  }
  function stepTo(b, tx, ty, spd, dt) {
    const dx = tx - b.x, dy = ty - b.y, l = Math.hypot(dx, dy); if (l < 1) return 0;
    const s = Math.min(l, spd * dt), ux = dx / l, uy = dy / l; b.ang = Math.atan2(dy, dx);
    const tryMove = (vx, vy) => { const nx = b.x + vx * s, ny = b.y + vy * s; if (b.ctx.valid(nx, ny, 12)) { b.x = nx; b.y = ny; return true; } return false; };
    if (tryMove(ux, uy)) return s;
    for (const a of [.7, -.7, 1.4, -1.4]) { const c = Math.cos(a), sn = Math.sin(a); if (tryMove(ux * c - uy * sn, ux * sn + uy * c)) return s; }
    return 0;
  }
  // 생성 자리: 시전자 앞 → 옆 → 뒤. 벽과 겹치거나 장애물 너머면 건너뛴다.
  function spot(ctx, from, ang) {
    for (const k of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, Math.PI]) for (const d of [.9, .6, 1.3]) {
      const a = ang + k, x = from.x + Math.cos(a) * L() * d, y = from.y + Math.sin(a) * L() * d;
      if (ctx.valid(x, y, 14) && ctx.clear(from, { x, y })) return { x, y, ang: a };
    }
    return null;
  }

  // 판정 원: 지면 기준점에서 전방 fwd·L, 반경 r·L. 대상 충돌체와 교차 + 시야 확인. 대상 1명.
  function biteCircle(b) { const B = CFG.bite; return { x: b.x + Math.cos(b.ang) * L() * B.fwd, y: b.y + Math.sin(b.ang) * L() * B.fwd, r: L() * B.r }; }
  function resolveBite(b) {
    const o = b.circle || biteCircle(b), T = b.ctx.targets().filter(d => Math.hypot(d.x - o.x, d.y - o.y) <= o.r + b.ctx.radius(d) && b.ctx.clear(b, { x: o.x, y: o.y }));
    T.sort((u, v) => (b.ctx.priority(v) - b.ctx.priority(u)) || Math.hypot(u.x - o.x, u.y - o.y) - Math.hypot(v.x - o.x, v.y - o.y));
    const d = T[0], all = b.ctx.targets(), near = all.map(q => ({ q, k: Math.hypot(q.x - o.x, q.y - o.y) - b.ctx.radius(q) })).sort((u, v) => u.k - v.k)[0];
    (b.dbg ||= []).push({ at: +b.age.toFixed(2), inRange: T.length, gap: near ? Math.round(near.k - o.r) : null, los: near ? b.ctx.clear(b, { x: o.x, y: o.y }) : null });   // QA: 빗나간 이유 (gap > 0 = 범위 밖)
    if (d && b.ctx.strike(d, b)) { b.hits++; SFX.snap(); b.fx.push({ k: 'teeth', x: d.x, y: d.y - 34, t: 0, life: .22 }); return true; }
    SFX.whoosh(); b.fx.push({ k: 'miss', x: o.x, y: o.y - 30, ang: b.ang, t: 0, life: .2 }); return false;
  }

  function tick(b, dt) {
    if (b.gone) return;
    b.age += dt; b.st += dt; b.at += dt; b.flash = Math.max(0, b.flash - dt); b.auraDim = Math.max(0, b.auraDim - dt);
    for (const f of b.fx) { f.t += dt; if (f.vx) { f.x += f.vx * dt; f.y += f.vy * dt; } } b.fx = b.fx.filter(f => f.t < f.life);
    for (const q of b.prints) q.t += dt; b.prints = b.prints.filter(q => q.t < .45);
    b.alpha = b.state === 'vanish' ? 1 - b.st / CFG.vanish : Math.min(1, b.age / CFG.appear);
    if (b.state === 'vanish') { if (Math.random() < 30 * dt) b.fx.push({ k: 'spark', x: b.x + R_(-22, 22), y: b.y - R_(5, 40), vx: R_(-20, 20), vy: R_(-60, -20), t: 0, life: .4, c: b.side === 'boss' ? '#d7a6ff' : '#fff' }); if (b.st >= CFG.vanish) b.gone = true; return; }
    b.life -= dt;
    if (b.life <= 0) { cancelAttack(b); setState(b, 'vanish'); setAnim(b, 'idle'); return; }   // 유지 시간 만료 즉시 판정 해제
    const B = CFG.bite, ctx = b.ctx;
    // 0.2초마다 대상 유효성 검사 (공격 예고 뒤에는 바꾸지 않는다)
    const locked = b.state === 'warn' || b.state === 'dash' || b.state === 'bite';
    b.checkT -= dt; if (!locked && b.checkT <= 0) { b.checkT = CFG.check; const T = ctx.targets(); if (!b.target || !T.includes(b.target)) b.target = pick(b); else { const better = pick(b); if (better && ctx.priority(better) && !ctx.priority(b.target)) b.target = better; } }
    switch (b.state) {
      case 'bark': {
        setAnim(b, 'bark'); const ev = MAN?.animations.bark.events || [.233, .533];
        for (const e of ev) if (b.st - dt < e && b.st >= e) { SFX.bark(); const m = mouth(b, .55); b.fx.push({ k: 'wave', x: m.x, y: m.y - H() * .62, ang: b.ang, t: 0, life: .22 }); }
        if (b.st >= (MAN?.animations.bark.duration || .9)) setState(b, 'chase');
        break;
      }
      case 'hit': { setAnim(b, 'hit'); if (b.st >= CFG.hitAnim) setState(b, 'chase'); break; }
      case 'chase': {
        const d = b.target;
        if (!d) {   // 적이 없으면 시전자 옆에서 대기
          const o = ctx.owner(), side = { x: o.x + Math.cos(b.ang + 1.6) * L() * .2 - L() * .9, y: o.y + L() * .35 }, far = Math.hypot(side.x - b.x, side.y - b.y);
          if (far > L() * .5) { stepTo(b, side.x, side.y, far > L() * 4 ? CFG.speed.run : CFG.speed.walk, dt); setAnim(b, far > L() * 4 ? 'run' : 'walk'); } else { b.ang = Math.atan2(o.y - b.y, o.x - b.x) * .02 + b.ang * .98; setAnim(b, 'idle'); }
          break;
        }
        const dist = Math.hypot(d.x - b.x, d.y - b.y), reach = L() * (B.mouth + B.reach) + ctx.radius(d), ready = b.age - b.lastBite >= b.P.gap;
        if (b.side === 'boss') {
          // 붙어 있으면 질주 경로·물기 원이 캐릭터에 가려 피할 수 없다 → 1.2L 까지 물러섰다가 예고
          if (dist < L() * 1.2 && b.st < 1.2) { const a = Math.atan2(b.y - d.y, b.x - d.x); if (stepTo(b, b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, CFG.speed.trot, dt)) { setAnim(b, 'trot'); break; } }
          if (ready && b.tries < b.P.tries && ctx.canAttack() && dist <= L() * (b.P.dashL + B.fwd) + ctx.radius(d) + 20) { startWarn(b, d); break; }
          if (dist > L() * 1.6) { const run = dist > L() * CFG.runFar; stepTo(b, d.x, d.y, run ? CFG.speed.run : CFG.speed.trot, dt); setAnim(b, run ? 'run' : 'trot'); dust(b, dt); }
          else { b.ang = Math.atan2(d.y - b.y, d.x - b.x); setAnim(b, 'idle'); }
          break;
        }
        // 적이 몸 위에 겹치면 물기 원(앞쪽) 뒤라 못 문다 → 반 L 거리까지 살짝 물러섰다가 문다
        if (dist < L() * B.back) { const a = Math.atan2(b.y - d.y, b.x - d.x); stepTo(b, b.x + Math.cos(a) * 40, b.y + Math.sin(a) * 40, CFG.speed.walk, dt); setAnim(b, 'walk'); break; }
        if (dist <= reach && ready) { b.ang = Math.atan2(d.y - b.y, d.x - b.x); startBite(b); break; }
        if (dist > reach) { const run = dist > L() * CFG.runFar; stepTo(b, d.x, d.y, run ? CFG.speed.run : CFG.speed.trot, dt); setAnim(b, run ? 'run' : 'trot'); dust(b, dt); }
        else { b.ang = Math.atan2(d.y - b.y, d.x - b.x); setAnim(b, 'idle'); }
        break;
      }
      case 'warn': { setAnim(b, 'idle'); if (b.st >= b.P.warn) { setState(b, 'dash'); b.dashT = 0; } break; }
      case 'dash': {
        setAnim(b, 'run'); const w = b.path, spd = L() * b.P.dashL / b.P.dashTime; b.dashT += dt;
        const left = Math.hypot(w.ex - b.x, w.ey - b.y), s = Math.min(left, spd * dt);
        if (left > .5) { b.x += Math.cos(b.ang) * s; b.y += Math.sin(b.ang) * s; if (Math.random() < 25 * dt) b.prints.push({ x: b.x, y: b.y, t: 0 }); }
        if (left - s <= .5 || b.dashT >= b.P.dashTime) { b.x = w.ex; b.y = w.ey; startBite(b); }
        break;
      }
      case 'bite': {
        setAnim(b, 'bite'); const pre = b.st - dt;
        if (!b.windDone && b.st >= 10 / 30) { b.windDone = true; const m = mouth(b, .7); b.fx.push({ k: 'wind', x: m.x, y: m.y - H() * .45, ang: b.ang, t: 0, life: .14 }); }
        // 저프레임에서 12f 를 건너뛰어도 이전 < 0.40 ≤ 현재일 때 공격 인스턴스당 한 번만
        if (!b.biteDone && pre < B.at && b.st >= B.at) { b.biteDone = true; resolveBite(b); }
        if (b.st >= (MAN?.animations.bite.duration || .867)) { b.circle = null; b.path = null; setState(b, 'chase'); b.checkT = 0; }
        break;
      }
    }
  }
  function dust(b, dt) { b.dustT -= dt; if (b.dustT <= 0) { b.dustT = .12; b.fx.push({ k: 'dust', x: b.x - Math.cos(b.ang) * L() * .3 + R_(-6, 6), y: b.y + R_(-2, 3), t: 0, life: .35, vx: R_(-10, 10), vy: -8 }); } }
  function startBite(b) { setState(b, 'bite'); setAnim(b, 'bite'); b.lastBite = b.age; b.biteDone = false; b.windDone = false; b.biteN++; if (!b.circle) b.circle = biteCircle(b); }
  // 보스: 경로 예고 (끝 지점·물기 원 고정). 벽에 닿으면 거기서 멈춘다.
  function startWarn(b, d) {
    const ang = Math.atan2(d.y - b.y, d.x - b.x), want = cl(Math.hypot(d.x - b.x, d.y - b.y) - L() * CFG.bite.fwd, 0, L() * b.P.dashL);
    let ex = b.x, ey = b.y; for (let s = 4; s <= want; s += 4) { const x = b.x + Math.cos(ang) * s, y = b.y + Math.sin(ang) * s; if (!b.ctx.valid(x, y, 12)) break; ex = x; ey = y; }
    b.ang = ang; b.path = { sx: b.x, sy: b.y, ex, ey };
    b.circle = { x: ex + Math.cos(ang) * L() * CFG.bite.fwd, y: ey + Math.sin(ang) * L() * CFG.bite.fwd, r: L() * CFG.bite.r };
    b.tries++; b.lastBite = b.age; setState(b, 'warn');
  }
  // 예고·질주·판정 전 물기를 취소 (강제 페이즈 전환, 피격, 만료). 이미 처리한 피해는 그대로.
  function cancelAttack(b) { if (b.state === 'warn' || b.state === 'dash' || (b.state === 'bite' && !b.biteDone)) { b.biteDone = true; b.circle = null; b.path = null; if (b.state !== 'vanish') setState(b, 'chase'); } }
  // 직접 피격 이벤트 (HP 는 없음). 연속 피격으로 매번 다시 시작하지 않는다.
  function hit(b) {
    if (!alive(b) || b.state === 'hit') return false;
    b.flash = CFG.flash; b.auraDim = .5;
    if (b.state === 'warn' || b.state === 'dash' || (b.state === 'bite' && !b.biteDone)) cancelAttack(b);
    setState(b, 'hit'); setAnim(b, 'hit'); return true;
  }
  function remove(b) { b.gone = true; }

  // ---------- 그리기 ----------
  function drawGround(b) {
    if (b.gone) return; c.save();
    if (b.side === 'boss' && b.state === 'warn' && b.path) {   // 붉은 점선 경로 + 물기 범위 (실제 판정 원과 같음)
      const w = b.path, o = b.circle, k = cl(b.st / b.P.warn, 0, 1);
      c.lineCap = 'round'; c.setLineDash([12, 9]); c.lineDashOffset = -b.st * 60; c.lineWidth = 7; c.strokeStyle = '#3a0a0aaa'; c.beginPath(); c.moveTo(w.sx, w.sy); c.lineTo(w.ex, w.ey); c.stroke();
      c.lineWidth = 3.5; c.strokeStyle = '#ff4a4a'; c.stroke(); c.setLineDash([]);
      c.save(); c.translate(o.x, o.y); c.scale(1, .55); c.beginPath(); c.arc(0, 0, o.r, 0, TAU); c.fillStyle = `rgba(255,60,60,${.18 + .22 * k})`; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ff6a6a'; c.stroke();
      c.beginPath(); c.arc(0, 0, o.r * k, 0, TAU); c.fillStyle = 'rgba(255,60,60,.25)'; c.fill(); c.restore();
    }
    for (const q of b.prints) { c.globalAlpha = (1 - q.t / .45) * .5; paw(q.x, q.y, 5, b.side === 'boss' ? '#b65cff' : '#ffffff'); }
    c.restore();
  }
  function paw(x, y, s, color) { c.save(); c.translate(x, y); c.scale(1, .55); c.fillStyle = color; c.beginPath(); c.ellipse(0, s * .5, s, s * .8, 0, 0, TAU); c.fill(); for (const [dx, dy] of [[-1.1, -.7], [-.4, -1.3], [.4, -1.3], [1.1, -.7]]) { c.beginPath(); c.arc(dx * s, dy * s, s * .38, 0, TAU); c.fill(); } c.restore(); }
  // 등장 준비 표시: 발바닥 문양 + 얇은 원. 일반 흰색·연분홍, 보스 보라 (안쪽 원이 1.2초 동안 차오름)
  function drawSummonMark(x, y, k, boss, t) {
    c.save(); const r = 34, main = boss ? '#b65cff' : '#ffffff', sub = boss ? '#7b2fd6' : CFG.normal.tint;
    c.globalAlpha = .9; c.translate(x, y); c.scale(1, .5);
    c.lineWidth = 4; c.strokeStyle = '#1d1424aa'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.lineWidth = 2; c.strokeStyle = main; c.stroke();
    if (boss) { c.beginPath(); c.arc(0, 0, r * k, 0, TAU); c.fillStyle = 'rgba(182,92,255,.35)'; c.fill(); }
    c.restore(); c.save(); c.globalAlpha = .55 + .4 * Math.sin(t * 12) ** 2; paw(x, y + 2, 11, sub); c.restore();
  }
  function drawBody(b) {
    if (b.gone) return;
    const z = CFG.scale * (b.state === 'vanish' ? 1 : .85 + .15 * Math.min(1, b.age / CFG.appear)), a = Math.max(0, b.alpha);
    const fr = MAN && frameOf(b);
    // 그림자: 공중(발이 땅에서 뜬 프레임)이면 작게
    let air = 0; if (fr) air = Math.max(0, fr.f[5] - fr.f[3]) * CFG.scale;
    const sh = 1 - cl(air / (H() * .6), 0, .55);
    c.save(); c.globalAlpha = a * .9; ellipse(b.x, b.y, L() * .42 * sh, 6 * sh, '#20261c66'); c.restore();
    c.save(); c.globalAlpha = a; c.translate(b.x, b.y);
    if (!fr) { ellipse(0, -16, 26, 14, '#f4f1ea'); ellipse(Math.cos(b.ang) * 22, -26, 11, 10, '#f4f1ea'); c.restore(); return; }
    const [sx, sy, w, h, ax, ay] = fr.f; if (fr.flip) c.scale(-1, 1);
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (b.side === 'boss') {   // 보라 오라: 몸 뒤쪽 별도 층 (흰 털·얼굴은 그대로)
      const s = tinted(fr.img, fr.f, '#a24dff'), pulse = .5 + .5 * Math.sin(b.age * 5), dim = b.auraDim > 0 ? .35 : 1;
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 8; k++) { const ox = Math.cos(k * Math.PI / 4) * (2.5 + 1.5 * pulse) / z, oy = Math.sin(k * Math.PI / 4) * (2.5 + 1.5 * pulse) / z - 1.5 / z; c.globalAlpha = a * (.18 + .1 * pulse) * dim; c.drawImage(s, (-ax + ox) * z, (-ay + oy) * z, w * z, h * z); }
      c.restore();
    }
    c.drawImage(fr.img, sx, sy, w, h, -ax * z, -ay * z, w * z, h * z);
    if (b.flash > 0) { c.globalAlpha = a * .9; c.drawImage(tinted(fr.img, fr.f, '#ffffff'), -ax * z, -ay * z, w * z, h * z); }
    c.restore();
  }
  function drawFx(b) {
    if (b.gone && !b.fx.length) return; c.save(); c.lineCap = 'round';
    for (const f of b.fx) {
      const q = f.t / f.life;
      if (f.k === 'spark' || f.k === 'dust') { c.globalAlpha = (1 - q) * (f.k === 'dust' ? .45 : .95); c.fillStyle = f.k === 'dust' ? '#d9ccb0' : f.c; c.beginPath(); c.arc(f.x, f.y, f.k === 'dust' ? 3 + q * 5 : 2.2 * (1 - q) + .8, 0, TAU); c.fill(); }
      else if (f.k === 'wave') { c.globalAlpha = 1 - q; c.strokeStyle = b.side === 'boss' ? '#e3c2ff' : '#ffffff'; c.lineWidth = 2; for (const off of [0, 7]) { c.beginPath(); c.arc(f.x, f.y, 6 + q * 26 + off, f.ang - .7, f.ang + .7); c.stroke(); } }
      else if (f.k === 'wind' || f.k === 'miss') { c.globalAlpha = (1 - q) * .9; c.strokeStyle = '#ffffff'; c.lineWidth = 2; for (const o of [-6, 0, 6]) { const nx = -Math.sin(f.ang) * o, ny = Math.cos(f.ang) * o * .5; c.beginPath(); c.moveTo(f.x + nx - Math.cos(f.ang) * 10, f.y + ny - Math.sin(f.ang) * 5); c.lineTo(f.x + nx + Math.cos(f.ang) * (14 + q * 10), f.y + ny + Math.sin(f.ang) * (7 + q * 5)); c.stroke(); } }
      else if (f.k === 'teeth') {   // 흰 이빨 섬광: 위아래 톱니가 닫힌다
        const gap = 10 * (1 - Math.min(1, q * 3)), s = 1 + q * .3; c.globalAlpha = 1 - q; c.fillStyle = '#ffffff'; c.strokeStyle = '#2a1f25'; c.lineWidth = 1.5;
        for (const dir of [-1, 1]) { c.beginPath(); c.moveTo(f.x - 16 * s, f.y + dir * gap); for (let i = 0; i < 4; i++) { c.lineTo(f.x + (-12 + i * 8) * s, f.y + dir * (gap - 9 * s)); c.lineTo(f.x + (-8 + i * 8) * s, f.y + dir * gap); } c.lineTo(f.x + 16 * s, f.y + dir * gap); c.closePath(); c.fill(); c.stroke(); }
        c.globalAlpha = (1 - q) * .6; c.beginPath(); c.arc(f.x, f.y, 10 + q * 22, 0, TAU); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke();
      }
    }
    c.restore();
  }

  // ---------- 진영: 일반 지영 (플레이어 편) ----------
  const isProp = d => !!d.prop;
  const normalCtx = cast => ({
    targets: () => targs.filter(d => !d.dead && d.hp > 0 && !isProp(d)),
    // 적대 진영의 생존·타격 가능한 현곤 본체만 (아군 현곤·이름만 같은 유저·현곤 소환수 제외)
    priority: d => (d.hero === 'hyeongon' || d.actor === 'hyeongon') && !d.owner && !d.summon && !d.dead && d.hp > 0,
    radius: d => d.r || 18,
    valid: (x, y, r) => valid14(x, y, r),
    clear: (a, q) => { const n = Math.max(1, Math.ceil(Math.hypot(q.x - a.x, q.y - a.y) / 12)); for (let i = 1; i < n; i++) if (!valid14(a.x + (q.x - a.x) * i / n, a.y + (q.y - a.y) * i / n, 3)) return false; return true; },
    owner: () => p, canAttack: () => true,
    strike(d, b) {
      const dmg = CFG.normal.dmg;
      const a = { ...cast, dx: Math.cos(b.ang), dy: Math.sin(b.ang), x: b.x, y: b.y, berry: b.id };
      const before = d.hp, ok = skillHit(d, dmg, a, { slow: CFG.normal.slowDur, slowFactor: 1 - CFG.normal.slow });
      if (!ok) return false; b.dealt += Math.max(0, before - d.hp);
      if (!immune19(d)) skillFx.push({ type: 'text', x: d.x, y: d.y - 80, t: .8, life: .8, color: '#bfe3ff', text: '이동속도 -' + Math.round(CFG.normal.slow * 100) + '%' });
      return true;
    },
  });
  // 지영 공격력 = 맨손 평타 한 대 평균 (QA 기준값. 스킬 피해 배율·장비·치명타는 skillHit 쪽에서 붙는다)
  function attackOf(actor) { try { const q = basicProfile('fist', actor); return q.damage.reduce((s, v) => s + v, 0) / q.damage.length; } catch (e) { return 100; } }

  // ---------- 일반 지영 E 교체 ----------
  const N = CFG.normal;
  let prep = null;   // 시전 중 (생성 전)
  function playerBerry() { return list.find(b => b.side === 'player' && alive(b)); }
  if (typeof baseSkills !== 'undefined' && baseSkills.jiyoung) {
    baseSkills.jiyoung[1] = S(N.name, N.cd, N.prep, 'cast', C.violet, a => {
      const keep = prep?.spot; prep = null;
      const at = keep && normalCtx(a).valid(keep.x, keep.y, 14) ? keep : spot(normalCtx(a), p, Math.atan2(a.dy, a.dx));
      if (!at) { cooldowns[a.i] = 0; skillFx.push({ type: 'text', x: p.x, y: p.y - 100, t: .9, life: .9, color: '#ffd0d0', text: '베리가 나올 자리가 없어요' }); skillHUD(); return; }   // 실패하면 쿨타임 소비 없음
      spawn('player', normalCtx(a), at.x, at.y, at.ang);
      cooldowns[a.i] = N.cd;   // 생성 성공 시점부터 유지·쿨타임을 같이 센다
      skillHUD();
    }, { at: 1, speed: 0 });
    if (window.SkillRework?.AIM) SkillRework.AIM[N.name] = ['self', 0];
    if (window.SkillFX?.STYLE) SkillFX.STYLE[N.name] = { pal: 'white', cast: 'heart', hit: 'spark' };
  }
  const castPrev = castSkill;
  castSkill = function (i) {
    const s = activeSkills()[i];
    if (s?.name === N.name && (playerBerry() || prep)) return false;   // 재입력·같은 시전자 중복 소환 막기
    const ok = castPrev(i);
    if (ok && cast?.s.name === N.name) { prep = { cast, i, spot: null }; const at = spot(normalCtx(cast), p, Math.atan2(cast.dy, cast.dx)); prep.spot = at; }
    return ok;
  };

  // ---------- 매 프레임 ----------
  const proxies = new Map();   // berry id → allies 대리 (y 정렬용 ghost)
  function syncProxies() {
    for (const b of list) {
      let m = proxies.get(b.id);
      if (!m) { m = { id: ++allySerial, name: '베리', role: 'berry', t: 1e9, damage: 0, interval: 1, next: 99, color: '#fff', x: b.x, y: b.y, hp: 1, o: { ghost: true, berry: b }, a: null, dir: 0, run: 0, shots: 0, age: 0, attackT: 0, moving: false, pending: null }; proxies.set(b.id, m); }
      m.x = b.x; m.y = b.y; m.t = b.gone ? 0 : 1e9;
      if (!b.gone && !allies.includes(m)) allies.push(m);
    }
    for (const [id, m] of proxies) { const b = list.find(v => v.id === id); if (!b || (b.gone && !b.fx.length)) { m.t = 0; const k = allies.indexOf(m); if (k >= 0) allies.splice(k, 1); proxies.delete(id); } }
    for (let i = list.length - 1; i >= 0; i--) if (list[i].gone && !list[i].fx.length) list.splice(i, 1);
  }
  // 시전자 사망·전투 종료·맵 전환은 즉시 제거
  function playerSideGone() { return (typeof enemyFailed !== 'undefined' && enemyFailed) || playerHP <= 0 || (typeof ended14 !== 'undefined' && ended14) || (typeof travel17 !== 'undefined' && !!travel17) || (window.RaidCore?.R?.ended); }
  function clearSide(side) { for (const b of list) if (b.side === side) { b.gone = true; b.fx.length = 0; } if (side === 'player') prep = null; }
  const tickPrev = skillTick;
  skillTick = function (dt) {
    tickPrev(dt); if (!(dt > 0)) return;
    if (QAActor.active === 'jiyoung' || window.RaidCore?.R?.key === 'jiyoung') load();
    // 준비 중 시전이 끊기면(기절 등) 생성 실패로 보고 쿨타임을 돌려준다
    if (prep && cast !== prep.cast) { if (!playerBerry()) cooldowns[prep.i] = 0; prep = null; skillHUD(); }
    if (playerSideGone()) clearSide('player');
    for (const b of list) if (b.side === 'player') tick(b, dt);
    if (!window.RaidCore?.R || window.RaidCore.R.ended) clearSide('boss');
    syncProxies();
  };
  // 쓰러짐·전투 종료로 step 이 skillTick 을 부르지 않을 때도 바로 지운다
  const stepPrev = step;
  step = function (dt) { const r = stepPrev(dt); if (playerSideGone()) clearSide('player'); if (!window.RaidCore?.R || window.RaidCore.R.ended) clearSide('boss'); syncProxies(); return r; };
  const resetPrev = skillReset; skillReset = function () { clearSide('player'); return resetPrev(); };
  const retryPrev = resetEnemy; resetEnemy = function (...a) { clearSide('player'); clearSide('boss'); return retryPrev(...a); };   // 입장·재도전
  if (typeof transition14 === 'function') { const trPrev = transition14; transition14 = function (...a) { clearSide('player'); clearSide('boss'); return trPrev(...a); }; }
  const moveSpeedPrev = skillMoveSpeed; skillMoveSpeed = function () { return moveSpeedPrev() * bv('berrySlow', 1); };   // 보스 베리 감속 (재적중은 시간만 갱신)
  const groundPrev = skillDrawGround;
  skillDrawGround = function () {
    groundPrev();
    if (prep && cast === prep.cast && prep.spot) drawSummonMark(prep.spot.x, prep.spot.y, cl(cast.t / cast.s.dur, 0, 1), false, cast.t);
    for (const b of list) drawGround(b);
    const BS = window.BerryBoss?.mark?.(); if (BS) drawSummonMark(BS.x, BS.y, BS.k, true, BS.t);
  };
  const topPrev = skillDrawTop; skillDrawTop = function () { topPrev(); for (const b of list) drawFx(b); };
  const allyPrev = drawAlly15; drawAlly15 = function (m) { if (m.o && m.o.berry) return drawBody(m.o.berry); return allyPrev(m); };

  // ---------- 보스 편 (raid-jiyoung.js 가 씀) ----------
  function bossCtx(R) {
    const RC = window.RaidCore;
    const players = () => (playerHP > 0 ? [p] : []);
    return {
      targets: () => [...players(), ...RC.pets()],
      priority: d => d === p && QAActor.active === 'hyeongon',   // 플레이어가 현곤일 때만. 현곤의 소환수는 우선 아님
      radius: d => d === p ? 16 : 18,
      valid: (x, y, r) => RC.valid(x, y, r),
      clear: (a, q) => RC.pathClear(a, q, 3),
      owner: () => R.boss,
      canAttack: () => !!R.berryCanAttack?.(),
      strike(d, b) {
        const dmg = b.P[R.boss.jy?.rage ? 'dmgRage' : 'dmg'];
        if (d === p) {
          if (!RC.hurt(dmg)) return false;   // 회피·무적이면 피해·감속 모두 무효
          buff('berrySlow', b.P.slowDur, 1 - b.P.slow); RC.text(p.x, p.y - 110, '이동속도 -' + Math.round(b.P.slow * 100) + '%', '#a8ddff');
          b.dealt += dmg; R.berryDealt = (R.berryDealt || 0) + dmg; return true;   // 지영 본체 피해 기록과 따로
        }
        RC.hurtPets(dmg * b.P.petMul, q => q === d); return true;
      },
    };
  }
  window.Berry = {
    CFG, load, spawn, tick, hit, remove, cancelAttack, spot, list, alive, bossCtx, drawSummonMark, L,
    busy: b => !!b && !b.gone && (b.state === 'warn' || b.state === 'dash' || (b.state === 'bite' && !b.biteDone)),
    player: playerBerry, clear: clearSide,
  };
  window.BerryQA = {
    state: () => list.filter(b => !b.gone).map(b => ({ id: b.id, side: b.side, state: b.state, anim: b.anim, x: Math.round(b.x), y: Math.round(b.y), life: +b.life.toFixed(2), target: b.target ? (b.target === p ? 'player' : b.target.kind || b.target.name) : null, bites: b.biteN, hits: b.hits, dealt: Math.round(b.dealt), tries: b.tries })),
    hit: side => { const b = list.find(v => !v.gone && (!side || v.side === side)); return b ? hit(b) : false; },
    loaded: () => !!MAN && Object.keys(IMG).length,
    attack: () => attackOf('jiyoung'),
  };
})();
