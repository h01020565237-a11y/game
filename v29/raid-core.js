// 월드 레이드 공통 (v29 QA, 2026-12-13). 라이브 D:\game\index.html 레이드(지찬·지영)를 v29 엔진 위에 옮긴 것.
// 보스별 패턴은 raid-jichan.js / raid-jiyoung.js 가 RaidCore.register 로 붙인다. 이 파일은 그 밖의 공통 부분만 맡는다:
//   맵 그림·충돌(raid-maps.js), 보스 길찾기(A*), 180초 타이머, 아이템 2칸, 피해량 보급 게이지, 보라 오라, QA 조작.
// 라이브 입장 시 서버의 최대/잔여 HP 스냅샷을 1회 적용한다. 로컬 QA 기본값 100만.
(() => {
  'use strict';
  const MAPS = window.RAID_MAPS;
  // 라이브 → v29 거리 환산. 라이브 기본 이동 ≈136px/s, v29 달리기 205px/s → 1.5. 거리·속도에만 곱하고 시간·피해는 그대로 (인계서 9.2).
  const K = 1.5;
  const CFG = {
    duration: 180, hp: 1000000,
    bossScale: 1.82 * 2,          // 웨이브 지찬(1.82)의 2배 (사용자 결정 2026-12-13)
    pushR: 46,                    // 플레이어가 보스 발밑에 들어가지 못하는 거리
    // 피해량 보급 (인계서 4장). threshold = 18초 × 대표 DPS. 동기 평타만 약 130, 스킬 포함 약 250 으로 보고 임시 4500 (실측 후 확정).
    supply: { threshold: 4500, minGap: 1.5, maxGround: 3, maxPending: 2, ready: 0.6, near: [80 * K, 160 * K], pickR: 52 },
    navCell: 40,
  };
  // 라이브 RAID_ITEMS 중 레이드에서 떨어지는 것만. id 는 라이브 번호 그대로.
  const ITEMS = {
    1: { name: '에너지 드링크', icon: 'assets/raid/items/skill-009.png', desc: '10초 동안 이동속도 +20%' },
    2: { name: '치킨', icon: 'assets/raid/items/skill-010.png', desc: '지찬 근처에서 사용 · 5초 동안 먹느라 멈춤' },
    4: { name: '궁극기 충전팩', icon: 'assets/raid/items/skill-012.png', desc: '궁극기(R) 재사용 대기 30% 즉시 감소' },
    6: { name: '에너지 드링크', icon: 'assets/raid/items/energy-drink.webp', desc: '「좀 잘게…」 보호막 피해 +30% · 3초 (보호막 있을 때만)' },
    7: { name: '프라이팬', icon: 'assets/raid/items/frying-pan.webp', desc: '1.5초 안에 「따쉬!」를 맞으면 무효 · 지영 3초 그로기 (못 막으면 소모 안 됨)' },
  };
  const icons = {}; for (const [id, it] of Object.entries(ITEMS)) { const im = new Image(); im.src = it.icon; icons[id] = im; }

  const bosses = {};       // key → 보스 모듈
  const mapImgs = {}; const mapImg = k => mapImgs[k] ??= Object.assign(new Image(), { src: MAPS[k].src });
  let entryHP = null;
  let R = null;            // 진행 중 레이드 상태 (없으면 null)

  // ---------- 기하 ----------
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const angDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function inPoly(x, y, P) { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; }
  function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0; return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
  function aabb(P) { const xs = P.map(q => q[0]), ys = P.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  // 선분이 사각형(x0,y0,x1,y1)과 만나는지 (Liang–Barsky)
  function segRect(ax, ay, bx, by, r) {
    let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
    for (const [pp, qq] of [[-dx, ax - r[0]], [dx, r[2] - ax], [-dy, ay - r[1]], [dy, r[3] - ay]]) {
      if (pp === 0) { if (qq < 0) return false; continue; }
      const t = qq / pp; if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return true;
  }
  // 맵 정규화 좌표 → 월드 좌표
  function buildGeo(m) {
    const [w, h] = m.world, P = poly => poly.map(([u, v]) => [u * w, v * h]);
    const blocks = [...m.blocks, ...m.artProps].map(P);
    return {
      w, h, walk: P(m.walk), blocks, boxes: blocks.map(aabb),
      water: m.water.map(z => ({ slow: z.slow, poly: P(z.poly) })),
      covers: m.beamBlocks.map(i => aabb(P(m.blocks[i]))),
      pt: Object.fromEntries(Object.entries(m.points).map(([k, [u, v]]) => [k, { x: u * w, y: v * h }])),
    };
  }
  // 반지름 r 의 원이 걸을 수 있는 곳에 완전히 들어가는지
  function valid(x, y, r = 16) {
    const G = R.geo; if (!inPoly(x, y, G.walk)) return false;
    const W = G.walk; for (let i = 0, j = W.length - 1; i < W.length; j = i++) if (segDist(x, y, W[j][0], W[j][1], W[i][0], W[i][1]) < r) return false;
    for (const [x0, y0, x1, y1] of G.boxes) if (x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r) return false;
    for (const o of R.obstacles) if (Math.hypot(x - o.x, y - o.y) < o.r + r) return false;
    return true;
  }
  function waterAt(x, y) { let s = 1; for (const z of R.geo.water) if (inPoly(x, y, z.poly)) s = Math.min(s, z.slow); return s; }
  // (x,y) 근처에서 반지름 r 로 설 수 있는 자리
  function freeSpot(x, y, r = 16) {
    if (valid(x, y, r)) return { x, y };
    for (let d = 12; d < 600; d += 12) for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d }; if (valid(q.x, q.y, r)) return q; }
    return null;
  }
  function pathClear(a, q, r = 16) { const d = dist(a, q), n = Math.max(1, Math.ceil(d / 10)); for (let i = 1; i <= n; i++) if (!valid(a.x + (q.x - a.x) * i / n, a.y + (q.y - a.y) * i / n, r)) return false; return true; }

  // ---------- 보스 길찾기: 보스 반지름만큼 넓힌 격자에서 A*. 0.35초마다 또는 끼였을 때만 다시 찾는다 ----------
  function buildNav(r) {
    const s = CFG.navCell, cols = Math.ceil(R.geo.w / s), rows = Math.ceil(R.geo.h / s), ok = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) ok[j * cols + i] = valid((i + .5) * s, (j + .5) * s, r) ? 1 : 0;
    return { s, cols, rows, ok, r };
  }
  function cellOf(N, x, y) { return Math.max(0, Math.min(N.rows - 1, Math.floor(y / N.s))) * N.cols + Math.max(0, Math.min(N.cols - 1, Math.floor(x / N.s))); }
  function nearestOk(N, c) { if (N.ok[c]) return c; const ci = c % N.cols, cj = (c / N.cols) | 0; for (let d = 1; d < 30; d++) for (let j = cj - d; j <= cj + d; j++) for (let i = ci - d; i <= ci + d; i++) { if (i < 0 || j < 0 || i >= N.cols || j >= N.rows) continue; if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== d) continue; const k = j * N.cols + i; if (N.ok[k]) return k; } return -1; }
  function astar(N, from, to) {
    const a = nearestOk(N, cellOf(N, from.x, from.y)), b = nearestOk(N, cellOf(N, to.x, to.y)); if (a < 0 || b < 0) return null;
    const g = new Float32Array(N.ok.length).fill(Infinity), came = new Int32Array(N.ok.length).fill(-1), open = [a], bx = b % N.cols, by = (b / N.cols) | 0;
    const h = k => { const dx = Math.abs(k % N.cols - bx), dy = Math.abs(((k / N.cols) | 0) - by); return Math.max(dx, dy) + .414 * Math.min(dx, dy); };
    const f = new Float32Array(N.ok.length).fill(Infinity); g[a] = 0; f[a] = h(a); const closed = new Uint8Array(N.ok.length);
    for (let guard = 0; open.length && guard < 6000; guard++) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const k = open[bi]; open[bi] = open[open.length - 1]; open.pop();
      if (k === b) { const out = []; for (let c = k; c >= 0; c = came[c]) out.push({ x: (c % N.cols + .5) * N.s, y: (((c / N.cols) | 0) + .5) * N.s }); return out.reverse(); }
      closed[k] = 1; const ki = k % N.cols, kj = (k / N.cols) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ki + di, j = kj + dj; if (i < 0 || j < 0 || i >= N.cols || j >= N.rows) continue;
        const n = j * N.cols + i; if (!N.ok[n] || closed[n]) continue; if (di && dj && (!N.ok[kj * N.cols + i] || !N.ok[j * N.cols + ki])) continue;
        const ng = g[k] + (di && dj ? 1.414 : 1); if (ng < g[n]) { g[n] = ng; f[n] = ng + h(n); came[n] = k; if (!open.includes(n)) open.push(n); }
      }
    }
    return null;
  }
  // 보스를 (tx,ty) 쪽으로 한 걸음. 보이면 직진, 막히면 경로. 순간이동 없음.
  function walkTo(b, tx, ty, dt, spd) {
    const nav = b.nav ??= { path: null, i: 0, t: 0, sx: b.x, sy: b.y, st: 0 };
    nav.t -= dt; nav.st += dt;
    let stuck = false; if (nav.st >= .25) { stuck = Math.hypot(b.x - nav.sx, b.y - nav.sy) < 3; nav.sx = b.x; nav.sy = b.y; nav.st = 0; }
    const goal = { x: tx, y: ty };
    if (nav.t <= 0 || stuck) { nav.t = .35; nav.path = pathClear(b, goal, b.r) ? [goal] : astar(R.nav, b, goal) || [goal]; nav.i = 0; }
    let wp = nav.path[nav.i]; while (wp && nav.i < nav.path.length - 1 && Math.hypot(wp.x - b.x, wp.y - b.y) < CFG.navCell * .7) wp = nav.path[++nav.i];
    if (!wp) return false;
    const dx = wp.x - b.x, dy = wp.y - b.y, l = Math.hypot(dx, dy); if (l < 1) return false;
    const s = Math.min(l, spd * dt), nx = b.x + dx / l * s, ny = b.y + dy / l * s;
    if (valid(nx, ny, b.r)) { b.x = nx; b.y = ny; } else if (valid(nx, b.y, b.r)) b.x = nx; else if (valid(b.x, ny, b.r)) b.y = ny; else return false;
    face(b, Math.atan2(dy, dx)); b.moving = true; b.runT = (b.runT || 0) + dt; return true;
  }
  // v29 방향 번호: 0=아래(S) … 각도는 atan2(dx, dy) 기준 (index.html face19 와 같음)
  function face(b, ang) { b.ang = ang; b.dir = (Math.round(Math.atan2(Math.cos(ang), Math.sin(ang)) / (Math.PI / 4)) + 8) % 8; }
  // 플레이어·소환수 밀기 (벽에서 멈춤)
  function push(q, dx, dy, d) { const n = Math.hypot(dx, dy); if (n < .001) return; const steps = Math.max(1, Math.ceil(d / 6)), r = 16; for (let i = 0; i < steps; i++) { const x = q.x + dx / n * d / steps, y = q.y + dy / n * d / steps; if (!valid(x, y, r)) break; q.x = x; q.y = y; } }

  // ---------- 피해 ----------
  const pets = () => (typeof allies !== 'undefined' ? allies : []).filter(a => a.hp > 0 && a.t > 0  && !a.o?.ghost);
  // 플레이어에게 피해. 실제로 깎였으면 true. 회피·무적·방어는 v29 규칙 그대로 (damageEnemyVictim18)
  function hurt(amount, o = {}) {
    if (!R || R.ended || playerHP <= 0) return false; const before = playerHP; damageEnemyVictim18(p, amount);
    const hit = playerHP < before; if (hit && o.stun) { stunPlayer19(o.stun); if (o.label) text(p.x, p.y - 110, o.label, '#ffdd9c'); }
    return hit;
  }
  function hurtPets(amount, test) { for (const q of pets()) if (test(q)) damageEnemyVictim18(q, amount); }
  function text(x, y, t, color = '#fff', life = .9) { skillFx.push({ type: 'text', x, y, t: life, life, color, text: t }); }
  function shake(a) { if (typeof enabled === 'function' && !enabled('shake')) return; shakeLife = shakeLife = Math.max(shakeLife || 0, .25); shakeT = .25; shakeAmp = Math.max(shakeAmp, a); }
  function say(t, sec = 1.8) { R.banner = t; R.bannerT = sec; }
  const phase = () => { const q = R.boss.hp / R.boss.max; return q <= .1 ? 4 : q <= .3 ? 3 : q <= .7 ? 2 : 1; };

  // ---------- 보급 (피해량 게이지) ----------
  // 보스가 실제로 잃은 HP + 보호막 감소량을 프레임마다 재서 더한다. 모든 피해 경로(평타·스킬·소환수·도트)가 한 번씩만 들어오고,
  // 오버킬은 HP 가 0 에서 멈추므로 저절로 빠진다. 시스템 보너스(보호막 파괴 10,000)·QA 버튼 피해는 creditSkip 으로 뺀다.
  function creditDamage() {
    const b = R.boss, S = R.supply, hp = Math.max(0, b.hp), sh = raid16?.shield || 0;
    let got = Math.max(0, R.lastHP - hp) + Math.max(0, R.lastShield - sh);
    got -= R.creditSkip; R.creditSkip = 0; R.lastHP = hp; R.lastShield = sh;
    if (got <= 0 || R.ended) return;
    R.dealt += got; S.dmg += got;
    const T = CFG.supply.threshold, earned = Math.floor(S.dmg / T); S.dmg %= T;
    S.pending = Math.min(CFG.supply.maxPending, S.pending + earned);   // 상한을 넘는 몫은 쌓지 않는다 (무한 파밍 방지)
  }
  function supplySpot() {
    const [a, b] = CFG.supply.near;
    for (let i = 0; i < 40; i++) {
      const ang = Math.random() * Math.PI * 2, d = a + Math.random() * (b - a), q = { x: p.x + Math.cos(ang) * d, y: p.y + Math.sin(ang) * d };
      if (!valid(q.x, q.y, 24) || dist(q, R.boss) < R.boss.r + 60 || R.loot.some(l => dist(l, q) < 70) || R.def.danger?.(q)) continue;
      if (waterAt(q.x, q.y) < 1 && R.key === 'jichan' && Math.random() < .5) continue;
      if (pathClear(p, q, 16)) return q;
    }
    return null;
  }
  function tickSupply() {
    const S = R.supply; if (S.pending <= 0 || R.t < S.nextAt || R.loot.length >= CFG.supply.maxGround) return;
    const q = supplySpot(); if (!q) return;   // 자리가 없으면 토큰은 그대로 남긴다
    const table = R.def.drops, id = table[Math.floor(Math.random() * table.length)];
    R.loot.push({ x: q.x, y: q.y, id, readyAt: R.t + CFG.supply.ready, born: R.t });
    S.pending--; S.nextAt = R.t + CFG.supply.minGap; say('레이드 보급!', 1.2);
  }
  function tickLoot() {
    for (const l of R.loot) {
      if (R.t < l.readyAt || dist(l, p) > CFG.supply.pickR) continue;
      const i = R.items.indexOf(null); if (i < 0) continue;
      R.items[i] = l.id; l.taken = true; text(l.x, l.y - 40, ITEMS[l.id].name, '#ffe39a'); renderItems();
    }
    R.loot = R.loot.filter(l => !l.taken);
  }
  function useItem(i, at) {
    if (!R || R.ended || pause14 || enemyFailed) return false;
    const id = R.items[i]; if (id == null) return false;
    const ok = R.def.useItem?.(id, R, at) ?? commonItem(id);
    if (ok === true) { R.items[i] = null; renderItems(); }
    return ok === true;
  }
  function commonItem(id) {
    if (id === 1) { buff('speed', 10, 1.2); R.energy = 10; text(p.x, p.y - 110, '⚡ 이동 +20%', '#ffe79a'); return true; }
    if (id === 4) { const s = activeSkills()[2]; if (!s) return false; cooldowns[2] = Math.max(0, (cooldowns[2] || 0) - s.cd * .3); text(p.x, p.y - 110, '🔋 궁극기 -30%', '#9fe8ff'); return true; }
    return false;
  }

  // ---------- 화면 (HUD 는 기존 raid16 을 그대로 쓰고 보급·아이템만 더한다) ----------
  stage14.insertAdjacentHTML('beforeend', `<div id="raidSupply17" hidden><span id="raidSupplyText17">보급 0%</span><i><b id="raidSupplyFill17"></b></i></div>
<div id="raidItems17" hidden><button id="raidSlot17_0"></button><button id="raidSlot17_1"></button></div><div id="raidBanner17" hidden></div>`);
  const css = document.createElement('style');
  css.textContent = `#raidSupply17{position:absolute;top:calc(15% + 78px);left:50%;transform:translateX(-50%);width:30%;z-index:3;pointer-events:none;color:#ffe9b8;font-size:11px;text-align:center;text-shadow:0 1px 2px #000}
#raidSupply17 i{display:block;height:5px;margin-top:2px;background:#2b2416cc;border:1px solid #8a7044;border-radius:3px;overflow:hidden}#raidSupply17 b{display:block;height:100%;width:0;background:linear-gradient(90deg,#d9a441,#ffe08a)}
#raidSupply17.full span{color:#9fffb0}#raidSupply17[hidden],#raidItems17[hidden],#raidBanner17[hidden]{display:none}
#raidItems17{position:absolute;right:23%;bottom:6%;z-index:4;display:flex;gap:8px}
#raidItems17 button{width:58px;height:58px;border-radius:12px;border:2px solid #c9a46a;background:#1b2230d9;color:#fff;font-size:9px;padding:2px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px}
#raidItems17 button img{width:32px;height:32px;object-fit:contain}#raidItems17 button:disabled{opacity:.45}#raidItems17 button.armed{border-color:#ffe07a;box-shadow:0 0 10px #ffd34d}
#raidBanner17{position:absolute;top:calc(15% + 104px);left:50%;transform:translateX(-50%);z-index:3;pointer-events:none;color:#fff2cf;font-weight:bold;font-size:15px;text-shadow:0 2px 4px #000;white-space:nowrap}`;
  document.head.append(css);
  for (let i = 0; i < 2; i++) ui('raidSlot17_' + i).addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); useItem(i); });
  addEventListener('keydown', e => { if (R && !e.repeat && (e.code === 'Digit4' || e.code === 'Digit5')) { e.preventDefault(); useItem(e.code === 'Digit4' ? 0 : 1); } });
  function renderItems() {
    if (!R) return;
    for (let i = 0; i < 2; i++) {
      const el = ui('raidSlot17_' + i), id = R.items[i], it = ITEMS[id], key = (id ?? 'e') + ':' + (R.def.itemState?.(id, i, R) || '');
      if (el.dataset.k === key) continue; el.dataset.k = key;
      el.innerHTML = it ? `<img src="${it.icon}" alt=""><span>${it.name}</span>` : `<span>빈 슬롯 ${i + 1}</span>`;
      el.title = it ? it.name + ' · ' + it.desc : ''; el.disabled = !it || R.def.itemState?.(id, i, R) === 'off'; el.classList.toggle('armed', R.def.itemState?.(id, i, R) === 'armed');
    }
  }
  function updateHud() {
    if (!R) { for (const id of ['raidSupply17', 'raidItems17', 'raidBanner17']) ui(id).hidden = true; return; }
    const S = R.supply, full = S.pending >= CFG.supply.maxPending;
    ui('raidSupply17').hidden = ui('raidItems17').hidden = false; ui('raidSupply17').classList.toggle('full', full);
    ui('raidSupplyText17').textContent = full ? '보급 가득 참 · 대기 ' + S.pending : '보급 ' + Math.floor(S.dmg / CFG.supply.threshold * 100) + '%' + (S.pending ? ' · 대기 ' + S.pending : '');
    ui('raidSupplyFill17').style.width = (full ? 100 : S.dmg / CFG.supply.threshold * 100) + '%';
    const bn = ui('raidBanner17'); bn.hidden = !(R.bannerT > 0); if (!bn.hidden) bn.textContent = R.banner;
    ui('raidName16').textContent = R.def.name + ' · 월드 레이드';
    ui('raidStatus16').textContent = R.def.status?.(R) || '';
    ui('wave14').textContent = '월드 레이드'; ui('kills14').textContent = '내 피해 ' + Math.floor(R.dealt).toLocaleString();
    renderItems();
  }

  // ---------- 보라색 일렁이는 오라 (몸 그림을 한 색으로 칠해 겹겹이 흔들어 그림) ----------
  const AURA = { color: '#9b4dff', glow: '#c27bff', ember: '#e2b0ff' };
  const off = document.createElement('canvas'), offTint = document.createElement('canvas'), OS = 640, OK = .5, OY = .88;
  off.width = off.height = offTint.width = offTint.height = OS;
  function drawWithAura(b, paint, t, strength = 1) {
    // 1) 몸을 반 해상도로 따로 그려 보라 실루엣을 만든다
    const g = off.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, OS, OS); g.setTransform(OK, 0, 0, OK, OS / 2, OS * OY); paint(g);
    const q = offTint.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, OS, OS); q.drawImage(off, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = AURA.color; q.fillRect(0, 0, OS, OS);
    const W = OS / OK, X = b.x - W / 2, Y = b.y - W * OY;
    c.save(); c.globalCompositeOperation = 'lighter';
    // 발밑 빛
    const gr = c.createRadialGradient(b.x, b.y, 0, b.x, b.y, 170); gr.addColorStop(0, AURA.color + '88'); gr.addColorStop(1, AURA.color + '00');
    c.fillStyle = gr; c.beginPath(); c.ellipse(b.x, b.y, 170, 58, 0, 0, Math.PI * 2); c.fill();
    // 일렁임: 위로 갈수록 크게 흔들리는 실루엣 여러 겹
    for (let k = 0; k < 10; k++) {
      const ph = t * 2.6 + k * .9, sx = Math.sin(ph) * (7 + k * .9), sy = -((t * 30 + k * 11) % 40) - 4, grow = 1.02 + .045 * k / 10 + .02 * Math.sin(ph * 1.3);
      c.globalAlpha = (.09 + .05 * Math.sin(ph * .7)) * strength;
      c.drawImage(offTint, X + sx - W * (grow - 1) / 2, Y + sy - W * (grow - 1) * OY, W * grow, W * grow);
    }
    // 위로 피어오르는 불꽃
    c.fillStyle = AURA.ember;
    for (let i = 0; i < 16; i++) {
      const ph = (t * .55 + i * .113) % 1, x = b.x + Math.sin(i * 77.7) * 95 + Math.sin(t * 2 + i) * 10;
      c.globalAlpha = (1 - ph) * .75 * strength; c.beginPath(); c.ellipse(x, b.y - 30 - ph * 300, 3 + (1 - ph) * 4, 6 + (1 - ph) * 9, 0, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    // 2) 몸은 원래 해상도로 또렷하게
    c.save(); c.translate(b.x, b.y); paint(c); c.restore();
  }

  // ---------- v29 흐름에 끼우기 ----------
  function start(key) {
    const hp = entryHP?.key === key ? entryHP : null; entryHP = null;
    const def = bosses[key], m = MAPS[key]; if (!def || !m) return;
    targs = [];
    R = { key, def: null, geo: null, obstacles: [], t: 0, timer: CFG.duration, items: [null, null], loot: [], banner: '', bannerT: 0, ended: false,
      supply: { dmg: 0, pending: 0, nextAt: 0 }, dealt: 0, creditSkip: 0, energy: 0, fx: [] };
    R.geo = buildGeo(m); window.raidWorld = { w: R.geo.w, h: R.geo.h, key };
    const sp = R.geo.pt.boss, pp = R.geo.pt.player;
    const d = spawnEnemy(def.kind, sp.x, sp.y); d.max = hp?.maxHP ?? CFG.hp; d.hp = d.whiteHP = hp?.startedHP ?? d.max; d.r = def.radius; d.raid17 = true; R.def = def; R.boss = d; R.lastHP = d.hp; R.lastShield = 0;
    p.x = pp.x; p.y = pp.y; p.dir = 4;
    R.nav = buildNav(d.r);
    raid16 = { d, time: CFG.duration, white: d.max, shield: 0, name: def.name };
    def.setup?.(R);
    if (def.introScene && !window.raidSkipIntro) beginIntro(); else say(def.intro || def.name + ' 레이드 시작!', 2.4);
    updateEnemyHUD();
  }
  function stop() { if (R?.intro) { ui('raidIntro17').hidden = true; document.body.classList.remove('raidIntro17'); } R = null; window.raidWorld = null; updateHud(); }
  function finish(title) {
    if (!R || R.ended) return; R.ended = true; enemyPause = true; clearInput();
    const sec = Math.round(CFG.duration - R.timer);
    result14(title);
    ui('choices14').textContent = `준 피해 ${Math.floor(R.dealt).toLocaleString()} · ${Math.floor(sec / 60)}분 ${sec % 60}초 · 보급 수령 ${R.supplyGot || 0}회`;
    // 보물상자 정산 (wear27.js). R.ended 로 한 판에 한 번만.
    const loot = window.Wear27?.settleRaid({ boss: R.key, dealt: R.dealt, killed: R.boss.hp <= 0 });
    if (loot) ui('choices14').textContent += ' · ' + loot;
    window.Mission28?.onRaid();   // 일일 미션·이벤트 '월드 레이드 참여'
  }
  function tick(dt) {
    if (!R || R.ended || !(dt > 0)) return;
    if (R.intro) { R.bannerT = Math.max(0, R.bannerT - dt); tickIntro(dt); return; }
    const b = R.boss; R.t += dt; R.bannerT = Math.max(0, R.bannerT - dt); R.energy = Math.max(0, R.energy - dt);
    R.timer = Math.max(0, R.timer - dt);
    creditDamage();
    if (b.hp <= 0) { finish(R.def.name + ' 토벌 성공!'); return; }
    if (R.timer <= 0) { finish('레이드 종료 · 시간 종료'); return; }
    const before = R.loot.length; tickSupply(); if (R.loot.length > before) R.supplyGot = (R.supplyGot || 0) + 1; tickLoot();
    b.moving = false;
    R.def.tick(R, dt);
    // 플레이어를 보스 발밑에서 밀어낸다 (보스가 이동한 뒤)
    const l = dist(p, b), pr = CFG.pushR; if (l < pr) { const a = l > .1 ? Math.atan2(p.y - b.y, p.x - b.x) : Math.PI / 2; const x = b.x + Math.cos(a) * pr, y = b.y + Math.sin(a) * pr; if (valid(x, y, 14)) { p.x = x; p.y = y; } }
    if (!b.moving) b.runT = 0;
    if (enemyFailed) finish('레이드 종료 · 쓰러짐');
  }

  const prevValid = valid14; valid14 = function (x, y, r = 16) { return R ? inGateLane(x, y) || valid(x, y, r) : prevValid(x, y, r); };
  const prevSpeed = skillMoveSpeed; skillMoveSpeed = function () { const s = prevSpeed(); return R && R.key === 'jichan' ? s * waterAt(p.x, p.y) : s; };
  const prevStep = enemyStep; enemyStep = function (dt) { if (R) { tick(dt); return; } return prevStep(dt); };
  const prevTick = tick14; tick14 = function (dt) { if (R && raid16) raid16.time = Math.max(1, R.timer) + dt; prevTick(dt); if (R && raid16) raid16.time = R.timer; };
  const prevReset = resetEnemy; resetEnemy = function () {
    const key = enemyMode === 'raid_jichan' ? 'jichan' : enemyMode === 'raid_jiyoung' ? 'jiyoung' : null;
    if (R) stop();
    prevReset();
    if (key) start(key);
  };
  const prevHUD = updateEnemyHUD; updateEnemyHUD = function () { prevHUD(); updateHud(); if (R && R.boss.hp <= 0 && !R.ended) finish(R.def.name + ' 토벌 성공!'); };
  const prevImmune = immune19; immune19 = d => prevImmune(d) || !!d?.raid17;
  const prevMap = drawMap14; drawMap14 = function () {
    if (!R) return prevMap();
    const im = mapImg(R.key);
    if (im.complete && im.naturalWidth) { c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, R.geo.w, R.geo.h); c.imageSmoothingEnabled = false; } else { c.fillStyle = '#2a2633'; c.fillRect(0, 0, R.geo.w, R.geo.h); }
    drawGateOpen();
    if (R.debug) drawDebug();
    for (const l of R.loot) drawLoot(l);
    R.def.drawFloor?.(R);
  };
  const prevEnemy = drawEnemy; drawEnemy = function (d) {
    if (!R || d !== R.boss) return prevEnemy(d);
    if (d.dead > 0 && !R.ended) return;
    R.def.drawBoss(R, d);
  };
  const prevAir = drawGun15; drawGun15 = function () { prevAir(); if (R) { R.def.drawAir?.(R); drawIntroBubble(); } };
  const prevDraw = draw; draw = function () { prevDraw(); if (R && enemyFailed && !R.ended) finish('레이드 종료 · 쓰러짐'); };
  // QA 피해 버튼(HP -25%)은 보급 게이지에 넣지 않는다
  if (window.qa16) { const prevQA = qa16.raidDamage; qa16.raidDamage = n => { prevQA(n); if (R) { R.lastHP = R.boss.hp; R.lastShield = raid16?.shield || 0; } }; }

  function drawLoot(l) {
    const ready = R.t >= l.readyAt, bob = Math.sin((R.t - l.born) * 4) * 4, im = icons[l.id];
    c.save(); c.translate(l.x, l.y);
    c.fillStyle = '#ffd96a33'; c.strokeStyle = ready ? '#ffe9a0' : '#ffe9a066'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 30, 12, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.globalAlpha = ready ? 1 : .55; if (im?.naturalWidth) { c.imageSmoothingEnabled = true; c.drawImage(im, -22, -52 + bob, 44, 44); }
    c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.textAlign = 'center'; c.fillText(ITEMS[l.id].name, 0, -58 + bob); c.restore();
  }
  function drawDebug() {
    const G = R.geo, P = (pts, stroke, fill) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = stroke; c.lineWidth = 3; c.stroke(); };
    c.save(); P(G.walk, '#3f3'); for (const b of G.blocks) P(b, '#f33', '#f333'); for (const z of G.water) P(z.poly, '#39f', '#39f3');
    for (const r of G.covers) { c.strokeStyle = '#f3f'; c.lineWidth = 4; c.strokeRect(r[0], r[1], r[2] - r[0], r[3] - r[1]); }
    const n = R.boss.nav; if (n?.path) { c.strokeStyle = '#ff0'; c.lineWidth = 3; c.beginPath(); c.moveTo(R.boss.x, R.boss.y); for (const q of n.path.slice(n.i)) c.lineTo(q.x, q.y); c.stroke(); }
    c.strokeStyle = '#fff'; c.beginPath(); c.arc(R.boss.x, R.boss.y, R.boss.r, 0, Math.PI * 2); c.stroke(); c.restore();
  }

  // ---------- 입장 연출 (2026-12-13 사용자 요청) ----------
  // 하단 입구를 클로즈업 → 우리 캐릭터가 걸어 들어옴 → (지찬: 철문 쾅) → 보스 클로즈업 + 대사 → 보스가 걸어 내려옴 → 가운데에서 "전투 시작!"
  // 연출 중엔 타이머·피격·보스 공격이 멈춘다. 건너뛰기 = 마지막 상태로 바로.
  const INTRO = { zoomIn: 1.55, walkPad: .25, gateClose: .45, pan: .8, line: 1.6, bossWalkSpd: 150, back: .7, banner: 1.2 };
  stage14.insertAdjacentHTML('beforeend', `<div id="raidIntro17" hidden><i></i><i></i><button id="raidSkip17">건너뛰기 ▶▶</button></div>`);
  css.textContent += `#raidIntro17{position:absolute;inset:0;z-index:6;pointer-events:none}#raidIntro17[hidden]{display:none}
#raidIntro17 i{position:absolute;left:0;right:0;height:9%;background:#000;transition:height .4s}#raidIntro17 i:first-child{top:0}#raidIntro17 i:nth-child(2){bottom:0}
#raidSkip17{position:absolute;right:3%;bottom:11%;pointer-events:auto;padding:8px 14px;border-radius:18px;border:1px solid #d9b77a;background:#151a24dd;color:#ffe9b8;font-weight:bold;font-size:13px}
body.raidIntro17 :is(#raid16,#raidSupply17,#raidItems17,.skillbar,.mobile,#hud14,#inventory14,#joy14,#dash14btn,#settings14,#skillInfoToggle,#openMenu21){visibility:hidden}`;
  ui('raidSkip17').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); skipIntro(); });
  const pt = (u, v) => ({ x: u * R.geo.w, y: v * R.geo.h });
  function beginIntro() {
    const I = R.def.introScene, G = R.geo, b = R.boss;
    const from = G.pt[I.from], to = pt(...I.to), gate = G.pt.gate, start = G.pt.player;
    R.intro = { t: 0, step: 'walk', from, to, gate, start, lines: I.lines, line: -1, lineT: 0, gateOpen: !!I.gate, focus: { x: gate.x, y: gate.y - 120 }, zoom: INTRO.zoomIn, stepT: 0 };
    b.x = from.x; b.y = from.y; RC_face(b, Math.PI / 2);
    p.x = gate.x; p.y = gate.y; p.dir = 0;
    ui('raidIntro17').hidden = false; document.body.classList.add('raidIntro17');
  }
  const RC_face = (b, a) => face(b, a);
  function endIntro() {
    const I = R.intro; if (!I) return;
    const b = R.boss; b.x = I.to.x; b.y = I.to.y; RC_face(b, Math.atan2(I.start.y - b.y, I.start.x - b.x)); b.moving = false; b.runT = 0;
    if (I.step === 'walk' || dist(p, I.start) > 4) { p.x = I.start.x; p.y = I.start.y; }
    joy14.x = joy14.y = 0; R.intro = null; R.nav = buildNav(b.r); b.nav = null;
    ui('raidIntro17').hidden = true; document.body.classList.remove('raidIntro17');
    say('전투 시작!', INTRO.banner); shake(5);
  }
  function skipIntro() { if (R?.intro) { R.intro.step = 'done'; endIntro(); } }
  const ease = (a, b, k) => a + (b - a) * Math.min(1, k);
  function tickIntro(dt) {
    const I = R.intro, b = R.boss; I.t += dt; I.stepT += dt;
    clearInput(); joy14.x = joy14.y = 0;
    if (I.step === 'walk') {   // 우리 캐릭터가 입구에서 걸어 들어옴 (실제 이동·걷기 모션)
      const dy = I.start.y - p.y; if (Math.abs(dy) > 6) { joy14.y = Math.sign(dy); joy14.x = Math.max(-1, Math.min(1, (I.start.x - p.x) / 40)); }
      I.focus.x = ease(I.focus.x, p.x, dt * 4); I.focus.y = ease(I.focus.y, p.y - 60, dt * 4);
      if (Math.abs(dy) <= 6) { I.step = 'gate'; I.stepT = 0; }
    } else if (I.step === 'gate') {   // 지찬: 철문 끼이익→쾅
      if (I.gateOpen && I.stepT >= INTRO.gateClose) { I.gateOpen = false; shake(7); text(I.gate.x, I.gate.y - 160, '쾅!', '#ffd08a', 1); }
      if (I.stepT >= INTRO.gateClose + INTRO.walkPad) { I.step = 'pan'; I.stepT = 0; }
    } else if (I.step === 'pan') {   // 보스 클로즈업
      const k = I.stepT / INTRO.pan; I.focus.x = ease(I.focus.x, b.x, k); I.focus.y = ease(I.focus.y, b.y - 150, k); I.zoom = ease(I.zoom, INTRO.zoomIn * 1.1, k);
      if (k >= 1) { I.step = 'talk'; I.stepT = 0; I.line = 0; I.lineT = 0; }
    } else if (I.step === 'talk') {   // 가소롭다는 대사
      I.lineT += dt; if (I.lineT >= INTRO.line) { I.line++; I.lineT = 0; if (I.line >= I.lines.length - 1) { I.step = 'come'; I.stepT = 0; } }
    } else if (I.step === 'come') {   // 뚜벅뚜벅 내려옴 (마지막 대사를 하면서)
      I.lineT += dt; const dx = I.to.x - b.x, dy = I.to.y - b.y, l = Math.hypot(dx, dy), s = Math.min(l, INTRO.bossWalkSpd * dt);
      if (l > 2) { b.x += dx / l * s; b.y += dy / l * s; RC_face(b, Math.atan2(dy, dx)); b.moving = true; b.runT = (b.runT || 0) + dt; }
      I.focus.x = ease(I.focus.x, b.x, dt * 3); I.focus.y = ease(I.focus.y, b.y - 150, dt * 3); I.zoom = ease(I.zoom, 1.25, dt * .9);
      if (l <= 2) { b.moving = false; I.step = 'back'; I.stepT = 0; }
    } else if (I.step === 'back') {   // 카메라가 평소 거리로
      const k = Math.min(1, I.stepT / INTRO.back) ** 2; I.zoom = ease(I.zoom, 1, k); I.focus.x = ease(I.focus.x, p.x, k); I.focus.y = ease(I.focus.y, p.y, k);
      if (k >= 1) { I.step = 'done'; endIntro(); }
    }
  }
  // 연출 중 카메라: 초점·확대만 바꾼다 (월드 좌표는 그대로)
  const prevCam = camera14; camera14 = function () {
    prevCam(); const I = R?.intro; if (!I) return;
    const z = cam.z * I.zoom; cam.z = z;
    cam.x = clamp(480 - I.focus.x * z, Math.min(0, 960 - R.geo.w * z), 0); cam.y = clamp(300 - I.focus.y * z, Math.min(0, 600 - R.geo.h * z), 0);
  };
  // 입구 통로: 연출 중에만 철문 앞~시작 위치까지 걸을 수 있다
  const inGateLane = (x, y) => R?.intro && Math.abs(x - R.intro.gate.x) < 70 && y > R.intro.start.y - 20 && y < R.intro.gate.y + 30;
  function drawGateOpen() {
    const I = R?.intro; if (!I?.gateOpen) return; const g = R.def.introScene.gate; if (!g) return;
    const x0 = g[0] * R.geo.w, y0 = g[1] * R.geo.h, x1 = g[2] * R.geo.w, y1 = g[3] * R.geo.h, gr = c.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, '#05040a'); gr.addColorStop(1, '#2a2230'); c.save(); c.fillStyle = gr; c.beginPath(); c.roundRect(x0, y0, x1 - x0, y1 - y0, [90, 90, 0, 0]); c.fill(); c.restore();
  }
  function drawIntroBubble() {
    const I = R?.intro; if (!I || I.line < 0 || I.line >= I.lines.length) return;
    const b = R.boss, line = I.lines[I.line], pop = Math.min(1, I.lineT / .12), size = 30;
    c.save(); c.font = `900 ${size}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(line).width + 34, h = size + 24, x = b.x + 120, y = b.y - 330;
    c.translate(x, y); c.scale(.6 + .4 * pop, .6 + .4 * pop);
    const shape = () => { c.beginPath(); c.roundRect(0, -h / 2, w, h, 14); c.moveTo(6, -9); c.lineTo(-26, 16); c.lineTo(6, 12); c.closePath(); };
    c.lineJoin = 'round'; c.strokeStyle = '#2a1f25'; c.lineWidth = 7; shape(); c.stroke(); c.fillStyle = '#fffaf0'; shape(); c.fill('nonzero');
    c.fillStyle = '#6a2bb0'; c.fillText(line, w / 2, 1); c.restore();
  }

  // ---------- QA 메뉴 (설정 창에 줄 하나 더) ----------
  const prevSettings = showSettings15; showSettings15 = function () {
    prevSettings(); if (!R) return;
    const row = document.createElement('div'); row.className = 'settingsRow15';
    row.innerHTML = '<b>레이드 QA</b><button data-r="p2">HP 70%</button><button data-r="p3">HP 30%</button><button data-r="p4">HP 10%</button><button data-r="sup">보급 +1</button><button data-r="dbg">충돌 보기</button>';
    row.onclick = e => { const k = e.target.dataset?.r; if (!k) return; if (k === 'sup') RaidQA.supply(); else if (k === 'dbg') R.debug = !R.debug; else RaidQA.hp({ p2: .7, p3: .3, p4: .1 }[k]); };
    ui('choices14').append(row);
    const pats = R.def.patterns || []; if (pats.length) {
      const r2 = document.createElement('div'); r2.className = 'settingsRow15'; r2.innerHTML = '<b>패턴 강제</b>' + pats.map(k => `<button data-p="${k}">${R.def.patternNames?.[k] || k}</button>`).join('');
      r2.onclick = e => { const k = e.target.dataset?.p; if (k) { RaidQA.force(k); } }; ui('choices14').append(r2);
    }
  };

  window.RaidCore = {
    K, CFG, ITEMS,
    setEntryHP(key, maxHP, startedHP) {
      entryHP = null;
      if (['jichan','jiyoung'].includes(key) && Number.isSafeInteger(maxHP) && maxHP > 0 && Number.isSafeInteger(startedHP) && startedHP > 0 && startedHP <= maxHP) entryHP = { key, maxHP, startedHP };
    },
    register(key, def) { bosses[key] = def; },
    // 레이드 입장 화면용 안내: 보스 스킬(def.guide) + 떨어지는 아이템(def.drops). day = 'YYYY-MM-DD' (지찬은 날짜별 3패턴)
    guide(key, day) { const d = bosses[key]; if (!d) return null; return { skills: d.guide?.(day) || [], items: (d.drops || []).map(id => ITEMS[id]).filter(Boolean) }; },
    get R() { return R; },
    dist, angDelta, segRect, inPoly, valid, freeSpot, pathClear, walkTo, face, push, hurt, hurtPets, pets, text, shake, say, phase, waterAt, drawWithAura, renderItems,
  };
  // 자동 테스트용
  window.RaidQA = {
    state: () => R && { key: R.key, hp: R.boss.hp, max: R.boss.max, shield: raid16?.shield || 0, timer: R.timer, phase: phase(), supply: { ...R.supply }, items: [...R.items], loot: R.loot.length, dealt: R.dealt, boss: { x: R.boss.x, y: R.boss.y, r: R.boss.r }, player: { x: p.x, y: p.y, hp: playerHP }, ended: R.ended, ...(R.def.qaState?.(R) || {}) },
    hp: ratio => { if (!R) return; R.boss.hp = R.boss.max * ratio; R.lastHP = R.boss.hp; updateEnemyHUD(); },
    supply: () => { if (R) R.supply.pending = Math.min(CFG.supply.maxPending, R.supply.pending + 1); },
    credit: n => { if (R) { R.boss.hp -= n; } },       // 플레이어 피해처럼 깎기 (게이지에 들어감)
    give: (id, slot = 0) => { if (R) { R.items[slot] = id; renderItems(); } },
    use: i => useItem(i),
    skipIntro: () => skipIntro(),
    intro: () => R?.intro && { step: R.intro.step, line: R.intro.line, t: R.intro.t },
    force: k => R?.def.force?.(R, k),
    debug: on => { if (R) R.debug = on; },
    valid: (x, y, r) => R && valid(x, y, r),
  };
})();
