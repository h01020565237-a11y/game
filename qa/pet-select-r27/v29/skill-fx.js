// 스킬 이펙트 (v29, 2026-12-13). 라이브 D:\game 의 캐릭터별 이펙트(DFX·HFX·FFX·SUFX·XFX) 화풍을 옮겨
// v29 스킬 구성에 맞추고 카툰풍(굵은 잉크 외곽선 + 평면 색 + 흰 하이라이트)으로 다듬었다.
// 그림만 담당한다. 판정·수치·타이밍은 index.html 의 스킬 코드 그대로이며, 게임 난수 rand() 는 쓰지 않는다.
// 구조: 스킬 함수(ring/area/shot/...)를 감싸 "어느 캐릭터의 어느 스킬"인지 표시만 붙이고,
// skillDrawGround / skillDrawTop 을 바꿔 표시가 붙은 것은 여기서 그린다. 표시가 없으면 원래 그림 그대로.
(() => {
  'use strict';
  if (typeof skillDrawTop !== 'function' || typeof baseSkills !== 'object') { console.error('[스킬 이펙트] 스킬 코드가 없어 건너뜀'); return; }
  const TAU = Math.PI * 2, R = (a, b) => a + Math.random() * (b - a);
  const MAX_PARTS = 380;   // 폰 부담 상한

  // ---------- 색 ----------
  const PAL = {
    sky: { ink: '#0d2240', base: '#3fb6ff', hi: '#a6e8ff', core: '#ffffff' },
    gold: { ink: '#4a2a00', base: '#ffb52e', hi: '#ffe27a', core: '#fffbe0' },
    electric: { ink: '#3a2c00', base: '#ffd21f', hi: '#fff27f', core: '#ffffff' },
    fire: { ink: '#3d0c00', base: '#ff5a1f', hi: '#ffb347', core: '#fff3c0' },
    water: { ink: '#06264a', base: '#2f8cff', hi: '#8fd3ff', core: '#eefaff' },
    leaf: { ink: '#11330c', base: '#4fc23a', hi: '#a8f07a', core: '#f2ffe0' },
    mint: { ink: '#0b3a2a', base: '#36d69a', hi: '#a4f5d2', core: '#f0fff8' },
    pink: { ink: '#4a0d2c', base: '#ff4fa3', hi: '#ffaad4', core: '#fff0f8' },
    violet: { ink: '#1f0b3d', base: '#9b4dff', hi: '#d0a6ff', core: '#f6eeff' },
    ink: { ink: '#07060f', base: '#2b2450', hi: '#8a7ad6', core: '#d9d2ff' },
    teal: { ink: '#05302e', base: '#22c2b5', hi: '#8af0e6', core: '#eefffd' },
    white: { ink: '#1b2533', base: '#bcd6ee', hi: '#ffffff', core: '#ffffff' },
    red: { ink: '#3d0808', base: '#e8323a', hi: '#ff8a7a', core: '#fff0e8' },
    dark: { ink: '#0a0414', base: '#5b1f9e', hi: '#b46bff', core: '#f0dcff' },
    moon: { ink: '#1a1640', base: '#8a7dff', hi: '#d6d0ff', core: '#ffffff' },
    orange: { ink: '#3f1a00', base: '#ff8a1f', hi: '#ffc27a', core: '#fff4e0' },
  };
  const ROLE_PAL = { thunder: 'electric', healer: 'pink', element0: 'fire', element1: 'water', element2: 'leaf' };
  const KIND_PAL = { electric: 'electric', fire: 'fire', water: 'water', leaf: 'leaf', bullet: 'gold' };

  // ---------- 스킬별 모양 ----------
  // pal: 색, cast: 시전 중 바닥 문양, area/hit/dash/zone/ring: 각 기본 동작을 무엇으로 그릴지, release: 발동 순간 덧그림
  const STYLE = {
    // 동기 (하늘색·흰 타격광, 피니시 금색)
    '충격권': { pal: 'sky', cast: 'fist', hit: 'star' },
    '돌진권': { pal: 'gold', cast: 'fist', dash: 'speed', hit: 'star' },
    '권폭풍': { pal: 'sky', cast: 'fist', ring: 'swoosh', hit: 'star', finishPal: 'gold' },
    '회전 베기': { pal: 'sky', cast: 'blade', area: 'spin', hit: 'slash' },
    '돌진 베기': { pal: 'sky', cast: 'blade', dash: 'slash', hit: 'slash' },
    '검기 폭풍': { pal: 'sky', cast: 'blade', hit: 'slash', finishPal: 'gold' },
    // 현곤 (속성색 소환)
    '동행 소환': { pal: 'electric', cast: 'summon', area: 'thunder', hit: 'spark' },
    '치유 소환': { pal: 'pink', cast: 'summon', ring: 'heal', release: 'heal' },
    '총동원': { pal: 'electric', cast: 'summon' },
    // 은숙 (금빛·민트)
    '빛의 구체': { pal: 'gold', cast: 'rune', hit: 'twinkle' },
    '치유의 빛': { pal: 'mint', cast: 'rune', ring: 'heal', release: 'healPillar' },
    '수호 영역': { pal: 'gold', cast: 'rune', zone: 'rune', hit: 'twinkle' },
    // 기섭 (분홍 매혹, 보라 위압)
    '매혹탄': { pal: 'pink', cast: 'heart', hit: 'heart' },
    '위압': { pal: 'violet', cast: 'heart', area: 'pressure' },
    '지원 사격': { pal: 'gold', cast: 'heart', hit: 'spark' },
    // 상훈 (먹물)
    '먹물탄': { pal: 'ink', cast: 'ink', area: 'ink', hit: 'splash' },
    '촉수 포박': { pal: 'violet', cast: 'ink', area: 'tentacle', hit: 'splash' },
    '촉수 난무': { pal: 'violet', cast: 'ink', hit: 'splash' },
    // 경수 (청록·보라 그림자)
    '은신': { pal: 'teal', cast: 'smoke', ring: 'smoke' },
    '기습': { pal: 'violet', cast: 'smoke', dash: 'shadow', hit: 'slash' },
    '분신술': { pal: 'violet', cast: 'smoke', hit: 'spark' },
    // 재한 (축구공·금빛)
    '감아차기': { pal: 'white', cast: 'kick', hit: 'star' },
    '태클': { pal: 'gold', cast: 'kick', dash: 'dust', hit: 'star' },
    '필살 슈팅': { pal: 'fire', cast: 'kick', area: 'blast', hit: 'star' },
    // 정용 (꿀색·초록·빨강)
    '돌격': { pal: 'gold', cast: 'power', dash: 'charge', hit: 'star' },
    '재생': { pal: 'leaf', cast: 'power', ring: 'leaf', release: 'regen' },
    '강습': { pal: 'red', cast: 'power', ring: 'crater', hit: 'star' },
    // 경찬 (보라 음파)
    '열창': { pal: 'violet', cast: 'note', zone: 'sound', hit: 'note' },
    '로우킥': { pal: 'gold', cast: 'kick', area: 'kick', hit: 'star' },
    '항복 반격': { pal: 'white', cast: 'note', area: 'counter', hit: 'star' },
    // 타락한 은숙 (어두운 보라)
    '암흑탄': { pal: 'dark', cast: 'dark', hit: 'shard' },
    '암흑 낙인': { pal: 'dark', cast: 'dark', area: 'brand', hit: 'shard' },
    '암흑 폭발': { pal: 'dark', cast: 'dark', area: 'darkBurst', hit: 'shard' },
    // 윤곤 (불·냄비)
    '출혈 태클': { pal: 'red', cast: 'flame', dash: 'blood', hit: 'splash' },
    '화염 장판': { pal: 'fire', cast: 'flame', zone: 'fire', hit: 'burn' },
    '나베 폭발': { pal: 'orange', cast: 'flame', zone: 'nabe', hit: 'burn' },
    // 지영 (달빛)
    '초승달': { pal: 'moon', cast: 'moon', hit: 'twinkle' },
    '숙면': { pal: 'moon', cast: 'moon', area: 'wake', release: 'sleep' },
    '교차 광선': { pal: 'moon', cast: 'moon', hit: 'twinkle' },
    // 대건 (주황·금빛)
    '전투 각성': { pal: 'orange', cast: 'power', ring: 'flare', release: 'awaken' },
    '기도': { pal: 'gold', cast: 'rune', ring: 'halo', release: 'pray' },
    '공중 회전': { pal: 'orange', cast: 'power', area: 'slam', hit: 'star' },
  };
  const styleOf = a => a && a.s && STYLE[a.s.name] ? STYLE[a.s.name] : null;

  // ---------- 그리기 부품 ----------
  const glowCache = new Map();
  function glow(color) {
    if (glowCache.has(color)) return glowCache.get(color);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, color); g.addColorStop(.35, color + 'aa'); g.addColorStop(1, color + '00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    glowCache.set(color, cv); return cv;
  }
  // 색 가장자리 + 흰 심을 한 장에 구워 둔 점 (점 하나를 한 번만 그린다)
  function spr2(base, core, x, y, r, a) {
    const key = base + core; let cv = glowCache.get(key);
    if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 64; const x2 = cv.getContext('2d'), g = x2.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, core); g.addColorStop(.22, core); g.addColorStop(.4, base + 'cc'); g.addColorStop(1, base + '00'); x2.fillStyle = g; x2.fillRect(0, 0, 64, 64); glowCache.set(key, cv); }
    if (a <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, a * .9); c.drawImage(cv, x - r, y - r, r * 2, r * 2);
  }
  function spr(color, x, y, r, a) { if (a <= 0 || r <= 0) return; c.globalAlpha = Math.min(1, a); c.drawImage(glow(color), x - r, y - r, r * 2, r * 2); }
  // 카툰 선: 잉크 외곽 → 색 → 흰 심
  function inked(path, w, P, a = 1, core = true) {
    c.globalAlpha = a; c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = P.ink; c.lineWidth = w + 5; path(); c.stroke();
    c.strokeStyle = P.base; c.lineWidth = w; path(); c.stroke();
    if (core) { c.strokeStyle = P.core; c.lineWidth = Math.max(1, w * .35); path(); c.stroke(); }
  }
  function burstStar(x, y, s, P, rot = 0, a = 1) {   // 만화 타격 별 (라이브 동기 별 모양)
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s * .85); c.globalAlpha = a; c.beginPath();
    for (let i = 0; i < 16; i++) { const an = i * Math.PI / 8, r = i % 2 ? 10 : 22 * (i % 4 === 0 ? 1 : .78); c.lineTo(Math.cos(an) * r, Math.sin(an) * r); }
    c.closePath(); c.lineJoin = 'round'; c.lineWidth = 7; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 3; c.strokeStyle = P.base; c.stroke(); c.restore();
  }
  function heartPath(s) { c.beginPath(); c.moveTo(0, 7 * s); c.bezierCurveTo(-18 * s, -6 * s, -7 * s, -16 * s, 0, -6 * s); c.bezierCurveTo(7 * s, -16 * s, 18 * s, -6 * s, 0, 7 * s); c.closePath(); }
  function noteShape(s) { c.beginPath(); c.ellipse(-3 * s, 6 * s, 5 * s, 4 * s, -.4, 0, TAU); c.moveTo(1.5 * s, 5 * s); c.lineTo(1.5 * s, -12 * s); c.lineTo(9 * s, -8 * s); }
  function plusShape(s) { c.beginPath(); const a = 3 * s, b = 9 * s; c.moveTo(-a, -b); c.lineTo(a, -b); c.lineTo(a, -a); c.lineTo(b, -a); c.lineTo(b, a); c.lineTo(a, a); c.lineTo(a, b); c.lineTo(-a, b); c.lineTo(-a, a); c.lineTo(-b, a); c.lineTo(-b, -a); c.lineTo(-a, -a); c.closePath(); }
  function leafShape(s) { c.beginPath(); c.moveTo(-9 * s, 0); c.quadraticCurveTo(0, -8 * s, 9 * s, 0); c.quadraticCurveTo(0, 8 * s, -9 * s, 0); c.closePath(); }
  function dropShape(s) { c.beginPath(); c.moveTo(0, -9 * s); c.quadraticCurveTo(7 * s, 2 * s, 0, 6 * s); c.quadraticCurveTo(-7 * s, 2 * s, 0, -9 * s); c.closePath(); }
  function shardShape(s) { c.beginPath(); c.moveTo(14 * s, 0); c.lineTo(-4 * s, -7 * s); c.lineTo(-14 * s, 0); c.lineTo(-4 * s, 7 * s); c.closePath(); }
  function zzzShape(s) { c.beginPath(); c.moveTo(-6 * s, -6 * s); c.lineTo(6 * s, -6 * s); c.lineTo(-6 * s, 6 * s); c.lineTo(6 * s, 6 * s); }
  const SHAPES = { heart: heartPath, note: noteShape, plus: plusShape, leaf: leafShape, drop: dropShape, shard: shardShape, zzz: zzzShape };
  function shape(kind, x, y, s, P, rot, a) {
    c.save(); c.translate(x, y); c.rotate(rot); c.globalAlpha = a; SHAPES[kind](s); c.lineJoin = 'round'; c.lineCap = 'round';
    const open = kind === 'note' || kind === 'zzz';
    c.lineWidth = 4.5; c.strokeStyle = P.ink; c.stroke(); if (!open) { c.fillStyle = P.base; c.fill(); } c.lineWidth = open ? 2.4 : 1.6; c.strokeStyle = open ? P.hi : P.core; c.stroke();
    if (kind === 'note') { c.fillStyle = P.hi; c.beginPath(); c.ellipse(-3 * s, 6 * s, 3.5 * s, 2.6 * s, -.4, 0, TAU); c.fill(); }
    c.restore();
  }

  // ---------- 효과 저장소 ----------
  const FX = { parts: [], rings: [], stars: [], swooshes: [], bolts: [], blobs: [], pillars: [], tentacles: [], lobs: [], beams: [], flags: [], ctx: null, time: 0, trail: 1, hitBudget: 6 };
  const P_ = k => PAL[k] || PAL.white;
  function part(o) { if (FX.parts.length < MAX_PARTS) FX.parts.push(Object.assign({ vx: 0, vy: 0, g: 0, drag: 2.5, r: 3, life: .4, rot: R(0, TAU), spin: R(-4, 4) }, o, { max: o.life || .4 })); }
  function groundRing(x, y, r0, r1, dur, pal, o = {}) { FX.rings.push({ x, y, r0, r1, t: 0, dur, pal, ...o }); }
  function star(x, y, s, pal, dur = .22) { FX.stars.push({ x, y, s, pal, t: 0, dur, rot: R(0, TAU) }); }
  function sparks(x, y, n, sp, pal, up = 0) { for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(.45, 1) * sp; part({ kind: 'line', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .75 - up, life: R(.14, .26), pal, drag: 5 }); } }
  function motes(x, y, n, pal, o = {}) { for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(30, o.sp || 140); part({ kind: 'glow', x: x + R(-6, 6), y: y + R(-6, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - (o.up || 30), r: R(2, o.r || 3.6), life: R(.25, o.life || .55), pal, g: o.g || -20 }); } }
  function smoke(x, y, n, pal, o = {}) { for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(10, o.sp || 70); part({ kind: 'smoke', x: x + R(-10, 10), y: y + R(-6, 6), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .5 - (o.up || 10), r: R(7, o.r || 14), life: R(.35, o.life || .7), pal, g: -12, drag: 2 }); } }
  function dust(x, y, n, o = {}) { for (let i = 0; i < n; i++) { const a = (o.ang ?? R(0, TAU)) + R(-(o.spread ?? 3.2), o.spread ?? 3.2), v = R(30, o.sp || 120); part({ kind: 'dust', x: x + R(-8, 8), y: y + R(-3, 3), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .45 - 8, r: R(6, o.r || 11), life: R(.35, .65), pal: 'white', g: -6, drag: 2.4 }); } }
  function shapes(kind, x, y, n, pal, o = {}) { for (let i = 0; i < n; i++) { const a = o.ang != null ? o.ang + R(-.7, .7) : R(0, TAU), v = R(o.min || 30, o.sp || 110); part({ kind, x: x + R(-8, 8), y: y + R(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v * .7 - (o.up ?? 40), r: R(.7, o.s || 1.1), life: R(.45, o.life || .85), pal, g: o.g ?? 30, drag: 2 }); } }
  function bolt(x0, y0, x1, y1, pal, w = 4, dur = .16) { FX.bolts.push({ x0, y0, x1, y1, pal, w, t: 0, dur, seed: Math.random() * 1000 }); }
  function swoosh(x, y, a0, a1, r, w, pal, dur = .16, ry = .55) { FX.swooshes.push({ x, y, a0, a1, r, w, pal, t: 0, dur, ry }); }

  // ---------- 맞았을 때 ----------
  function hitFx(st, d, a, heavy) {
    const x = d.x, y = d.y - 42, pal = st.pal, dx = a?.dx || 0, dy = a?.dy || 0, ang = Math.atan2(dy, dx), k = heavy ? 1.35 : 1;
    switch (st.hit) {
      case 'star': star(x + R(-5, 5), y + R(-5, 5), .8 * k, heavy && st.finishPal ? st.finishPal : pal); sparks(x, y, heavy ? 10 : 5, 300 * k, pal); break;
      case 'slash': swoosh(x, y, ang - 2.1, ang - .9, 26 * k, 5, pal, .14, .45); sparks(x, y, 6, 320 * k, pal); star(x, y, .55 * k, pal, .16); break;
      case 'spark': sparks(x, y, 7, 260, pal); motes(x, y, 4, pal); break;
      case 'twinkle': star(x, y, .6 * k, pal, .2); motes(x, y, 8, pal, { up: 50 }); break;
      case 'heart': shapes('heart', x, y - 10, 3, 'pink', { up: 70, g: -20, life: .9 }); star(x, y, .55, 'pink'); break;
      case 'splash': for (let i = 0; i < 6; i++) { const an = R(0, TAU), v = R(60, 180); part({ kind: 'drop', x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .6 - 90, r: R(.5, .8), life: R(.35, .55), pal, g: 420, drag: 1 }); } blob(x, d.y - 2, 16, pal, .5); break;
      case 'shard': sparks(x, y, 6, 240, pal); smoke(x, y, 3, pal, { r: 10, life: .5 }); star(x, y, .55 * k, pal, .18); break;
      case 'burn': for (let i = 0; i < 4; i++) part({ kind: 'flame', x: x + R(-10, 10), y: y + R(0, 20), vx: R(-15, 15), vy: R(-80, -40), r: R(5, 8), life: R(.3, .5), pal: 'fire', g: -40 }); break;
      case 'note': shapes('note', x, y - 8, 2, pal, { up: 60, g: -10 }); break;
      default: sparks(x, y, 5, 260, pal);
    }
  }
  function blob(x, y, r, pal, dur = .9) { FX.blobs.push({ x, y, r, pal, t: 0, dur, seed: Math.random() * 100 }); }

  // ---------- 범위 공격 ----------
  function areaFx(st, a, x, y, r) {
    const pal = st.pal, P = P_(pal);
    switch (st.area) {
      case 'spin': { const a0 = Math.atan2(a.dy, a.dx); swoosh(p.x, p.y - 26, a0, a0 + TAU * .95, r * .8, 13, pal, .34, .5); swoosh(p.x, p.y - 26, a0 + .6, a0 + .6 + TAU * .7, r * .55, 6, pal, .3, .5); } groundRing(x, y, r * .3, r, .35, pal); sparks(p.x, p.y - 30, 18, 520, pal); break;
      case 'thunder': for (let i = 0; i < 7; i++) { const an = i / 7 * TAU + R(-.2, .2), rr = r * R(.6, 1); bolt(x, y - 120, x + Math.cos(an) * rr, y + Math.sin(an) * rr * .9 - 10, pal, 4, .22); } groundRing(x, y, 10, r, .4, pal); motes(x, y - 30, 16, pal, { sp: 220 }); break;
      case 'pressure': groundRing(x, y, 20, r, .55, pal, { jag: true }); groundRing(x, y, 10, r * .7, .45, pal, { jag: true }); for (let i = 0; i < 18; i++) { const an = i / 18 * TAU; part({ kind: 'line', x: x + Math.cos(an) * 30, y: y - 30 + Math.sin(an) * 20, vx: Math.cos(an) * 420, vy: Math.sin(an) * 300, life: .25, pal, drag: 3 }); } smoke(x, y - 10, 10, 'dark', { sp: 140, r: 16 }); break;
      case 'ink': blob(x, y, r * .85, 'ink', 1.4); for (let i = 0; i < 14; i++) { const an = R(0, TAU), v = R(80, 240); part({ kind: 'drop', x, y: y - 20, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .5 - 140, r: R(.6, 1.1), life: R(.4, .7), pal: 'ink', g: 520, drag: .6 }); } groundRing(x, y, r * .4, r, .3, 'violet'); break;
      case 'tentacle': blob(x, y, r * .7, 'ink', 1.3); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + R(-.3, .3), rr = r * R(.2, .75); FX.tentacles.push({ x: x + Math.cos(an) * rr, y: y + Math.sin(an) * rr * .8, h: R(55, 85), lean: R(-1, 1), t: 0, dur: 1.2, pal, delay: i * .04 }); } break;
      case 'blast': explosion(x, y, r, 'fire', 'gold'); break;
      case 'kick': { const ang = Math.atan2(a.dy, a.dx); swoosh(p.x, p.y - 12, ang - 1.4, ang + .6, 46, 10, pal, .2, .5); groundRing(x, y, 6, r, .3, pal); dust(x, y, 10, { ang, spread: 1.2, sp: 160 }); star(x, y - 20, 1, pal); break; }
      case 'counter': explosion(x, y, r, 'white', 'gold'); for (let i = 0; i < 24; i++) { const an = i / 24 * TAU; part({ kind: 'line', x: x + Math.cos(an) * 26, y: y - 30 + Math.sin(an) * 18, vx: Math.cos(an) * 680, vy: Math.sin(an) * 480, life: .3, pal: 'gold', drag: 2 }); } break;
      case 'brand': FX.flags.push({ type: 'brand', x, y, r, t: 0, dur: .9, pal }); FX.pillars.push({ x, y, w: r * .5, h: 140, t: 0, dur: .45, pal }); smoke(x, y - 10, 12, 'dark', { sp: 120, r: 16 }); sparks(x, y - 30, 14, 320, 'violet'); break;
      case 'darkBurst': FX.pillars.push({ x, y, w: r * .9, h: 260, t: 0, dur: .6, pal }); explosion(x, y, r, 'dark', 'violet'); FX.flags.push({ type: 'brand', x, y, r: r * 1.1, t: 0, dur: 1.1, pal }); break;
      case 'wake': explosion(x, y, r * .9, 'moon', 'white'); shapes('zzz', x, y - 50, 4, 'moon', { up: 80, g: -10, s: 1.4 }); break;
      case 'slam': explosion(x, y, r, 'orange', 'gold'); crater(x, y, r); break;
      default: groundRing(x, y, r * .3, r, .4, pal); sparks(x, y - 20, 12, 360, pal);
    }
  }
  function explosion(x, y, r, pal, pal2) {
    groundRing(x, y, r * .2, r, .45, pal); groundRing(x, y, r * .1, r * .7, .35, pal2);
    FX.stars.push({ x, y: y - 26, s: Math.min(1.5, r / 80), pal: pal2, t: 0, dur: .26, rot: R(0, TAU) });
    smoke(x, y - 16, 14, pal === 'white' ? 'white' : pal, { sp: r * 1.4, r: 18, life: .8 }); sparks(x, y - 26, 22, r * 6, pal2); motes(x, y - 26, 14, pal2, { sp: r * 2.2 });
  }
  function crater(x, y, r) {
    for (let i = 0; i < 10; i++) { const an = R(0, TAU), v = R(90, 230); part({ kind: 'rock', x: x + Math.cos(an) * 12, y: y - 6, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .5 - R(150, 260), r: R(3, 6), life: R(.5, .8), pal: 'white', g: 700, drag: .4 }); }
    FX.flags.push({ type: 'crack', x, y, r: r * .45, t: 0, dur: 1.2, seed: Math.random() * 100 }); dust(x, y, 16, { sp: r * 1.6, r: 14 });
  }

  // ---------- 원(ring) 표시가 붙은 것: 회복·강화 같은 짧은 연출 ----------
  function ringFx(st, x, y, r, inZone) {
    const pal = st.pal;
    if (inZone) return zonePulse(st, x, y, r);
    switch (st.ring) {
      case 'swoosh': { const fin = FX.ctx?.finish; const an = Math.atan2(aimY, aimX) + R(-1.2, 1.2), side = Math.random() < .5 ? 1 : -1;
        swoosh(p.x, p.y - 22, an - side * 1, an + side * .35, R(40, 62), fin ? 14 : 7, fin ? st.finishPal : pal, .14); star(p.x + Math.cos(an) * 56, p.y - 22 + Math.sin(an) * 34, fin ? 1.5 : .55, fin ? st.finishPal : pal, .16);
        if (fin) { groundRing(p.x, p.y, 20, r, .5, st.finishPal); sparks(p.x, p.y - 24, 26, 560, st.finishPal); } break; }
      case 'heal': groundRing(x, y, r * .3, r, .7, pal); shapes('plus', x, y - 30, 8, pal, { up: 90, g: -30, sp: 80, life: 1 }); motes(x, y - 20, 14, pal, { up: 60 }); break;
      case 'smoke': for (let i = 0; i < 12; i++) { const an = i / 12 * TAU; part({ kind: 'smoke', x: x + Math.cos(an) * 18, y: y - 4 + Math.sin(an) * 8, vx: Math.cos(an) * 90, vy: Math.sin(an) * 35 - 20, r: R(8, 12), life: R(.4, .7), pal: 'white', g: -10, drag: 2.5 }); } motes(x, y - 30, 10, 'teal', { sp: 120 }); break;
      case 'leaf': shapes('leaf', x, y - 30, 8, 'leaf', { up: 50, g: 30, sp: 120 }); shapes('plus', x, y - 40, 4, 'leaf', { up: 80, g: -30 }); groundRing(x, y, 10, r, .5, 'leaf'); break;
      case 'crater': explosion(x, y, r, 'red', 'orange'); crater(x, y, r); break;
      case 'flare': groundRing(x, y, 10, r * 1.6, .45, pal); for (let i = 0; i < 14; i++) part({ kind: 'flame', x: x + R(-18, 18), y: y + R(-4, 4), vx: R(-30, 30), vy: R(-200, -110), r: R(6, 10), life: R(.35, .6), pal: 'orange', g: -60 }); sparks(x, y - 40, 14, 360, 'gold', 60); break;
      case 'halo': groundRing(x, y, r * .3, r, .7, pal); FX.pillars.push({ x, y, w: 44, h: 180, t: 0, dur: .7, pal }); break;
      default: groundRing(x, y, r * .3, r, .45, pal);
    }
  }
  function zonePulse(st, x, y, r) {
    const pal = st.pal;
    if (st.zone === 'none') return;   // skill-rework.js 가 직접 그리는 장판
    if (st.zone === 'sound') { groundRing(x, y, r * .35, r, .45, pal, { wave: true }); shapes('note', x + R(-r * .5, r * .5), y - R(30, 60), 2, pal, { up: 70, g: -15 }); }
    else if (st.zone === 'fire' || st.zone === 'nabe') { for (let i = 0; i < 6; i++) { const an = R(0, TAU), rr = R(0, r * .85); part({ kind: 'flame', x: x + Math.cos(an) * rr, y: y + Math.sin(an) * rr, vx: R(-10, 10), vy: R(-110, -60), r: R(6, 10), life: R(.35, .6), pal: 'fire', g: -40 }); } }
    else if (st.zone === 'rune') { motes(x + R(-r * .6, r * .6), y - 10, 6, pal, { up: 70, sp: 40 }); }
    else groundRing(x, y, r * .5, r, .3, pal);
  }

  // ---------- 발동 순간 덧그림 ----------
  function releaseFx(st, a) {
    const x = p.x, y = p.y;
    switch (st.release) {
      case 'healPillar': FX.pillars.push({ x, y, w: 60, h: 220, t: 0, dur: .8, pal: 'mint' }); break;
      case 'regen': FX.pillars.push({ x, y, w: 40, h: 140, t: 0, dur: .55, pal: 'leaf' }); break;
      case 'awaken': FX.stars.push({ x, y: y - 100, s: .8, pal: 'orange', t: 0, dur: .24, rot: 0 }); break;
      case 'pray': shapes('plus', x, y - 70, 3, 'gold', { up: 40, g: -20, sp: 40 }); break;
      case 'sleep': shapes('zzz', x + 10, y - 70, 3, 'moon', { up: 50, g: -15, sp: 30, life: 1.2 }); break;
    }
  }

  // ---------- 시전 중 바닥 문양 ----------
  function drawCastGlyph(a, st) {
    const P = P_(st.pal), q = Math.min(1, a.t / Math.max(.05, a.s.dur * (a.s.at ?? .44))), r = 26 + 22 * q, x = p.x, y = p.y, rot = FX.time * 2.2;
    c.save(); c.translate(x, y); c.scale(1, .5);
    c.globalAlpha = .28 * q; c.fillStyle = P.base; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.globalAlpha = .9; c.lineWidth = 6; c.strokeStyle = P.ink; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.lineWidth = 3; c.strokeStyle = P.hi; c.beginPath(); c.arc(0, 0, r, rot, rot + TAU * q); c.stroke();
    c.setLineDash([6, 7]); c.lineWidth = 2; c.strokeStyle = P.base; c.beginPath(); c.arc(0, 0, r * .72, -rot, -rot + TAU); c.stroke(); c.setLineDash([]);
    c.restore();
    if (Math.random() < .5) { const an = R(0, TAU); part({ kind: 'glow', x: x + Math.cos(an) * r, y: y + Math.sin(an) * r * .5, vx: -Math.cos(an) * 40, vy: -Math.sin(an) * 20 - 40, r: R(2, 3), life: .35, pal: st.pal, g: -30 }); }
  }

  // ---------- 투사체 ----------
  function shotPal(b) { const st = styleOf(b.a); if (KIND_PAL[b.o.kind]) return KIND_PAL[b.o.kind]; if (b.o.heavy && st?.finishPal) return st.finishPal; return st ? st.pal : 'white'; }
  function shotTrail(b, dt) {
    const k = b.o.kind, pal = shotPal(b), x = b.x, y = b.y - 35;
    const rate = (n) => Math.random() < n * dt * FX.trail;
    if (k === 'wave') { if (rate(40)) dust(b.x, b.y, 1, { sp: 40, r: 9 }); if (rate(60)) part({ kind: 'line', x: x - b.dy * R(-22, 22), y: y + b.dx * R(-14, 14), vx: -b.dx * 300, vy: -b.dy * 300, life: .12, pal, drag: 0 }); }
    else if (k === 'crescent') { if (rate(45)) part({ kind: 'glow', x: x + R(-8, 8), y: y + R(-8, 8), vx: -b.dx * 60, vy: -b.dy * 60 - 10, r: R(2, 3.4), life: R(.2, .4), pal, g: -10 }); if (pal === 'moon' && rate(10)) FX.stars.push({ x: x + R(-12, 12), y: y + R(-12, 12), s: .25, pal: 'moon', t: 0, dur: .3, rot: R(0, TAU) }); }
    else if (k === 'ball') { if (b.o.heavy) { if (rate(70)) part({ kind: 'flame', x: x + R(-5, 5), y: y + R(-5, 5), vx: -b.dx * 90 + R(-20, 20), vy: -b.dy * 90 - 30, r: R(6, 10), life: R(.25, .45), pal: 'fire', g: -50 }); } else if (rate(40)) part({ kind: 'line', x: x - b.dy * R(-8, 8), y: y + b.dx * R(-8, 8), vx: -b.dx * 240, vy: -b.dy * 240, life: .12, pal: 'white', drag: 0 }); }
    else if (k === 'orb') { if (rate(50)) part({ kind: 'glow', x: x + R(-6, 6), y: y + R(-6, 6), vx: R(-20, 20), vy: R(-30, 0), r: R(2, 3.5), life: R(.3, .5), pal, g: -20 }); }
    else if (k === 'heart') { if (rate(14)) part({ kind: 'heart', x, y, vx: R(-20, 20), vy: R(-40, -10), r: R(.35, .5), life: .5, pal: 'pink', g: -10 }); if (rate(30)) part({ kind: 'glow', x, y, vx: 0, vy: -10, r: 2.5, life: .3, pal: 'pink' }); }
    else if (k === 'shard') { if (rate(45)) part({ kind: 'smoke', x, y, vx: -b.dx * 30, vy: -b.dy * 30 - 10, r: R(5, 8), life: R(.3, .5), pal: 'dark', g: -10, drag: 2 }); }
    else if (k === 'electric') { if (rate(30)) part({ kind: 'line', x, y, vx: R(-160, 160), vy: R(-160, 160), life: .1, pal: 'electric', drag: 0 }); }
    else if (k === 'fire') { if (rate(60)) part({ kind: 'flame', x, y, vx: -b.dx * 60, vy: -b.dy * 60 - 30, r: R(4, 7), life: R(.2, .35), pal: 'fire', g: -40 }); }
    else if (k === 'water') { if (rate(40)) part({ kind: 'drop', x, y, vx: -b.dx * 60 + R(-30, 30), vy: -b.dy * 60 - 40, r: R(.4, .6), life: .35, pal: 'water', g: 300, drag: 1 }); }
    else if (k === 'shuriken') { if (rate(50)) part({ kind: 'line', x: x - b.dy * R(-5, 5), y: y + b.dx * R(-5, 5), vx: -b.dx * 260, vy: -b.dy * 260, life: .1, pal: 'white', drag: 0 }); }
    else if (k === 'leaf') { if (rate(18)) part({ kind: 'leaf', x, y, vx: R(-40, 40), vy: R(-40, 10), r: R(.5, .7), life: .5, pal: 'leaf', g: 40 }); }
  }
  function drawShot(b) {
    const k = b.o.kind, pal = shotPal(b), P = P_(pal), ang = Math.atan2(b.dy, b.dx), t = FX.time;
    c.save(); c.translate(b.x, b.y - 35);
    if (k === 'wave' || k === 'crescent') {
      const big = b.o.heavy ? 1.3 : 1, moon = pal === 'moon', w = (moon ? 21 : 19) * big; c.rotate(ang);
      c.globalCompositeOperation = 'lighter'; spr(P.base, -4, 0, w * 1.9, .55); c.globalCompositeOperation = 'source-over';
      for (let i = 2; i >= 0; i--) { const x0 = -i * 12 - 8, rr = w * (1 - i * .2); inked(() => { c.beginPath(); c.arc(x0, 0, rr, -1.1, 1.1); }, (moon ? 7 : 6) - i * 1.4, P, 1 - i * .28, i === 0); }
      if (moon) { c.globalAlpha = 1; c.fillStyle = P.core; c.beginPath(); c.arc(w * .55 - 8, 0, 3, 0, TAU); c.fill(); }
    } else if (k === 'ball') {
      c.rotate(t * 14); const r = b.o.heavy ? 12 : 10;
      if (b.o.heavy) { c.globalCompositeOperation = 'lighter'; spr('#ff7a1f', 0, 0, r * 3.2, .8); spr('#ffe27a', 0, 0, r * 1.8, .7); c.globalCompositeOperation = 'source-over'; }
      c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = '#141b24'; c.fillStyle = '#f7f7ef'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#20262e'; c.beginPath(); for (let i = 0; i < 5; i++) { const an = i / 5 * TAU; c.lineTo(Math.cos(an) * r * .38, Math.sin(an) * r * .38); } c.fill();
      for (let i = 0; i < 5; i++) { const an = i / 5 * TAU + .63; c.beginPath(); c.arc(Math.cos(an) * r * .86, Math.sin(an) * r * .86, r * .2, 0, TAU); c.fill(); }
    } else if (k === 'orb') {
      const pu = 1 + .12 * Math.sin(t * 18); c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 30 * pu, .7); spr(P.hi, 0, 0, 16, .9); c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = P.ink; c.fillStyle = P.hi; c.beginPath(); c.arc(0, 0, 9 * pu, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-3, -3, 3.4, 0, TAU); c.fill();
      c.rotate(t * 3); c.strokeStyle = P.hi; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 16, 6, 0, 0, TAU); c.stroke();
    } else if (k === 'heart') {
      const s = 1 + .1 * Math.sin(t * 20); c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 24, .5); c.globalCompositeOperation = 'source-over'; c.rotate(Math.sin(t * 8) * .2);
      heartPath(1.05 * s); c.lineJoin = 'round'; c.globalAlpha = 1; c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-6, -5, 3, 2, -.6, 0, TAU); c.fill();
    } else if (k === 'shard') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 22, .5); c.globalCompositeOperation = 'source-over';
      shardShape(1.1); c.globalAlpha = 1; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill(); c.strokeStyle = P.hi; c.lineWidth = 1.6; c.beginPath(); c.moveTo(12, 0); c.lineTo(-10, 0); c.stroke();
    } else if (k === 'electric') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 22, .6); c.globalCompositeOperation = 'source-over';
      inked(() => { c.beginPath(); c.moveTo(-16, 4); c.lineTo(-5, -7); c.lineTo(0, 4); c.lineTo(15, -5); }, 4, P);
    } else if (k === 'fire') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; spr('#ff6a1f', 0, 0, 22, .7); c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1; c.beginPath(); c.moveTo(-17, -3); c.quadraticCurveTo(-4, -14, 11, 0); c.quadraticCurveTo(-2, 12, -17, -3); c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill(); c.fillStyle = P.hi; c.beginPath(); c.arc(4, 0, 5, 0, TAU); c.fill(); c.fillStyle = P.core; c.beginPath(); c.arc(6, 0, 2.5, 0, TAU); c.fill();
    } else if (k === 'water') {
      c.rotate(ang); c.globalAlpha = 1; c.beginPath(); c.ellipse(0, 0, 14, 7, 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill(); c.fillStyle = P.core; c.fillRect(1, -3, 8, 2.5);
    } else if (k === 'leaf') {
      c.rotate(ang + t * 10); leafShape(1.3); c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill(); c.strokeStyle = P.hi; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-9, 0); c.lineTo(9, 0); c.stroke();
    } else if (k === 'shuriken') {   // 숨긴 표창: 강철 네 날 + 보라 잔광
      c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 20, .45); c.globalCompositeOperation = 'source-over'; c.rotate(t * 26); c.scale(1, .7);
      c.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, r = i % 2 ? 3.4 : 13; c.lineTo(Math.cos(an) * r, Math.sin(an) * r); } c.closePath();
      c.globalAlpha = 1; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#141a22'; c.stroke(); c.fillStyle = '#b9c6d4'; c.fill(); c.fillStyle = '#eef4fa'; c.beginPath(); c.moveTo(0, 0); c.lineTo(13, 0); c.lineTo(3.4 * .7, -3.4 * .7); c.closePath(); c.fill();
      c.fillStyle = '#141a22'; c.beginPath(); c.arc(0, 0, 2.6, 0, TAU); c.fill();
    } else if (k === 'bullet') {
      c.rotate(ang); c.globalCompositeOperation = 'lighter'; c.globalAlpha = .9; const g = c.createLinearGradient(-34, 0, 6, 0); g.addColorStop(0, 'rgba(255,200,80,0)'); g.addColorStop(1, 'rgba(255,240,170,1)'); c.fillStyle = g; c.fillRect(-34, -2, 40, 4); c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff'; c.fillRect(2, -1.5, 6, 3);
    } else { c.globalAlpha = 1; c.fillStyle = P.base; c.beginPath(); c.arc(0, 0, 7, 0, TAU); c.fill(); }
    c.restore();
  }
  function shotEnd(b) {
    const pal = shotPal(b), x = b.x, y = b.y - 35, k = b.o.kind;
    if (k === 'wave') { groundRing(b.x, b.y, 10, 44, .3, pal); motes(x, y, 10, pal); dust(b.x, b.y, 5); }
    else if (k === 'orb') { groundRing(b.x, b.y, 8, 50, .4, pal); motes(x, y, 14, pal, { up: 50 }); }
    else if (k === 'heart' && !b.n) shapes('heart', x, y, 2, 'pink', { up: 40, g: -10 });
    else if (k === 'shuriken') { sparks(x, y, 4, 220, 'white'); }
    else if (k === 'shard' || k === 'crescent' || k === 'fire' || k === 'water' || k === 'leaf' || k === 'electric') motes(x, y, 6, pal);
  }

  // ---------- 계속 그리는 것: 장판·버프 ----------
  function drawZone(z, st) {
    const P = P_(st.pal), t = FX.time, life = Math.min(1, z.t / .3), x = z.x, y = z.y, r = z.r;
    c.save(); c.translate(x, y);
    c.save(); c.scale(1, 1); c.globalAlpha = .2 * life; c.fillStyle = P.base; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.restore();
    c.globalAlpha = .85 * life; c.lineWidth = 6; c.strokeStyle = P.ink; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = P.hi; c.stroke();
    if (st.zone === 'rune') {
      c.rotate(t * .8); c.lineWidth = 2; c.strokeStyle = P.hi; c.setLineDash([10, 8]); c.beginPath(); c.arc(0, 0, r * .8, 0, TAU); c.stroke(); c.setLineDash([]);
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU; c.save(); c.translate(Math.cos(an) * r * .8, Math.sin(an) * r * .8); c.rotate(an); c.lineWidth = 4; c.strokeStyle = P.ink; c.beginPath(); c.moveTo(-6, -6); c.lineTo(6, 0); c.lineTo(-6, 6); c.stroke(); c.lineWidth = 2; c.strokeStyle = P.core; c.stroke(); c.restore(); }
      c.rotate(-t * 1.6); c.lineWidth = 2; c.strokeStyle = P.base; c.beginPath(); for (let i = 0; i < 7; i++) { const an = i / 6 * TAU * 2; c.lineTo(Math.cos(an) * r * .45, Math.sin(an) * r * .45); } c.stroke();
    } else if (st.zone === 'sound') {
      for (let i = 0; i < 3; i++) { const k = ((t * .9 + i / 3) % 1); c.globalAlpha = (1 - k) * .8 * life; c.lineWidth = 3; c.strokeStyle = P.hi; c.beginPath(); for (let j = 0; j <= 48; j++) { const an = j / 48 * TAU, rr = r * k + Math.sin(an * 10 + t * 8) * 3; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); } c.stroke(); }
    } else if (st.zone === 'fire' || st.zone === 'nabe') {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, st.zone === 'nabe' ? 'rgba(255,190,90,.55)' : 'rgba(255,140,40,.5)'); g.addColorStop(1, 'rgba(255,60,20,.08)'); c.globalAlpha = life; c.fillStyle = g; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      if (st.zone === 'nabe') for (let i = 0; i < 7; i++) { const an = i * 2.4 + t * .3, rr = r * (.2 + (i % 3) * .25), k = (t * 1.6 + i * .37) % 1; c.globalAlpha = (1 - k) * life; c.lineWidth = 3; c.strokeStyle = P.ink; c.fillStyle = P.hi; c.beginPath(); c.arc(Math.cos(an) * rr, Math.sin(an) * rr, 3 + k * 6, 0, TAU); c.fill(); c.stroke(); }
    }
    c.restore();
    if (st.zone === 'fire' || st.zone === 'nabe') for (let n = 0; n < Math.ceil(r / 50); n++) { if (Math.random() < .7) { const an = R(0, TAU), rr = R(0, r * .9); part({ kind: 'flame', x: x + Math.cos(an) * rr, y: y + Math.sin(an) * rr, vx: R(-8, 8), vy: R(-90, -50), r: R(5, 9), life: R(.3, .55), pal: 'fire', g: -30 }); }
      if (st.zone === 'nabe' && Math.random() < .25) smoke(x + R(-r * .5, r * .5), y - 10, 1, 'white', { up: 40, r: 12 }); }
    if (st.zone === 'sound' && Math.random() < .08) shapes('note', x + R(-r * .6, r * .6), y - R(20, 50), 1, st.pal, { up: 50, g: -10 });
    if (st.zone === 'rune' && Math.random() < .2) { const an = R(0, TAU); part({ kind: 'glow', x: x + Math.cos(an) * r * .8, y: y + Math.sin(an) * r * .8, vx: 0, vy: -60, r: R(2, 3), life: .6, pal: st.pal, g: -20 }); }
  }
  function drawBuffs() {
    const actor = QAActor.active, x = p.x, y = p.y, t = FX.time;
    const aura = (pal, a) => { const P = P_(pal); c.save(); c.translate(x, y); c.scale(1, .45); c.globalCompositeOperation = 'lighter'; spr(P.base, 0, 0, 40 + 4 * Math.sin(t * 8), a); c.restore(); };
    if (buffs.damage) { aura('orange', .5); if (Math.random() < .35) part({ kind: 'flame', x: x + R(-16, 16), y: y - R(0, 20), vx: R(-10, 10), vy: R(-120, -70), r: R(5, 8), life: R(.3, .5), pal: 'orange', g: -40 }); }
    if (buffs.regen) { aura('leaf', .35); if (Math.random() < .12) shapes('plus', x + R(-16, 16), y - R(20, 50), 1, 'leaf', { up: 50, g: -20, sp: 10, s: .7 }); }
    if (buffs.guard || buffs.invuln) {
      const P = P_(buffs.invuln ? 'white' : actor === 'eunsuk' || actor === 'daegeon' ? 'gold' : 'sky'); c.save(); c.globalAlpha = buffs.invuln ? .55 : .3; c.lineWidth = 4; c.strokeStyle = P.ink; c.beginPath(); c.ellipse(x, y - 42, 31, 46, 0, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = P.hi; c.stroke();
      c.globalAlpha = buffs.invuln ? .2 : .08; c.fillStyle = P.hi; c.fill(); c.restore();
      if (buffs.invuln && Math.random() < .2) { const an = R(0, TAU); part({ kind: 'glow', x: x + Math.cos(an) * 30, y: y - 42 + Math.sin(an) * 44, vx: 0, vy: -20, r: 2.5, life: .4, pal: 'white' }); }
    }
    if (buffs.haste && Math.random() < .3) part({ kind: 'line', x: x + R(-14, 14), y: y - R(10, 60), vx: -aimX * 260, vy: -aimY * 160, life: .14, pal: 'leaf', drag: 0 });
    if (buffs.stealth && Math.random() < .2) part({ kind: 'glow', x: x + R(-14, 14), y: y - R(10, 60), vx: 0, vy: -30, r: R(1.5, 2.5), life: .5, pal: 'teal', g: -10 });
    if (buffs.sleep && Math.random() < .05) shapes('zzz', x + 10, y - 70, 1, 'moon', { up: 40, g: -10, sp: 15 });
  }

  // ---------- 감싸기 (표시만 붙인다) ----------
  const orig = { ring, tendril, area, shot, lob, zone, dash, beam, summon, skillHit, schedule, castSkill, skillTick };
  const withCtx = (ctx, fn) => { const prev = FX.ctx; FX.ctx = ctx; try { return fn(); } finally { FX.ctx = prev; } };
  const ctxOf = a => a && a.s ? { a, st: styleOf(a) } : null;
  // 스킬 함수 run/onEnd 를 한 번만 감싼다 (같은 객체를 계속 쓰므로 표시가 남는다)
  function wrapSkill(s) {
    if (!s || s.__fx) return; s.__fx = true;
    const run = s.run, end = s.onEnd;
    s.run = function (a) {
      const ctx = ctxOf(a); if (ctx?.st?.release) releaseFx(ctx.st, a); const n = skillFx.length;
      try { return withCtx(ctx, () => run.call(this, a)); }
      finally { if (ctx?.st) for (let i = n; i < skillFx.length; i++) if (skillFx[i].type === 'spin') skillFx[i].fxHide = true; }   // 회전 베기가 직접 넣는 원호는 여기서 그린다
    };
    if (end) s.onEnd = function (a) { return withCtx(ctxOf(a), () => end.call(this, a)); };
  }
  for (const list of Object.values(baseSkills)) list.forEach(wrapSkill);
  for (const byWeapon of Object.values(weaponSkillOverrides)) for (const list of Object.values(byWeapon)) list.forEach(wrapSkill);

  schedule = function (delay, fn) { const ctx = FX.ctx; return orig.schedule(delay, ctx ? () => withCtx(ctx, fn) : fn); };
  const tagLast = (arr, key, val) => { const o = arr[arr.length - 1]; if (o) o[key] = val; };
  ring = function (x, y, r, color, life) {
    const n = skillFx.length; orig.ring(x, y, r, color, life);
    let ctx = FX.ctx, inZone = false;
    if (!ctx) { const z = zones.find(z => z.x === x && z.y === y && z.r === r && z.color === color); if (z) { ctx = ctxOf(z.a); inZone = true; } }
    if (!ctx?.st || skillFx.length === n) return;
    skillFx[skillFx.length - 1].fxHide = true;
    if (!FX.inArea) ringFx(ctx.st, x, y, r, inZone);
  };
  tendril = function (x, y, color) {
    orig.tendril(x, y, color); const st = FX.ctx?.st; if (!st) return; tagLast(skillFx, 'fxHide', true);
    FX.tentacles.push({ x: x + R(-20, -8), y: y + 4, h: 75, lean: .8, t: 0, dur: .55, pal: st.pal, grab: true }); blob(x, y + 2, 26, 'ink', .7);
  };
  area = function (a, x, y, r, damage, max, o) {
    const st = styleOf(a); if (!st) return orig.area(a, x, y, r, damage, max, o);
    areaFx(st, a, x, y, r); FX.inArea = true;
    try { return withCtx(ctxOf(a), () => orig.area(a, x, y, r, damage, max, o)); } finally { FX.inArea = false; }
  };
  shot = function (a, damage, range, o = {}) {
    const n = skillShots.length; orig.shot(a, damage, range, o); const b = skillShots[n]; if (!b || b.fallenShot) return;
    const st = styleOf(a); if (!st && !KIND_PAL[o.kind]) return; b.fx = true;
    const pal = shotPal(b), x = b.x, y = b.y - 35;
    if (o.kind === 'wave') { dust(b.x, b.y, 8, { ang: Math.atan2(b.dy, b.dx) + Math.PI, spread: 1, sp: 120 }); groundRing(b.x, b.y, 8, 36, .25, pal); }
    else if (o.kind === 'ball') { dust(b.x, b.y, 6, { sp: 90 }); star(x, y, o.heavy ? 1.1 : .6, o.heavy ? 'gold' : 'white', .16); }
    else if (o.kind === 'bullet') { star(x, y, .3, 'gold', .08); smoke(x, y, 1, 'white', { r: 8, life: .3 }); }
    else motes(x, y, Math.max(1, Math.round(5 * FX.trail)), pal, { sp: 90 });
  };
  lob = function (a, q, r, dmg, max, o) {
    const st = styleOf(a); const n = skillFx.length; orig.lob(a, q, r, dmg, max, o); if (!st) return;
    if (skillFx.length > n) skillFx[skillFx.length - 1].fxHide = true;
    FX.lobs.push({ x0: p.x, y0: p.y - 40, x: q.x, y: q.y, r, t: 0, dur: .32, pal: st.pal, ink: st.area === 'ink' });
  };
  zone = function (a, x, y, r, t, interval, damage, o) {
    const n = skillFx.length; orig.zone(a, x, y, r, t, interval, damage, o); const st = styleOf(a); if (!st) return;
    if (skillFx.length > n) skillFx[skillFx.length - 1].fxHide = true;
    zones[zones.length - 1].fx = st;
    if (st.zone === 'nabe') { explosion(x, y, r * .8, 'orange', 'gold'); for (let i = 0; i < 10; i++) { const an = R(0, TAU), v = R(80, 200); part({ kind: 'drop', x, y: y - 20, vx: Math.cos(an) * v, vy: Math.sin(an) * v * .5 - 160, r: R(.6, .9), life: .6, pal: 'orange', g: 500, drag: .5 }); } }
    else if (st.zone === 'fire') { groundRing(x, y, 10, r, .4, 'fire'); for (let i = 0; i < 12; i++) part({ kind: 'flame', x: x + R(-r * .6, r * .6), y: y + R(-r * .5, r * .5), vx: 0, vy: R(-160, -90), r: R(7, 11), life: R(.4, .6), pal: 'fire', g: -50 }); }
    else if (st.zone === 'rune') { groundRing(x, y, r * .3, r, .5, st.pal); FX.pillars.push({ x, y, w: 50, h: 160, t: 0, dur: .5, pal: st.pal }); }
    else if (st.zone === 'sound') { groundRing(x, y, 10, r, .4, st.pal, { wave: true }); shapes('note', x, y - 50, 5, st.pal, { up: 80, g: -10 }); }
  };
  dash = function (a, distance, damage, r, max, o) {
    const n = skillFx.length; orig.dash(a, distance, damage, r, max, o); const st = styleOf(a); if (!st) return;
    if (skillFx.length > n) skillFx[skillFx.length - 1].fxHide = true;
    const ang = Math.atan2(a.dy, a.dx); a.fxDash = st;
    dust(p.x, p.y, st.dash === 'charge' ? 16 : 9, { ang: ang + Math.PI, spread: .9, sp: 160 }); groundRing(p.x, p.y, 8, 40, .25, st.pal);
    if (st.dash === 'shadow') smoke(p.x, p.y - 30, 10, 'violet', { r: 14 });
    if (st.dash === 'slash') swoosh(p.x, p.y - 26, ang - 1.6, ang + .4, 50, 10, st.pal, .2);
  };
  beam = function (a, dmg, range) {
    const n = skillFx.length; orig.beam(a, dmg, range); const st = styleOf(a); if (!st) return;
    for (let i = n; i < skillFx.length; i++) { const f = skillFx[i]; f.fxHide = true; FX.beams.push({ x: f.x, y: f.y, x2: f.x2, y2: f.y2, t: 0, dur: .22, pal: st.pal }); motes(f.x2, f.y2 - 32, 3, st.pal); }
  };
  summon = function (a, name, role, t, damage, interval, color, i, o = {}) {
    const n = allies.length; const r = withCtx(ctxOf(a), () => orig.summon(a, name, role, t, damage, interval, color, i, o));
    const st = styleOf(a); if (!st) return r;
    for (const m of allies.slice(n)) {
      const pal = ROLE_PAL[m.role] || (m.o.clone ? 'violet' : 'gold');
      groundRing(m.x, m.y, 6, 46, .45, pal); motes(m.x, m.y - 30, 14, pal, { sp: 160, up: 60 });
      if (m.o.clone || m.o.ranged) smoke(m.x, m.y - 24, 10, m.o.clone ? 'violet' : 'white', { r: 16, sp: 90 });
      else FX.pillars.push({ x: m.x, y: m.y, w: 36, h: 120, t: 0, dur: .45, pal });
    }
    return r;
  };
  skillHit = function (d, num, a, o = {}) {
    const ok = orig.skillHit(d, num, a, o); const st = styleOf(a);
    if (ok && st && num && FX.hitBudget-- <= 0) { sparks(d.x, d.y - 42, 2, 220, st.pal); return ok; }   // 한 프레임에 맞는 적이 많으면 가벼운 불꽃만
    if (ok && st && num) { const kind = a?.pet16 ? null : st; if (kind) hitFx(st, d, a, !!o.heavy); else sparks(d.x, d.y - 42, 5, 240, KIND_PAL[a?.s?.kind] || 'white'); }
    return ok;
  };
  castSkill = function (i) {
    const ok = orig.castSkill(i);
    if (ok && cast) { const st = styleOf(cast); if (st) { groundRing(p.x, p.y, 6, 34, .25, st.pal); motes(p.x, p.y - 30, 8, st.pal, { sp: 80, up: 40 }); } }
    return ok;
  };
  // 권폭풍 마지막 타격(금색 피니시) 표시: storm 은 schedule 로 ring 을 부르므로 횟수를 센다
  const origStorm = storm;
  storm = function (a, n, dur, r, dmg, max, o) {
    if (!styleOf(a)) return origStorm(a, n, dur, r, dmg, max, o);
    let count = 0; const ctx = ctxOf(a);
    for (let i = 0; i < n; i++) orig.schedule(i * dur / n, () => withCtx({ ...ctx, finish: ++count === n }, () => {
      ring(p.x, p.y, r, a.s.color, .12);
      near(p.x, p.y, r).slice(0, max).forEach((d, j) => skillHit(d, i === n - 1 ? (j ? o.sideFinish : o.finish) : (j ? o.side : dmg), a, { heavy: i === n - 1 }));
    }));
  };

  // ---------- 매 프레임 ----------
  const alive = new Map();
  skillTick = function (dt) {
    orig.skillTick(dt); FX.hitBudget = 6; if (!(dt > 0)) return; FX.time += dt;
    const seen = new Set(); let live = 0; for (const b of skillShots) if (b.fx) live++; FX.trail = Math.min(1, 4 / Math.max(1, live));   // 투사체가 많으면 꼬리를 줄인다
    for (const b of skillShots) { if (!b.fx) continue; seen.add(b); alive.set(b, { x: b.x, y: b.y }); shotTrail(b, dt); }
    for (const [b] of alive) if (!seen.has(b)) { alive.delete(b); shotEnd(b); }
    const a = cast; if (a?.dash && a.fxDash) dashTrail(a, dt);
    for (const q of FX.parts) { q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - q.drag * dt; q.vy = q.vy * (1 - q.drag * dt) + q.g * dt; q.rot += q.spin * dt; }
    FX.parts = FX.parts.filter(q => q.life > 0);
    for (const k of ['rings', 'stars', 'swooshes', 'bolts', 'blobs', 'pillars', 'tentacles', 'lobs', 'beams', 'flags']) FX[k] = FX[k].filter(o => (o.t += dt) < o.dur + (o.delay || 0));
  };
  function dashTrail(a, dt) {
    const st = a.fxDash, ang = Math.atan2(a.dy, a.dx), pal = st.pal;
    if (st.dash === 'shadow') { if (Math.random() < 30 * dt) part({ kind: 'ghost', x: p.x, y: p.y, life: .25, pal: 'violet', dir: p.dir }); smoke(p.x, p.y - 20, Math.random() < .5 ? 1 : 0, 'violet', { r: 10 }); }
    else if (st.dash === 'blood') { if (Math.random() < 25 * dt) part({ kind: 'drop', x: p.x, y: p.y - 30, vx: R(-60, 60), vy: -80, r: .6, life: .4, pal: 'red', g: 420, drag: 1 }); if (Math.random() < 30 * dt) part({ kind: 'ghost', x: p.x, y: p.y, life: .2, pal: 'red', dir: p.dir }); }
    else if (st.dash === 'slide') return;   // 슬라이딩 태클: 잔상 없이 먼지·긁힘만 (skill-rework.js)
    else { if (Math.random() < 30 * dt) part({ kind: 'ghost', x: p.x, y: p.y, life: .2, pal, dir: p.dir }); }
    for (let i = 0; i < 2; i++) part({ kind: 'line', x: p.x - a.dy * R(-24, 24), y: p.y - 32 + a.dx * R(-20, 20), vx: -a.dx * 420, vy: -a.dy * 420, life: .1, pal, drag: 0 });
    if (Math.random() < 20 * dt) dust(p.x, p.y, 1, { ang: ang + Math.PI, spread: .6, sp: 60 });
  }

  // ---------- 그리기 ----------
  const origGround = skillDrawGround, origTop = skillDrawTop;
  skillDrawGround = function () {
    // 원래 함수는 장판·시전·버프를 함께 그리므로, 이펙트가 붙은 장판을 잠시 빼고 부른다.
    const keep = zones, keepCast = cast, keepBuffs = buffs;
    const styledCast = keepCast && styleOf(keepCast) && !keepCast.done;
    zones = keep.filter(z => !z.fx); if (styledCast || (keepCast && styleOf(keepCast))) cast = null;
    buffs = {};
    try { origGround(); } finally { zones = keep; cast = keepCast; buffs = keepBuffs; }
    c.save();
    for (const z of keep) if (z.fx) drawZone(z, z.fx);
    if (styledCast) drawCastGlyph(keepCast, styleOf(keepCast));
    for (const r of FX.rings) drawRing(r);
    for (const b of FX.blobs) drawBlob(b);
    for (const f of FX.flags) if (f.type === 'brand') drawBrand(f); else if (f.type === 'crack') drawCrack(f);
    for (const l of FX.lobs) drawLobMark(l);
    drawBuffs();
    c.restore();
  };
  skillDrawTop = function () {
    // 이펙트가 붙은 투사체·효과는 잠시 빼고 원래 그림을 그린 뒤, 여기서 그린다.
    const keepShots = skillShots, keepFx = skillFx;
    skillShots = keepShots.filter(b => !b.fx); skillFx = keepFx.filter(f => !f.fxHide);
    try { origTop(); } finally { skillShots = keepShots; skillFx = keepFx; }
    c.save();
    for (const p of FX.pillars) drawPillar(p);
    for (const t of FX.tentacles) drawTentacle(t);
    for (const b of FX.beams) drawBeam(b);
    for (const l of FX.lobs) drawLob(l);
    for (const b of keepShots) if (b.fx && b.left > 0) drawShot(b);
    drawParts();
    for (const s of FX.swooshes) drawSwoosh(s);
    for (const b of FX.bolts) drawBolt(b);
    for (const s of FX.stars) { const k = s.t / s.dur, sc = (k < .3 ? .6 + k / .3 * .6 : 1.2 - (k - .3) * .4) * s.s; c.save(); c.globalCompositeOperation = 'lighter'; spr(P_(s.pal).base, s.x, s.y, (26 + 20 * k) * s.s, (1 - k) * .7); c.restore(); burstStar(s.x, s.y, sc, P_(s.pal), s.rot, k < .5 ? 1 : 1 - (k - .5) / .5); }
    c.restore();
  };

  function drawRing(r) {
    const k = r.t / r.dur, rr = r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k)), P = P_(r.pal), a = 1 - k;
    c.save(); c.translate(r.x, r.y); c.beginPath();
    if (r.jag || r.wave) { const n = 40; for (let i = 0; i <= n; i++) { const an = i / n * TAU, j = r.jag ? (i % 2 ? .88 : 1.06) : 1 + Math.sin(an * 9 + FX.time * 10) * .04; c.lineTo(Math.cos(an) * rr * j, Math.sin(an) * rr * j); } }
    else c.arc(0, 0, Math.max(.1, rr), 0, TAU);
    c.globalAlpha = .18 * a; c.fillStyle = P.base; c.fill();
    c.globalAlpha = a; c.lineJoin = 'round'; c.lineWidth = 3 + 6 * a; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.5 + 3.5 * a; c.strokeStyle = P.hi; c.stroke();
    c.restore();
  }
  function drawBlob(b) {
    const k = b.t / b.dur, P = P_(b.pal), grow = Math.min(1, k * 6), a = k < .7 ? 1 : 1 - (k - .7) / .3;
    c.save(); c.translate(b.x, b.y); c.globalAlpha = .85 * a; c.beginPath();
    for (let i = 0; i <= 24; i++) { const an = i / 24 * TAU, w = 1 + .18 * Math.sin(an * 5 + b.seed) + .1 * Math.sin(an * 3 + b.seed * 2); c.lineTo(Math.cos(an) * b.r * w * grow, Math.sin(an) * b.r * w * grow * .8); }
    c.closePath(); c.fillStyle = P.ink; c.fill(); c.lineWidth = 2.5; c.strokeStyle = P.base; c.stroke();
    c.globalAlpha = .5 * a; c.fillStyle = P.hi; c.beginPath(); c.ellipse(-b.r * .3 * grow, -b.r * .25 * grow, b.r * .22 * grow, b.r * .1 * grow, -.3, 0, TAU); c.fill(); c.restore();
  }
  function drawBrand(f) {
    const k = f.t / f.dur, P = P_(f.pal), a = k < .2 ? k / .2 : 1 - (k - .2) / .8, rot = FX.time * 1.4;
    c.save(); c.translate(f.x, f.y); c.globalAlpha = a; c.lineWidth = 6; c.strokeStyle = P.ink; c.beginPath(); c.arc(0, 0, f.r, 0, TAU); c.stroke(); c.lineWidth = 2.5; c.strokeStyle = P.hi; c.stroke();
    // 안쪽: 눈금 달린 둥근 문양 (별 모양은 쓰지 않는다)
    c.rotate(rot); c.lineWidth = 5; c.strokeStyle = P.ink; c.beginPath(); c.arc(0, 0, f.r * .62, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = P.base; c.stroke();
    for (let i = 0; i < 12; i++) { const an = i / 12 * TAU, r0 = f.r * (i % 3 ? .66 : .5), r1 = f.r * .9; c.beginPath(); c.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); c.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = P.hi; c.stroke(); }
    c.rotate(-rot * 2); c.beginPath(); c.ellipse(0, 0, f.r * .32, f.r * .16, 0, 0, TAU); c.lineWidth = 4; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.globalAlpha = a * .6; c.fill(); c.restore();
  }
  function drawCrack(f) {
    const k = f.t / f.dur, a = k < .6 ? 1 : 1 - (k - .6) / .4; let s = f.seed;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    c.save(); c.translate(f.x, f.y); c.globalAlpha = .75 * a; c.strokeStyle = '#2a1d14'; c.lineCap = 'round';
    for (let i = 0; i < 7; i++) { let an = i / 7 * TAU + rnd() * .5, x = 0, y = 0; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); for (let j = 0; j < 3; j++) { an += (rnd() - .5) * .8; const l = f.r * (.25 + rnd() * .2); x += Math.cos(an) * l; y += Math.sin(an) * l * .75; c.lineTo(x, y); c.lineWidth = 4 - j; } c.stroke(); }
    c.restore();
  }
  function drawLobMark(l) {
    const k = l.t / l.dur, P = P_(l.pal);
    c.save(); c.translate(l.x, l.y); c.globalAlpha = .85; c.lineWidth = 5; c.strokeStyle = P.ink; c.beginPath(); c.arc(0, 0, l.r, 0, TAU); c.stroke(); c.lineWidth = 2; c.strokeStyle = P.hi; c.setLineDash([8, 6]); c.stroke(); c.setLineDash([]);
    c.globalAlpha = .25; c.fillStyle = P.base; c.beginPath(); c.arc(0, 0, l.r * k, 0, TAU); c.fill(); c.restore();
  }
  function drawLob(l) {
    const k = Math.min(1, l.t / l.dur), x = l.x0 + (l.x - l.x0) * k, y = l.y0 + (l.y - 20 - l.y0) * k - Math.sin(Math.PI * k) * 90, P = P_(l.pal);
    c.save(); c.translate(x, y); c.globalAlpha = 1; c.lineWidth = 4; c.strokeStyle = P.ink; c.fillStyle = l.ink ? P.ink : P.base; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = P.hi; c.beginPath(); c.arc(-3, -3, 3, 0, TAU); c.fill(); c.restore();
    if (Math.random() < .5) part({ kind: l.ink ? 'drop' : 'glow', x, y, vx: R(-20, 20), vy: R(-20, 20), r: l.ink ? .45 : 2.5, life: .3, pal: l.pal, g: l.ink ? 300 : 0, drag: 1 });
  }
  function drawPillar(q) {
    const k = q.t / q.dur, P = P_(q.pal), a = k < .2 ? k / .2 : 1 - (k - .2) / .8, w = q.w * (1 - k * .4);
    c.save(); c.translate(q.x, q.y); c.globalCompositeOperation = 'lighter';
    // 가운데가 밝고 가장자리로 갈수록 옅어지는 빛기둥 (층 4개를 겹쳐 딱딱한 사각형 가장자리를 없앤다)
    for (const [k2, al, col] of [[1, .18, P.base], [.7, .28, P.base], [.42, .45, P.hi], [.16, .9, P.core]]) {
      const g = c.createLinearGradient(0, 0, 0, -q.h); g.addColorStop(0, col); g.addColorStop(.7, col + '66'); g.addColorStop(1, col + '00');
      const ww = w * k2; c.globalAlpha = a * al; c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, ww / 2, ww * .2, 0, 0, Math.PI); c.lineTo(-ww / 2, -q.h); c.lineTo(ww / 2, -q.h); c.closePath(); c.fill();
    }
    c.restore();
  }
  function drawTentacle(t) {
    const tt = t.t - (t.delay || 0); if (tt < 0) return; const k = tt / t.dur, P = P_(t.pal);
    const rise = k < .25 ? k / .25 : k < .7 ? 1 : 1 - (k - .7) / .3, h = t.h * rise, sway = Math.sin(FX.time * 9 + t.x) * 10 + t.lean * 18;
    const path = (w0) => { c.beginPath(); const n = 10; const L = [], Rr = []; for (let i = 0; i <= n; i++) { const q = i / n, x = sway * q * q + (t.grab ? -Math.sin(q * Math.PI) * 14 : 0), y = -h * q, w = (1 - q * .85) * w0; L.push([x - w, y]); Rr.push([x + w, y]); } c.moveTo(L[0][0], L[0][1]); for (const [x, y] of L) c.lineTo(x, y); for (const [x, y] of Rr.reverse()) c.lineTo(x, y); c.closePath(); };
    c.save(); c.translate(t.x, t.y); c.globalAlpha = 1; c.lineJoin = 'round';
    path(9); c.lineWidth = 5; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = P.base; c.fill();
    c.fillStyle = P.hi; for (let i = 2; i < 8; i += 2) { const q = i / 10; c.beginPath(); c.arc(sway * q * q + 3 + (t.grab ? -Math.sin(q * Math.PI) * 14 : 0), -h * q, 2.2 * (1 - q * .6), 0, TAU); c.fill(); }
    c.restore();
  }
  function drawBeam(b) {
    const k = b.t / b.dur, P = P_(b.pal), a = 1 - k, w = 14 * (1 - k * .5);
    const path = () => { c.beginPath(); c.moveTo(b.x, b.y - 32); c.lineTo(b.x2, b.y2 - 32); };
    c.save(); inked(path, w, P, a); c.globalCompositeOperation = 'lighter'; spr(P.base, b.x2, b.y2 - 32, 26, a * .7); c.restore();
  }
  function drawSwoosh(s) {
    const k = s.t / s.dur, a = 1 - k, head = Math.min(1, k * 3), a1 = s.a0 + (s.a1 - s.a0) * head, lo = Math.min(s.a0, a1), hi = Math.max(s.a0, a1), P = P_(s.pal);
    c.save(); c.translate(s.x, s.y); c.scale(1, s.ry);
    inked(() => { c.beginPath(); c.arc(0, 0, s.r, lo, hi); }, s.w, P, a); c.restore();
  }
  function drawBolt(b) {
    const k = b.t / b.dur, P = P_(b.pal), a = 1 - k; let s = b.seed + Math.floor(FX.time * 30);
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280 - .5;
    const pts = []; const n = 7; for (let i = 0; i <= n; i++) { const q = i / n, j = i && i < n ? 18 : 0; pts.push([b.x0 + (b.x1 - b.x0) * q + rnd() * j, b.y0 + (b.y1 - b.y0) * q + rnd() * j * .6]); }
    const path = () => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); };
    c.save(); inked(path, b.w, P, a); c.restore();
  }
  function drawParts() {
    // 1) 어두운 바탕(연기·먼지) → 2) 모양(물방울·하트·음표 등, 잉크 외곽) → 3) 가산 발광
    for (const q of FX.parts) {
      const k = q.life / q.max, P = P_(q.pal);
      // 연기·먼지는 부드러운 점으로 (딱딱한 원이면 공처럼 보인다)
      if (q.kind === 'smoke') { const r = q.r * (2.2 - k * .7); if (q.pal === 'white') spr('#f2f2f2', q.x, q.y, r, .55 * k); else { spr(P.ink, q.x, q.y, r, .55 * k); spr(P.base, q.x - q.r * .2, q.y - q.r * .3, r * .6, .4 * k); } }
      else if (q.kind === 'dust') { const r = q.r * (2.4 - k * .9); spr('#7d6a50', q.x, q.y + 2, r, .28 * k); spr('#f1e6cc', q.x, q.y - 1, r * .85, .5 * k); }
      else if (q.kind === 'ghost') { c.save(); c.globalAlpha = .45 * k; c.filter = q.pal === 'red' ? 'sepia(1) saturate(6) hue-rotate(-40deg) brightness(.9)' : q.pal === 'violet' ? 'grayscale(1) sepia(1) saturate(5) hue-rotate(220deg) brightness(.85)' : 'grayscale(1) sepia(1) saturate(4) hue-rotate(10deg) brightness(1.3)'; drawPose({ ...currentPose(), x: q.x, y: q.y, dir: q.dir }); c.restore(); }
      else if (q.kind === 'rock') { c.save(); c.translate(q.x, q.y); c.rotate(q.rot); c.globalAlpha = Math.min(1, k * 2); c.fillStyle = '#8a7a66'; c.strokeStyle = '#2a1d14'; c.lineWidth = 2; c.beginPath(); c.moveTo(-q.r, -q.r * .4); c.lineTo(-q.r * .2, -q.r); c.lineTo(q.r, -q.r * .3); c.lineTo(q.r * .5, q.r * .8); c.lineTo(-q.r * .6, q.r * .6); c.closePath(); c.fill(); c.stroke(); c.restore(); }
      else if (q.kind === 'flame') { const r = q.r * (.5 + k * .7); c.save(); c.translate(q.x, q.y); c.globalAlpha = Math.min(1, k * 1.6); c.beginPath(); c.moveTo(0, -r * 1.8); c.quadraticCurveTo(r, -r * .2, 0, r); c.quadraticCurveTo(-r, -r * .2, 0, -r * 1.8); c.closePath(); c.lineWidth = 2.5; c.strokeStyle = P.ink; c.stroke(); c.fillStyle = k > .5 ? P.hi : P.base; c.fill(); c.fillStyle = P.core; c.beginPath(); c.arc(0, r * .2, r * .35, 0, TAU); c.fill(); c.restore(); }
      else if (SHAPES[q.kind]) shape(q.kind, q.x, q.y, q.r * (q.kind === 'drop' ? 1 : 1) * (q.kind === 'drop' ? 1 : (.7 + .3 * k)), P, q.kind === 'drop' ? Math.atan2(q.vy, q.vx) + Math.PI / 2 : q.kind === 'zzz' || q.kind === 'note' || q.kind === 'plus' ? 0 : q.rot, Math.min(1, k * 2));
    }
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const q of FX.parts) {
      const k = q.life / q.max, P = P_(q.pal);
      if (q.kind === 'glow') spr2(P.base, P.core, q.x, q.y, q.r * 3, k);
      else if (q.kind === 'line') { c.globalAlpha = k; c.strokeStyle = P.hi; c.lineWidth = 2.6 * k + .5; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * .05, q.y - q.vy * .05); c.stroke(); }
      else if (q.kind === 'flame') spr(P.base, q.x, q.y, q.r * 2.2, k * .35);
    }
    c.restore(); c.globalAlpha = 1;
  }

  // skill-rework.js 가 같은 부품으로 그리도록 내보낸다
  const api = { part, groundRing, star, sparks, motes, smoke, dust, shapes, bolt, swoosh, blob, explosion, crater, spr, spr2, inked, burstStar, shape, P_, hitFx, styleOf };
  window.SkillFX = { FX, STYLE, PAL, api, count: () => ({ parts: FX.parts.length, rings: FX.rings.length, stars: FX.stars.length }) };
})();
