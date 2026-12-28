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
  // Use actual action clock, not generic phase/hit flags (which may remain stale).
  function arenaAction29(d){
    if(d.dead>0||d.stun>0||d.phase!=='attack')return null;
    const a=d.arena20;
    if(a)return {t:a.t,wind:a.wind,n:a.n,every:.16,total:a.type==='cards'?3:1,angle:a.angle};
    if(d.basic29)return {t:d.basic29.t,wind:.45,n:+d.hitDone,every:0,total:1,angle:d.basic29.angle};
    if(d.sm)return {t:d.sm.t,wind:.8,n:+d.hitDone,every:0,total:1,angle:d.angle};
    return null;
  }
  const HAND29={
    arena_scientist:[[-34,-115],[35,-117],[58,-123],[67,-126],[58,-126]],
    arena_card_fan:[[-26,-114],[36,-116],[52,-117],[53,-119],[55,-123]],
    arena_gas_trainer:[[-28,-90],[-16,-91],[39,-91],[46,-93],[45,-95]],
    arena_snake_trainer:[[35,-95],[38,-95],[48,-96],[48,-93],[45,-94]]
  };
  function hand29(d,angle,scale){
    const hand=HAND29[artOf(d.kind?.replace('_elite',''))];if(!hand)return {x:0,y:-29};
    const [dir,flip]=facing(yawOf({angle})),[x,y]=hand[dir],z=BASE_SCALE*scale;
    return {x:x*flip*z,y:y*z};
  }
  // 때리는 그림은 실제 판정(hitDone)이 난 순간에 바뀐다.
  function poseOf(d, v) {
    const action = arenaAction29(d);
    if (action) {
      const {t,wind,n,every,total}=action;
      if (!n) return t < Math.min(.10,wind*.22) ? 'idle' : 'attack1';
      const elapsed=t-wind-(n-1)*every;
      if (n<total) return elapsed<.10?'attack2':'attack1';
      return elapsed<.30?'attack2':'idle';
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
  function paint(c, kind, pose, yaw, x, y, scale, stretch = 1, lean = 0) {
    const [dir, flip] = facing(yaw), [sx, sy, w, h, ax, ay] = DATA[kind][pose][dir], z = BASE_SCALE * scale;
    c.save(); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = (window.Perf38?.mob || window.Perf38?.low) ? 'low' : 'medium';
    c.translate(x, y); c.scale(flip * z, z * stretch); if(lean)c.transform(1,0,lean,1,0,0); c.drawImage(images[kind], sx, sy, w, h, -ax, -ay, w, h); c.restore();
  }
  // 적 위치로 옮겨진 좌표에서 그린다. 그림이 없으면 false 를 돌려 다음 그림을 쓰게 한다.
  function draw(c, d, kind, scale) {
    kind = artOf(kind); if (!images[kind]) return false;
    // artPose: 적 모듈이 기본 규칙 대신 보여 줄 동작을 정할 때 (예: 팽고팽고 돌진·회전 내내 attack2)
    const v = viewOf(d), a=arenaAction29(d), pose = !a && d.artPose && DATA[kind][d.artPose] ? d.artPose : poseOf(d, v);
    let lift=pose==='run2'?2.5*scale:0,lean=0,stretch=pose==='idle'?1+.012*Math.sin(v.idle*Math.PI):1,yaw=v.yaw;
    if(a){yaw=yawOf({angle:a.angle??d.angle});const [dir]=facing(yaw),side=dir===0||dir===4?0:1;
      // Original art poses + planted-foot anticipation / release follow-through.
      const elapsed=a.t-a.wind-(Math.max(0,a.n-1))*a.every;
      if(pose==='attack1'){const q=a.n?1:Math.max(0,Math.min(1,a.t/a.wind));lean=.075*side*q;stretch=1-.025*q;}
      if(pose==='attack2'){const q=Math.max(0,1-elapsed/(a.n<a.total?.10:.30));lean=-.08*side*q;stretch=1+.025*q;}
    }
    paint(c,kind,pose,yaw,0,-lift,scale,stretch,lean);return true;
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
  window.EnemyArt = { update, draw, drawDead, hand29, poseOf: d => poseOf(d, viewOf(d)), ready: loadAll(), status: () => ({ loaded: Object.keys(images), failed: [...failed] }) };
})();