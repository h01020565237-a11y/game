// 카툰 적 (v1.3 그림: 불리·검·배트). 그림만 바꾸며 판정·속도·공격 시간은 건드리지 않는다.
// 새 적 그림이 생기면 cartoon-sheets-data.js 의 enemies 에 칸 정보를 추가하면 된다.
(() => {
  'use strict';
  const S = window.CartoonSheets, ART = window.CartoonSheetData.enemies;
  const BASE_SCALE = 0.351, ANCHOR = 261;   // v29 적과 같은 키, 같은 발 위치
  const HIT_TIME = 0.22, DEAD_TIME = 1.25, FADE = 0.26;
  const sheets = {}, views = new WeakMap(), failed = [];

  const angleYaw = d => S.yawOf(Math.sin(d.angle || 0), Math.cos(d.angle || 0));
  function viewOf(d) {
    let v = views.get(d);
    if (!v) views.set(d, v = { yaw: angleYaw(d), hp: d.hp, hit: 0, idle: 0 });
    return v;
  }
  function update(enemies, dt) {
    for (const d of enemies) {
      const v = viewOf(d); if (d.dead > 0 || d.stop > 0) continue;
      v.yaw = S.turn(v.yaw, angleYaw(d), dt); v.idle += dt; v.hit = Math.max(0, v.hit - dt);
      if (d.hp < v.hp) v.hit = HIT_TIME; v.hp = d.hp;
    }
  }
  function pose(d, v, art, attackTime) {
    if (d.phase === 'attack') return ['attack', Math.min(0.999, d.t / attackTime)];
    if (v.hit > 0) return ['hit', 1 - v.hit / HIT_TIME];
    if (d.phase === 'run') return ['run', S.fraction(d.runT / art.run.duration)];
    return ['idle', S.fraction(v.idle / art.idle.duration)];
  }
  // 적 위치로 옮겨진 좌표에서 그린다. 그릴 그림이 없으면 false 를 돌려 기존 그림을 쓰게 한다.
  function draw(c, d, kind, scale, attackTime) {
    const art = sheets[kind]; if (!art) return false;
    const v = viewOf(d), [state, phase] = pose(d, v, art, attackTime);
    S.draw(c, art[state], v.yaw, phase, 0, 0, BASE_SCALE * scale, ANCHOR); return true;
  }
  function drawDead(c, d, kind, scale) {
    const art = sheets[kind]; if (!art) return;
    c.save(); c.globalAlpha = Math.min(1, d.dead / FADE);
    S.draw(c, art.dead, viewOf(d).yaw, Math.min(0.999, (DEAD_TIME - d.dead) / art.dead.duration), d.x, d.y, BASE_SCALE * scale, ANCHOR);
    c.restore();
  }
  async function loadAll() {
    if (!S.enabled) return;
    await Promise.all(Object.keys(ART).map(async kind => {
      try { sheets[kind] = await S.load(ART[kind], () => `assets/hd2d/enemies75/${kind}/`); }
      catch (e) { failed.push(kind); console.error('[카툰 적 불러오기 실패]', kind, e); }
    }));
  }
  window.CartoonEnemies = { update, draw, drawDead, ready: loadAll(), status: () => ({ loaded: Object.keys(sheets), failed: [...failed] }) };
})();
