// fx30.js — 무료 이펙트 팩(CC0: PVFX Foundry, Free Pixel Gun Effects) 재생기. 2026-12-14
// 프레임 표는 fx30-data.js (tools/fx-import30.js 가 생성). 월드 좌표로 재생: FX30.play(이름, x, y, { scale, rot, follow, dy, alpha })
// 그리기: skillDrawTop 뒤 (카메라 변환이 걸린 월드 공간). 시간은 실제 시간(히트스톱·슬로우와 무관하게 끝까지 재생).
// 연결: 총 기본 공격 총구 섬광·탄피·명중, 치명타(wear27 critAt), 타락한 은숙 등장, 은숙 방치 경고, 기습 적 경고(wave-ai30).
(() => {
  'use strict';
  const D = window.FX30_DATA || {}, IMG = {}, live = [];
  for (const [k, v] of Object.entries(D)) { const im = new Image(); im.src = v.src; IMG[k] = im; v.total = v.frames.reduce((a, f) => a + f[4], 0); }
  const CFG = { on: true, max: 60, scale: { crit: 1.3, rift: 2.2, shadowBoom: 2.4, alert: 1.4, dust: 1.4, anger: 1.3, bulletHit: 1.2, muzzle: 1.1, shell: 1 } };
  function play(name, x, y, o = {}) {
    const d = D[name]; if (!CFG.on || !d || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    if (live.length >= CFG.max) live.shift();
    const f = { name, x, y, t0: performance.now(), scale: o.scale ?? CFG.scale[name] ?? 1, rot: o.rot || 0, follow: o.follow || null, dy: o.dy || 0, alpha: o.alpha ?? 1, loops: o.loops || 1, flip: !!o.flip };
    live.push(f); return f;
  }
  // 한 장면만 그리기: 이름과 경과 ms 로 프레임을 골라 (x, y) 에 (wave-strikes33 등 자기 시간을 쓰는 쪽에서도 사용)
  function draw1(name, ms, x, y, { scale = 1, alpha = 1, rot = 0, flip = false } = {}) {
    const d = D[name], im = IMG[name]; if (!d || !im.complete || !im.naturalWidth) return;
    let t = ms, k = 0; while (k < d.frames.length - 1 && t >= d.frames[k][4]) { t -= d.frames[k][4]; k++; }
    const [sx, sy, sw, sh] = d.frames[k];
    c.save(); c.globalAlpha = Math.max(0, alpha); c.imageSmoothingEnabled = false; c.translate(x, y); if (rot) c.rotate(rot); c.scale(scale * (flip ? -1 : 1), scale);
    c.drawImage(im, sx, sy, sw, sh, -d.pivot[0], -d.pivot[1], sw, sh); c.restore();
  }
  function draw() {
    if (!live.length) return; const now = performance.now();
    for (let i = live.length - 1; i >= 0; i--) {
      const f = live[i], d = D[f.name], t = now - f.t0;
      if (t >= d.total * f.loops) { live.splice(i, 1); continue; }
      draw1(f.name, t % d.total, f.follow ? f.follow.x : f.x, (f.follow ? f.follow.y : f.y) + f.dy, f);
    }
  }
  if (typeof skillDrawTop === 'function') { const prev = skillDrawTop; skillDrawTop = function () { const r = prev.apply(this, arguments); try { draw(); } catch (e) { console.warn('[fx30]', e); } return r; }; }

  // 총: 총구 섬광 + 탄피, 명중 불꽃
  const isGun = () => { try { return gun(); } catch (_) { return false; } };
  if (typeof fireGun15 === 'function') {
    const prev = fireGun15;
    fireGun15 = function (a, cfg, event, dx, dy, damage, profile, index) {
      const r = prev.apply(this, arguments);
      try { const m = muzzlePosition17(wbase30(weapon), dx, dy, index), rot = Math.atan2(dy, dx); play('muzzle', m.x, m.y - (m.h || 27), { rot }); play('shell', p.x - dx * 6, p.y - 30, { flip: dx > 0 }); } catch (_) { }
      return r;
    };
  }
  if (typeof hitBasic === 'function') {
    const prev = hitBasic;
    hitBasic = function (d) { const ok = prev.apply(this, arguments); if (ok && isGun()) play('bulletHit', d.x, d.y - 40, { rot: Math.atan2(d.y - p.y, d.x - p.x) }); return ok; };
  }
  window.FX30 = { CFG, play, draw1, live, D };
})();
