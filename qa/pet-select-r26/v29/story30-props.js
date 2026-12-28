// 스토리 맵 물체 (2026-12-14)
// 1) 보물상자 (사용자 결정 2026-12-14):
//    - 처음 하는 영입전(그 캐릭터를 아직 영입 안 함): 맨주먹으로 시작. 부하전 맵에 "출전 캐릭터가 장착 가능한 무기 계열마다 1개" + 꽝 2개.
//      무기에 닿으면 그 무기로 바뀌고, 들고 있던 상자 무기는 그 자리에 떨어져 다시 고를 수 있다. 이번 미션에서만(장비·보관함 저장 안 함).
//    - 이미 영입한 캐릭터의 영입전을 다시 하면: 상자 없음, 착용 장비 그대로.
// 2) 재한 차량 14대·경찬 책상/의자/교탁 21개: 라이브 그리기 코드를 옮겼다. 고정(fixed)은 안 부서지는 벽, 나머지는 부술 수 있는 엄폐물.
// 막는 판정은 StoryMaps30.blockers 에 넣는다 → 이동·적 경로·축구공(반지름 8 이상)만 막고, 플레이어 탄(반지름 1)은 지나가 몸에 맞는다.
// 맞는 몸은 port-props.js 처럼 targs 에 d.prop 으로 넣는다(처치 수·드랍·자동 조준·이동 제외는 기존 d.prop 처리).
(() => {
  'use strict';
  const MAPS = () => window.StoryMaps30, RUN = () => window.StoryRun30;
  const CH = {
    blanks: 2,           // 꽝 상자 수 (무기 상자는 장착 가능한 계열 수만큼)
    hits: 3, w: 70, depth: 34, scale: 1.15,
    minFromPlayer: 220, gap: 230,
    pickR: 60, pickDelay: .6,
  };
  const ART = {}; let artReq = false;
  function loadArt() { if (artReq) return; artReq = true; for (const k of ['intact', 'hit', 'cracked', 'heavy', 'burst1', 'burst2', 'debris']) { const im = new Image(); im.src = `assets/effects/chest-${k}.webp`; ART[k] = im; } }
  const icons = {}; const icon = w => icons[w] || (icons[w] = Object.assign(new Image(), { src: window.WeaponRenew36?.icon(w)||`assets/menu21/weapon_${w}.png` }));

  ECFG.sp30_prop = { name: '물체', hp: 1e6, spd: 0, range: 0, dur: 1, hit: 1, damage: 0, def: 0, color: '#a87a44' };
  enemyLoad.then(() => { for (const s of Object.keys(EF)) EIM['sp30_prop_' + s] ??= EIM['bully_' + s]; });

  let props = [], loot = [], fx = [], builtFor = null, held = null, clock = 0, mode = null;   // mode: {run, first, chests, fistDone}
  const blk = () => MAPS().blockers;
  const ok = () => !!RUN()?.active() && !!MAPS()?.cur;

  // ── 놓기·치우기 ──
  function rectOf(q) { return { x1: q.x - q.w / 2, y1: q.y - q.h / 2, x2: q.x + q.w / 2, y2: q.y + q.h / 2, q }; }
  function place(q) {
    q.alive = true; q.rect = rectOf(q); blk().push(q.rect);
    if (!q.fixed) { const d = spawnEnemy('sp30_prop', q.x, q.y); if (d) { d.prop = q; d.sp30 = q; d.counted = true; d.lastHP = d.hp; q.body = d; } }
    try { navCache15 = null; } catch (_) { }
  }
  function unplace(q) {
    q.alive = false; const i = blk().indexOf(q.rect); if (i >= 0) blk().splice(i, 1);
    if (q.body) { q.body.hp = 0; q.body.dead = .01; q.body.counted = true; q.body = null; }
    try { navCache15 = null; } catch (_) { }
  }
  function clearAll() {
    for (const q of props) if (q.alive) unplace(q);
    props = []; loot = []; fx = []; builtFor = null;
    if (MAPS()) MAPS().blockers.length = 0;
  }

  // ── 맵별 구성 ──
  function chestSpots(key, n) {
    const g = MAPS().cur, raw = window.STORY_MAPS30?.[key] || {}, K = MAPS().K, out = [];
    const good = (x, y) => valid14(x, y, 56) && !MAPS().waterAt(x, y) && Math.hypot(x - p.x, y - p.y) >= CH.minFromPlayer
      && out.every(o => Math.hypot(o.x - x, o.y - y) >= CH.gap) && Math.hypot(x - g.boss.x, y - g.boss.y) > 120;
    for (const [x, y] of (raw.crates || []).slice().sort(() => Math.random() - .5)) { if (out.length >= n) break; if (good(x * K, y * K)) out.push({ x: x * K, y: y * K }); }
    for (let i = 0; i < 400 && out.length < n; i++) { const x = 90 + Math.random() * (g.w - 180), y = g.h * .12 + Math.random() * (g.h * .8); if (good(x, y)) out.push({ x, y }); }
    return out;
  }
  // 계열마다 대표 무기 1개 (index.html WEAPON_PLAN30 / weaponFamily30 순서의 첫 번째 = 기본 무기)
  function weaponPool() {
    const a = QAActor.active; return (window.equipmentRules30?.[a] || []).map(f => window.weaponFamily30F?.(f)).filter(w => w && canEquip(a, w));
  }
  function contents() {
    const pool = weaponPool(); if (!pool.length) return [];   // 장착 가능한 무기가 아직 없는 캐릭터(상훈·재한): 상자 없음
    return [...pool, ...new Array(CH.blanks).fill(null)].sort(() => Math.random() - .5);
  }
  function build(key) {
    clearAll(); builtFor = key; loadArt();
    const raw = window.STORY_MAPS30?.[key] || {}, K = MAPS().K, R = RUN().run;
    for (const o of raw.cars || []) props.push({ type: 'car', x: o.x * K, y: o.y * K, w: o.fw * K, h: o.fh * K, hp: o.hp, max: o.hp, fixed: !!o.fixed, color: o.color });
    for (const o of raw.furniture || []) props.push({ type: o.kind, x: o.x * K, y: o.y * K, w: o.fw * K, h: o.fh * K, hp: o.hp, max: o.hp, fixed: !!o.fixed });
    for (const q of props) place(q);
    const st = R.m.stages[R.si];
    if (mode?.first && !mode.chests && (st?.type === 'minion' || R.secret)) {
      mode.chests = true; const items = contents(), spots = chestSpots(key, items.length), box = items.slice(0, spots.length);
      box.forEach(w => w && icon(w));   // 아이콘 미리 불러옴
      spots.forEach((s, i) => { const q = { type: 'chest', x: s.x, y: s.y, w: CH.w, h: CH.depth, hits: 0, item: box[i], wobble: 0, flash: 0 }; props.push(q); place(q); });
    }
  }

  // ── 맞음·부서짐 ──
  function hitChest(q) {
    if (!q.alive || clock - (q.lastHit || -9) < .12) return; q.lastHit = clock; q.wobble = .18; q.flash = .12;
    if (++q.hits >= CH.hits) breakChest(q);
  }
  function breakChest(q) {
    unplace(q); q.broke = clock;
    window.SkillFX?.api?.dust?.(q.x, q.y, 8);
    for (let i = 0; i < 8; i++) fx.push({ chip: true, x: q.x, y: q.y - 30, vx: (Math.random() - .5) * 300, vy: -160 - Math.random() * 160, t: 0, life: .7, col: '#b07a3a' });
    if (!q.item) { fx.push({ text: '꽝!', x: q.x, y: q.y - 70, t: 0, life: 1.1, col: '#d8d8d8' }); return; }
    const a = Math.atan2(p.y - q.y, p.x - q.x), d = 70;
    const to = MAPS().free(q.x + Math.cos(a) * d, q.y + Math.sin(a) * d, 20) || { x: q.x, y: q.y + 50 };
    loot.push({ w: q.item, x0: q.x, y0: q.y, x: to.x, y: to.y, t: 0 }); icon(q.item);
    fx.push({ text: names[q.item] + '!', x: q.x, y: q.y - 80, t: 0, life: 1.3, col: '#ffd45a' });
  }
  function damageProp(q, dmg) {
    if (!q.alive || q.fixed) return; q.flash = .1; q.hp -= dmg;
    if (q.hp > 0) return;
    unplace(q);
    window.SkillFX?.api?.smoke?.(q.x, q.y - 10, 8, 'white', { r: 18 });
    const col = q.type === 'car' ? q.color : '#a8774a';
    for (let i = 0; i < 10; i++) fx.push({ chip: true, x: q.x, y: q.y - 10, vx: (Math.random() - .5) * 340, vy: -140 - Math.random() * 180, t: 0, life: .7, col });
  }
  // 적 탄이 막힌 자리에 물체가 있으면 맞은 것으로 (story30-minions.js 축구공이 부름)
  function shot(x, y, dmg = 60) { const q = props.find(o => o.alive && !o.fixed && Math.abs(x - o.x) <= o.w / 2 + 10 && Math.abs(y - o.y) <= o.h / 2 + 10); if (!q) return false; q.type === 'chest' ? hitChest(q) : damageProp(q, dmg); return true; }

  // ── 임시 무기 ──
  function equipTemp(w, quiet) {
    if (cast || afterLock > 0) return false;
    const from = held ? held.from : weapon, prev = weapon;
    if (!setWeapon(w)) return false;
    held = { from, w };
    if (quiet) return true;
    if (prev !== 'fist' && prev !== w) loot.push({ w: prev, x0: p.x, y0: p.y, x: p.x, y: p.y, t: CH.pickDelay, armed: false });   // 들고 있던 무기는 발밑에 → 다시 고를 수 있음
    window.Renew30?.toast?.(`${names[w]} 장착 · 이번 미션에서만`);
    window.SkillFX?.api?.groundRing?.(p.x, p.y, 70, 'gold');
    return true;
  }
  // 판 시작 1번: 처음 하는 영입전이면 맨주먹으로 (착용 장비는 보관함에 그대로)
  function setupRun() {
    const R = RUN().run, target = R.id, first = !window.Story30?.owned(target);
    mode = { run: R, first, chests: false, fistDone: !first };
    if (first) { const n = weaponPool().length; window.Renew30?.toast?.(n ? `첫 영입전 · 맨주먹으로 시작합니다. 보물상자를 깨서 무기를 고르세요 (무기 ${n}종)` : '첫 영입전 · 맨주먹으로 시작합니다'); }
  }

  function tick(dt) {
    if (!ok()) { if (props.length || loot.length) clearAll(); return; }
    clock += dt;
    if (mode?.run !== RUN().run) setupRun();
    if (!mode.fistDone && equipTemp('fist', true)) mode.fistDone = true;
    const key = MAPS().cur.key;
    if (key !== builtFor) {
      if (builtFor === 'eunsuk' && key === 'eunsuk_burnt') {   // 히든 전환: 같은 좌표 → 남은 상자 그대로 (MAPS.md 9번)
        builtFor = key;
      } else build(key);
    }
    for (const q of props) {
      if (!q.alive) continue;
      if (!q.fixed && (!q.body || !targs.includes(q.body) || q.body.dead)) { const i = blk().indexOf(q.rect); if (i >= 0) blk().splice(i, 1); q.body = null; place(q); continue; }   // 적 목록이 비워졌으면 몸을 다시 넣음
      const d = q.body;
      if (d) {
        const lost = d.lastHP - d.hp;
        if (lost > 0) q.type === 'chest' ? hitChest(q) : damageProp(q, lost);
        if (q.body) { d.hp = d.lastHP = d.max; d.x = q.x; d.y = q.y; d.vx = d.vy = 0; d.dead = 0; }
      }
      q.wobble = Math.max(0, (q.wobble || 0) - dt); q.flash = Math.max(0, (q.flash || 0) - dt);
    }
    for (const L of loot) {
      L.t += dt;
      const dist = Math.hypot(p.x - L.x, p.y - L.y);
      if (L.armed === false) { if (dist > CH.pickR + 30) L.armed = true; continue; }   // 방금 내려놓은 무기: 한 번 벗어났다 와야 다시 주움
      if (L.t > CH.pickDelay && dist < CH.pickR && playerHP > 0 && weapon !== L.w && equipTemp(L.w)) L.got = true;
    }
    loot = loot.filter(L => !L.got);
    for (const f of fx) { f.t += dt; if (f.chip) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 800 * dt; } }
    fx = fx.filter(f => f.t < f.life);
  }

  // ── 그리기 (라이브 drawRecruitCar · gcDrawFurniture 를 v29 캔버스 c 로 옮김) ──
  function bar(x, y, v, m) { c.fillStyle = '#0009'; c.fillRect(x - 26, y, 52, 6); c.fillStyle = '#e9c45a'; c.fillRect(x - 25, y + 1, 50 * Math.max(0, v / m), 4); }
  function drawCar(b) {
    const { x, y, w, h } = b, flash = b.flash > 0; c.save(); c.translate(x, y);
    c.fillStyle = '#10172488'; c.beginPath(); c.ellipse(4, 6, w * .57, h * .66, 0, 0, 7); c.fill();
    for (const a of [-1, 1]) for (const z of [-1, 1]) { c.fillStyle = '#171d25'; c.fillRect(a * w * .31 - 10, z * h * .48 - 6, 20, 12); }
    c.fillStyle = flash ? '#f5e6ce' : b.color; c.strokeStyle = '#202b38'; c.lineWidth = 3; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 13); c.fill(); c.stroke();
    c.fillStyle = '#27384b'; c.beginPath(); c.roundRect(-w * .25, -h * .38, w * .48, h * .76, 7); c.fill();
    c.fillStyle = b.fixed ? '#7b8791' : b.color; c.beginPath(); c.roundRect(-w * .12, -h * .37, w * .24, h * .74, 6); c.fill();
    c.fillStyle = '#8eafbe'; c.fillRect(w * .16, -h * .27, 9, h * .54);
    c.fillStyle = '#fff1b1'; c.fillRect(w / 2 - 7, -h * .36, 6, 10); c.fillRect(w / 2 - 7, h * .36 - 10, 6, 10);
    c.fillStyle = '#c64348'; c.fillRect(-w / 2 + 1, -h * .36, 6, 10); c.fillRect(-w / 2 + 1, h * .36 - 10, 6, 10);
    if (!b.fixed && b.hp < b.max) { c.strokeStyle = '#21242c'; c.lineWidth = 3; c.beginPath(); c.moveTo(w * .13, -h * .3); c.lineTo(w * .21, 0); c.lineTo(w * .10, h * .22); c.moveTo(w * .21, 0); c.lineTo(w * .32, h * .1); c.stroke(); }
    c.restore(); if (!b.fixed && b.hp < b.max) bar(x, y - h / 2 - 14, b.hp, b.max);
  }
  function drawFurniture(b) {
    const { x, y, w, h, type: kind } = b, flash = b.flash > 0; c.save(); c.translate(x, y);
    c.fillStyle = '#0003'; c.beginPath(); c.ellipse(5, 9, w * .61, h * .65, 0, 0, 7); c.fill();
    c.fillStyle = b.fixed ? '#65717b' : '#55463c'; for (const q of [-1, 1]) c.fillRect(q * (w / 2 - 9) - 4, -h / 2 + 10, 9, h + 9);
    const grd = c.createLinearGradient(0, -h / 2, 0, h / 2); grd.addColorStop(0, b.fixed ? '#9ba5ab' : kind === 'lectern' ? '#d8b17d' : '#edc997'); grd.addColorStop(1, b.fixed ? '#65717b' : '#9e6e42');
    c.fillStyle = flash ? '#fce6b9' : grd; c.strokeStyle = b.fixed ? '#4d5962' : '#744d31'; c.lineWidth = 3; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, 4); c.fill(); c.stroke();
    c.fillStyle = b.fixed ? '#bdc9cc' : '#f2d5a7'; c.fillRect(-w / 2 + 6, -h / 2 + 4, w - 12, 4);
    if (kind === 'chair') { c.fillStyle = b.fixed ? '#626c74' : '#9a6c42'; c.fillRect(-w / 2, -h / 2 - 18, w, 15); c.strokeStyle = '#59493e'; c.strokeRect(-w / 2, -h / 2 - 18, w, 15); }
    if (kind === 'lectern') { c.fillStyle = '#987146'; c.fillRect(-w / 2 + 10, -h / 2 + 15, w - 20, h - 24); c.fillStyle = '#ebd3b1'; c.font = 'bold 18px sans-serif'; c.textAlign = 'center'; c.fillText('교탁', 0, 6); }
    if (!b.fixed && b.hp < b.max) { c.strokeStyle = '#644631'; c.lineWidth = 3; c.beginPath(); c.moveTo(-w * .27, -h * .32); c.lineTo(0, 0); c.lineTo(-4, h * .28); c.moveTo(0, 0); c.lineTo(w * .28, -h * .1); c.stroke(); }
    c.restore(); if (!b.fixed && b.hp < b.max) bar(x, y - h / 2 - 22, b.hp, b.max);
  }
  function chestImg(q) {
    if (!q.alive) { const e = clock - q.broke; return e < .2 ? ART.burst1 : e < .4 ? ART.burst2 : ART.debris; }
    if (q.flash > 0) return ART.hit;
    return q.hits >= 2 ? ART.heavy : q.hits >= 1 ? ART.cracked : ART.intact;
  }
  function drawChest(q) {
    const im = chestImg(q), s = CH.scale, bottom = q.y + q.h / 2, dx = q.wobble ? Math.sin(q.wobble * 90) * 4 : 0;
    if (q.alive) ellipse(q.x, bottom - 6, q.w * .6, 10, '#0005');
    if (im?.complete && im.naturalWidth) { c.imageSmoothingEnabled = true; c.drawImage(im, q.x - 48 * s + dx, bottom - 84 * s, 96 * s, 90 * s); c.imageSmoothingEnabled = false; }
    else { c.fillStyle = '#b8852f'; c.fillRect(q.x - 34, bottom - 60, 68, 54); }
  }
  function drawLoot(L) {
    const k = Math.min(1, L.t / .45), x = L.x0 + (L.x - L.x0) * k, y = L.y0 + (L.y - L.y0) * k - Math.sin(k * Math.PI) * 90;
    const bob = k >= 1 ? Math.sin(clock * 4) * 5 : 0, im = icon(L.w), s = 96, cy = y - 44 + bob;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(x, cy, 10, x, cy, 70); g.addColorStop(0, 'rgba(255,226,120,.35)'); g.addColorStop(1, 'rgba(255,190,60,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, cy, 70, 0, 7); c.fill();
    c.globalAlpha = .3 + .15 * Math.sin(clock * 5); c.fillStyle = '#ffe58a'; c.fillRect(x - 3, y - 160, 6, 90);   // 빛기둥
    c.restore();
    ellipse(x, L.y + 4, 26, 8, '#0006');
    c.save(); c.fillStyle = 'rgba(20,24,40,.78)'; c.strokeStyle = '#ffd45a'; c.lineWidth = 3; c.beginPath(); c.arc(x, cy, 34, 0, 7); c.fill(); c.stroke(); c.restore();   // 받침(밝은 바닥에서도 보이게)
    if (im.complete && im.naturalWidth) { c.imageSmoothingEnabled = true; c.drawImage(im, x - s / 2, cy - s / 2, s, s); c.imageSmoothingEnabled = false; }
    c.save(); c.font = 'bold 15px sans-serif'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#000a'; c.fillStyle = '#ffe9a6';
    c.strokeText(names[L.w], x, cy - 44); c.fillText(names[L.w], x, cy - 44); c.restore();
  }

  const mapPrev = drawMap14;
  drawMap14 = function () {
    mapPrev.apply(this, arguments); if (!ok()) return;
    for (const q of props) {
      if (q.type === 'car') { if (q.alive) drawCar(q); }
      else if (q.type === 'chest') { if (!q.alive) drawChest(q); }   // 부서진 잔해는 바닥 층
      else if (q.alive) drawFurniture(q);
    }
  };
  const drawPrev = drawEnemy;
  drawEnemy = function (d) { if (d.sp30) { if (d.sp30.type === 'chest' && d.sp30.alive && d.sp30.body === d) drawChest(d.sp30); return; } return drawPrev.apply(this, arguments); };
  const airPrev = drawGun15;
  drawGun15 = function () {
    airPrev.apply(this, arguments); if (!ok()) return;
    for (const L of loot) drawLoot(L);
    for (const f of fx) {
      const q = f.t / f.life;
      if (f.chip) { c.save(); c.fillStyle = f.col; c.globalAlpha = 1 - q; c.translate(f.x, f.y); c.rotate(f.t * 12); c.fillRect(-8, -3, 16, 6); c.restore(); continue; }
      c.save(); c.globalAlpha = Math.min(1, 2 * (1 - q)); c.font = 'bold 24px sans-serif'; c.textAlign = 'center'; c.lineWidth = 5; c.strokeStyle = '#000b'; c.fillStyle = f.col;
      c.strokeText(f.text, f.x, f.y - q * 40); c.fillText(f.text, f.x, f.y - q * 40); c.restore();
    }
  };
  const stepPrev = enemyStep;
  enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !ended14) tick(enemyReal19 || dt); else if (!ok() && props.length) clearAll(); stepPrev.apply(this, arguments); };
  const resetPrev = reset14;
  reset14 = function () { clearAll(); held = null; mode = null; return resetPrev.apply(this, arguments); };   // 새 전투 = 임시 무기 끝 (출전 때 원래 장비로 다시 장착됨)

  window.StoryProps30 = { CH, shot, clearAll, held: () => held, mode: () => mode && { first: mode.first, chests: mode.chests }, pool: weaponPool, state: () => ({ key: builtFor, props: props.map(q => ({ type: q.type, alive: q.alive, fixed: !!q.fixed, item: q.item, hits: q.hits, hp: q.hp, x: q.x | 0, y: q.y | 0 })), loot: loot.map(L => ({ w: L.w, x: L.x | 0, y: L.y | 0 })) }), equipTemp };
})();
