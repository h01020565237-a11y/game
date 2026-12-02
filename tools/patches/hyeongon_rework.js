/* js/game/hyeongon_rework.js — 2026-12-02 현곤 개편 (IMPLEMENTATION_KO.md) · 테스트 빌드 전용, 승인 후 본 빌드 반영 */
// 1) 공격형 소환수(썬더리 Q · 궁극기 볼케론·아쿠비·플로라온): 등장 즉시 특수 공격 → 이후 기본 공격 3회 적중마다 (본문 패치: runPet·petPendingHit·소환 시 basicHits)
//    특수 공격은 기본 공격 횟수에 안 셈. 소환수마다 따로, 소환마다 초기화. 맞힐 적이 없으면 첫 특수 공격은 보류(헛공격 없음)
// 2) E 간호순: 지속 소환수(뮤린) 폐기 → 즉발 지원. 등장 0~0.3초 → 시전 0.3~0.6초 → 0.6초 분홍 파동 1회(회복·버프 실제 적용 1회) → 파동 확대 0.6~1.1초 → 소멸 1.1~1.5초
//    이동·공격 AI, 체력·피격·충돌 없음(연출용 객체). 현곤 추적 없음(소환 위치 고정). 버프는 간호순이 사라진 뒤에도 만료까지 유지, 다시 걸면 중첩 없이 갱신
//    캐릭터 그림과 파동 그림은 따로 그림 (파동은 바닥, 캐릭터 아래)
//    수치는 SKILL_DATA.summoner.e (제안값, 미확정)
// 3) 전용 무기 패시브: 현곤이 직접 맞힌 적에게 5초 표식(다시 맞히면 갱신, 중첩 없음) → 썬더리·궁극기 소환수가 그 적에게 추가 피해
//    표식은 현곤 본인 공격으로만 갱신(소환수 공격으로는 안 됨), 주인(현곤)별로 따로
// 4) 현곤 전용 무기(무기 칸) +5/+8/+10 강화 랜덤 옵션 후보에 소환수 최대 체력 10~20% · 공격력 5~10% · 공격 속도 5~10% 추가 (기존 후보 유지, 본문 패치)
//    한 장비 안에서는 옵션이 겹치지 않음(기존 규칙). 썬더리·궁극기 소환수에 적용, 간호순 제외. 이미 뽑힌 마일스톤은 그대로
// 5) 간호순 팀원: 범위 안 아군(소환수 제외)도 회복 + 공격력 +10%. 스킬 강화 Lv.2~5 는 SKILL_DATA.summoner.e.lv 에 기록만 (시스템 미구현)
const HYE_NURSE_IMG = loadImage("assets/summons/hyeongon/nurse_front_temp.webp");
const HYE_WAVE_IMG = loadImage("assets/summons/hyeongon/nurse_heal_wave.webp");
const HYE_MARK_DUR = 5;
let hyeNurses = [];
function hyeWu(slot) { const D = WEAPON_UNIQUE.summoner?.[slot]; return D ? D.v * wuOn("summoner", slot) : 0; }
function hyeNurseCast(S) {
  const side = (p.lastMoveDir ?? 4) >= 5 ? -1 : 1;
  const q = freeSpot(clamp(p.x + 38 * side, 30, W - 30), clamp(p.y + 14, 30, H - 30), 14) || { x: p.x, y: p.y };
  hyeNurses.push({ x: q.x, y: q.y, t: 0, S, done: false, run: singleRun });
  if (p.skcd) p.skcd.e = S.cd; // 현곤 스킬은 castSkill 이 쿨타임을 안 걸어 여기서 (기존 Q 는 사망·교체 후 대기)
  sfx("heal", p);
  return true;
}
// 팀원: 소환수가 아닌 아군 (호위 대상·분신 등. 협동 모드가 생기면 여기에 다른 플레이어 추가)
function hyeTeammates() {
  return [singleRun?.ward, ...(typeof clones !== "undefined" ? clones : [])].filter((a) => a && a !== p && a.hp > 0 && !petList().includes(a));
}
function hyeNursePulse(n) {
  const S = n.S, add = hyeWu("e");
  const inRange = (a) => a && a.hp > 0 && dist(a, n) <= S.radius + (a.r || 16);
  for (const a of [p, ...petList(), ...hyeTeammates()]) if (inRange(a) && a.max) healActor(a, a.max * S.heal); // 회복 1회 (현곤·소환수·팀원)
  const tag = (a) => fx.push({ x: a.x, y: a.y - 52, t: 1.1, text: "공격력 +" + Math.round(a.hyeBuffAtk * 100) + "%", tcol: "#ff7cc0", big: a === p });
  if (inRange(p)) { p.hyeBuffT = S.buffDur; p.hyeBuffAtk = S.atkSelf + add; tag(p); }
  for (const pt of petList()) if (inRange(pt)) { pt.hyeBuffT = S.buffDur; pt.hyeBuffAtk = S.atkPet + add; tag(pt); }
  for (const a of hyeTeammates()) if (inRange(a)) { a.hyeBuffT = S.buffDur; a.hyeBuffAtk = S.atkTeam; tag(a); } // 팀원 공격력 +10% (전용 무기 E 증가는 현곤·소환수만)
  fx.push({ x: n.x, y: n.y - 70, t: 0.9, text: "힘내!", tcol: "#ff9bd0", big: true });
}
function hyeTick(dt) {
  for (const n of hyeNurses) { n.t += dt; if (!n.done && n.t >= 0.6) { n.done = true; if (n.run === singleRun && p.hp > 0) hyeNursePulse(n); } }
  hyeNurses = hyeNurses.filter((n) => n.t < n.S.dur && n.run === singleRun);
  for (const a of [p, ...petList(), ...hyeTeammates()]) if (a && a.hyeBuffT > 0) a.hyeBuffT = Math.max(0, a.hyeBuffT - dt);
}

