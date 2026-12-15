// 현곤 경기장 14~19웨이브 소환사 2명과 소환수 (2026-12-13, 챗지피티 11~30 패키지 + 2차 확정 디자인).
// 등장: 14~16웨이브 로사(뱀 소환), 17~19웨이브 로사·로이(독가스 소환) 혼합. 기존 경기장 적 사이에 섞여 나온다.
// 소환사: 중거리 유지 → 소환 예고 0.8초 → 소환구 투척 → 떨어진 자리에 소환수. 직접 공격 없음.
//   소환사 1명당 소환수 1마리, 전장 전체 소환수 최대 4마리, 소환 간격 8초. 소환사가 죽으면 날아가던 소환구도 사라지고 더는 소환 안 함.
//   벽 안·플레이어 발밑(60px 안)에는 소환하지 않는다.
// 독가스: 떠다니며 거리 유지 → 부풀기 예고 0.7초 → 목표 자리에 독가스 2.5초, 0.5초마다 0.15D. 공격 간격 4초, 이동 0.75V.
//   독가스가 겹쳐도 한 장판 피해만. 장판 밖으로 나오면 다음 틱부터 피해 없음.
// 뱀: 기어서 쫓아옴 → 웅크리기 예고 0.45초 → 물기 0.65D + 출혈 3초(1초마다 0.12D). 공격 간격 2.2초, 이동 1.1V.
//   회피·무적으로 피하면 출혈 없음. 출혈은 쌓이지 않고 남은 시간만 갱신.
// 소환수 처치는 웨이브 목표·골드에 안 들어감 (반복 파밍 방지).
// 그림: 소환사는 기존 유지. 소환수는 첨부 GLB에서 추출한 8방향 2D 포즈를 사용.
// 기준값(경기장 환산): D=26, V=205. 체력은 요청서에 없어 임시값.
(() => {
  'use strict';
  const STAGE = 1;   // STAGES17 의 현곤 경기장
  const D = 26, V = 205, GAS = 'arena_gas', SNAKE = 'arena_snake';
  const TRAINERS = {
    arena_snake_trainer: { name: '로사', minion: SNAKE, from: 14, color: '#c2407e' },
    arena_gas_trainer: { name: '로이', minion: GAS, from: 17, color: '#8f6cc9' },
  };
  for (const [k, t] of Object.entries(TRAINERS)) {
    ECFG[k] = { name: t.name, hp: 170, spd: 96, range: 70, dur: 1, hit: .5, damage: 0, def: .04, color: t.color };
    ECFG[k + '_elite'] = { ...ECFG[k], name: '정예 ' + t.name, spd: 96 * 1.15 };
  }
  ECFG[GAS] = { name: '독가스', hp: 110, spd: .75 * V, range: 70, dur: 1, hit: .5, damage: 0, def: 0, color: '#86b04a' };
  ECFG[SNAKE] = { name: '뱀', hp: 110, spd: 1.1 * V, range: 70, dur: 1, hit: .5, damage: 0, def: 0, color: '#3f8a7a' };
  const SUMMON = { first: 3, every: 8, wind: .8, hold: .3, fly: .45, perOwner: 1, total: 4, keep: [200, 320], noFeet: 60 };
  const CLOUD = { first: 1.5, every: 4, wind: .7, life: 2.5, tick: .5, damage: .15 * D, r: 72, reach: 260, keep: [140, 220] };
  const BITE = { first: 1, every: 2.2, wind: .45, total: .8, reach: 46, range: 60, half: .9, damage: .65 * D, bleed: 3, bleedTick: 1, bleedDamage: .12 * D };
  const SHARE = 0.2, LIMIT = 2;   // 일반 등장 중 소환사 비율, 종류마다 동시에 최대 2명
  enemyLoad.then(() => { for (const k of [...Object.keys(TRAINERS), GAS, SNAKE]) for (const s of Object.keys(EF)) EIM[k + '_' + s] ??= EIM['arena_card_fan_' + s]; });

  const kindOf = d => typeof d?.kind==='string'?baseKind18(d.kind):'', isTrainer = d => !!TRAINERS[kindOf(d)], isMinion = d => kindOf(d) === GAS || kindOf(d) === SNAKE;
  window.isArenaSummon36=d=>isTrainer(d)||isMinion(d);
  const spawnPrev = spawnNormal18;
  spawnNormal18 = function () {
    if (map14 !== STAGE || refWave17(waveNo) >= 20 || Math.random() >= SHARE) return spawnPrev();
    const pool = Object.keys(TRAINERS).filter(k => refWave17(waveNo) >= TRAINERS[k].from && targs.filter(d => eligible(d) && kindOf(d) === k).length < LIMIT);
    if (!pool.length) return spawnPrev();
    const d = spawnEnemy(pool[Math.floor(Math.random() * pool.length)]); if (d) normalSpawns18++; return d || spawnPrev();
  };
  const deathPrev = enemyDeath;
  enemyDeath = function (d) { if (isMinion(d) && !d.counted) { d.counted = true; deathFragments15(d); return; } return deathPrev(d); };

  let orbs = [], clouds = [], poisonT = 0, poisonShow = 0, bleedT = 0, bleedTick = 0;
  const victims = () => [p, ...allies.filter(a => a.hp > 0 && a.t > 0 && a.role !== 'healer' && !a.o.ghost)];
  function summonSpot(d) {
    const dx = p.x - d.x, dy = p.y - d.y, len = Math.hypot(dx, dy) || 1, base = Math.atan2(dx, dy);
    for (const [k, off] of [[.55, 0], [.45, .5], [.45, -.5], [.35, 1], [.35, -1], [.25, 1.6], [.25, -1.6]]) {
      const a = base + off, r = Math.max(70, len * k), x = d.x + Math.sin(a) * r, y = d.y + Math.cos(a) * r;
      if (valid14(x, y, 18) && Math.hypot(x - p.x, y - p.y) >= SUMMON.noFeet && !targs.some(t => eligible(t) && Math.hypot(t.x - x, t.y - y) < 30)) return { x, y };
    }
    return null;
  }
  const minionCount = owner => targs.filter(t => eligible(t) && isMinion(t) && (owner == null || t.owner === owner)).length + orbs.filter(o => owner == null || o.owner === owner).length;
  const away = (d, dist, spd, dt) => { let dx = (d.x - p.x) / (dist || 1), dy = (d.y - p.y) / (dist || 1); if (!valid14(d.x + dx * 30, d.y + dy * 30, 20)) [dx, dy] = [-dy, dx]; enemyMove14(d, dx, dy, spd * dt, p); d.phase = 'run'; d.runT += dt; };

  function stepTrainer(d, dt, e, tempo) {
    d.cool = d.cool ?? SUMMON.first;
    if (d.sm) {
      const a = d.sm; a.t += dt * tempo;
      if (a.t >= SUMMON.wind && !d.hitDone) {   // 투척 순간 (그림도 이때 던지는 자세로 바뀜)
        d.hitDone = true; const spot = summonSpot(d);
        if (spot && minionCount(d.id) < SUMMON.perOwner && minionCount() < SUMMON.total) orbs.push({ sx: d.x + Math.sin(d.angle) * 20, sy: d.y + Math.cos(d.angle) * 20, x: spot.x, y: spot.y, t: 0, owner: d.id, kind: TRAINERS[kindOf(d)].minion });
      }
      if (a.t >= SUMMON.wind + SUMMON.hold) { d.sm = null; d.phase = 'idle'; d.t = 0; }
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (!d.cool && dist <= SUMMON.keep[1] + 40 && clear && minionCount(d.id) < SUMMON.perOwner && minionCount() < SUMMON.total && summonSpot(d)) {
      face19(d, p.x, p.y); d.phase = 'attack'; d.t = 0; d.hitDone = false; d.sm = { t: 0 }; d.cool = SUMMON.every; return;
    }
    if (dist < SUMMON.keep[0]) { away(d, dist, spd, dt); face19(d, p.x, p.y); return; }
    if (dist <= SUMMON.keep[1] && clear) { face19(d, p.x, p.y); d.phase = 'idle'; return; }
    walk19(d, p.x, p.y, dt, spd);
  }
  function stepGas(d, dt, e, tempo) {
    d.cool = d.cool ?? CLOUD.first; d.runT += dt;   // 떠 있는 흔들림
    if (d.puff) {
      d.puff.t += dt * tempo;
      if (d.puff.t >= CLOUD.wind) { clouds.push({ x: d.puff.x, y: d.puff.y, t: CLOUD.life, owner: d.id }); d.puff = null; d.phase = 'idle'; d.cool = CLOUD.every; }
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (!d.cool && dist <= CLOUD.reach && clear) { face19(d, p.x, p.y); d.phase = 'attack'; d.hitDone = false; d.puff = { t: 0, x: p.x, y: p.y }; return; }
    if (dist < CLOUD.keep[0]) { away(d, dist, spd, dt); return; }
    if (dist <= CLOUD.keep[1] && clear) { face19(d, p.x, p.y); d.phase = 'idle'; return; }
    walk19(d, p.x, p.y, dt, spd);
  }
  function stepSnake(d, dt, e, tempo) {
    d.cool = d.cool ?? BITE.first;
    if (d.bite) {
      const a = d.bite; a.t += dt * tempo;
      if (a.t >= BITE.wind && !d.hitDone) {
        d.hitDone = true;
        const dx = p.x - d.x, dy = p.y - d.y, dist = Math.hypot(dx, dy), diff = Math.abs(((Math.atan2(dx, dy) - a.angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (dist <= BITE.range + (p.r || 16) && diff <= BITE.half) {
          const dodged = evade14 > 0 || buffs.invuln;
          damageEnemyVictim18(p, BITE.damage * a.factor);
          if (!dodged) { bleedT = BITE.bleed; ring(p.x, p.y, 18, '#d8283a', .25); }   // 같은 출혈은 시간만 갱신
        }
      }
      if (a.t >= BITE.total) { d.bite = null; d.phase = 'idle'; d.t = 0; d.cool = BITE.every - BITE.total; }   // 물기 시작부터 다음 물기까지 2.2초
      return;
    }
    const dist = Math.hypot(p.x - d.x, p.y - d.y), clear = clearLine15(d.x, d.y, p.x, p.y, 4), spd = e.spd * tempo * (d.skillSlow > 0 ? (d.skillSlowFactor || 1) : 1);
    if (dist <= BITE.reach + (p.r || 16) && clear) {
      if (!d.cool) { face19(d, p.x, p.y); d.phase = 'attack'; d.t = 0; d.hitDone = false; d.bite = { t: 0, angle: d.angle, factor: d.kind.endsWith('_elite') ? 1.25 : 1 }; return; }
      face19(d, p.x, p.y); d.phase = 'idle'; return;
    }
    walk19(d, p.x, p.y, dt, spd);
  }
  function step(d, dt) {
    if (!isTrainer(d) && !isMinion(d)) return false;
    if (!(dt > 0)) return true;
    if (enemyMode === 'showcase') { d.phase = 'idle'; return true; }
    if (d.stop > 0) return true;
    if (d.stun > 0) { d.sm = d.puff = d.bite = null; d.phase = 'idle'; d.t = 0; return true; }
    const e = ECFG[d.kind], tempo = (d.rhythm18 > 0 ? 1.18 : 1) * (d.kind.endsWith('_elite') ? 1.15 : 1);
    d.rhythm18 = Math.max(0, (d.rhythm18 || 0) - dt); if (d.cool != null) d.cool = Math.max(0, d.cool - dt);
    if (buffs.stealth && !d.sm && !d.puff && !d.bite) { d.phase = 'idle'; return true; }
    (kindOf(d) === GAS ? stepGas : kindOf(d) === SNAKE ? stepSnake : stepTrainer)(d, dt, e, tempo); return true;
  }
  const specialPrev = specialEnemy19; specialEnemy19 = (d, dt) => step(d, dt) || specialPrev(d, dt);

  function tick(dt) {
    if (!(dt > 0)) return;
    for (const o of orbs) {
      if (!targs.some(t => t.id === o.owner && eligible(t))) { o.t = -1; continue; }   // 소환사가 죽으면 소환 취소
      o.t += dt; if (o.t < SUMMON.fly) continue;
      o.t = -1; if (minionCount() - orbs.length >= SUMMON.total) continue;
      if (!ECFG[o.kind] || !Number.isFinite(o.x) || !Number.isFinite(o.y) || !valid14(o.x,o.y,18)) continue;
      const g = spawnEnemy(o.kind, o.x, o.y, o.owner); if (g) { g.cool = o.kind === GAS ? CLOUD.first : BITE.first; g.arenaMinion36=true; g.dir=0; g.angle=0; g.runT=0; g.phase='idle'; face19(g,p.x,p.y); ring(o.x, o.y, 34, '#b18be0', .35); }
    }
    orbs = orbs.filter(o => o.t >= 0);
    for (const g of clouds) g.t -= dt;
    clouds = clouds.filter(g => g.t > 0);
    // 독가스: 겹쳐도 한 장판만, 플레이어가 장판 안에 있으면 0.5초마다 한 번
    const inside = clouds.some(g => Math.hypot(p.x - g.x, (p.y - g.y) / .7) <= CLOUD.r);
    if (inside) { poisonT += dt; if (poisonT >= CLOUD.tick) { poisonT -= CLOUD.tick; damageEnemyVictim18(p, CLOUD.damage); poisonShow = 1.2; } } else poisonT = 0;
    for (const a of victims()) if (a !== p) { const g = clouds.find(g => Math.hypot(a.x - g.x, (a.y - g.y) / .7) <= CLOUD.r); if (g) { a.gasT = (a.gasT || 0) + dt; if (a.gasT >= CLOUD.tick) { a.gasT -= CLOUD.tick; damageEnemyVictim18(a, CLOUD.damage); } } else a.gasT = 0; }
    poisonShow = Math.max(0, poisonShow - dt);
    // 출혈: 1초마다
    if (bleedT > 0) { bleedT = Math.max(0, bleedT - dt); bleedTick += dt; if (bleedTick >= BITE.bleedTick) { bleedTick -= BITE.bleedTick; damageEnemyVictim18(p, BITE.bleedDamage); } } else bleedTick = 0;
  }
  const stepPrev = enemyStep; enemyStep = function (dt) { if (!enemyPause && !enemyFailed && !pending14 && !exit14 && !travel17 && !ended14) tick(dt); stepPrev(dt); };
  const clearAll = () => { orbs = []; clouds = []; poisonT = 0; poisonShow = 0; bleedT = 0; bleedTick = 0; };
  const resetPrev = reset14; reset14 = function () { clearAll(); resetPrev(); };
  const advancePrev = advance14; advance14 = function () { clearAll(); advancePrev(); };

  // 바닥: 독가스 장판(판정과 같은 타원), 부풀기 예고, 물기 예고(부채꼴), 소환 자리 예고
  const mapPrev = drawMap14; drawMap14 = function () {
    mapPrev(); const now = performance.now() / 1000;
    for (const g of clouds) {
      const fade = Math.min(1, g.t / .3, (CLOUD.life - g.t) / .2 + .2);
      c.save(); c.globalAlpha = .55 * fade; c.fillStyle = '#7fb83a55'; c.strokeStyle = '#9ad14a'; c.lineWidth = 2;
      c.beginPath(); c.ellipse(g.x, g.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.globalAlpha = .35 * fade; c.fillStyle = '#b6e06a';
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + now * .8, r = CLOUD.r * (.35 + .3 * ((i * 37) % 10) / 10); c.beginPath(); c.arc(g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * .7 - 6, 12 + 4 * Math.sin(now * 3 + i), 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    for (const d of targs) {
      if (!eligible(d)) continue;
      if (d.puff) { const q = Math.min(1, d.puff.t / CLOUD.wind); c.save(); c.strokeStyle = '#9ad14a'; c.fillStyle = '#7fb83a'; c.globalAlpha = .15; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .35; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r * q, CLOUD.r * .7 * q, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = .7; c.setLineDash([6, 5]); c.lineWidth = 2; c.beginPath(); c.ellipse(d.puff.x, d.puff.y, CLOUD.r, CLOUD.r * .7, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
      if (d.bite && !d.hitDone) { const q = Math.min(1, d.bite.t / BITE.wind), ang = Math.PI / 2 - d.bite.angle, r = BITE.range; c.save(); c.fillStyle = '#ff3b30'; c.globalAlpha = .12; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r, ang - BITE.half, ang + BITE.half); c.closePath(); c.fill(); c.globalAlpha = .3; c.beginPath(); c.moveTo(d.x, d.y); c.arc(d.x, d.y, r * q, ang - BITE.half, ang + BITE.half); c.closePath(); c.fill(); c.restore(); }
      if (d.sm && !d.hitDone) { const q = Math.min(1, d.sm.t / SUMMON.wind); c.save(); c.globalAlpha = .35 + .4 * q; c.strokeStyle = '#c59cff'; c.lineWidth = 2; c.beginPath(); c.arc(d.x, d.y - 40, 10 + 8 * q, 0, Math.PI * 2); c.stroke(); c.restore(); }
    }
    for (const o of orbs) { c.save(); c.globalAlpha = .45; c.strokeStyle = '#c59cff'; c.setLineDash([5, 5]); c.beginPath(); c.arc(o.x, o.y, 26, 0, Math.PI * 2); c.stroke(); c.restore(); }
  };
  // 공중: 날아가는 소환구, 플레이어 상태(독·출혈) 표시
  const tag = (text, color, k, row) => { c.save(); c.globalAlpha = Math.min(1, k); c.fillStyle = '#1e1a1acc'; c.beginPath(); c.roundRect(p.x - 22 + row * 46 - (row ? 23 : 0), p.y - 112, 44, 16, 6); c.fill(); c.fillStyle = color; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.fillText(text, p.x + row * 46 - (row ? 23 : 0), p.y - 100); c.restore(); };
  const gunPrev = drawGun15; drawGun15 = function () {
    gunPrev(); if (travel17 || exit14) return;
    for (const o of orbs) { const q = Math.min(1, o.t / SUMMON.fly), x = o.sx + (o.x - o.sx) * q, y = o.sy + (o.y - o.sy) * q - 70 * Math.sin(q * Math.PI) - 30 * (1 - q); c.save(); c.shadowColor = '#b07cff'; c.shadowBlur = 12; c.fillStyle = '#c9a6ff'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#f3eaff'; c.beginPath(); c.arc(x - 2, y - 2, 3, 0, Math.PI * 2); c.fill(); c.restore(); }
    const shows = []; if (poisonShow > 0) shows.push(['독', '#b6e06a', poisonShow * 2]); if (bleedT > 0) shows.push([`출혈 ${Math.ceil(bleedT)}`, '#ff6b78', 1]);
    shows.forEach(([t, col, k], i) => tag(t, col, k, shows.length > 1 ? i : 0));
  };

  // Original uploaded GLBs -> 48x48 cells, 8 directions, rows idle/move/attack/faint.
  // No 3D runtime or extra attack hitboxes. Retain the old drawing as a load-error fallback.
  // Embedded, verified source atlases avoid stale service-worker/relative-path requests.
  const minionData36 = { [GAS]:'data:image/png;base64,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', [SNAKE]:'data:image/png;base64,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' };
  const minionSheets36={}, minionArtState36={}, minionErrors36={};
  async function decodeMinion36(data){
    const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0)),v=new DataView(bytes.buffer),w=v.getUint32(16),h=v.getUint32(20);
    if(w!==384||h!==192||bytes[24]!==4||bytes[25]!==3||bytes[28]!==0)throw Error('unexpected atlas format');
    const parts=[];let palette=null,alpha=null;
    for(let p=8;p+12<=bytes.length;){const n=v.getUint32(p),kind=String.fromCharCode(...bytes.subarray(p+4,p+8)),body=bytes.subarray(p+8,p+8+n);if(p+n+12>bytes.length)throw Error('invalid PNG');if(kind==='PLTE')palette=body;if(kind==='tRNS')alpha=body;if(kind==='IDAT')parts.push(body);p+=n+12;}
    const raw=new Uint8Array(await new Response(new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
    const stride=w/2;if(!palette||raw.length!==h*(stride+1))throw Error('invalid atlas pixels');
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const cx=canvas.getContext('2d'),image=cx.createImageData(w,h);
    const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
    let prev=new Uint8Array(stride);
    for(let y=0;y<h;y++){const off=y*(stride+1),filter=raw[off],row=new Uint8Array(stride);if(filter>4)throw Error('invalid PNG filter');
      for(let x=0;x<stride;x++){const a=x?row[x-1]:0,b=prev[x],c=x?prev[x-1]:0;row[x]=(raw[off+1+x]+(filter===1?a:filter===2?b:filter===3?((a+b)>>1):filter===4?paeth(a,b,c):0))&255;}
      for(let x=0;x<w;x++){const k=x&1?row[x>>1]&15:row[x>>1]>>4,i=(y*w+x)*4;image.data[i]=palette[k*3];image.data[i+1]=palette[k*3+1];image.data[i+2]=palette[k*3+2];image.data[i+3]=alpha?.[k]??255;}
      prev=row;
    }
    cx.putImageData(image,0,0);return canvas;
  }
  function nativeMinion36(data){return new Promise((resolve,reject)=>{const im=new Image(),timer=setTimeout(()=>reject(Error('image timeout')),5000);im.onload=()=>{clearTimeout(timer);if(im.naturalWidth!==384||im.naturalHeight!==192)reject(Error('invalid image size'));else resolve(im);};im.onerror=()=>{clearTimeout(timer);reject(Error('image decode error'));};im.src=data;});}
  async function loadMinion36(kind){
    minionArtState36[kind]='loading';
    for(const [mode,fn] of [['file',()=>nativeMinion36('assets/menu21/'+kind+'36.png?v=original36h')],['image',()=>nativeMinion36(minionData36[kind])],['pixels',()=>decodeMinion36(minionData36[kind])]]){
      try{minionSheets36[kind]=await fn();minionArtState36[kind]='ready:'+mode;return true;}catch(e){minionErrors36[kind]=String(e);}
    }
    minionArtState36[kind]='failed';console.error('[소환수 원본 이미지 로드 실패]',kind,minionErrors36[kind]);return false;
  }
  window.arenaMinionArtReady36=Promise.all([loadMinion36(GAS),loadMinion36(SNAKE)]);
  function drawGas(cx, d, z, dead) {
    const t = performance.now() / 1000 + (d.id || 0), bob = Math.sin(d.runT * 3 + d.id) * 4, swell = d.puff ? 1 + .25 * Math.min(1, d.puff.t / CLOUD.wind) : 1, k = z * .9 * swell;
    const spread = dead ? 1 + (1 - Math.min(1, d.dead / 1.25)) * 1.5 : 1;
    cx.save(); cx.translate(0, -34 * z + bob);
    cx.fillStyle = '#00000022'; cx.beginPath(); cx.ellipse(0, 34 * z - bob, 18 * z, 6 * z, 0, 0, Math.PI * 2); cx.fill();
    const blobs = [[0, 0, 17], [-13, 4, 11], [13, 3, 12], [-6, -11, 10], [8, -10, 9], [0, 10, 11]];
    for (const [i, [bx, by, br]] of blobs.entries()) { const w = Math.sin(t * 2 + i) * 1.5; cx.fillStyle = i % 2 ? '#6f8f3a' : '#7a6a9e'; cx.strokeStyle = '#2a1f25'; cx.lineWidth = 2; cx.beginPath(); cx.arc(bx * k * spread, by * k * spread, (br + w) * k, 0, Math.PI * 2); cx.fill(); cx.stroke(); }
    for (const [i, [bx, by, br]] of blobs.entries()) { cx.fillStyle = i % 2 ? '#a7c95c' : '#a493c9'; cx.beginPath(); cx.arc((bx - 2) * k * spread, (by - 3) * k * spread, br * .55 * k, 0, Math.PI * 2); cx.fill(); }
    if (!dead) { cx.fillStyle = '#ffe14a'; for (const s of [-1, 1]) { cx.beginPath(); cx.ellipse(s * 6 * k, -2 * k, 3.6 * k, 1.6 * k, s * .35, 0, Math.PI * 2); cx.fill(); } }
    cx.restore();
  }
  function drawSnake(cx, d, z, dead) {
    const a = d.angle || 0, fx = Math.sin(a), fy = Math.cos(a) * .55, side = fx < 0 ? -1 : 1, k = z * .85;
    const strike = d.bite ? (d.bite.t < BITE.wind ? -.35 * d.bite.t / BITE.wind : Math.max(0, 1 - (d.bite.t - BITE.wind) / .2)) : 0;   // 웅크렸다가 앞으로 튀어나감
    const wig = dead ? 0 : Math.sin(d.runT * 9) * (d.phase === 'run' ? 5 : 1.5), pts = [];
    for (let i = 0; i < 9; i++) { const s = i / 8, back = (1 - s) * 34 - s * 0, perp = Math.sin(s * 5 + d.runT * 8) * wig; pts.push([(-fx * back + fy * perp) * k, (-fy * back - fx * perp * .5) * k - (dead ? 3 : 8 * s) * k]); }
    const hx = pts[8][0] + fx * (10 + 16 * strike) * k, hy = pts[8][1] + fy * (10 + 16 * strike) * k - (dead ? 0 : 6 + 6 * Math.max(0, -strike)) * k;
    cx.save(); cx.fillStyle = '#00000022'; cx.beginPath(); cx.ellipse(0, 2, 24 * z, 7 * z, 0, 0, Math.PI * 2); cx.fill();
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    const path = () => { cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) cx.lineTo(q[0], q[1]); cx.lineTo(hx, hy); };
    cx.strokeStyle = '#2a1f25'; cx.lineWidth = 15 * k; path(); cx.stroke();
    cx.strokeStyle = '#3f8a7a'; cx.lineWidth = 11 * k; path(); cx.stroke();
    cx.strokeStyle = '#f0a04b'; cx.lineWidth = 4 * k; path(); cx.stroke();
    cx.fillStyle = '#2a1f25'; for (let i = 1; i < 8; i += 2) { cx.beginPath(); cx.arc(pts[i][0], pts[i][1] - 3 * k, 2.2 * k, 0, Math.PI * 2); cx.fill(); }
    cx.fillStyle = '#3f8a7a'; cx.strokeStyle = '#2a1f25'; cx.lineWidth = 2; cx.beginPath(); cx.ellipse(hx, hy, 11 * k, 8 * k, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    if (!dead) { cx.fillStyle = '#fff2a8'; cx.beginPath(); cx.arc(hx + side * 4 * k, hy - 3 * k, 2.6 * k, 0, Math.PI * 2); cx.fill(); cx.fillStyle = '#2a1f25'; cx.fillRect(hx + side * 4 * k - .8, hy - 5 * k, 1.6, 4 * k); }
    if (strike > .2 && !dead) { cx.strokeStyle = '#ffffff'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(hx + fx * 8 * k, hy - 2 * k); cx.lineTo(hx + fx * 12 * k, hy + 4 * k); cx.stroke(); }
    cx.restore();
  }
  function fallbackMinion36(cx,d,z,dead,kind){ (kind===GAS?drawGas:drawSnake)(cx,{...d,runT:Number.isFinite(d.runT)?d.runT:0,id:d.id||0},z,dead); }
  function drawMinion36(cx,d,z,dead,kind){
    const im=minionSheets36[kind];
    if(!im){fallbackMinion36(cx,d,z,dead,kind);return;}
    z=Number.isFinite(z)&&z>0?z:1;const gas=kind===GAS,dir=((Math.round(Number.isFinite(d.dir)?d.dir:(Number.isFinite(d.angle)?d.angle:0)/(Math.PI/4))%8)+8)%8;
    let row=0,dx=0,dy=0,stretch=1,wide=(gas?82:94)*z;
    if(dead){row=3;dy=gas?-3*z:0;}
    else if(gas){
      dy=(-13+Math.sin((d.runT||0)*3+(d.id||0))*3)*z;
      if(d.puff){const q=Math.min(1,d.puff.t/CLOUD.wind);row=q>.38?2:0;stretch=1+.16*q;}
      else row=Math.floor((d.runT||0)*4)%2;
    }else{
      if(d.bite){const q=d.bite.t;row=q>=BITE.wind?2:0;const strike=q<BITE.wind?-.25*q/BITE.wind:Math.max(0,1-(q-BITE.wind)/.2);dx=Math.sin(d.bite.angle)*12*z*strike;dy=Math.cos(d.bite.angle)*6*z*strike;stretch=q<BITE.wind?1-.12*q/BITE.wind:1;}
      else if(d.phase==='run'){row=Math.floor((d.runT||0)*8)%2;dx=Math.sin((d.runT||0)*10)*1.4*z;dy=Math.sin((d.runT||0)*8)*1.1*z;}
    }
    const k=wide/48;
    cx.save();
    try {
      cx.imageSmoothingEnabled=false;
      cx.fillStyle='#24202c33';cx.beginPath();cx.ellipse(0,0,(gas?19:24)*z,6*z,0,Math.PI*2);cx.fill();
      cx.drawImage(im,dir*48,row*48,48,48,dx-24*k*stretch,dy-34*k*stretch,wide*stretch,wide*stretch);failedMinionArt36.delete(kind);
    } catch(e) { if(!failedMinionArt36.has(kind))console.warn('[소환수 이미지 오류]',kind,e); failedMinionArt36.add(kind);minionErrors36[kind]=String(e); }
    finally { cx.restore(); }
    if(failedMinionArt36.has(kind))fallbackMinion36(cx,d,z,dead,kind);
  }
  const failedMinionArt36 = new Set();
  const MINION_ART = {
    [GAS]:(cx,d,z,dead)=>drawMinion36(cx,d,z,dead,GAS),
    [SNAKE]:(cx,d,z,dead)=>drawMinion36(cx,d,z,dead,SNAKE)
  };
  // The snake/gas do not have humanoid frame manifests. Draw them directly, without EIM,
  // BossSprites, EnemyArt wrappers, or temporary action19 flags. Keep health bars in world space.
  const drawEnemyPrev = drawEnemy;
  function drawArenaMinion36(d){
    if(d.dead<0||!Number.isFinite(d.x)||!Number.isFinite(d.y))return;
    const kind=kindOf(d),dead=d.dead>0,z=1;
    c.save();try{
      c.translate(d.x,d.y);
      if(dead)c.globalAlpha*=Math.min(1,d.dead/.5);
      if(!dead&&d.flash>0)c.filter='brightness(2.8)';
      MINION_ART[kind](c,d,z,dead);
    }finally{c.restore();}
    if(dead)return;
    const y=d.y-70,w=38,ratio=Number.isFinite(d.max)&&d.max>0?Math.max(0,Math.min(1,d.hp/d.max)):0;
    c.save();try{
      c.fillStyle='#402d2b';c.fillRect(d.x-w/2,y,w,5);
      c.fillStyle='#c94f43';c.fillRect(d.x-w/2+1,y+1,(w-2)*ratio,3);
      c.font='bold 11px system-ui';c.textAlign='center';c.strokeStyle='#302b26';c.lineWidth=3;
      c.strokeText(ECFG[kind].name,d.x,y-3);c.fillStyle='#fff4d9';c.fillText(ECFG[kind].name,d.x,y-3);
    }finally{c.restore();}
  }
  window.drawArenaMinion36=d=>{if(!isMinion(d))return false;drawArenaMinion36(d);return true;};
  drawEnemy = function(d){
    if(isMinion(d))return drawArenaMinion36(d);
    if(!isTrainer(d)||d.action19)return drawEnemyPrev(d);
    d.action19=true;try{return drawEnemyPrev(d);}finally{delete d.action19;}
  };
  window.qaSummoner = { summon: SUMMON, cloud: CLOUD, bite: BITE, trainers: TRAINERS, state: () => ({ orbs: orbs.length, clouds: clouds.length, minions: minionCount(), bleed: bleedT, version:'original36h',art:{...minionArtState36},errors:{...minionErrors36},drawErrors:[...failedMinionArt36] }) };
})();
