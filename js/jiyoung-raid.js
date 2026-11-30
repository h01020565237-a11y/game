/* 주엽공고 — 지영이 월드 레이드 + 보스 8방향/지찬 스킬 모션 (claude-dev 테스트)
 * 원칙: 기존 지찬 레이드의 판정·피해·타이밍·AI·보상·랭킹 코드는 수정하지 않는다.
 *       이 파일은 기존 전역 함수를 감싸서(래핑) 그리기와 지영 보스 분기만 추가한다.
 * 보스 결정: 온라인은 서버 state.raidId('jichan-1' | 'jiyoung-1'), QA 로컬은 KST 요일(화·목·토 지영).
 *           URL ?raidBoss=jiyoung|jichan 은 QA 모드에서만 강제 지정.
 */
(function () {
'use strict';
if (typeof raidTick !== 'function' || typeof hit !== 'function') { console.warn('jiyoung-raid: 기존 레이드 코드 없음'); return; }

/* ---------------- 공통 수치 (테스트값: README 기준) ---------------- */
const JY = {
  id: 'jiyoung-1',
  sleepCycle: 30, sleepDur: 8, groggyDur: 5, groggyMul: 1.5, breakBonusPct: 0.005,
  shieldHp: 3000,                                   // 테스트값 — 8초 순간 화력 실측 후 확정
  chop: { cycle: 7, warn: 0.7, radius: 230, arc: Math.PI * 100 / 180, dmg: 300, trigger: 300 }, // 피해·범위 미확정
  xbeam: { normal: { width: 260, warn: 2.0, dur: 2.5, tick: 0.5, dmg: 450, maxTicks: 5 },
           rage:   { width: 340, warn: 1.5, dur: 3.0, tick: 0.5, dmg: 600, maxTicks: 6 } },
  rageAt: 0.30, rageIntro: 1.2, wakeT: 0.45, r: 44, speed: 0.55,
};
const JY_MAP = {
  id: 'jiyoung_raid', width: 1120, height: 672, playerSpawn: [560, 600], bossSpawn: [560, 400],
  background: 'assets/maps/jiyoung-themepark-test.webp', bushes: [],
  // 경계: 배경 그림의 광장 영역. 위쪽은 화단 통로 ≥ 플레이어 직경(32)×3 확보 위해 y=180
  walls: [[0, 0, 1120, 180], [0, 640, 1120, 32], [0, 0, 45, 672], [1075, 0, 45, 672],
          // 독립 화단 4개 (배경 그림 실측). 벽과 붙지 않음, 사방 통행
          [236, 282, 162, 62], [731, 282, 160, 62], [193, 460, 186, 72], [742, 460, 182, 72]],
};
const COVERS = JY_MAP.walls.slice(4).map(([x, y, w, h]) => ({ x, y, w, h }));

/* ---------------- 기하 (판정·그림 공용) ---------------- */
function segRect(ax, ay, bx, by, r, pad) {
  pad = pad || 0; const x0 = r.x - pad, y0 = r.y - pad, x1 = r.x + r.w + pad, y1 = r.y + r.h + pad;
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay, P = [-dx, dx, -dy, dy], Q = [ax - x0, x1 - ax, ay - y0, y1 - ay];
  for (let i = 0; i < 4; i++) { if (P[i] === 0) { if (Q[i] < 0) return false; } else { const t = Q[i] / P[i]; if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } } }
  return t0 <= t1;
}
const losBlocked = (a, b) => COVERS.some(c => segRect(a.x, a.y, b.x, b.y, c));
function xbeamTest(o, angle, width, q, pr) {   // 한 틱 1회 (교차점 중복 없음), 보스→대상 실시간 엄폐 계산
  let inBeam = false;
  for (const a of [angle + Math.PI / 4, angle - Math.PI / 4]) { const dx = Math.cos(a), dy = Math.sin(a); if (Math.abs((q.x - o.x) * dy - (q.y - o.y) * dx) <= width / 2 + pr) { inBeam = true; break; } }
  if (!inBeam) return { hit: false, inBeam: false, covered: false };
  const covered = losBlocked(o, q); return { hit: !covered, inBeam: true, covered };
}
function shadowPolys(o) {
  const out = [];
  for (const r of COVERS) {
    const pts = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]], base = Math.atan2(r.y + r.h / 2 - o.y, r.x + r.w / 2 - o.x);
    let mn = 9, mx = -9, a1, a2;
    for (const p of pts) { let d = Math.atan2(p[1] - o.y, p[0] - o.x) - base; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d < mn) { mn = d; a1 = p; } if (d > mx) { mx = d; a2 = p; } }
    const pj = p => { const a = Math.atan2(p[1] - o.y, p[0] - o.x); return [o.x + Math.cos(a) * 3000, o.y + Math.sin(a) * 3000]; };
    out.push([a1, pj(a1), pj(a2), a2]);
  }
  return out;
}
// 보스 우회: 확장 꼭짓점 가시성 그래프
const inPad = (q, c, pad) => q.x > c.x - pad && q.x < c.x + c.w + pad && q.y > c.y - pad && q.y < c.y + c.h + pad;
// 끝점이 이미 넓힌 영역 안에 있는 화단만 실제 경계로 판정 (그 외에는 보스 몸 크기만큼 여유)
function pathClear(a, b, pad) { return !COVERS.some(c => segRect(a.x, a.y, b.x, b.y, c, (inPad(a, c, pad) || inPad(b, c, pad)) ? 0 : pad)); }
function reachable(q, r) {   // 보스 몸이 들어갈 수 없는 지점이면 가장 가까운 바깥 지점으로
  let x = q.x, y = q.y;
  for (const c of COVERS) if (inPad({ x, y }, c, r + 1)) {
    const opts = [[c.x - r - 2 - x, 0], [c.x + c.w + r + 2 - x, 0], [0, c.y - r - 2 - y], [0, c.y + c.h + r + 2 - y]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
    x += opts[0]; y += opts[1];
  }
  return { x, y };
}
function nextWaypoint(from, to, r) {
  to = reachable(to, r);
  if (pathClear(from, to, r)) return to;
  const pad = r + 8, N = [from]; for (const c of COVERS) N.push({ x: c.x - pad, y: c.y - pad }, { x: c.x + c.w + pad, y: c.y - pad }, { x: c.x + c.w + pad, y: c.y + c.h + pad }, { x: c.x - pad, y: c.y + c.h + pad });
  N.push(to); const n = N.length, g = Array(n).fill(Infinity), pv = Array(n).fill(-1), done = Array(n).fill(false); g[0] = 0;
  for (;;) { let u = -1, best = Infinity; for (let i = 0; i < n; i++) if (!done[i]) { const f = g[i] + Math.hypot(N[i].x - to.x, N[i].y - to.y); if (f < best) { best = f; u = i; } }
    if (u < 0) return to; if (u === n - 1) break; done[u] = true;
    for (let v = 1; v < n; v++) if (!done[v] && pathClear(N[u], N[v], r - 1)) { const w = g[u] + Math.hypot(N[u].x - N[v].x, N[u].y - N[v].y); if (w < g[v]) { g[v] = w; pv[v] = u; } } }
  let v = n - 1; while (pv[v] > 0) v = pv[v]; return N[v];
}

/* ---------------- 보스 결정 ---------------- */
const qs = new URLSearchParams(location.search);
function kstDow(now) { return new Date((now || Date.now()) + 9 * 3600e3).getUTCDay(); }
function localBossId() {
  const h = (location.hash || '').replace('#', ''); const f = qs.get('raidBoss') || (h === 'raid-jiyoung' ? 'jiyoung' : h === 'raid-jichan' ? 'jichan' : null); if (f === 'jiyoung') return JY.id; if (f === 'jichan') return 'jichan-1';
  return [2, 4, 6].includes(kstDow()) ? JY.id : 'jichan-1';
}
function todayBossId() { return ROSTER.testMode ? localBossId() : (raidOnlineState?.raidId || 'jichan-1'); }
const isJy = R => !!(R && R.raid && R.bossId === JY.id);
// 미리보기(테스트) 주소에서는 자동 QA 모드: 라이브 서버에 도전·기여·보상 기록이 남지 않게 한다. 라이브 주소(github.io)는 영향 없음
const PREVIEW = /(^|\.)githack\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || location.protocol === 'file:';
if (PREVIEW && typeof setQaUnlock === 'function') {
  try { setQaUnlock(true); if (typeof refreshQaUi === 'function') refreshQaUi(); } catch (e) { console.warn(e); }
  const tag = document.createElement('div');
  tag.textContent = 'TEST BUILD · QA 로컬 모드 (서버 기록 없음) · 보스: ' + (localBossId() === JY.id ? '지영' : '지찬');
  tag.style.cssText = 'position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:99999;background:#c22;color:#fff;font:700 11px sans-serif;padding:2px 8px;border-radius:9px;pointer-events:none';
  document.body.append(tag);
}
window.jyRaid = { JY, JY_MAP, COVERS, xbeamTest, losBlocked, todayBossId, localBossId };

/* ---------------- 이미지 ---------------- */
const IMG = {};
const L = (k, src) => { IMG[k] = loadImage(src); };
['idle', 'chop', 'sleep', 'groggy', 'xbeam', 'rage', 'wake'].forEach(k => L('jy_' + k, 'assets/raid/jiyoung/' + k + '.webp'));
L('jy_walk', 'assets/raid/jiyoung/walk_8dir_192.webp'); L('jy_walk_rage', 'assets/raid/jiyoung/walk_rage_8dir_192.webp'); L('jc_walk', 'assets/raid/jichan/walk_8dir_192.webp');
['gas', 'slam', 'change', 'sleep', 'ultimate'].forEach(k => L('jc_' + k, 'assets/raid/jichan/' + k + '_5f.webp'));
L('jc_slam6', 'assets/raid/jichan/slam6.webp');   // 아 귀찮아!! 6프레임 (보라 오라·보라 눈, 칸 512×384, 발 351)
const ok = i => i && i.naturalWidth > 0;
// 화면상 서 있는 키 ≈ 258px (기존 지찬 drawImage 높이). 상태별 앵커 (지찬 이동 354, 스킬 351 / 지영 이동 359, 포즈 514)
const SP = {
  jcWalk: { cell: 192, s: 0.85 * 2, ax: 96, ay: 354 / 2 },
  jcSkill: { cell: 384, s: 0.85, ax: 192, ay: 351 },
  jyWalk: { cell: 192, s: 0.80 * 2, ax: 96, ay: 360 / 2 },   // V4 일반·폭주 공통 발 앵커 (192,360)
  jyPose: { w: 640, h: 544, s: 0.56, ax: 320, ay: 514 },
};
const dir8 = (dx, dy) => ((Math.round((Math.atan2(dy, dx) + Math.PI / 2) / (Math.PI / 4)) % 8) + 8) % 8; // 0=N … 7=NW
function drawCell(im, sp, row, col, x, y, flip) {
  if (!ok(im)) return false; g.save(); g.translate(x, y); if (flip) g.scale(-1, 1);
  g.drawImage(im, col * sp.cell, row * sp.cell, sp.cell, sp.cell, -sp.ax * sp.s, -sp.ay * sp.s, sp.cell * sp.s, sp.cell * sp.s); g.restore(); return true;
}
function drawPose(k, x, y, alpha, sy) {
  const im = IMG['jy_' + k]; if (!ok(im)) return false; const s = SP.jyPose;
  g.save(); g.globalAlpha *= alpha == null ? 1 : alpha; g.translate(x, y); g.scale(1, sy || 1);
  g.drawImage(im, -s.ax * s.s, -s.ay * s.s, s.w * s.s, s.h * s.s); g.restore(); return true;
}

/* ---------------- 지찬: 그래픽 전용 교체 (판정·타이밍 불변) ---------------- */
const baseDrawBoss = raidDrawBoss;
function jichanArt(b) {
  // 반환 true 면 새 그림을 그렸음. 리소스 미로딩 시 false → 기존 그림 유지
  const a = b.raidTele, R = singleRun, d = dir8(p.x - b.x, p.y - b.y);
  if (!ok(IMG.jc_walk)) return false;
  const front = d >= 3 && d <= 5;         // SE·S·SW: 정면 키포즈 사용. 측면/후면은 기존 방향 유지 (정면 강제 전환 금지)
  if (b.raidRest > 0 && String(b.raidRestWhy || '').match(/^(나 좀 쉴게|알람)/)) {
    const restT = (b.jcRestStart == null ? (b.jcRestStart = elapsed) : b.jcRestStart), t = elapsed - restT, left = b.raidRest;
    const f = left < 0.6 ? Math.max(0, Math.min(3, Math.floor(left / 0.15))) : t < 0.6 ? Math.min(3, Math.floor(t / 0.15)) : 4; // 눕기 → 유지 → 역순 기상(임시)
    return drawSkill('sleep', f, b, d === 5 || d === 6 || d === 7);
  }
  b.jcRestStart = null;
  if (b.raidRest > 0) return false;                     // 카운터·치킨 휴식: 기존 찌그러짐 연출 유지
  if (a && a.kind && front) { const q = 1 - Math.max(0, Math.min(1, a.t / a.dur)); const six = a.kind === 'slam' && ok(IMG.jc_slam6); return drawSkill(a.kind, six ? (q < 0.5 ? 0 : 1) : (q < 0.35 ? 0 : q < 0.7 ? 1 : 2), b, d === 5); }
  if (R?.impact?.t > 0 && front && R.impact.kind) { const u = 1 - R.impact.t / 0.65; const six = R.impact.kind === 'slam' && ok(IMG.jc_slam6); return drawSkill(R.impact.kind, six ? (u < 0.3 ? 2 : u < 0.65 ? 3 : 4) : (u < 0.6 ? 3 : 4), b, d === 5); }
  const moving = b.moving && !(a) && !(b.raidRest > 0);
  return drawCell(IMG.jc_walk, SP.jcWalk, d, moving ? Math.floor(elapsed * 9) % 8 : 0, 0, 18);
}
// 아 귀찮아!!: 6프레임 시트가 있으면 사용. 예고 중 0→1, 판정 순간 이후 2→3→4 (타이밍·판정은 기존 그대로)
function drawSlam6(stage, f, flip) {
  const im = IMG.jc_slam6; if (!ok(im)) return false; const s = 0.86, cw = 512, ch = 384;
  g.save(); g.translate(0, 18); if (flip) g.scale(-1, 1); g.drawImage(im, f * cw, 0, cw, ch, -256 * s, -351 * s, cw * s, ch * s); g.restore(); return true;
}
function drawSkill(kind, f, b, flip) {
  if (kind === 'slam' && ok(IMG.jc_slam6)) return drawSlam6(0, f, flip); const im = IMG['jc_' + kind]; if (!ok(im)) return false; return drawCell(im, SP.jcSkill, 0, f, 0, 18, flip); }

/* ---------------- 지영: 그리기 ---------------- */
function jyBossAnim(b) {
  const s = b.jy;
  if (b.hp <= 0) return 'dead';
  if (s.state === 'sleep') return 'sleep';
  if (s.state === 'groggy') return 'groggy';                         // 파괴 성공 시에만
  if (s.state === 'xwarn' && s.lastSleep === 'fail' && s.t < JY.wakeT) return 'wake';
  if (s.state === 'xwarn' || s.state === 'xfire') return 'xbeam';
  if (s.state === 'chop') return 'chop';
  if (s.state === 'rage') return 'rage';
  return 'walk';
}
function drawJyBoss(b) {
  const s = b.jy, an = jyBossAnim(b); s.animLog = s.animLog || []; if (s.animLog[s.animLog.length - 1] !== an) { s.animLog.push(an); if (s.animLog.length > 40) s.animLog.shift(); }
  g.save(); g.translate(b.x, b.y);
  const rageSheet = s.raged && an === 'walk' && ok(IMG.jy_walk_rage);
  if (s.raged && !rageSheet) { const pul = .5 + .5 * Math.sin(elapsed * 8), gr = g.createRadialGradient(0, -110, 20, 0, -110, 190); gr.addColorStop(0, `rgba(255,30,160,${.32 + .18 * pul})`); gr.addColorStop(1, 'rgba(255,0,120,0)'); g.fillStyle = gr; g.fillRect(-210, -320, 420, 380); }
  g.fillStyle = '#20162c99'; g.beginPath(); g.ellipse(0, 18, 80, 24, 0, 0, 7); g.fill();
  let drawn = false;
  if (an === 'walk') drawn = drawCell(rageSheet ? IMG.jy_walk_rage : IMG.jy_walk, SP.jyWalk, dir8(Math.cos(s.face), Math.sin(s.face)), b.moving ? Math.floor(elapsed * 9) % 8 : 0, 0, 18);
  else if (an === 'wake') { const k = Math.min(1, s.t / 0.12); drawn = drawPose('wake', 0, 18, k); if (k < 1) drawPose('sleep', 0, 18, 1 - k); } // V4 전용 기상 포즈 (0.12초 페이드)
  else drawn = drawPose(an === 'dead' ? 'groggy' : an, 0, 18, an === 'dead' ? .6 : 1);
  if (!drawn) { g.fillStyle = '#b9849a'; g.beginPath(); g.ellipse(0, -80, 55, 95, 0, 0, 7); g.fill(); }
  if (s.shield) { const pul = .5 + .5 * Math.sin(elapsed * 5); g.beginPath(); g.ellipse(0, -60, 160, 115, 0, 0, 7); g.fillStyle = `rgba(80,160,255,${.18 + .1 * pul})`; g.fill(); g.lineWidth = 4; g.strokeStyle = `rgba(140,210,255,${.6 + .3 * pul})`; g.stroke();
    const w = 150, f = s.shield.hp / s.shield.max; g.fillStyle = '#0009'; g.fillRect(-w / 2, -205, w, 10); g.fillStyle = '#4aa3ff'; g.fillRect(-w / 2, -205, w * f, 10);
    g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#bfe2ff'; g.fillText('보호막 ' + Math.ceil(s.shield.hp) + ' · ' + Math.max(0, JY.sleepDur - s.t).toFixed(1) + '초', 0, -212); }
  g.font = 'bold 15px sans-serif'; g.textAlign = 'center';
  if (an === 'groggy') { g.fillStyle = '#fff176'; g.fillText('그로기 ' + Math.max(0, JY.groggyDur - s.t).toFixed(1) + '초 · 피해 +50%', 0, -200); }
  if (an === 'wake') { g.fillStyle = '#ffd36b'; g.font = 'bold 26px sans-serif'; g.fillText('!?', 60, -220); }
  g.fillStyle = '#ffdcad'; g.font = 'bold 15px sans-serif'; g.fillText(s.raged ? '지영 · 폭주' : '지영', 0, 43);
  g.restore();
}
const beamCanvas = document.createElement('canvas'), bc = beamCanvas.getContext('2d');
function drawJyDanger(b) {
  const s = b.jy;
  if (s.chop) { const c = s.chop; g.save(); g.beginPath(); g.moveTo(b.x, b.y); g.arc(b.x, b.y, JY.chop.radius, c.angle - JY.chop.arc / 2, c.angle + JY.chop.arc / 2); g.closePath(); g.fillStyle = c.hit ? 'rgba(255,255,255,.4)' : `rgba(255,120,0,${.15 + .25 * Math.min(1, c.t / JY.chop.warn)})`; g.fill(); g.strokeStyle = '#ffa53a'; g.lineWidth = 3; g.stroke(); g.restore(); }
  const bm = s.beam; if (!bm) return;
  if (beamCanvas.width !== W || beamCanvas.height !== H) { beamCanvas.width = W; beamCanvas.height = H; }
  bc.clearRect(0, 0, W, H); bc.save();
  const warn = s.state === 'xwarn', w = bm.spec.width;
  for (const a of [bm.angle + Math.PI / 4, bm.angle - Math.PI / 4]) {
    bc.save(); bc.translate(bm.x, bm.y); bc.rotate(a);
    if (warn) { bc.fillStyle = 'rgba(255,40,90,.28)'; bc.fillRect(-3000, -w / 2, 6000, w); bc.strokeStyle = 'rgba(255,90,130,.95)'; bc.lineWidth = 3; bc.setLineDash([14, 10]); bc.strokeRect(-3000, -w / 2, 6000, w); }
    else { const gr = bc.createLinearGradient(0, -w / 2, 0, w / 2); gr.addColorStop(0, 'rgba(255,60,200,.25)'); gr.addColorStop(.5, 'rgba(255,240,255,.95)'); gr.addColorStop(1, 'rgba(255,60,200,.25)'); bc.fillStyle = gr; bc.fillRect(-3000, -w / 2, 6000, w); }
    bc.restore();
  }
  // 판정과 동일한 점광원 그림자: 경고 단계부터 엄폐 가능 위치가 보인다
  bc.globalCompositeOperation = 'destination-out';
  for (const sh of shadowPolys(bm)) { bc.beginPath(); sh.forEach((q, i) => i ? bc.lineTo(q[0], q[1]) : bc.moveTo(q[0], q[1])); bc.closePath(); bc.fill(); }
  for (const c of COVERS) bc.fillRect(c.x, c.y, c.w, c.h);
  bc.restore(); g.drawImage(beamCanvas, 0, 0);
}

raidDrawBoss = function (b) {
  const R = singleRun;
  if (isJy(R) && b.jy) { if (b.hp > 0) drawJyBoss(b); return; }
  if (!ok(IMG.jc_walk)) return baseDrawBoss(b);          // 새 시트 로딩 전에는 기존 그림 그대로
  drawJichan(b);
};
// 기존 raidDrawBoss 와 동일한 그림자·경고 링·이름·Zzz 를 유지하고 몸 그림만 교체 (판정/수치 무관)
function drawJichan(b) {
  if (b.hp <= 0) return;
  g.save(); g.translate(b.x, b.y);
  g.fillStyle = '#20162c99'; g.beginPath(); g.ellipse(0, 8, 125, 38, 0, 0, 7); g.fill();
  g.strokeStyle = '#ff535b'; g.lineWidth = 3; g.shadowColor = '#ff3650'; g.shadowBlur = 12; g.beginPath(); g.ellipse(0, 0, 70, 32, 0, 0, 7); g.stroke(); g.shadowBlur = 0;
  const phase = raidPhase(b), a = b.raidTele, rest = b.raidRest > 0, charge = a ? 1 - clamp(a.t / a.dur, 0, 1) : 0;
  if (a?.kind !== 'gas' && (a || phase > 2)) { g.strokeStyle = phase > 2 ? '#ed83ff' : '#b38cfb'; g.globalAlpha = .5 + .25 * Math.sin(elapsed * 8); g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, 72 + charge * 12, 33 + charge * 5, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
  g.shadowColor = phase > 2 ? '#f37bdf' : '#9c6ce9'; g.shadowBlur = a ? 13 : 4;
  if (!jichanArt(b)) {                                   // 측면/후면 휴식 등 전용 포즈가 없는 경우: 기존 찌그러짐 연출 + 방향 이동 프레임
    const d = dir8(p.x - b.x, p.y - b.y); g.save(); if (rest) g.scale(1.04, .70); drawCell(IMG.jc_walk, SP.jcWalk, d, 0, 0, 18 / (rest ? .70 : 1)); g.restore();
  }
  g.shadowBlur = 0; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffdcad'; g.fillText(rest ? '💤 ' + Math.ceil(b.raidRest) + '초' : '지찬', 0, 43);
  if (rest) { g.fillStyle = '#a9e0ff'; g.font = 'bold 22px sans-serif'; g.fillText('Z z z', 55, -145 - Math.sin(elapsed * 3) * 7); }
  g.restore();
}
const baseDrawDanger = raidDrawDanger;
raidDrawDanger = function () { const R = singleRun; if (isJy(R) && R.boss?.jy) { baseDrawDanger(); drawJyDanger(R.boss); return; } return baseDrawDanger(); };

/* ---------------- 지영: 전투 설정 ---------------- */
const baseSetup = raidSetup;
raidSetup = function () {
  const R = singleRun; R.bossId = R.serverStart?.state?.raidId || todayBossId();
  baseSetup();
  if (!isJy(R) || !R.boss) return;
  setActiveMap(JY_MAP); boxes.length = 0;               // 화단 통로 확보를 위해 지찬 맵 상자 미배치
  p.x = JY_MAP.playerSpawn[0]; p.y = JY_MAP.playerSpawn[1];
  const b = R.boss; Object.assign(b, { x: JY_MAP.bossSpawn[0], y: JY_MAP.bossSpawn[1], r: JY.r, spd: JY.speed, jyBoss: true,
    jy: { state: 'chase', t: 0, sleepT: 0, sleepPending: false, chopT: 3, shield: null, shieldSeq: 0, broken: new Set(), beam: null, chop: null, raged: false, ragePending: false, face: Math.PI / 2, lastSleep: null,
          rec: { shield: 0, overflow: 0, breakBonus: 0, groggy: 0, blocked: 0 } } });
  R.banner = '폭주한 지영이 레이드 시작!'; R.bannerT = 2; resetNav(); raidHud();
};
const MAJOR = ['sleep', 'groggy', 'xwarn', 'xfire', 'rage'];
function jySet(s, st) { s.state = st; s.t = 0; }
function jyTick(dt) {
  const R = singleRun, b = R.boss, s = b.jy;
  // 기존 공통 진행(시간·아이템 보급·배너)은 지찬 tick 과 동일하게 유지
  clearBossControl(b); R.timer = Math.max(0, Math.min(R.timer - dt, (R.deadline - Date.now()) / 1000)); if (R.timer <= 0) return;
  R.bannerT = Math.max(0, R.bannerT - dt); if (R.impact) R.impact.t -= dt;
  for (const k of ['deodorant', 'energy', 'fan']) R[k] = Math.max(0, R[k] - dt); b.raidCC = Math.max(0, b.raidCC - dt);
  R.drops -= dt; if (R.drops <= 0) { raidDrop(); R.drops = 18; }
  if (b.hp <= 0 || p.hp <= 0) return;
  s.t += dt; b.moving = false;
  if (MAJOR.includes(s.state)) b.raidCC = Math.max(b.raidCC, 0.2);   // 치킨 등 행동 제어 아이템과 겹치지 않음
  s.sleepT += dt; if (s.sleepT >= JY.sleepCycle) s.sleepPending = true;
  if (!s.raged && b.hp <= b.max * JY.rageAt) s.ragePending = true;
  if (b.raidRest > 0 && !MAJOR.includes(s.state)) { b.raidRest = Math.max(0, b.raidRest - dt); return; }  // 치킨: 기존 아이템 효과 유지
  const spec = s.raged ? JY.xbeam.rage : JY.xbeam.normal;
  switch (s.state) {
    case 'chase': case 'chop': {
      if (s.state === 'chop') { jyChop(dt); if (s.state === 'chop') break; }
      if (s.sleepPending) { s.sleepPending = false; s.sleepT = 0; s.chop = null; s.shield = { id: ++s.shieldSeq, hp: JY.shieldHp, max: JY.shieldHp }; jySet(s, 'sleep'); raidSay('좀 잘게… · 보호막을 8초 안에 깨!'); break; }
      if (s.ragePending) { s.ragePending = false; s.raged = true; jySet(s, 'rage'); raidSay('귀찮게 하지 마! · 폭주'); break; }
      s.chopT -= dt; const d = dist(b, p);
      if (s.chopT <= 0 && d < JY.chop.trigger) { s.chopT = JY.chop.cycle; s.chop = { angle: Math.atan2(p.y - b.y, p.x - b.x), t: 0, hit: false }; s.face = s.chop.angle; jySet(s, 'chop'); raidSay('따쉬!'); break; }
      if (d > b.r + 16 + 30 && !playerHidden()) { const wp = nextWaypoint(b, p, b.r); const dx = wp.x - b.x, dy = wp.y - b.y; s.face = Math.atan2(dy, dx); move(b, dx, dy, dt); }
      break;
    }
    case 'rage': if (s.t >= JY.rageIntro) jySet(s, 'chase'); break;
    case 'sleep':
      if (s.t >= JY.sleepDur) { // 파괴 실패: 그로기·피해 증가·보너스 없이 즉시 기상 → 엑스빔 경고(방향 고정)
        s.shield = null; s.lastSleep = 'fail';
        s.beam = { x: b.x, y: b.y, angle: Math.atan2(p.y - b.y, p.x - b.x) + Math.PI / 4, spec, ticks: 0, next: 0 };
        jySet(s, 'xwarn'); raidSay('으으! · 화단 뒤로 숨어!'); R.bannerT = spec.warn;
      }
      break;
    case 'groggy': if (s.t >= JY.groggyDur) jySet(s, 'chase'); break;
    case 'xwarn': if (s.t >= s.beam.spec.warn) jySet(s, 'xfire'); break;
    case 'xfire': {
      const bm = s.beam;
      while (s.t >= bm.next && bm.ticks < bm.spec.maxTicks && bm.next < bm.spec.dur) {
        bm.ticks++; bm.next += bm.spec.tick; const r = xbeamTest(bm, bm.angle, bm.spec.width, p, 16);
        if (r.hit) hit(b, p, bm.spec.dmg, { noDodge: true, raidXbeam: true }); else if (r.covered) s.rec.blocked++;
      }
      if (s.t >= bm.spec.dur) { s.beam = null; jySet(s, 'chase'); shake(4); }
      break;
    }
  }
}
function jyChop(dt) {
  const R = singleRun, b = R.boss, s = b.jy, c = s.chop; c.t += dt;
  if (!c.hit && c.t >= JY.chop.warn) { c.hit = true; const d = dist(b, p); let da = Math.atan2(p.y - b.y, p.x - b.x) - c.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (d <= JY.chop.radius + 16 && Math.abs(da) <= JY.chop.arc / 2) { hit(b, p, JY.chop.dmg); p.stun = Math.max(p.stun || 0, 0.3); } fx.push({ x: b.x, y: b.y, t: .4, ring: 120 }); }
  if (c.t >= JY.chop.warn + 0.45) { s.chop = null; jySet(s, 'chase'); }
}
const baseTick = raidTick;
raidTick = function (dt) { const R = singleRun; if (isJy(R) && R.boss?.jy && !R.finished) return jyTick(dt); return baseTick(dt); };

/* ---------------- 지영: 피해 처리 (보호막·그로기·엄폐 일방 공격 방지) ---------------- */
const baseHit = hit;
hit = function (a, b, d, o = {}) {
  const R = singleRun;
  if (!(b && b.jyBoss && isJy(R) && R.boss === b && a && isMine(a))) return baseHit(a, b, d, o);
  const s = b.jy;
  if (a === p && losBlocked(p, b)) { s.rec.blocked++; return; }              // 화단 너머 공격 불가
  const before = b.hp, by = Object.assign({}, R.damageBy);
  const res = baseHit(a, b, d, o);
  const real = before - b.hp; if (!(real > 0)) return res;
  if (s.state === 'sleep' && s.shield) {
    b.hp = before; R.damageBy = by;                                          // 공유 HP·피해 상세에서 제외
    const applied = Math.min(real, s.shield.hp); s.shield.hp -= applied; s.rec.shield += applied; s.rec.overflow += real - applied;
    if (s.shield.hp <= 0 && !s.broken.has(s.shield.id)) {                    // 보호막 하나당 보너스 1회
      s.broken.add(s.shield.id); s.shield = null; s.lastSleep = 'break'; jySet(s, 'groggy'); raidSay('보호막 파괴! · 그로기 5초');
      const bonus = Math.min(b.hp, b.max * JY.breakBonusPct); b.hp -= bonus; s.rec.breakBonus += bonus; R.damageBy.other = (R.damageBy.other || 0) + bonus; shake(5);
    }
    return res;
  }
  if (s.state === 'groggy') {                                                // 성공 그로기 중에만 받는 피해 +50%
    const extra = Math.min(b.hp, real * (JY.groggyMul - 1)); b.hp -= extra;
    const k = raidDamageSource(a, o); R.damageBy[k] = (R.damageBy[k] || 0) + extra; s.rec.groggy += real + extra;
  }
  return res;
};

/* ---------------- 결과: 보호막 기여도 별도 전송 ---------------- */
const baseFinish = raidFinish;
raidFinish = function () {
  const R = singleRun; const r = baseFinish.apply(this, arguments);
  if (isJy(R) && R.finished && R.pendingRaid && R.boss?.jy) { R.pendingRaid.shieldDamage = Math.floor(R.boss.jy.rec.shield); R.pendingRaid.raidId = JY.id; try { localStorage.setItem(raidPendingKey(), JSON.stringify(R.pendingRaid)); } catch (e) {} }
  return r;
};
/* ---------------- 서버 상태 / 화면 문구 ---------------- */
const baseAccept = raidAcceptState;
raidAcceptState = function (v) {
  if (v && v.raidId === JY.id) { const v2 = Object.assign({}, v, { raidId: 'jichan-1' }); baseAccept(v2); raidOnlineState = v; return v; }  // 형식 검사는 기존 그대로 재사용
  return baseAccept(v);
};
const baseKill = ygRaidKillBonus;
ygRaidKillBonus = function (v) {
  // 새 서버는 보호막 기여도를 합계에 포함하므로 "기여도 합 ≥ 최대 HP" 로 전날 토벌을 추정하면 오판 가능 → previousKilled 우선
  if (!v || typeof v.previousKilled !== 'boolean') return baseKill(v);
  const rows = (v.previousContributors || []).slice();
  return baseKill(Object.assign({}, v, { previousContributors: v.previousKilled ? [{ id: '\u0000kill', damage: Math.max(RAID_MAX, Number(v.previousMaxHP) || 0) }, ...rows] : [] }));
};
const bossName = () => todayBossId() === JY.id ? '지영' : '지찬';
const baseHud = raidHud;
raidHud = function () {
  baseHud(); { const face = el('raidBossFace'); if (face?.dataset.jcSrc && !isJy(singleRun)) { face.src = face.dataset.jcSrc; delete face.dataset.jcSrc; } } const R = singleRun; if (!isJy(R) || !R?.boss || R.finished) return; const b = R.boss, s = b.jy;
  const face = el('raidBossFace'); if (face && !face.src.endsWith('jiyoung/face.webp')) { face.dataset.jcSrc = face.getAttribute('src'); face.src = 'assets/raid/jiyoung/face.webp'; }
  setText('bossName', `폭주한 지영이${s?.raged ? ' · 폭주' : ''} · ${Math.ceil(Math.max(0, b.hp)).toLocaleString()} / ${RAID_MAX.toLocaleString()}`);
};
const baseLobby = renderLobbyInfo;
renderLobbyInfo = function () { baseLobby(); if (lobbyMode === 'raid' && bossName() === '지영') { const t = el('lobbyModeTag'); if (t) t.textContent = t.textContent.replace('지찬', '지영'); } };
const BANNER = 'assets/raid/jiyoung/banner.webp';
function applyRaidBanner() {
  const img = el('modeHeroArt'); if (!img) return;
  const on = modeChoice === 'raid' && bossName() === '지영';
  img.classList.toggle('jy-banner', on);
  if (on) { if (!img.src.endsWith(BANNER)) img.src = BANNER; }
  else if (modeChoice === 'raid' && img.src.endsWith(BANNER)) img.src = raidAttackArt.src;
}
const baseMode = modePreview;
modePreview = function (k) { if (k === 'raid' && modeLabels?.raid) modeLabels.raid[1] = bossName(); const r = baseMode(k); applyRaidBanner(); return r; };
const baseMenu = raidUpdateMenu;
raidUpdateMenu = function () { const r = baseMenu.apply(this, arguments); if (modeLabels?.raid) modeLabels.raid[1] = bossName(); applyRaidBanner(); return r; };
})();