// 현곤 전용 무기 강화(+5/+8/+10) 소환수 옵션: 장비 합계(p.seasonGear)의 petHp·petAtk·petAspd → 썬더리·궁극기 소환수 (간호순은 소환수가 아니라 제외)
function hyeGear(k) { return character === "summoner" && p?.seasonGear ? p.seasonGear[k] || 0 : 0; }
const hyeOldPetMaxHp = petMaxHp;
petMaxHp = function (id) { const v = hyeOldPetMaxHp(id), k = hyeGear("petHp"); return k ? Math.round(v * (1 + k)) : v; }; // 썬더리
const hyeOldSummonHp = hyeSummonHp;
hyeSummonHp = function (id) { const v = hyeOldSummonHp(id), k = hyeGear("petHp"); return k && hyeUltRole(id) ? Math.round(v * (1 + k)) : v; }; // 궁극기 소환수 (썬더리는 petMaxHp 에서 이미 반영)
const hyeOldPetMul = petMul;
petMul = function (id, kind) { const v = hyeOldPetMul(id, kind), k = kind === "aspd" ? hyeGear("petAspd") : 0; return k ? v * (1 + k) : v; }; // 공격 속도: 공격 간격 1.25초 ÷ (1+k)
const hyeOldUpdateSkills = updateSkills;
updateSkills = function (dt) { hyeOldUpdateSkills(dt); if (character === "summoner") hyeTick(dt); else if (hyeNurses.length) hyeNurses = []; };

// 피해: 간호순 버프(현곤·소환수), 전용 무기 패시브 표식
const hyeOldHit = hit;
hit = function (a, b, d, o = {}) {
  if (character === "summoner" && a && b && b.max && b !== p && !isMine(b)) {
    if (a === p) {
      if (p.hyeBuffT > 0) d *= 1 + (p.hyeBuffAtk || 0);
      if (!o.dot && hyeWu("passive") > 0) { b.hyeMarkUntil = elapsed + HYE_MARK_DUR; b.hyeMarkOwner = p; }
    } else if (a.owner === p && (a === pet || ultPets.includes(a))) {
      // 간호순 버프 + 전용 무기 강화 소환수 공격력: 합연산 (같은 '공격력' 증가끼리)
      d *= 1 + (a.hyeBuffT > 0 ? a.hyeBuffAtk || 0 : 0) + hyeGear("petAtk");
      const m = hyeWu("passive");
      if (m > 0 && (a.id === 0 || a.ult) && b.hyeMarkUntil > elapsed && b.hyeMarkOwner === p) d *= 1 + m;
    } else if (a.hyeBuffT > 0 && isMine(a)) d *= 1 + (a.hyeBuffAtk || 0); // 팀원
  }
  return hyeOldHit(a, b, d, o);
};

