// 주엽공고 감염된 아군 좀비 렌더러 (r27)
// - 동기(무기 전용 클립 폴백 지원), 기섭(누더기 옷·찢김·핏자국), 정용(전신 좀비 곰돌이·X자 봉합선·솜)
// - 3D 텍스처 색 변환 + CORS/오류 시 2D 픽셀 자동 폴백 + 실패 시 자동 재시도로 임시 그림 고착 원천 차단
(() => {
  'use strict';

  const BONES = 24, STRIDE = BONES * 16;
  const LEFT = { shoulder: 9, elbow: 10, hand: 11, parent: 8 };
  const RIGHT = { shoulder: 13, elbow: 14, hand: 15, parent: 12 };
  const WALK_SAMPLES = 6;
  const ATK_SAMPLES = 4;
  const CACHE_SIZE = 208;
  const DEAD_TIME = 1.25;
  const FADE_TIME = 0.28;

  const KIND_TO_HERO = {
    zombie_donggi: 'donggi',
    zombie_giseop: 'giseop',
    zombie_jeongyong: 'jeongyong',
    zombie_ally: null,
  };
  const HERO_LABEL = {
    donggi: '동기',
    giseop: '기섭',
    jeongyong: '정용',
    hyeongon: '현곤',
    eunsuk: '은숙',
    fallen: '타락 은숙',
    jiyoung: '지영',
    yungon: '윤곤',
    sanghun: '상훈',
    gyeongchan: '경찬',
    daegeon: '대건',
    gyeongsu: '경수',
    jaehan: '재한',
  };

  // ---------- 3D 벡터·행렬 유틸 ----------
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const norm = a => mul(a, 1 / (len(a) || 1));
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const at = (m, o, p) => [
    m[o] * p[0] + m[o + 4] * p[1] + m[o + 8] * p[2] + m[o + 12],
    m[o + 1] * p[0] + m[o + 5] * p[1] + m[o + 9] * p[2] + m[o + 13],
    m[o + 2] * p[0] + m[o + 6] * p[1] + m[o + 10] * p[2] + m[o + 14],
  ];
  const turn = (R, v) => [
    R[0] * v[0] + R[3] * v[1] + R[6] * v[2],
    R[1] * v[0] + R[4] * v[1] + R[7] * v[2],
    R[2] * v[0] + R[5] * v[1] + R[8] * v[2],
  ];
  function between(a, b) {
    const [x, y, z] = cross(a, b), c = dot(a, b);
    const k = 1 / (1 + Math.max(-0.9999, c));
    return [
      c + x * x * k, x * y * k + z, x * z * k - y,
      x * y * k - z, c + y * y * k, y * z * k + x,
      x * z * k + y, y * z * k - x, c + z * z * k,
    ];
  }
  function rotate(m, o, R, pivot) {
    for (let col = 0; col < 12; col += 4) {
      const r = turn(R, [m[o + col], m[o + col + 1], m[o + col + 2]]);
      m[o + col] = r[0]; m[o + col + 1] = r[1]; m[o + col + 2] = r[2];
    }
    const tr = add(turn(R, sub([m[o + 12], m[o + 13], m[o + 14]], pivot)), pivot);
    m[o + 12] = tr[0]; m[o + 13] = tr[1]; m[o + 14] = tr[2];
  }

  function decodeRaw(b64, Type) {
    if (!b64) return null;
    if (b64 instanceof Type) return b64;
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Type(u.buffer);
  }

  function solveJoint(clips, parent, child) {
    const m = [[1e-7, 0, 0, 0], [0, 1e-7, 0, 0], [0, 0, 1e-7, 0]];
    for (const b of clips) {
      if (!b || b.length < STRIDE) continue;
      for (let o = 0; o < b.length; o += STRIDE * 3) {
        for (let t = 0; t < 3; t++) {
          const p = o + parent * 16 + t, q = o + child * 16 + t;
          const r = [b[p] - b[q], b[p + 4] - b[q + 4], b[p + 8] - b[q + 8]];
          const y = b[q + 12] - b[p + 12];
          for (let i = 0; i < 3; i++) {
            for (let j = 0; j < 3; j++) m[i][j] += r[i] * r[j];
            m[i][3] += r[i] * y;
          }
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      let piv = i;
      for (let k = i + 1; k < 3; k++) if (Math.abs(m[k][i]) > Math.abs(m[piv][i])) piv = k;
      [m[i], m[piv]] = [m[piv], m[i]];
      for (let k = 0; k < 3; k++) {
        if (k === i) continue;
        const g = m[k][i] / (m[i][i] || 1e-9);
        for (let col = i; col < 4; col++) m[k][col] -= g * m[i][col];
      }
    }
    return m.map((row, i) => row[3] / (row[i] || 1e-9));
  }

  function findPalm(mesh, bone) {
    const s = [0, 0, 0];
    let n = 0;
    const count = mesh.v.length / 3;
    for (let i = 0; i < count; i++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (mesh.j[i * 4 + k] === bone) w += mesh.w[i * 4 + k];
      if (w > 0.7) {
        n++;
        s[0] += mesh.v[i * 3];
        s[1] += mesh.v[i * 3 + 1];
        s[2] += mesh.v[i * 3 + 2];
      }
    }
    return n ? mul(s, 1 / n) : null;
  }

  function buildArm(side, clips, mesh) {
    const P = findPalm(mesh, side.hand);
    if (!P) return null;
    return {
      ...side,
      S: solveJoint(clips, side.parent, side.shoulder),
      E: solveJoint(clips, side.shoulder, side.elbow),
      P,
    };
  }

  function armLength(b, a) {
    const S = at(b, a.shoulder * 16, a.S);
    const E = at(b, a.elbow * 16, a.E);
    const P = at(b, a.hand * 16, a.P);
    return len(sub(E, S)) + len(sub(P, E));
  }

  function reachTo(b, a, target, pole) {
    const S = at(b, a.shoulder * 16, a.S);
    const E = at(b, a.elbow * 16, a.E);
    const P = at(b, a.hand * 16, a.P);
    const up = len(sub(E, S)), low = len(sub(P, E));
    if (up < 1e-4 || low < 1e-4) return;
    const d = Math.max(Math.abs(up - low) + 1e-4, Math.min(up + low - 1e-4, len(sub(target, S))));
    const dir = norm(sub(target, S));
    const along = (up * up - low * low + d * d) / (2 * d);
    const out = Math.sqrt(Math.max(0, up * up - along * along));
    const bend = norm(sub(pole, mul(dir, dot(pole, dir))));
    const elbow = add(S, add(mul(dir, along), mul(bend, out)));

    const R1 = between(norm(sub(E, S)), norm(sub(elbow, S)));
    for (const x of [a.shoulder, a.elbow, a.hand]) rotate(b, x * 16, R1, S);

    const E2 = at(b, a.elbow * 16, a.E);
    const P2 = at(b, a.hand * 16, a.P);
    const R2 = between(norm(sub(P2, E2)), norm(sub(target, E2)));
    for (const x of [a.elbow, a.hand]) rotate(b, x * 16, R2, E2);
  }

  // 캐릭터별 개성 있는 망가진 좀비 팔 포즈
  function applyZombieArms(b, L, R, phase, isAttack, heroId) {
    const LS = at(b, L.shoulder * 16, L.S);
    const RS = at(b, R.shoulder * 16, R.S);
    const side = norm([LS[0] - RS[0], 0, LS[2] - RS[2]]);
    const F = cross(side, [0, 1, 0]);
    const lenL = armLength(b, L);
    const lenR = armLength(b, R);
    const wave = Math.sin(phase * Math.PI * 2);

    let lFwd, rFwd, lUp, rUp, lSide = -0.06, rSide = 0.08;
    if (isAttack) {
      const swing = Math.sin(phase * Math.PI);
      const slash = Math.cos(phase * Math.PI);
      lFwd = 0.90 + 0.08 * swing;
      rFwd = 0.86 + 0.08 * swing;
      lUp = 0.24 * slash - 0.14;
      rUp = 0.18 * slash - 0.22;
    } else if (heroId === 'giseop') {
      lFwd = 0.92 + 0.04 * wave;
      rFwd = 0.72 - 0.06 * wave;
      lUp = -0.16 + 0.10 * wave;
      rUp = -0.48 - 0.10 * wave;
      lSide = -0.10; rSide = 0.18;
    } else if (heroId === 'jeongyong') {
      lFwd = 0.88 + 0.05 * wave;
      rFwd = 0.82 - 0.05 * wave;
      lUp = 0.12 + 0.14 * wave;
      rUp = -0.38 - 0.12 * wave;
      lSide = -0.14; rSide = 0.16;
    } else {
      lFwd = 0.86 + 0.04 * wave;
      rFwd = 0.82 - 0.04 * wave;
      lUp = -0.25 + 0.08 * wave;
      rUp = -0.35 - 0.08 * wave;
    }

    const targetL = add(LS, add(mul(F, lenL * lFwd), add([0, lenL * lUp, 0], mul(side, lSide * lenL))));
    const targetR = add(RS, add(mul(F, lenR * rFwd), add([0, lenR * rUp, 0], mul(side, rSide * lenR))));

    const poleL = add([0, -1, 0], add(mul(side, 0.26), mul(F, -0.30)));
    const poleR = add([0, -1, 0], add(mul(side, -0.28), mul(F, -0.30)));
    reachTo(b, L, targetL, poleL);
    reachTo(b, R, targetR, poleR);
  }

  function pickBaseClip(frameData, prefer) {
    for (const k of prefer) if (frameData[k]?.b?.length >= STRIDE) return frameData[k];
    const keys = Object.keys(frameData);
    for (const suffix of ['_run', '_walk', '_move', '_idle']) {
      const hit = keys.find(k => k.endsWith(suffix) && frameData[k]?.b?.length >= STRIDE);
      if (hit) return frameData[hit];
    }
    for (const k of keys) if (frameData[k]?.b?.length >= STRIDE) return frameData[k];
    return null;
  }

  function build(frameData, meshRaw, extraClips, heroId) {
    try {
      if (!frameData || !meshRaw || !meshRaw.j || !meshRaw.w) return false;
      const baseClip = pickBaseClip(frameData, ['run', 'walk', 'move', 'idle']);
      if (!baseClip || !baseClip.b || baseClip.b.length < STRIDE) return false;

      const mesh = {
        v: decodeRaw(meshRaw.v, Float32Array),
        j: decodeRaw(meshRaw.j, Uint8Array),
        w: decodeRaw(meshRaw.w, Float32Array),
      };
      const allClips = [
        ...Object.values(frameData).map(x => x && x.b),
        ...(extraClips || []),
      ].filter(Boolean);

      const L = buildArm(LEFT, allClips, mesh);
      const R = buildArm(RIGHT, allClips, mesh);
      if (!L || !R) return false;

      const n = Math.floor(baseClip.b.length / STRIDE);
      const walkB = baseClip.b.slice();
      for (let i = 0; i < n; i++) {
        applyZombieArms(walkB.subarray(i * STRIDE, (i + 1) * STRIDE), L, R, i / Math.max(1, n), false, heroId);
      }
      frameData.zombie_walk = { b: walkB, w: null };

      const atkSrc = pickBaseClip(frameData, ['idle', 'run', 'walk', 'move']) || baseClip;
      const an = Math.max(1, Math.floor(atkSrc.b.length / STRIDE));
      const atkB = atkSrc.b.slice();
      for (let i = 0; i < an; i++) {
        applyZombieArms(atkB.subarray(i * STRIDE, (i + 1) * STRIDE), L, R, i / Math.max(1, an), true, heroId);
      }
      frameData.zombie_attack = { b: atkB, w: null };
      return true;
    } catch (e) {
      console.error('[ZombieAlly40 build]', heroId, e);
      return false;
    }
  }

  // ---------- 색 변환 유틸 (3D 텍스처 + 2D 폴백 공용) ----------
  function rgbToHsv(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d > 1e-6) {
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
      else if (max === g) h = ((b - r) / d + 2) * 60;
      else h = ((r - g) / d + 4) * 60;
    }
    return [h, max > 1e-6 ? d / max : 0, max];
  }

  function hsvToRgb(h, s, v) {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255),
    ];
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function recolorPixels(d, heroId) {
    const isBear = heroId === 'jeongyong';
    const isGiseop = heroId === 'giseop';
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      const r = d[i], g = d[i + 1], b = d[i + 2];
      const [H, S, V] = rgbToHsv(r, g, b);

      if (isBear) {
        // 정용(곰돌이): 검은 외곽선·눈·코 제외하고 몸 전체(머리·팔·다리·몸통)를 진한 좀비 올리브-그린으로!
        if (V > 0.17) {
          const zH = 98;
          const zS = S < 0.12 ? 0.46 : Math.min(0.76, Math.max(0.56, S * 1.32));
          const zV = Math.min(0.84, Math.max(0.22, V * 0.78));
          const [nr, ng, nb] = hsvToRgb(zH, zS, zV);
          d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
        }
        continue;
      }

      // 인간형 아군(동기·기섭): 피부만 진한 올리브-그린으로!
      const isSkinHue = (H >= 0 && H <= 48) || H >= 342;
      const isSkin = isSkinHue && S >= 0.13 && S <= 0.76 && V >= 0.30 && (r - b) >= 12;

      if (isSkin) {
        const zH = 98 + (H > 30 ? 4 : 0);
        const zS = Math.min(0.76, Math.max(0.52, S * 1.48));
        const zV = Math.min(0.84, Math.max(0.24, V * 0.76));
        const [nr, ng, nb] = hsvToRgb(zH, zS, zV);
        d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      } else if (isGiseop) {
        const [nr, ng, nb] = hsvToRgb(H, S * 0.65, V * 0.84);
        d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      } else {
        const [nr, ng, nb] = hsvToRgb(H, S * 0.88, V * 0.94);
        d[i] = nr; d[i + 1] = ng; d[i + 2] = nb;
      }
    }
  }

  function makeZombieTexture(texImg, heroId) {
    const w = Math.min(512, texImg.naturalWidth || texImg.width || 256);
    const h = Math.min(512, texImg.naturalHeight || texImg.height || 256);
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(texImg, 0, 0, w, h);

    const isBear = heroId === 'jeongyong';
    const isGiseop = heroId === 'giseop';

    const img = cx.getImageData(0, 0, w, h);
    recolorPixels(img.data, heroId);
    cx.putImageData(img, 0, 0);

    // 3D UV 텍스처 위 누더기·스티치·흙얼룩·핏자국
    if (isBear || isGiseop) {
      const rand = mulberry32(isBear ? 202607 : 202619);
      cx.save();
      cx.globalCompositeOperation = 'source-atop';

      for (let k = 0; k < 22; k++) {
        const px = rand() * w, py = rand() * h;
        const rx = 8 + rand() * 24, ry = 6 + rand() * 18;
        cx.fillStyle = k % 3 === 0 ? 'rgba(48, 38, 28, 0.42)' : 'rgba(62, 74, 42, 0.36)';
        cx.beginPath(); cx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2); cx.fill();
      }
      for (let k = 0; k < 14; k++) {
        const px = rand() * w, py = rand() * h;
        const rx = 5 + rand() * 14, ry = 4 + rand() * 12;
        cx.fillStyle = 'rgba(128, 14, 18, 0.62)';
        cx.beginPath(); cx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2); cx.fill();
      }

      if (isBear) {
        for (let k = 0; k < 10; k++) {
          const sx = 20 + rand() * (w - 40), sy = 20 + rand() * (h - 40);
          const ang = rand() * Math.PI, lenS = 24 + rand() * 34;
          const ex = sx + Math.cos(ang) * lenS, ey = sy + Math.sin(ang) * lenS;
          cx.strokeStyle = 'rgba(26, 12, 16, 0.85)'; cx.lineWidth = 3.2;
          cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(ex, ey); cx.stroke();
          cx.strokeStyle = 'rgba(225, 218, 190, 0.85)'; cx.lineWidth = 1.6;
          const nx = -Math.sin(ang) * 5, ny = Math.cos(ang) * 5;
          for (let t = 0.15; t <= 0.85; t += 0.22) {
            const mx = sx + (ex - sx) * t, my = sy + (ey - sy) * t;
            cx.beginPath(); cx.moveTo(mx - nx, my - ny); cx.lineTo(mx + nx, my + ny); cx.stroke();
          }
        }
        for (let k = 0; k < 7; k++) {
          const px = 20 + rand() * (w - 40), py = 20 + rand() * (h - 40);
          cx.fillStyle = 'rgba(232, 226, 204, 0.78)';
          cx.beginPath(); cx.arc(px, py, 5 + rand() * 6, 0, Math.PI * 2); cx.fill();
          cx.strokeStyle = 'rgba(40, 28, 22, 0.7)'; cx.lineWidth = 1.4; cx.stroke();
        }
      } else if (isGiseop) {
        for (let k = 0; k < 12; k++) {
          const px = 16 + rand() * (w - 32), py = 16 + rand() * (h - 32);
          const pw = 16 + rand() * 22, ph = 14 + rand() * 20;
          cx.save(); cx.translate(px, py); cx.rotate((rand() - 0.5) * 0.7);
          cx.fillStyle = k % 2 === 0 ? 'rgba(72, 62, 52, 0.65)' : 'rgba(56, 68, 52, 0.62)';
          cx.fillRect(-pw / 2, -ph / 2, pw, ph);
          cx.strokeStyle = 'rgba(28, 22, 18, 0.85)'; cx.setLineDash([4, 3]); cx.lineWidth = 1.8;
          cx.strokeRect(-pw / 2, -ph / 2, pw, ph); cx.restore();
        }
        cx.strokeStyle = 'rgba(28, 8, 12, 0.85)'; cx.lineWidth = 2.4;
        for (let k = 0; k < 10; k++) {
          const sx = rand() * w, sy = rand() * h;
          cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(sx + 18 + rand() * 18, sy + 12 + rand() * 16); cx.stroke();
        }
      }
      cx.restore();
    }

    return cv;
  }

  // 경량 2D 축소 캐싱 + (3D 텍스처 미적용 시 자동 2D 색 변환) + 누더기 뜯김 + 붉은 안광
  function finishSpriteCanvas(srcCanvas, heroId, dir, texApplied) {
    const W = CACHE_SIZE, H = CACHE_SIZE;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'medium';
    cx.drawImage(srcCanvas, 0, 0, W, H);

    const isBear = heroId === 'jeongyong';
    const isGiseop = heroId === 'giseop';

    let minY = H, maxY = 0, minX = W, maxX = 0;
    try {
      const img = cx.getImageData(0, 0, W, H);
      const data = img.data;
      // 3D 텍스처 변환이 건너뛰어졌더라도 2D 단계에서 100% 동일하게 색 변환 보장!
      if (!texApplied) {
        recolorPixels(data, heroId);
        cx.putImageData(img, 0, 0);
      }
      for (let y = 0; y < H; y += 2) {
        for (let x = 0; x < W; x += 2) {
          if (data[(y * W + x) * 4 + 3] > 40) {
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
      }

      if ((isGiseop || isBear) && maxY > minY + 24) {
        const bodyH = maxY - minY;
        const cxMid = (minX + maxX) * 0.5;
        cx.save();
        cx.globalCompositeOperation = 'destination-out';
        const tearY = minY + bodyH * 0.62;
        const tearCount = isGiseop ? 5 : 3;
        for (let k = 0; k < tearCount; k++) {
          const tx = cxMid + (k - (tearCount - 1) * 0.5) * 9.5;
          const ty = tearY + (k % 2 ? 4 : -2);
          cx.beginPath();
          cx.moveTo(tx - 3.2, ty + 8);
          cx.lineTo(tx, ty - 3.5);
          cx.lineTo(tx + 3.2, ty + 8);
          cx.closePath();
          cx.fill();
        }
        cx.restore();

        cx.save();
        cx.globalCompositeOperation = 'source-atop';
        const chestY = minY + bodyH * 0.52;
        cx.fillStyle = 'rgba(135, 16, 20, 0.68)';
        cx.beginPath();
        cx.ellipse(cxMid - 4, chestY + 2, 6, 4.5, 0.3, 0, Math.PI * 2);
        cx.ellipse(cxMid + 5, chestY + 8, 4, 5.5, -0.2, 0, Math.PI * 2);
        cx.fill();
        if (isBear) {
          cx.strokeStyle = '#1b1116'; cx.lineWidth = 2.2;
          cx.beginPath(); cx.moveTo(cxMid - 10, chestY + 4); cx.lineTo(cxMid + 10, chestY + 12); cx.stroke();
          cx.strokeStyle = '#ece3c8'; cx.lineWidth = 1.4;
          for (let t = -7; t <= 7; t += 4.5) {
            cx.beginPath();
            cx.moveTo(cxMid + t - 1, chestY + 4 + t * 0.4);
            cx.lineTo(cxMid + t + 2, chestY + 11 + t * 0.4);
            cx.stroke();
          }
        }
        cx.restore();
      }

      const eyeSpec = {
        0: [0, isBear ? 0.275 : 0.255, isBear ? 5.0 : 3.5],
        1: [isBear ? 5.2 : 4.2, isBear ? 0.275 : 0.255, isBear ? 3.8 : 2.8],
        2: [isBear ? 7.5 : 6.0, isBear ? 0.265 : 0.245, 0],
        6: [isBear ? -7.5 : -6.0, isBear ? 0.265 : 0.245, 0],
        7: [isBear ? -5.2 : -4.2, isBear ? 0.275 : 0.255, isBear ? 3.8 : 2.8],
      }[dir];

      if (eyeSpec && maxY > minY + 16) {
        const cxMid = (minX + maxX) * 0.5;
        const bodyH = maxY - minY;
        const ex = cxMid + eyeSpec[0];
        const ey = minY + bodyH * eyeSpec[1];
        const drawEye = (x, y, scaleEye = 1) => {
          cx.fillStyle = 'rgba(255, 34, 34, 0.45)';
          cx.beginPath(); cx.arc(x, y, 4.2 * scaleEye, 0, Math.PI * 2); cx.fill();
          cx.fillStyle = '#ff261e';
          cx.beginPath(); cx.arc(x, y, 2.1 * scaleEye, 0, Math.PI * 2); cx.fill();
          cx.fillStyle = '#fff2ba';
          cx.beginPath(); cx.arc(x, y, 0.9 * scaleEye, 0, Math.PI * 2); cx.fill();
        };
        if (eyeSpec[2] > 0) {
          drawEye(ex - eyeSpec[2], ey, isBear ? 1.25 : 1.0);
          drawEye(ex + eyeSpec[2], ey + (isBear ? 1.2 : 0), isBear ? 0.82 : 1.0);
        } else {
          drawEye(ex, ey, isBear ? 1.15 : 1.0);
        }
      }
    } catch (e) {}

    return cv;
  }

  // ---------- 다중 아군(동기·기섭·정용) 병렬 스크립트 프리로드 + 순차 베이킹 + 자동 재시도 ----------
  const heroAtlases = new Map();
  const bakingState = new Map(); // heroId -> { status, tries, nextRetry }
  let bakeChain = Promise.resolve();

  function requestHeroBake(heroId) {
    if (!heroId || heroAtlases.has(heroId)) return;
    const st = bakingState.get(heroId) || { status: 'idle', tries: 0, nextRetry: 0 };
    if (st.status === 'pending') return;
    if (st.status === 'retry' && Date.now() < st.nextRetry) return;
    if (st.tries >= 3) return;

    const qa = window.QAActor;
    if (!qa || typeof qa.bakeZombieHero !== 'function') return;

    st.status = 'pending';
    st.tries++;
    bakingState.set(heroId, st);

    bakeChain = bakeChain.then(async () => {
      try {
        const baked = await qa.bakeZombieHero(
          heroId,
          WALK_SAMPLES,
          ATK_SAMPLES,
          texImg => makeZombieTexture(texImg, heroId),
          (rawCv, state, dir, texApplied) => finishSpriteCanvas(rawCv, heroId, dir, texApplied)
        );
        if (baked) {
          heroAtlases.set(heroId, baked);
          st.status = 'done';
        } else {
          st.status = 'retry';
          st.nextRetry = Date.now() + 3500;
        }
      } catch (e) {
        console.warn('[ZombieAlly40 bake retry]', heroId, e);
        st.status = 'retry';
        st.nextRetry = Date.now() + 3500;
      }
    });
  }

  function prewarmRoster() {
    // 3개 모델 스크립트를 병렬 다운로드 시작하고, WebGL 베이킹은 순차 실행해 로딩 시간 3배 단축
    window.QAActor?.preloadModelScript?.('donggi');
    window.QAActor?.preloadModelScript?.('giseop');
    window.QAActor?.preloadModelScript?.('jeongyong');
    requestHeroBake('donggi');
    requestHeroBake('giseop');
    requestHeroBake('jeongyong');
  }

  function isZombieKind(kind) {
    const base = String(kind || '').replace(/_elite$/, '');
    return base === 'zombie_ally' || base === 'zombie_donggi' || base === 'zombie_giseop' || base === 'zombie_jeongyong';
  }

  function heroOfKind(kind) {
    const base = String(kind || '').replace(/_elite$/, '');
    if (KIND_TO_HERO[base]) return KIND_TO_HERO[base];
    return window.QAActor?.active || 'donggi';
  }

  function labelFor(kind) {
    const isElite = String(kind || '').endsWith('_elite');
    const heroId = heroOfKind(kind);
    const name = HERO_LABEL[heroId] || '아군';
    return (isElite ? '정예 감염된 ' : '감염된 ') + name;
  }

  function drawFallback(c, d, scale) {
    const s = Math.max(0.90, (scale / 1.3) * 0.96);
    const stride = (d.runT || 0) * 3.6 + (d.id || 0);
    const sway = Math.sin(stride) * 2.5;
    c.save();
    c.scale(s, s);
    c.fillStyle = '#242228';
    c.strokeStyle = '#18141a';
    c.lineWidth = 2;
    c.beginPath(); c.roundRect(-8 + sway * 0.2, -26, 16, 22, 4); c.fill(); c.stroke();
    c.fillStyle = '#cfc9bc';
    c.beginPath(); c.roundRect(-10 + sway * 0.3, -49, 20, 25, 5); c.fill(); c.stroke();
    c.fillStyle = '#5a9c2e';
    c.beginPath(); c.arc(sway * 0.5, -60, 11, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#2c221e';
    c.beginPath(); c.arc(sway * 0.5, -64, 11, Math.PI, Math.PI * 2); c.fill();
    c.fillStyle = '#ff261e';
    c.beginPath();
    c.arc(sway * 0.5 - 3.5, -59, 2.0, 0, Math.PI * 2);
    c.arc(sway * 0.5 + 3.5, -59, 2.0, 0, Math.PI * 2);
    c.fill();
    const ax = Math.sin(d.angle || 0) * 20, ay = Math.cos(d.angle || 0) * 10 + 10;
    c.strokeStyle = '#5a9c2e';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(-8, -44); c.lineTo(-8 + ax, -40 + ay);
    c.moveTo(8, -44); c.lineTo(8 + ax, -40 + ay);
    c.stroke();
    c.restore();
  }

  function draw(c, d, scale, dur) {
    const heroId = heroOfKind(d.kind);
    const atlas = heroAtlases.get(heroId);
    if (!atlas) {
      requestHeroBake(heroId);
      drawFallback(c, d, scale);
      return true;
    }

    const isAtk = d.phase === 'attack';
    const slots = isAtk ? ATK_SAMPLES : WALK_SAMPLES;
    const slot = isAtk
      ? Math.min(slots - 1, Math.floor(((d.t || 0) / Math.max(0.1, dur || 1.18)) * slots))
      : Math.floor(((d.runT || 0) * 0.56) * slots) % slots;

    const dir = ((d.dir | 0) % 8 + 8) % 8;
    const im = (isAtk ? atlas.attack : atlas.walk)?.[dir]?.[slot];
    if (!im) {
      drawFallback(c, d, scale);
      return true;
    }

    const z = d.kind?.endsWith('_elite') ? 1.12 : d.popcorn38 ? 0.90 : 0.98;
    const stride = (d.runT || 0) * 3.5 + (d.id || 0) * 1.3;
    const limpWave = Math.sin(stride) + 0.35 * Math.sin(stride * 2);
    const swayMul = heroId === 'jeongyong' ? 0.125 : heroId === 'giseop' ? 0.11 : 0.08;
    const wobble = isAtk ? 0.04 * (d.side || 1) : limpWave * swayMul;
    const limpY = isAtk ? 0 : -Math.abs(Math.sin(stride)) * (heroId === 'jeongyong' ? 4.4 : 3.4);

    c.save();
    c.translate(0, limpY);
    c.rotate(wobble);
    c.drawImage(im, Math.round(-112 * z), Math.round(-167 * z), Math.round(224 * z), Math.round(224 * z));
    c.restore();
    return true;
  }

  function drawDead(c, d, scale) {
    const heroId = heroOfKind(d.kind);
    const atlas = heroAtlases.get(heroId);
    const dir = ((d.dir | 0) % 8 + 8) % 8;
    const im = atlas?.walk?.[dir]?.[0];
    if (!im) return false;

    const z = d.kind?.endsWith('_elite') ? 1.12 : d.popcorn38 ? 0.90 : 0.98;
    const p = Math.max(0, Math.min(1, 1 - d.dead / DEAD_TIME));
    c.save();
    c.translate(d.x, d.y);
    c.globalAlpha = Math.max(0, Math.min(1, d.dead / FADE_TIME));
    c.rotate((d.side || 1) * p * 1.45);
    c.drawImage(im, Math.round(-112 * z), Math.round(-167 * z), Math.round(224 * z), Math.round(224 * z));
    c.restore();
    return true;
  }

  function waitReady(timeoutMs = 3500) {
    prewarmRoster();
    if (heroAtlases.has('donggi') && heroAtlases.has('giseop') && heroAtlases.has('jeongyong')) {
      return Promise.resolve(true);
    }
    return Promise.race([
      bakeChain.then(() => true).catch(() => false),
      new Promise(res => setTimeout(() => res(false), timeoutMs)),
    ]);
  }

  if (typeof window !== 'undefined') {
    setTimeout(prewarmRoster, 0);
  }

  window.ZombieAlly40 = {
    build,
    draw,
    drawDead,
    isZombieKind,
    labelFor,
    requestHeroBake,
    prewarmRoster,
    waitReady,
  };
})();
