// 카툰 동기 (v1.3 그림: 서기·걷기·달리기·맨손 공격).
// 무기를 들면 3D 동기 모델(models/donggi.js, tools/donggi-armed 로 만듦)을 다른 캐릭터와 같은 카툰 화풍으로 그린다.
// 그 모델이 아직 없거나 그 무기의 동작이 없으면 기존 그림에 같은 색 외곽선을 둘러 그린다.
(() => {
  'use strict';
  const S = window.CartoonSheets, ART = window.CartoonSheetData.donggi;
  const SCALE = 0.387, ANCHOR = 265;            // v29 동기와 같은 키, 같은 발 위치
  const INK = '#2a1f25', MARGIN = 2, CACHE = 160;
  const OUTLINE_FIT = 0.978;                   // 외곽선까지 합친 크기를 기존 그림과 같게 한다
  const ARMED_FIT = 1;                         // 무기 든 3D 그림을 기존 무기 그림과 같은 키로 (측정해서 정함)
  const STATE = { idle: 'idle', walk: 'walk', run: 'run', attack: 'attack', moving_attack: 'attack' };
  const FOLDER = { idle: 'cartoon_c/', run: 'cartoon_c/', walk: 'motion16/', attack: 'motion16/' };
  let sheets = null, yaw = 0; const outlined = new Map();

  // 조준이 실제 몸 방향(8방향)과 맞을 때만 세밀한 각도를 쓴다. 자동 이동 중에는 몸 방향을 따른다
  function update(dir, aimX, aimY, dt) {
    const aimed = (Math.round(Math.atan2(aimX, aimY) / (Math.PI / 4)) + 8) % 8 === dir;
    yaw = S.turn(yaw, aimed ? S.yawOf(aimX, aimY) : dir * Math.PI / 4, dt);
  }

  function draw(c, pose, frameCount) {
    if (pose.armed) return drawArmed(c, pose);
    const name = STATE[pose.state]; if (!sheets || !name) return false;
    // 플레이어 본인은 부드러운 16방향, 잔상·분신·스킬은 정해진 8방향을 쓴다
    const facing = pose.live ? yaw : pose.dir * Math.PI / 4;
    const phase = pose.live ? S.fraction(name === 'idle' ? pose.time / sheets.idle.duration : pose.phase) : (pose.frame + 0.5) / frameCount;
    S.draw(c, sheets[name], facing, phase, pose.x, pose.y, SCALE * pose.scale, ANCHOR); return true;
  }
  // 무기를 든 동기: 다른 캐릭터와 같은 3D 카툰 그림(models/donggi.js). 준비 전에는 false → 기존 그림.
  function drawArmed(c, pose) {
    const actor = window.QAActor; if (!actor?.armDonggi) return false;
    actor.armDonggi();
    const im = (actor.cartoon||/^(hammer|lionhammer)_/.test(pose.state)) && actor.sprite(pose.state, pose.dir, pose.frame); if (!im) return false;
    const z = pose.scale * ARMED_FIT, smooth = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(im, pose.x - 112 * z, pose.y - 167 * z, 224 * z, 224 * z);
    c.imageSmoothingEnabled = smooth; return true;
  }
  // 기존 시트 한 칸에 외곽선을 둘러 돌려준다
  function outline(im, frame, dir, size) {
    const key = im.src + ':' + frame + ':' + dir; if (outlined.has(key)) return outlined.get(key);
    const make = n => { const v = document.createElement('canvas'); v.width = v.height = n; return v; };
    const mask = make(size), m = mask.getContext('2d'), out = make(size + MARGIN * 2), g = out.getContext('2d');
    m.drawImage(im, frame * size, dir * size, size, size, 0, 0, size, size);
    m.globalCompositeOperation = 'source-in'; m.fillStyle = INK; m.fillRect(0, 0, size, size);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (x || y) g.drawImage(mask, MARGIN + x, MARGIN + y);
    g.drawImage(im, frame * size, dir * size, size, size, MARGIN, MARGIN, size, size);
    outlined.set(key, out); if (outlined.size > CACHE) outlined.delete(outlined.keys().next().value); return out;
  }
  function drawOld(c, im, pose, size, anchor) {
    if (!S.enabled || !im.naturalWidth) return false;
    const z = pose.scale * OUTLINE_FIT, n = (size + MARGIN * 2) * z, smooth = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    c.drawImage(outline(im, pose.frame, pose.dir, size), pose.x - (size / 2 + MARGIN) * z, pose.y - (anchor + MARGIN) * z, n, n);
    c.imageSmoothingEnabled = smooth; return true;
  }
  const ready = S.enabled ? S.load(ART, name => 'assets/hd2d/' + FOLDER[name]).then(s => { sheets = s; }, e => console.error('[카툰 동기 불러오기 실패]', e)) : Promise.resolve();
  window.CartoonDonggi = { update, draw, drawOld, ready, loaded: () => !!sheets };
})();
