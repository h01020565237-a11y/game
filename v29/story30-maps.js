// 스토리 영입전 맵 (2026-12-14, Juyeop_Story_Claude_v3.zip MAPS.md 기준).
// - 원본 좌표(이미지 픽셀, 좌상단 원점) × K 로 월드를 만든다. 사용자 결정: K = 1.5 (v29 캐릭터 키 약 120 에 맞춤).
//   K 하나만 바꾸면 그림·벽·출현점·물·미로 숨숲/출구가 같이 바뀐다.
// - 레이드와 같은 방식: window.raidWorld(월드 크기) + valid14(충돌) + drawMap14(그림)를 스토리 판일 때만 바꾼다.
//   스토리 판이 아니면(StoryRun30.active() 가 거짓) 원래 웨이브·레이드 동작 그대로.
// - 런타임 물체(재한 차량, 경찬 책상·의자, 보물상자)는 story30-props.js. 고정(fixed) 물체는 원본대로 walls 에 들어 있고,
//   부술 수 있는 물체는 blockers 에 들어가 이동(반지름 8 이상)만 막는다.
(() => {
  'use strict';
  const K = 1.5;
  const RAW = window.STORY_MAPS30 || {};
  const blockers = [];   // {x1,y1,x2,y2} — story30-props.js 가 넣고 뺀다
  const cache = {}, img = {};

  function geo(key) {
    if (cache[key]) return cache[key];
    const m = RAW[key]; if (!m) return null;
    const pt = ([x, y]) => ({ x: x * K, y: y * K });
    let water = null;
    if (m.water) {   // 6px 칸 비트 마스크(MSB 먼저) — 상훈 해변 서쪽 288px 바다
      const bin = atob(m.water.bits), cols = m.water.cols, n = m.water.cells, bits = new Uint8Array(n);
      for (let i = 0; i < n; i++) bits[i] = (bin.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;
      water = { bits, cols, rows: Math.ceil(n / cols), cell: 6 * K };
    }
    const box = r => r && { x: (r[0] + r[2] / 2) * K, y: (r[1] + r[3] / 2) * K, w: r[2] * K, h: r[3] * K };
    const g = {
      key, name: m.name, w: m.width * K, h: m.height * K, src: m.background,
      walls: m.walls.map(([x, y, w, h]) => [x * K, y * K, (x + w) * K, (y + h) * K]),
      water, player: pt(m.playerSpawn), boss: pt(m.bossSpawn), spawns: (m.enemySpawns || []).map(pt), spawnMin: (m.spawnMin || 260) * K,
      bushes: (m.bushes || []).map(box), exit: box(m.dgExit), patrols: (m.dgPatrols || []).map(r => r.map(pt)),
    };
    g.world = { w: g.w, h: g.h, key: 'story:' + key, story: true };
    return (cache[key] = g);
  }

  let cur = null;
  const on = () => !!cur && !!window.StoryRun30?.active?.();
  // 레이드가 쓰는 window.raidWorld 를 가로챈다: 레이드 값이 있으면 그것, 아니면 스토리 판일 때 스토리 월드.
  let raidVal = window.raidWorld || null;
  Object.defineProperty(window, 'raidWorld', { configurable: true, get() { return raidVal || (on() ? cur.world : null); }, set(v) { raidVal = v; } });

  function waterAt(x, y) {
    const W = cur?.water; if (!W) return false;
    const c = Math.floor(x / W.cell), r = Math.floor(y / W.cell);
    return c >= 0 && r >= 0 && c < W.cols && r < W.rows && !!W.bits[r * W.cols + c];
  }
  function valid(x, y, r = 16) {
    const g = cur; if (x < r || y < r || x > g.w - r || y > g.h - r) return false;
    for (const [a, b, c2, d] of g.walls) if (x > a - r && x < c2 + r && y > b - r && y < d + r) return false;
    if (r >= 8) {   // 바다·부술 수 있는 물체: 이동은 막고, 탄(r<8)은 통과(물체 몸에 맞음)
      if (waterAt(x, y)) return false;
      for (const b of blockers) if (x > b.x1 - r && x < b.x2 + r && y > b.y1 - r && y < b.y2 + r) return false;
    }
    return true;
  }
  const prevValid = valid14;
  valid14 = function (x, y, r = 16) { return on() && !raidVal ? valid(x, y, r) : prevValid(x, y, r); };

  const prevMap = drawMap14;
  drawMap14 = function () {
    if (!on() || raidVal) return prevMap.apply(this, arguments);
    const im = img[cur.key];
    if (im?.complete && im.naturalWidth) { c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, cur.w, cur.h); c.imageSmoothingEnabled = false; }
    else { c.fillStyle = '#2a2633'; c.fillRect(0, 0, cur.w, cur.h); }
  };

  function load(key) {
    const g = geo(key); if (!g) return Promise.reject(Error('스토리 맵 없음: ' + key));
    if (img[key]?.complete && img[key].naturalWidth) return Promise.resolve(img[key]);
    return new Promise((res, rej) => { const im = img[key] = new Image(); im.onload = () => res(im); im.onerror = () => rej(Error('맵 그림 실패: ' + g.src)); im.src = g.src; });
  }
  // 현재 맵 + 다음 전환 맵만 디코딩해 둔다 (MAPS.md: 교회 전환·대건 맵 교체 때 이전 캐시 해제)
  function keep(keys) { for (const k of Object.keys(img)) if (!keys.includes(k)) { img[k].src = ''; delete img[k]; } }

  function use(key) {
    cur = geo(key); if (!cur) throw Error('스토리 맵 없음: ' + key);
    exit14 = false; try { navCache15 = null; } catch (_) { }
    return cur;
  }
  function off() { cur = null; blockers.length = 0; try { navCache15 = null; } catch (_) { } }

  // 빈 자리 찾기 (점프 착지·보호 대상·출현점이 벽에 걸렸을 때)
  function free(x, y, r = 24) {
    if (valid14(x, y, r)) return { x, y };
    for (let d = 12; d < 400; d += 12) for (let a = 0; a < 16; a++) {
      const xx = x + Math.cos(a / 16 * Math.PI * 2) * d, yy = y + Math.sin(a / 16 * Math.PI * 2) * d;
      if (valid14(xx, yy, r)) return { x: xx, y: yy };
    }
    return null;
  }
  // 적 출현점: 맵의 enemySpawns 중 플레이어에서 spawnMin 이상 떨어지고 붐비지 않은 곳
  function pick(list) {
    const g = cur; const pts = (list || g.spawns).slice().sort(() => Math.random() - .5);
    const busy = q => targs.some(t => !t.dead && Math.hypot(t.x - q.x, t.y - q.y) < 48);
    for (const minD of [g.spawnMin, g.spawnMin * .6, 0]) for (const q of pts) {
      const f = free(q.x, q.y, 22); if (f && Math.hypot(f.x - p.x, f.y - p.y) >= minD && !busy(f)) return f;
    }
    return null;
  }

  window.StoryMaps30 = { K, blockers, geo, load, keep, use, off, free, pick, waterAt, get cur() { return cur; }, get on() { return on(); } };
})();
