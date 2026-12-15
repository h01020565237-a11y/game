// 8방향 보스 그림. 전투 상태를 읽어서 그리기만 하고 값은 바꾸지 않는다.
// 좌표는 boss-data.js(manifest), 피격·기절·사망은 boss-temp-motions.js 가 정한다.
(() => {
  'use strict';
  const S = window.CartoonSheets, MANIFESTS = window.BossManifests, TEMP = window.BossTempMotions;
  const DEAD_TIME = 1.25, FADE = 0.26, MAX_EFFECTS = 12;
  const PRELOAD_WAVES = 3;   // 보스가 나오기 몇 웨이브 전부터 그림을 불러올지 (폰 메모리 절약)

  // 적 종류 → 보스 그림. beats 는 index.html 의 tickBossAction19 가 실제로 때리는 시각(초 또는 비율).
  const BOSSES = {
    teacher: {
      id: 'lee_seungwoo',
      bodyHeight: 79 / 151,   // 예전 이승우 키(79칸) ÷ 새 대기 그림 키(151칸)
      stride: 0.63,           // 두 발 한 바퀴. 예전 달리기와 같은 박자
      fit: { attack_belt: [1.08, 1.02, 1.12] },   // 벨트 그림만 키가 작게 나와서 맞춤
      actions: {
        cue: { ratio: true, beats: [{ at: 0.63, anim: 'attack_cue' }] },
        belt: { ratio: true, beats: [{ at: 0.63, anim: 'attack_belt' }] },
        // 연속 훈계는 전용 그림이 없어 큐대 2번 + 벨트 1번으로 보여준다.
        teacherUlt: { beats: [{ at: 0.52, anim: 'attack_cue', half: 0.98 }, { at: 1.05, anim: 'attack_cue', half: 0.98 }, { at: 1.70, anim: 'attack_belt', half: Math.PI }] },
      },
    },
    costumeBoss: {
      id: 'costume_boy', bodyHeight: 0.39, stride: 0.63, fit: {},
      motions: { hit: { anim: 'hit' }, stun: { anim: 'hit' }, death: { anim: 'death' } },
      actions: {
        ball: { ratio: true, beats: [{ at: 0.63, anim: 'attack_ball' }] },
        snorlax: { ratio: true, beats: [{ at: 0.63, anim: 'attack_summon' }] },
      },
    },
    jichanWave: {
      id: 'jichan_wave', bodyHeight: 0.41, stride: 0.63, fit: {},
      motions: { hit: { anim: 'hit' }, stun: { anim: 'hit' }, death: { anim: 'death' } },
      actions: {
        jichanHit: { ratio: true, beats: [{ at: 0.63, anim: 'attack_swing' }] },
        gas: { ratio: true, beats: [{ at: 0.63, anim: 'attack_gas' }] },
      },
    },
    // 월드 레이드 지영 (웨이브 보스가 없어 아군 지영 모델을 구움, tools/boss-bake/jiyoung-bake.js). 보라 오라는 RaidCore.drawWithAura 가 그린다.
    // beats 는 raid-jiyoung.js 가 예고 시간 ÷ 0.63 으로 맞춰 넘긴다. 수면·그로기는 pose19 로 고정 동작.
    jiyoungRaid: {
      id: 'jiyoung_raid', bodyHeight: 0.41, stride: 0.75, fit: {},
      motions: { hit: { anim: 'hit' }, stun: { anim: 'hit' }, death: { anim: 'death' } },
      actions: {
        chop: { ratio: true, beats: [{ at: 0.63, anim: 'attack_chop' }] },
        dashi: { ratio: true, beats: [{ at: 0.63, anim: 'attack_dashi' }] },
        cast: { ratio: true, beats: [{ at: 0.63, anim: 'cast' }] },
      },
    },
    // 아군 기섭 그대로 + 붉은 오라로 보스 표시. beats 는 boss-giseop.js 의 발사 시각과 같아야 한다.
    giseopBoss: {
      id: 'giseop_boss', bodyHeight: 0.40, stride: 0.63, fit: {},   // bodyHeight: 아군 기섭의 약 1.25배
      aura: { color: '#ff2a1a', ember: '#ff6a3a' },
      motions: { hit: { anim: 'hit' }, stun: { anim: 'hit' }, death: { anim: 'death' } },
      actions: {
        burst: { beats: [0.55, 0.78, 1.01].map(at => ({ at, anim: 'attack_shot' })) },
        grenade: { ratio: true, beats: [{ at: 0.63, anim: 'attack_throw' }] },
        spray: { beats: Array.from({ length: 9 }, (_, i) => ({ at: 0.5 + i * 0.2, anim: 'attack_shot' })) },
        coverBurst: { beats: [0.45, 0.65, 0.85, 1.05].map(at => ({ at, anim: 'attack_shot' })) },
        crane: { ratio: true, beats: [{ at: 0.63, anim: 'attack_throw' }] },   // 손짓으로 크레인 신호
      },
    },
  };
  // 이펙트 그림에서 가장 크게 그려진 반지름(칸). 실제 공격 거리에 맞춰 늘릴 때 쓴다.
  const EFFECT_RADIUS = { cue_slash: 75, belt_ring: 81 };

  const images = {}, views = new WeakMap(), failed = [];
  const has = kind => !!images[BOSSES[kind]?.id];
  const manifestOf = kind => MANIFESTS[BOSSES[kind].id];
  const tempOf = kind => BOSSES[kind].motions || TEMP[BOSSES[kind].id];   // 정식 모션이 없는 보스만 임시 모션

  function viewOf(d) {
    let v = views.get(d);
    if (!v) views.set(d, v = { hp: d.hp, clock: 0, hit: Infinity, action: null, beats: 0, effects: [] });
    return v;
  }
  const length = anim => anim.durationsMs.reduce((a, b) => a + b, 0) / 1000;
  function indexAt(anim, seconds) {
    const total = length(anim); let t = anim.loop ? seconds % total : seconds;
    for (let i = 0; i < anim.durationsMs.length; i++) { t -= anim.durationsMs[i] / 1000; if (t < 0) return i; }
    return anim.durationsMs.length - 1;
  }

  // 공격: 실제 타격 순간에 manifest 의 visualEvent 프레임이 오도록 앞뒤를 늘이고 줄인다.
  function attackFrame(m, spec, a) {
    const unit = spec.ratio ? a.dur : 1, beats = spec.beats;
    let i = 0; while (i < beats.length - 1 && a.t > (beats[i].at * unit + beats[i + 1].at * unit) / 2) i++;
    const hit = beats[i].at * unit;
    const start = i ? (beats[i - 1].at * unit + hit) / 2 : 0, end = i < beats.length - 1 ? (hit + beats[i + 1].at * unit) / 2 : a.dur;
    const anim = m.animations[beats[i].anim], count = anim.playbackFrameIndices.length, event = anim.visualEvent.playbackIndex;
    const index = a.t < hit ? Math.floor((a.t - start) / (hit - start) * event) : event + Math.floor((a.t - hit) / (end - hit) * (count - event));
    return [beats[i].anim, Math.max(0, Math.min(count - 1, index))];
  }
  function pose(d, kind, v) {
    const m = manifestOf(kind), boss = BOSSES[kind], temp = tempOf(kind), at = (name, t) => [name, indexAt(m.animations[name], t)];
    if (d.dead > 0) return at(temp.death.anim, DEAD_TIME - d.dead);
    if (d.pose19) return at(d.pose19, v.clock);   // 상태를 그림으로 고정 (레이드 지영 수면 등)
    const spec = d.action19 && boss.actions[d.action19.type];
    if (spec) return attackFrame(m, spec, d.action19);
    if (d.stun > 0) return at(temp.stun.anim, v.clock);
    const moving = d.phase === 'run';
    if (v.hit < length(m.animations[temp.hit.anim]) && (!moving || temp.hit.whileMoving)) return at(temp.hit.anim, v.hit);
    if (moving) { const n = m.animations.walk.uniqueFramesPerDirection; return ['walk', Math.floor(d.runT / boss.stride * n) % n]; }
    return at('idle', v.clock);
  }

  function update(enemies, dt, wave) {
    prepare(wave);
    for (const d of enemies) {
      if (!has(d.kind)) continue;
      const v = viewOf(d), temp = tempOf(d.kind), a = d.action19;
      v.clock += dt; v.hit += dt;
      for (const e of v.effects) e.t += dt;
      v.effects = v.effects.filter(e => e.t < e.life);
      if (d.hp < v.hp) { v.hit = 0; addEffect(d, v, { name: temp.hit.effect, lift: 60, scale: 0.6 }); }
      v.hp = d.hp;
      if (a !== v.action) { v.action = a; v.beats = 0; }
      const spec = a && BOSSES[d.kind].actions[a.type];
      // 판정이 끝난 횟수만 보고 이펙트를 켠다. 이펙트는 피해를 주지 않는다.
      const done = spec ? (spec.beats.length > 1 ? a.hits || 0 : +a.hit) : 0;
      for (; v.beats < done; v.beats++) {
        const beat = spec.beats[v.beats], name = manifestOf(d.kind).animations[beat.anim].visualEvent.effect;
        addEffect(d, v, { name, scale: a.range / EFFECT_RADIUS[name], angle: Math.PI / 2 - a.angle, half: beat.half || a.half });
      }
    }
  }
  function addEffect(d, v, e) {
    const fx = manifestOf(d.kind).effects[e.name]; if (!fx) return;   // 이펙트 그림이 없는 보스는 게임 기본 효과만 쓴다
    v.effects.push({ lift: 0, x: d.x, y: d.y, t: 0, life: fx.frames.length * fx.frameMs / 1000, ...e });
    if (v.effects.length > MAX_EFFECTS) v.effects.shift();
  }

  function smooth(c, paint) {
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; paint(); c.restore();
  }
  // 보스 표시(aura): 발밑 붉은 빛 + 몸 둘레 붉은 기운 + 위로 오르는 불씨. 몸 모양은 그 프레임을 한 색으로 칠해 만든다.
  const tints = new Map();
  function silhouette(img, r, color) {
    const key = img.src + ':' + r.x + ',' + r.y; let cv = tints.get(key);
    if (!cv) {
      cv = document.createElement('canvas'); cv.width = r.w; cv.height = r.h; const g = cv.getContext('2d');
      g.drawImage(img, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, r.w, r.h);
      tints.set(key, cv); if (tints.size > 400) tints.delete(tints.keys().next().value);
    }
    return cv;
  }
  function drawAura(c, aura, img, r, ax, ay, z, t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4.2), h = r.h * z, s = silhouette(img, r, aura.color);
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, h * 0.5); g.addColorStop(0, aura.color + '99'); g.addColorStop(1, aura.color + '00');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, h * 0.5, h * 0.18, 0, 0, Math.PI * 2); c.fill();
    const spread = 3 + 2.5 * pulse; c.globalAlpha = 0.15 + 0.12 * pulse;
    for (let k = 0; k < 8; k++) c.drawImage(s, -ax * z + Math.cos(k * Math.PI / 4) * spread, -ay * z + Math.sin(k * Math.PI / 4) * spread, r.w * z, r.h * z);
    const grow = 1.06 + 0.04 * pulse; c.globalAlpha = 0.10 + 0.10 * pulse;
    c.drawImage(s, -ax * z * grow, -ay * z * grow, r.w * z * grow, r.h * z * grow);
    c.fillStyle = aura.ember;
    for (let i = 0; i < 10; i++) {
      const ph = (t * 0.7 + i * 0.137) % 1, x = Math.sin(i * 91.7) * h * 0.28 + Math.sin(t * 2 + i) * 4;
      c.globalAlpha = (1 - ph) * 0.8; c.beginPath(); c.arc(x, -h * (0.08 + ph * 0.92), 1 + (1 - ph) * 2.5, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }
  // 적 위치로 옮겨진 좌표에서 그린다. 그림이 없으면 false 를 돌려 기존 그림을 쓰게 한다.
  function draw(c, d, kind, scale) {
    if (!has(kind)) return false;
    const m = manifestOf(kind), boss = BOSSES[kind], v = viewOf(d), [name, index] = pose(d, kind, v), anim = m.animations[name];
    const cell = anim.playbackFrameIndices[index], r = anim.frames[m.directions[d.dir]][cell], [ax, ay] = r.ax == null ? m.anchorPx : [r.ax, r.ay];
    const z = boss.bodyHeight * scale * (boss.fit[name]?.[cell] || 1), img = images[boss.id][anim.image];
    smooth(c, () => {
      if (boss.aura && !(d.dead > 0)) drawAura(c, boss.aura, img, r, ax, ay, z, v.clock);
      c.drawImage(img, r.x, r.y, r.w, r.h, -ax * z, -ay * z, r.w * z, r.h * z);
    });
    return true;
  }
  function drawDead(c, d, kind, scale) {
    if (!has(kind)) return false;
    c.save(); c.globalAlpha = Math.min(1, d.dead / FADE); c.translate(d.x, d.y); draw(c, d, kind, scale); c.restore(); drawEffects(c, d, kind); return true;
  }
  function drawEffect(c, kind, e) {
    const m = manifestOf(kind), fx = m.effects[e.name], r = fx.frames[Math.floor(e.t * 1000 / fx.frameMs) % fx.frames.length], [ax, ay] = fx.anchorPx, z = e.scale;
    c.save(); c.translate(e.x, e.y - e.lift);
    if (e.half < Math.PI) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 400, e.angle - e.half, e.angle + e.half); c.closePath(); c.clip(); }
    if (fx.orientation === 'E') c.rotate(e.angle);
    c.drawImage(images[BOSSES[kind].id][fx.image], r.x, r.y, r.w, r.h, -ax * z, -ay * z, r.w * z, r.h * z); c.restore();
  }
  function drawEffects(c, d, kind) {
    if (!has(kind)) return;
    const v = viewOf(d), stun = tempOf(kind).stun;
    smooth(c, () => {
      for (const e of v.effects) drawEffect(c, kind, e);
      if (!(d.dead > 0) && d.stun > 0 && stun.effect) drawEffect(c, kind, { name: stun.effect, x: d.x, y: d.y, lift: 145, t: v.clock, scale: 0.7 });
    });
  }

  const loading = {};
  function load(id) {
    return loading[id] ??= (async () => {
      const m = MANIFESTS[id], set = {};
      try {
        for (const part of [...Object.values(m.animations), ...Object.values(m.effects)]) {
          if (set[part.image]) continue;
          const im = new Image(); im.src = `assets/bosses/${id}/${part.image}`; await im.decode(); set[part.image] = im;
        }
        images[id] = set;
      } catch (e) { failed.push(id); console.error('[보스 그림 불러오기 실패]', id, e); }
    })();
  }
  // 곧 나올 보스의 그림만 미리 불러온다. 아직 없으면 기존 그림이 대신 나온다.
  function prepare(wave) {
    if (!S.enabled) return;
    for (const { id } of Object.values(BOSSES)) if (wave >= MANIFESTS[id].wave - PRELOAD_WAVES && wave <= MANIFESTS[id].wave) load(id);
  }
  window.BossSprites = { update, draw, drawDead, drawEffects, has, load, pose: d => pose(d, d.kind, viewOf(d)), status: () => ({ loaded: Object.keys(images), failed: [...failed] }) };
})();