// 그리기: 파동은 바닥(캐릭터 아래), 간호순·버프 표시는 위
const hyeOldInk = drawInkPuddles;
drawInkPuddles = function () {
  hyeOldInk();
  if (!HYE_WAVE_IMG.naturalWidth) return;
  for (const n of hyeNurses) {
    if (n.t < 0.6) continue;
    const u = Math.min(1, (n.t - 0.6) / 0.5), r = n.S.radius * (0.35 + 0.65 * (1 - (1 - u) * (1 - u)));
    const alpha = n.t < 1.1 ? 1 : Math.max(0, 1 - (n.t - 1.1) / 0.4);
    // 일반 합성: 'lighter' 는 밝은 맵(눈·체육관)에서 하얗게 보여 분홍이 안 보였음 (2026-12-02 QA)
    g.save(); g.globalAlpha = 0.9 * alpha;
    g.drawImage(HYE_WAVE_IMG, n.x - r, n.y + 4 - r * 0.5, r * 2, r); // 쿼터뷰 바닥: 세로 절반
    g.strokeStyle = "#ff5fae"; g.lineWidth = 3; g.globalAlpha = 0.8 * alpha;
    g.beginPath(); g.ellipse(n.x, n.y + 4, r, r * 0.5, 0, 0, 7); g.stroke(); // 실제 효과 범위 테두리
    g.restore();
  }
};
function hyeDrawNurses() {
  if (character !== "summoner") return;
  for (const a of [p, ...petList(), ...hyeTeammates()]) if (a && a.hp > 0 && a.hyeBuffT > 0) {
    g.save(); g.strokeStyle = "#ff5fae"; g.globalAlpha = 0.6 + 0.3 * Math.sin(elapsed * 8); g.lineWidth = 3;
    g.beginPath(); g.ellipse(a.x, a.y + 6, 24, 11, 0, 0, 7); g.stroke(); g.restore();
  }
  if (p.hp > 0 && p.hyeBuffT > 0) { // 현곤 머리 위: 버프 배지 + 남은 시간
    const txt = "♥ 공격 +" + Math.round((p.hyeBuffAtk || 0) * 100) + "% " + Math.ceil(p.hyeBuffT) + "초";
    g.save(); g.font = "bold 12px sans-serif"; g.textAlign = "center";
    const w = g.measureText(txt).width + 12, x = p.x, y = p.y - 92;
    g.fillStyle = "rgba(120,20,70,.82)"; g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 18, 9); g.fill();
    g.fillStyle = "#ffd6ec"; g.fillText(txt, x, y + 3); g.restore();
  }
  if (!HYE_NURSE_IMG.naturalWidth) return;
  for (const n of hyeNurses) {
    const t = n.t, alpha = t < 0.3 ? t / 0.3 : t > 1.1 ? Math.max(0, 1 - (t - 1.1) / 0.4) : 1;
    const s = t >= 0.3 && t < 0.6 ? 1 + 0.08 * Math.sin((t - 0.3) / 0.3 * Math.PI) : 1, size = 84 * s; // 그림 192칸에 몸 약 155 → 화면 키 약 68
    g.save(); g.globalAlpha = alpha;
    g.fillStyle = "rgba(20,24,36,.3)"; g.beginPath(); g.ellipse(n.x, n.y + 8, 16, 7, 0, 0, 7); g.fill();
    g.drawImage(HYE_NURSE_IMG, n.x - size / 2, n.y + 8 - size * (183 / 192), size, size); // 발밑 = 그림 y 183
    g.restore();
  }
}
const hyeOldExtras = dgDrawPlayerExtras;
dgDrawPlayerExtras = function () { hyeOldExtras(); hyeDrawNurses(); };
// 표식: 적 머리 위 작은 보라 표시 (전용 무기 패시브가 있을 때만 걸림)
const hyeOldDrawMob = drawMob;
drawMob = function (a) {
  hyeOldDrawMob(a);
  if (a.hp > 0 && a.hyeMarkUntil > elapsed && a.hyeMarkOwner === p) {
    const y = a.y - 68 * (a.look?.scale || 1) * (56 / 68) - 20;
    g.save(); g.translate(a.x, y); g.rotate(Math.PI / 4); g.fillStyle = "#c27bff"; g.strokeStyle = "#f3e2ff"; g.lineWidth = 1.5;
    g.fillRect(-4.5, -4.5, 9, 9); g.strokeRect(-4.5, -4.5, 9, 9); g.restore();
  }
};
