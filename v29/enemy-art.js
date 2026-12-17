// 11~29웨이브 일반 적의 카툰 그림 (챗지피티 그림, 5방향 + 좌우 뒤집기). 그림만 바꾸고 판정·속도는 건드리지 않는다.
// 새 적은 tools/enemy-art 로 굽기만 하면 enemy-art-data.js 에 추가된다.
(() => {
  'use strict';
  const S = window.CartoonSheets, DATA = window.EnemyArtData || {};
  const BASE_SCALE = 0.351, CAMERA = Math.sin(25 * Math.PI / 180);
  const HIT_TIME = 0.22, DEAD_TIME = 1.25, FALL_TIME = 0.16, FADE = 0.26, STRIDE = 0.63, STRIKE_HOLD = 0.34;
  const RUN = ['run1', 'run2', 'run3', 'run2'];
  const images = {}, views = new WeakMap(), failed = [];
  // 같은 그림을 쓰는 적. 원피스 여성(지찬 동행)은 노래하는 여성 그림을 쓴다.
  const SAME_ART = { escort: 'singer' };
  const artOf = kind => SAME_ART[kind] || kind;

  const yawOf = d => S.yawOf(Math.sin(d.angle || 0), Math.cos(d.angle || 0));
  function viewOf(d) { let v = views.get(d); if (!v) views.set(d, v = { yaw: yawOf(d), hp: d.hp, hit: 0, idle: (d.id || 0) * 0.37 % 2, strike: 0 }); return v; }
  function update(enemies, dt) {
    for (const d of enemies) {
      if (!DATA[artOf(d.kind?.replace('_elite', ''))] || d.dead > 0 || d.stop > 0) continue;
      const v = viewOf(d); v.yaw = S.turn(v.yaw, yawOf(d), dt); v.idle += dt; v.hit = Math.max(0, v.hit - dt);
      v.strike = d.phase === 'attack' && d.hitDone ? v.strike + dt : 0;
      if (d.hp < v.hp) v.hit = HIT_TIME; v.hp = d.hp;
    }
  }
  // 때리는 그림은 실제 판정(hitDone)이 난 순간에 바뀐다.
  function poseOf(d, v) {
    // 경기장 일반 적은 hitDone 대신 arena20.n 으로 실제 발사/타격을 관리한다.
    // 세 장 연속 투척은 각 발사 사이에 준비 그림으로 돌아가게 한다.
    if (d.phase === 'attack' && d.arena20) {
      const a = d.arena20;
      if (!a.n) return 'attack1';
      const elapsed = a.t - (a.wind + (a.n - 1) * .16);
      if (a.type === 'cards' && a.n < 3) return elapsed < .09 ? 'attack2' : 'attack1';
      return elapsed < STRIKE_HOLD ? 'attack2' : 'idle';
    }
    if (d.phase === 'attack') return !d.hitDone ? 'attack1' : v.strike < STRIKE_HOLD ? 'attack2' : 'idle';
    if (v.hit > 0) return 'hit';
    if (d.phase === 'run') return RUN[Math.floor(S.fraction(d.runT / STRIDE) * 4)];
    return 'idle';
  }
  // 8방향 중 왼쪽 셋은 오른쪽 그림을 뒤집는다. 화면에 보이는 각도를 기준으로 고른다.
  function facing(yaw) {
    const dir = (Math.round(Math.atan2(Math.sin(yaw) / CAMERA, Math.cos(yaw)) / (Math.PI / 4)) + 8) % 8;
    return dir > 4 ? [8 - dir, -1] : [dir, 1];
  }
  function paint(c, kind, pose, yaw, x, y, scale, stretch = 1) {
    const [dir, flip] = facing(yaw), [sx, sy, w, h, ax, ay] = DATA[kind][pose][dir], z = BASE_SCALE * scale;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.translate(x, y); c.scale(flip * z, z * stretch); c.drawImage(images[kind], sx, sy, w, h, -ax, -ay, w, h); c.restore();
  }
  // 적 위치로 옮겨진 좌표에서 그린다. 그림이 없으면 false 를 돌려 다음 그림을 쓰게 한다.
  function draw(c, d, kind, scale) {
    kind = artOf(kind); if (!images[kind]) return false;
    // artPose: 적 모듈이 기본 규칙 대신 보여 줄 동작을 정할 때 (예: 팽고팽고 돌진·회전 내내 attack2)
    const v = viewOf(d), pose = d.artPose && DATA[kind][d.artPose] ? d.artPose : poseOf(d, v), lift = pose === 'run2' ? 2.5 * scale : 0;
    paint(c, kind, pose, v.yaw, 0, -lift, scale, pose === 'idle' ? 1 + 0.012 * Math.sin(v.idle * Math.PI) : 1); return true;
  }
  function drawDead(c, d, kind, scale) {
    kind = artOf(kind); if (!images[kind]) return false;
    c.save(); c.globalAlpha *= Math.min(1, d.dead / FADE);
    paint(c, kind, DEAD_TIME - d.dead < FALL_TIME ? 'hit' : 'dead', viewOf(d).yaw, d.x, d.y, scale); c.restore(); return true;
  }
  async function loadAll() {
    if (!S.enabled) return;
    for (const kind of Object.keys(DATA)) {
      try { const im = new Image(); im.src = `assets/enemies/${kind}.webp`; await im.decode(); images[kind] = im; }
      catch (e) { failed.push(kind); console.error('[적 그림 불러오기 실패]', kind, e); }
    }
  }
  window.EnemyArt = { update, draw, drawDead, poseOf: d => poseOf(d, viewOf(d)), ready: loadAll(), status: () => ({ loaded: Object.keys(images), failed: [...failed] }) };
})();