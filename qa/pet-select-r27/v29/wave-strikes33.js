// wave-strikes33.js — 웨이브 "지원 공격" 카드 7종 (번개·얼음·바람·물·불·운석·얼음 감옥). 2026-12-15
// 기준: Juyeop_Wave_Claude_v1.md 3장 표(발동 주기, Lv.3·Lv.5 변화). 피해 수치는 문서에 없어 임시값 → CARDS 의 dmg 만 고치면 된다.
// 이펙트: PVFX Foundry (CC0) — 작업본 tools/fx-import33.cjs 가 assets/fx30 에 넣은 그림을 FX30.draw1 로 그린다.
// 시간은 전부 게임 시간(dt). 일시정지·카드 선택 중에는 같이 멈춘다. 피해는 hit16 → autoHit14 경로라 무기 배율 50%·치명타 규칙을 그대로 탄다.
(() => {
  'use strict';
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
  const COL = { thunder: '#86dfff', ice: '#9be8ff', wind: '#dfe9ee', water: '#5fe3d6', fire: '#ff9952' };
  const CFG = { seek: 430, first: 1.5, maxFx: 70 };   // seek: 캐릭터 주변 이 거리 안에 적이 있어야 발동(없으면 보류), first: 새로 얻은 뒤 첫 발동까지 초

  // ── 공통 도구 ────────────────────────────────────────────
  let sprites = [], acts = [], timers = [], clocks = {};
  const foes = (x, y, r) => near(x, y, r);
  const movable = d => !immune19(d) && !d.prop && d.kind !== 'snorlax19';
  const later = (t, fn) => timers.push({ t, fn });
  const sfx = (n, vol = 1) => window.Sfx33?.play(n, { vol, gap: 120 });
  // o: scale, layer('ground'|'top'), life(반복 그림을 보여 줄 초), hold:[프레임, 초] 그 프레임에서 멈춤, follow, vx, flip, alpha
  function fx(name, x, y, o = {}) { if (sprites.length >= CFG.maxFx) sprites.shift(); const s = { name, x, y, age: 0, ...o }; sprites.push(s); return s; }
  const hit = (d, n, col, o = {}) => hit16(d, n, col, movable(d) ? o : { ...o, stun: 0, slow: 0 });   // 보스·정예는 행동 제한 면역
  function freeze(d, sec) { if (!movable(d) || !eligible(d)) return; d.stun = Math.max(d.stun || 0, sec); d.frozen33 = sec; fx('skFreeze', d.x, d.y + 4, { follow: d, scale: 1.55 * enemyScale19(d) / 1.3, hold: [6, Math.max(.1, sec - .4)] }); }
  function push(d, dx, dy) { if (movable(d)) move14(d, dx, dy); }
  function dense(r) {   // 반경 r 안에 적이 가장 많은 적의 위치. 상자 같은 소품만 있으면 발동하지 않는다
    const ds = foes(p.x, p.y, CFG.seek).filter(d => !d.prop); let best = null, n = 0;
    for (const d of ds) { const k = ds.filter(v => Math.hypot(v.x - d.x, v.y - d.y) <= r).length; if (k > n) { n = k; best = d; } }
    return best && { x: best.x, y: best.y, d: best };
  }
  const blast = (x, y, r, n, col, max, o) => foes(x, y, r).slice(0, max).forEach(d => hit(d, n, col, o));

  // ── 카드 정의: period(초), dmg(Lv.1 피해), fire(레벨 l, 피해 n, 목표) ─────────────
  const CARDS = [
    { id: 'strike_thunder', name: '천벌', period: 8, dmg: 34, r: 80, fxs: ['skThunder'], base: '적이 몰린 곳에 낙뢰', lv3: '옆의 적에게 연쇄 전격', lv5: '광역 번개 폭풍',
      fire(l, n, t) {
        const bolt = (x, y, k) => { fx('skThunder', x, y + 6, { scale: 2 }); later(.16, () => { sfx('thunder', k < 1 ? .6 : 1); blast(x, y, this.r, n * k, COL.thunder, 6); if (l >= 3 && k === 1) chain(x, y, n * .45); }); };
        const chain = (x, y, m) => { const out = foes(x, y, 230).filter(d => Math.hypot(d.x - x, d.y - y) > this.r).slice(0, l >= 5 ? 4 : 3); for (const d of out) { WaveUI.bolt({ x, y: y + 20 }, d); hit(d, m, COL.thunder); } };
        bolt(t.x, t.y, 1);
        if (l >= 5) { fx('skStorm', t.x, t.y + 20, { scale: 2.6, life: 1.6, layer: 'ground' }); for (let i = 1; i <= 4; i++) later(i * .28, () => { const ds = foes(t.x, t.y, 210).filter(d => !d.prop), d = ds[Math.floor(Math.random() * ds.length)]; bolt(d ? d.x : t.x + rnd(-130, 130), d ? d.y : t.y + rnd(-80, 80), .32); }); }
      } },
    { id: 'strike_blizzard', name: '눈보라', period: 14, dmg: 11, r: 135, fxs: ['skBlizzard'], base: '4초 동안 피해와 둔화', lv3: '확률로 빙결', lv5: '얼어붙은 적이 쓰러지면 폭발',
      fire(l, n, t) {
        fx('skIceFloor', t.x, t.y, { scale: 2.1, life: 4, layer: 'ground', alpha: .75 });
        for (const [x, y] of [[0, -30], [-80, 8], [80, 8], [0, 48]]) fx('skBlizzard', t.x + x, t.y + y, { scale: 1.9, life: 4, age: rnd(0, .9), alpha: .85 });
        sfx('gust', .7);
        acts.push({ t: 4, every: .5, next: .1, tick: () => { for (const d of foes(t.x, t.y, this.r).slice(0, 10)) { hit(d, n, COL.ice, { slow: .8, factor: .55 }); if (l >= 3 && eligible(d) && !(d.stun > 0) && Math.random() < .12) { freeze(d, 1.2); sfx('ice', .6); } } } });
      } },
    { id: 'strike_tornado', name: '회오리바람', period: 12, dmg: 5, r: 105, fxs: ['skTornado'], base: '이동하며 적을 끌어모음', lv3: '끌어당기는 범위 확대', lv5: '사라질 때 충격파',
      fire(l, n, t) {
        const r = l >= 3 ? 155 : this.r, s = fx('skTornado', p.x, p.y, { scale: l >= 3 ? 2.1 : 1.7, life: 4 }); sfx('gust');
        acts.push({ t: 4, every: .4, next: .1,
          step: dt => { const ds = foes(s.x, s.y, 420).filter(d => !d.prop), d = ds.find(v => Math.hypot(v.x - s.x, v.y - s.y) > 45) || ds[0]; if (d) { const a = Math.atan2(d.y - s.y, d.x - s.x), v = 135 * dt; if (valid14(s.x + Math.cos(a) * v, s.y + Math.sin(a) * v, 12)) { s.x += Math.cos(a) * v; s.y += Math.sin(a) * v; } }
            for (const e of foes(s.x, s.y, r)) { const dx = s.x - e.x, dy = s.y - e.y, q = Math.hypot(dx, dy); if (q > 22) push(e, dx / q * 120 * dt, dy / q * 120 * dt); } },
          tick: () => blast(s.x, s.y, r * .8, n, COL.wind, 8),
          end: () => { if (l < 5) return; fx('skShock', s.x, s.y, { scale: 2.6 }); sfx('boom', .7); for (const d of foes(s.x, s.y, 165).slice(0, 10)) { const q = Math.hypot(d.x - s.x, d.y - s.y) || 1; push(d, (d.x - s.x) / q * 55, (d.y - s.y) / q * 55); hit(d, n * 5, COL.wind); } } });
      } },
    { id: 'strike_tidal', name: '해일', period: 16, dmg: 52, r: 75, fxs: ['skTidal'], base: '한 방향으로 적을 밀어냄', lv3: '파도 폭 확대', lv5: '파도가 되돌아옴',
      fire(l, n, t) {
        const dir = t.x >= p.x ? 1 : -1, half = l >= 3 ? 150 : this.r, cy = p.y, far = 400;
        const wave = (x0, dr, k) => {
          const seen = new Set(), ys = []; for (let y = -half; y <= half + 1; y += 50) ys.push(y);
          const rows = ys.map(y => fx('skTidal', x0, cy + y, { scale: 1.75, flip: dr < 0, vx: dr * 430, stopAt: far / 430, hold: [4, far / 430 - .25] })), o = { x: x0 };
          sfx('gust', .8);
          acts.push({ t: far / 430, every: 9, next: 9, step: dt => { o.x += dr * 430 * dt; for (const d of targs) { if (!eligible(d) || Math.abs(d.y - cy) > half + 28 || Math.abs(d.x - o.x) > 46) continue; push(d, dr * 300 * dt, 0); if (!seen.has(d)) { seen.add(d); hit(d, n * k, COL.water, { slow: 1, factor: .6 }); } } }, end: () => { if (l >= 5 && k === 1) wave(o.x, -dr, .6); } });
        };
        wave(p.x - dir * 60, dir, 1);
      } },
    { id: 'strike_flame', name: '화염 지대', period: 10, dmg: 11, r: 95, fxs: ['skFlame'], base: '적이 몰린 곳에 4초 동안 불길', lv3: '화상 추가', lv5: '꺼질 때 폭발',
      fire(l, n, t) {
        fx('skFireRing', t.x, t.y + 6, { scale: 1.9 }); for (const [x, y] of [[0, -38], [-56, -6], [56, -6], [0, 30]]) fx('skFlame', t.x + x, t.y + y, { scale: 1.75, life: 4, age: rnd(0, .9), layer: 'ground' });
        sfx('boom', .4);
        acts.push({ t: 4, every: .5, next: .1, tick: () => blast(t.x, t.y, this.r, n, COL.fire, 8, l >= 3 ? { burn: 2, burnDamage: 5 + 2 * l } : {}), end: () => { if (l < 5) return; fx('skBoom', t.x, t.y + 14, { scale: 2 }); sfx('boom'); blast(t.x, t.y, 130, n * 5, COL.fire, 10); } });
      } },
    { id: 'strike_meteor', name: '운석 낙하', period: 18, dmg: 78, r: 110, fxs: ['skMeteor'], base: '적이 가장 많은 곳에 운석', lv3: '파편 폭발', lv5: '큰 운석과 작은 운석이 함께 낙하',
      fire(l, n, t) {
        const drop = (x, y, r, k, scale, wait) => later(wait, () => { fx('skMeteor', x, y + 8, { scale }); later(.36, () => { sfx('boom', k < 1 ? .6 : 1); blast(x, y, r, n * k, COL.fire, 10); if (l >= 3 && k === 1) later(.3, () => { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, u = x + Math.cos(a) * 95, v = y + Math.sin(a) * 62; fx('skNova', u, v, { scale: 1.2 }); blast(u, v, 62, n * .35, COL.fire, 5); } }); }); });
        drop(t.x, t.y, this.r, 1, l >= 5 ? 2.9 : 2.2, 0);
        if (l >= 5) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + rnd(0, .8); drop(t.x + Math.cos(a) * 185, t.y + Math.sin(a) * 115, 70, .4, 1.4, .25 + i * .16); }
      } },
    { id: 'strike_prison', name: '얼음 감옥', period: 20, dmg: 30, r: 170, fxs: ['skNovaIce'], base: '주변 적을 2초 동안 얼림', lv3: '범위 확대', lv5: '풀릴 때 얼음 파편', self: true,
      fire(l, n) {
        const r = l >= 3 ? 230 : this.r, held = []; fx('skNovaIce', p.x, p.y + 12, { scale: r / 62, layer: 'ground' }); sfx('ice');
        for (const d of foes(p.x, p.y, r).filter(d => !d.prop).slice(0, 12)) { hit(d, n, COL.ice); if (eligible(d)) { freeze(d, 2); held.push(d); } }
        if (l >= 5) later(2, () => { for (const d of held) { const x = d.x, y = d.y; fx('skShatter', x, y + 4, { scale: 1.5 }); blast(x, y, 75, n, COL.ice, 4); } if (held.length) sfx('ice'); });
      } },
  ];
  function shatter(d, n) { fx('skFrostBoom', d.x, d.y + 6, { scale: 1.6 }); sfx('ice'); d.frozen33 = 0; blast(d.x, d.y, 95, n, COL.ice, 6); }

  // ── 카드 등록 (기존 추첨·도감·선택 화면이 같은 정의를 쓴다) ─────────────
  const damage = (c, l) => Math.round(c.dmg * (1 + .45 * (l - 1)));
  for (const c of CARDS) {
    const card = { id: c.id, name: c.name, category: 'strike', maxLevel: 5, description: `${c.period}초마다 ${c.base}`, icon: `assets/fx30/card_${c.id}.png` };
    cards14.push(card); card16.set(c.id, card); supported14.push(c.id);
    // 선택 화면 설명: 다음 레벨에서 새로 열리는 효과를 보여 준다
    Object.defineProperty(effect14, c.id, { enumerable: true, configurable: true, get: () => { const nx = level14(c.id) + 1, up = nx === 3 ? c.lv3 : nx === 5 ? c.lv5 : ''; return card.description + (up ? ` · 새 효과: ${up}` : nx === 1 ? '' : ' · 피해 증가'); } });
  }

  // ── 진행 ────────────────────────────────────────────────
  function clear() { sprites = []; acts = []; timers = []; }
  function step(dt) {
    for (const c of CARDS) {
      const l = level14(c.id); if (!l) { delete clocks[c.id]; continue; }
      clocks[c.id] = (clocks[c.id] ?? c.period - CFG.first) + dt; if (clocks[c.id] < c.period) continue;
      const t = c.self ? (foes(p.x, p.y, l >= 3 ? 230 : c.r).some(d => !d.prop) ? { x: p.x, y: p.y } : null) : dense(c.r); if (!t) continue;   // 맞을 적이 없으면 기다린다
      clocks[c.id] = 0; c.fire(l, damage(c, l), t);
    }
    for (const t of timers.slice()) if ((t.t -= dt) <= 0) { timers.splice(timers.indexOf(t), 1); t.fn(); }
    for (const a of acts.slice()) {
      a.step?.(dt); a.next -= dt; if (a.next <= 0) { a.next += a.every; a.tick?.(); }
      if ((a.t -= dt) <= 0) { acts.splice(acts.indexOf(a), 1); a.end?.(); }
    }
    for (const d of targs) if (d.frozen33) { d.frozen33 = Math.max(0, d.frozen33 - dt); if (!(d.stun > 0) && eligible(d)) d.frozen33 = 0; }
    for (const s of sprites) { s.age += dt; if (s.vx && s.age < s.stopAt) s.x += s.vx * dt; }
    sprites = sprites.filter(s => !done(s));
  }
  const total = n => (FX30.D[n]?.total || 0) / 1000;
  const done = s => s.life ? s.age >= s.life : s.age >= total(s.name) + (s.hold ? s.hold[1] : 0);
  function draw(layer) {
    if (!sprites.length) return; if (exit14 || ended14 || enemyMode !== 'wave') return;
    for (const s of sprites) {
      if ((s.layer || 'top') !== layer) continue; let t = s.age, a = s.alpha ?? 1;
      if (s.hold) { const h = FX30.D[s.name].frames.slice(0, s.hold[0]).reduce((q, f) => q + f[4], 0) / 1000 + .01; t = t <= h ? t : Math.max(h, t - s.hold[1]); }
      if (s.life) { t %= total(s.name); a *= Math.min(1, (s.life - s.age) / .3); }
      FX30.draw1(s.name, t * 1000, s.follow ? s.follow.x : s.x, s.follow ? s.follow.y + 4 : s.y, { scale: s.scale, alpha: a, flip: s.flip });
    }
  }
  const prevTick = cardsTick16; cardsTick16 = function (dt) {
    const r = prevTick.apply(this, arguments);
    if (enemyMode !== 'wave' || enemyPause || pending14 || enemyFailed || pause14 || ended14) return r;
    if (exit14) clear(); else step(dt);
    return r;
  };
  // 눈보라 Lv.5: 얼어 있는 적이 어떤 공격으로든 쓰러지면 폭발
  const prevDeath = enemyDeath; enemyDeath = function (d) {
    const burst = !d.counted && d.frozen33 > 0 && enemyMode === 'wave' && level14('strike_blizzard') >= 5, r = prevDeath.apply(this, arguments);
    if (burst) shatter(d, damage(CARDS.find(c => c.id === 'strike_blizzard'), 5) * 3.5);
    return r;
  };
  const prevMap = drawMap14; drawMap14 = function () { const r = prevMap.apply(this, arguments); draw('ground'); return r; };
  const prevTop = skillDrawTop; skillDrawTop = function () { const r = prevTop.apply(this, arguments); draw('top'); return r; };
  const prevReset = reset14; reset14 = function () { clear(); clocks = {}; return prevReset.apply(this, arguments); };
  const prevMove = transition14; transition14 = function () { clear(); return prevMove.apply(this, arguments); };

  window.Strikes33 = { CARDS, CFG, damage, state: () => ({ sprites: sprites.length, acts: acts.length, timers: timers.length, clocks: { ...clocks } }), fire: id => { const c = CARDS.find(v => v.id === id), l = level14(id) || 1, t = c.self ? { x: p.x, y: p.y } : dense(c.r); if (t) c.fire(l, damage(c, l), t); return !!t; } };
})();
