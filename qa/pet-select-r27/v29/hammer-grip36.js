// 망치 두 손 쥐기. 왼손은 망치 머리 쪽(위), 오른손은 자루 끝 쪽(아래)을 쥔다.
// 모델 파일은 그대로 두고, 불러온 망치 동작(뼈·무기 행렬)의 복사본만 고쳐 돌려준다.
// 순서: 망치 방향 정하기 → 두 손이 모두 닿고 망치가 얼굴을 뚫지 않는 자리로 자루 옮기기 → 팔 관절(IK)로 손을 자루에 붙이기
(() => {
  'use strict';
  const CFG = {
    upper: 0.30, lower: 0.72,        // 자루에서 쥐는 자리 (망치 머리 -1 … 자루 끝 +0.95)
    center: -0.02,                   // 자루 중심선 높이 (무기 좌표)
    ready: [0.78, 0.60, 0.18],       // 서 있을 때 망치 머리 방향 [왼쪽, 위, 앞]
    front: 0.50,                     // 손이 가슴 앞으로 나오는 최소 거리 (팔 길이 비율)
    reach: 0.97,                     // 팔을 펴는 한계 (팔 길이 비율)
    clear: [[0.05, 0.04], [-0.20, 0.06], [-0.55, 0.22]],   // 머리와 떨어질 점 [자루 위 자리, 여유 거리] (무기 좌표)
  };
  const BONES = 24, STRIDE = BONES * 16;
  const LEFT = { shoulder: 9, elbow: 10, hand: 11, parent: 8 }, RIGHT = { shoulder: 13, elbow: 14, hand: 15, parent: 12 };

  // ---------- 벡터·행렬 (뼈 행렬은 4x4, 열 우선) ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => mul(a, 1 / (len(a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const at = (m, o, p) => [0, 1, 2].map(i => m[o + i] * p[0] + m[o + 4 + i] * p[1] + m[o + 8 + i] * p[2] + m[o + 12 + i]);
  const turn = (R, v) => [0, 1, 2].map(i => R[i] * v[0] + R[3 + i] * v[1] + R[6 + i] * v[2]);
  function between(a, b) {   // a 방향을 b 방향으로 돌리는 가장 짧은 회전
    const [x, y, z] = cross(a, b), c = dot(a, b), k = 1 / (1 + Math.max(-0.9999, c));
    return [c + x * x * k, x * y * k + z, x * z * k - y, x * y * k - z, c + y * y * k, y * z * k + x, x * z * k + y, y * z * k - x, c + z * z * k];
  }
  function rotate(m, o, R, pivot) {
    for (let c = 0; c < 12; c += 4) m.set(turn(R, [m[o + c], m[o + c + 1], m[o + c + 2]]), o + c);
    m.set(add(turn(R, sub([m[o + 12], m[o + 13], m[o + 14]], pivot)), pivot), o + 12);
  }

  // ---------- 모델에서 관절·손바닥 위치 찾기 ----------
  // 두 뼈가 함께 움직이는 점 = 관절. 여러 동작에 걸쳐 최소제곱으로 구한다.
  function joint(clips, parent, child) {
    const m = [[1e-7, 0, 0, 0], [0, 1e-7, 0, 0], [0, 0, 1e-7, 0]];
    for (const b of clips) for (let o = 0; o < b.length; o += STRIDE * 3) for (let t = 0; t < 3; t++) {
      const p = o + parent * 16 + t, q = o + child * 16 + t, r = [b[p] - b[q], b[p + 4] - b[q + 4], b[p + 8] - b[q + 8]], y = b[q + 12] - b[p + 12];
      for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) m[i][j] += r[i] * r[j]; m[i][3] += r[i] * y; }
    }
    for (let i = 0; i < 3; i++) {
      let p = i; for (let k = i + 1; k < 3; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k;
      [m[i], m[p]] = [m[p], m[i]];
      for (let k = 0; k < 3; k++) if (k !== i) { const g = m[k][i] / m[i][i]; for (let c = i; c < 4; c++) m[k][c] -= g * m[i][c]; }
    }
    return m.map((r, i) => r[3] / r[i]);
  }
  function palm(mesh, bone) {
    const s = [0, 0, 0]; let n = 0;
    for (let i = 0; i < mesh.v.length / 3; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (mesh.j[i * 4 + k] === bone) w += mesh.w[i * 4 + k];
      if (w > 0.7) { n++; for (let t = 0; t < 3; t++) s[t] += mesh.v[i * 3 + t]; }
    }
    return n ? mul(s, 1 / n) : null;
  }
  // 머리를 공 하나로 본다 (뼈, 중심, 반지름)
  function skull(mesh) {
    let best = null;
    for (const bone of [4, 5, 6, 7]) {
      const pts = [];
      for (let i = 0; i < mesh.v.length / 3; i++) { let w = 0; for (let k = 0; k < 4; k++) if (mesh.j[i * 4 + k] === bone) w += mesh.w[i * 4 + k]; if (w > 0.6) pts.push([mesh.v[i * 3], mesh.v[i * 3 + 1], mesh.v[i * 3 + 2]]); }
      if (!pts.length || best && pts.length <= best.n) continue;
      const C = mul(pts.reduce(add, [0, 0, 0]), 1 / pts.length), far = pts.map(p => len(sub(p, C))).sort((a, b) => a - b);
      best = { bone, C, r: far[Math.floor(far.length * 0.8)], n: pts.length };
    }
    return best;
  }
  function arm(side, clips, mesh) {
    const p = palm(mesh, side.hand); if (!p) return null;
    return { ...side, S: joint(clips, side.parent, side.shoulder), E: joint(clips, side.shoulder, side.elbow), P: p };
  }

  // ---------- 한 프레임 ----------
  // 어깨·팔꿈치를 굽혀 손바닥을 target 에 놓는다. 손은 아래팔과 함께 움직인다.
  function reachTo(b, a, target, pole) {
    const S = at(b, a.shoulder * 16, a.S), E = at(b, a.elbow * 16, a.E), P = at(b, a.hand * 16, a.P);
    const up = len(sub(E, S)), low = len(sub(P, E)), d = Math.max(Math.abs(up - low) + 1e-4, Math.min(up + low - 1e-4, len(sub(target, S)))), dir = norm(sub(target, S));
    const along = (up * up - low * low + d * d) / (2 * d), out = Math.sqrt(Math.max(0, up * up - along * along));
    const bend = norm(sub(pole, mul(dir, dot(pole, dir)))), elbow = add(S, add(mul(dir, along), mul(bend, out)));
    const R1 = between(norm(sub(E, S)), norm(sub(elbow, S)));
    for (const x of [a.shoulder, a.elbow, a.hand]) rotate(b, x * 16, R1, S);
    const E2 = at(b, a.elbow * 16, a.E), R2 = between(norm(sub(at(b, a.hand * 16, a.P), E2)), norm(sub(target, E2)));
    for (const x of [a.elbow, a.hand]) rotate(b, x * 16, R2, E2);
  }
  const armLength = (b, a) => len(sub(at(b, a.elbow * 16, a.E), at(b, a.shoulder * 16, a.S))) + len(sub(at(b, a.hand * 16, a.P), at(b, a.elbow * 16, a.E)));
  // 왼손 자리 하나를 정하면 오른손은 자루를 따라 gap 만큼 아래. 둘 다 팔이 닿고 가슴 앞에 있을 때까지 조금씩 옮긴다.
  function settle(start, u, gap, hands, chest, F, front) {
    for (let g = gap; ; g *= 0.94) {
      let top = start, miss = 0;
      for (let n = 0; n < 60; n++) {
        miss = 0;
        for (const h of hands) {
          const t = sub(top, mul(u, g * h.k)), away = sub(t, h.S), far = len(away) - h.reach;
          if (far > 0) { miss = Math.max(miss, far); top = sub(top, mul(norm(away), far)); }
          const back = front - dot(sub(t, chest), F);
          if (back > 0) { miss = Math.max(miss, back); top = add(top, mul(F, back)); }
        }
        if (miss < 1e-3) break;
      }
      if (miss < 4e-3 || g < gap * 0.35) return { top, gap: g };
    }
  }
  // 자루나 망치 머리가 머리 공 안에 들어오면 왼쪽 어깨 너머로 기울인다
  function avoid(u, top, scale, C, r, side) {
    for (let n = 0; n < 24; n++) {
      let worst = 0, push = null, arm = 1;
      for (const [x, room] of CFG.clear) {
        const l = (CFG.upper - x) * scale, away = sub(add(top, mul(u, l)), C), deep = r + room * scale - len(away);
        if (deep > worst) { worst = deep; arm = l; push = add(norm(away), side); }
      }
      if (worst < 2e-3) break;
      push = norm(sub(push, mul(u, dot(push, u))));
      u = norm(add(u, mul(push, Math.min(0.25, worst / arm))));
    }
    return u;
  }
  function frame(b, w, L, R, toReady, head) {
    const scale = len([w[0], w[1], w[2]]), old = mul([w[0], w[1], w[2]], -1 / scale);
    // 서 있는 자세에 가까울수록 ready 방향으로. 휘두르는 중에는 원래 방향을 지킨다.
    const near = Math.max(0, Math.min(1, (dot(old, toReady.from) - 0.55) / 0.4)), k = near * near * (3 - 2 * near);
    let u = norm(add(mul(old, 1 - k), mul(turn(toReady.R, old), k)));
    const LS = at(b, L.shoulder * 16, L.S), RS = at(b, R.shoulder * 16, R.S), side = norm([LS[0] - RS[0], 0, LS[2] - RS[2]]), F = cross(side, [0, 1, 0]);
    const lenL = armLength(b, L), lenR = armLength(b, R), chest = mul(add(LS, RS), 0.5);
    const start = at(b, L.hand * 16, L.P), hands = [{ S: LS, reach: lenL * CFG.reach, k: 0 }, { S: RS, reach: lenR * CFG.reach, k: 1 }];
    const place = () => settle(start, u, (CFG.lower - CFG.upper) * scale, hands, chest, F, lenL * CFG.front);
    let spot = place();
    if (head) for (let n = 0, C = at(b, head.bone * 16, head.C); n < 4; n++) { u = avoid(u, spot.top, scale, C, head.r, side); spot = place(); }
    rotate(w, 0, between(old, u), [0, 0, 0]);
    reachTo(b, L, spot.top, add(mul(side, 0.8), add([0, -1, 0], mul(F, -0.3))));
    reachTo(b, R, sub(spot.top, mul(u, spot.gap)), add(mul(side, -0.8), add([0, -1, 0], mul(F, -0.3))));
    const grip = at(w, 0, [CFG.upper, CFG.center, 0]);
    for (let t = 0; t < 3; t++) w[12 + t] += spot.top[t] - grip[t];
  }

  // clips: {idle,run,attack,move} 각각 {b: 뼈 행렬, w: 망치 행렬}. all: 관절을 찾을 때 쓸 모든 뼈 동작. mesh: {v,j,w}
  function build(clips, all, mesh) {
    if (!clips.idle?.w || !mesh.j || !mesh.w) return null;
    const L = arm(LEFT, all, mesh), R = arm(RIGHT, all, mesh); if (!L || !R) return null;
    const w0 = clips.idle.w, from = norm([-w0[0], -w0[1], -w0[2]]), head = skull(mesh), toReady = { from, R: between(from, norm(CFG.ready)) }, out = {};
    for (const [name, clip] of Object.entries(clips)) {
      if (!clip?.w) continue;
      const b = clip.b.slice(), w = clip.w.slice(), n = b.length / STRIDE;
      if (w.length !== n * 16) return null;   // 부품이 둘 이상인 무기는 다루지 않는다
      for (let i = 0; i < n; i++) frame(b.subarray(i * STRIDE, (i + 1) * STRIDE), w.subarray(i * 16, (i + 1) * 16), L, R, toReady, head);
      out[name] = { b, w };
    }
    return out;
  }
  window.HammerGrip36 = { build, CFG };
})();
