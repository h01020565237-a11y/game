"""현곤 개편(2026-12-02 IMPLEMENTATION_KO.md) 빌드
사용:
  python tools/make_hyeongon_build.py test   → test-hyeongon.html (QA 격리: 저장 키 분리, 라이브 자동 이동 끔, QA 전체 해금, 랭킹·보상 없음)
  python tools/make_hyeongon_build.py live   → index.html 에 그대로 반영 (사용자 승인 후에만. 버전 올리기는 따로)
- 본문 패치(아래 PATCHES)는 정확히 한 번씩 일치해야 함 → index.html 이 바뀌어 맞지 않으면 멈춤
- 새 코드는 tools/patches/hyeongon_rework.js 를 </body> 앞 <script> 로 추가
"""
import sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mode = sys.argv[1] if len(sys.argv) > 1 else "test"
src = os.path.join(ROOT, "index.html")
t = open(src, encoding="utf-8", newline="").read()
NL = "\r\n" if "\r\n" in t else "\n"

PATCHES = [
 # --- 스킬 데이터 (설명·로비 자동 반영) ---
 ('    q: { name: "썬더리 소환", cd: 15, aim: "none", text: "체력이 소진될 때까지 동행. 기본 공격 5회 적중마다 범위 전격 및 감전. 사망·교체 후 15초 재소환 대기" },\n'
  '    e: { name: "뮤린 소환", cd: 15, aim: "none", text: "체력이 소진될 때까지 동행. 기본 공격 5회 적중마다 직선 관통 공격. 사망·교체 후 15초 재소환 대기" },',
  '    q: { name: "썬더리 소환", cd: 15, aim: "none", text: "체력이 소진될 때까지 동행. 등장 즉시 범위 전격·감전, 이후 기본 공격 3회 적중마다 다시 사용. 사망·교체 후 15초 재소환 대기" },\n'
  '    // 2026-12-02 E 개편: 뮤린(지속 동행) → 간호순(즉발 지원). 수치는 제안값(미확정): 연출 1.5초 · 회복 15% · 현곤 공격력 +15% · 소환수 공격력 +25% · 6초 · 쿨 20초 · 범위 220\n'
  '    //   팀원(범위 안 아군, 소환수 제외): 회복 같음 + 공격력 +10% (2026-12-02 추가). 버프는 간호순이 사라져도 유지\n'
  '    //   스킬 강화 기획(기록만 — 스킬 강화 시스템 미구현, 아래 lv 는 코드에서 아직 안 씀):\n'
  '    //     Lv.2 회복량 15% → 20% / Lv.3 받는 피해 10% 감소 버프 추가 (현곤·소환수·범위 안 팀원, 중첩 없음, 범위는 220 유지)\n'
  '    //     Lv.4 공격력 상승·피해 감소 버프 지속 6초 → 8초 / Lv.5 쿨타임 20초 → 17초\n'
  '    e: { name: "간호순 소환", cd: 20, dur: 1.5, heal: 0.15, radius: 220, atkSelf: 0.15, atkPet: 0.25, atkTeam: 0.10, buffDur: 6, aim: "none", lv: [null, null, { heal: 0.20 }, { guard: 0.10 }, { buffDur: 8 }, { cd: 17 }], text: "간호순이 나타나 분홍 파동 1번: 반경 {radius} 안 현곤·소환수·팀원 최대 HP {heal%} 회복, 현곤 공격력 +{atkSelf%}·소환수 공격력 +{atkPet%}·팀원 공격력 +{atkTeam%} {buffDur}초 (다시 쓰면 중첩 없이 갱신). 썬더리·궁극기 소환수와 함께 사용 가능" },'),
 # --- 현곤 전용 무기 강화(+5/+8/+10) 랜덤 옵션 후보: 소환수 3종 추가 (2026-12-02, 기존 후보 유지) ---
 #   옵션 표는 불러오기 때 마일스톤 점검(seasonMilestones)이 먼저 돌아서 본문(같은 선언)에 넣음
 ("SG_STAT={atk:'공격력',hp:'최대 체력',speed:'이동속도',cdr:'쿨타임 감소',crit:'치명타 확률',def:'피해 감소',reload:'공격 충전 속도',ult:'궁극기 충전량'}",
  "SG_STAT={atk:'공격력',hp:'최대 체력',speed:'이동속도',cdr:'쿨타임 감소',crit:'치명타 확률',def:'피해 감소',reload:'공격 충전 속도',ult:'궁극기 충전량',petHp:'소환수 최대 체력',petAtk:'소환수 공격력',petAspd:'소환수 공격 속도'}, SG_PET_RANGE={petHp:[10,20],petAtk:[5,10],petAspd:[5,10]} /* 현곤 전용 무기(무기 칸) 강화 옵션 전용, %. 썬더리·궁극기 소환수에 적용, 간호순 제외 */"),
 ("let pool=Object.keys(SG_STAT).filter(k=>!used.has(k));if(!pool.length)pool=Object.keys(SG_STAT).filter(k=>k!==SG_MAIN[it.slot]);const key=pool[Math.min(pool.length-1,Math.floor(roll()*pool.length))];it.milestones[level]={key,value:(2+Math.min(2,Math.floor(roll()*3)))/100};",
  "const petOk=it.slot===0&&it.weaponChar==='summoner',keys=Object.keys(SG_STAT).filter(k=>petOk||!SG_PET_RANGE[k]);let pool=keys.filter(k=>!used.has(k));if(!pool.length)pool=keys.filter(k=>k!==SG_MAIN[it.slot]);const key=pool[Math.min(pool.length-1,Math.floor(roll()*pool.length))],R=SG_PET_RANGE[key];it.milestones[level]={key,value:R?(R[0]+Math.floor(roll()*(R[1]-R[0]+1)))/100:(2+Math.min(2,Math.floor(roll()*3)))/100};"),
 ("for(const [k,v] of Object.entries(seasonItemStats(it)))a[k]+=v;}a.crit=Math.min(.25,a.crit);",
  "for(const [k,v] of Object.entries(seasonItemStats(it)))a[k]=(a[k]||0)+v;}a.crit=Math.min(.25,a.crit);"),
 # --- 공격형 소환수: 3회마다 (이전 5회) ---
 ('  else if((pt.basicHits||0)>=5){pt.skillCD=0;if(command(pt))pt.basicHits=0;}',
  '  else if((pt.basicHits||0)>=3){pt.skillCD=0;if(command(pt))pt.basicHits=0;} // 2026-12-02: 특수 공격 대기(등장 직후 포함) → 맞힐 적이 생기면 사용'),
 ('{pt.basicHits=Math.min(5,(pt.basicHits||0)+1);if(pt.basicHits>=5){pt.skillCD=0;if(command(pt))pt.basicHits=0;}}',
  '{pt.basicHits=Math.min(3,(pt.basicHits||0)+1);if(pt.basicHits>=3){pt.skillCD=0;if(command(pt))pt.basicHits=0;}}'),
 # 등장 즉시 특수 공격: 소환할 때 카운터를 가득 채워 둠 (썬더리 / 궁극기 3마리)
 ("summonGuardUntil:flight.hye?elapsed+1.5:0, skillCD: flight.hye?5:0 };",
  "summonGuardUntil:flight.hye?elapsed+1.5:0, skillCD: flight.hye?5:0, basicHits: flight.hye?3:0 }; // 현곤: 등장 즉시 특수 공격"),
 ("pt:{...actor(q.x,q.y),id,hp,max:hp,life:S.dur,owner:p,ult:true,atkMul:role.atk,petRole:role.role,skillCD:2}};",
  "pt:{...actor(q.x,q.y),id,hp,max:hp,life:S.dur,owner:p,ult:true,atkMul:role.atk*(1+hyeWu(\"r\")),petRole:role.role,skillCD:2,basicHits:3}}; // 등장 즉시 특수 공격 · 전용 무기 R: 공격력"),
 # --- E: 간호순 ---
 ("    e(){return hyeCompanion(PET_DEX.find(d=>d.dex===151).id);},",
  "    e(S){return hyeNurseCast(S);}, // 2026-12-02: 간호순 즉발 지원 (뮤린 동행 폐기)"),
 # 전용 무기: E 는 이제 간호순 버프(뮤린 특수 공격 배율 제거)
 ('(1 + .2 * (id === 0 ? wuOn("summoner", "q") : id === hyePsychic ? wuOn("summoner", "e") : 0)); // 전용 무기: 썬더리(Q)·뮤린(E) 특수 공격',
  '(1 + .2 * (id === 0 ? wuOn("summoner", "q") : 0)); // 전용 무기: 썬더리(Q) 특수 공격 (E 는 간호순 버프로 바뀜)'),
 # 전용 무기: 패시브는 표식 추가 피해로 바뀜 → 소환수 최대 체력 연결 제거
 ('return Math.round(mons[id][4] * petMul(id, "hp") * (1 + .15 * wuOn("summoner", "passive"))); // 일반 동행 소환수',
  'return Math.round(mons[id][4] * petMul(id, "hp")); // 일반 동행 소환수 (2026-12-02: 전용 무기 패시브가 표식 추가 피해로 바뀌어 체력 증가 연결 제거)'),
 ('    passive: { eff: "일반 동행 소환수 최대 체력", mode: "mul", hook: true, v: 0.15 },\n'
  '    q: { eff: "썬더리 특수 공격 피해량", mode: "mul", hook: true, v: 0.20 },\n'
  '    e: { eff: "뮤린 특수 공격 피해량", mode: "mul", hook: true, v: 0.20 },\n'
  '    r: { eff: "궁극기 소환수 지속시간", mode: "mul", fields: ["dur"], v: 0.15 },',
  '    // 2026-12-02 개편: 패시브 확정(수치 미정) · Q 기존 그대로 · E·R 기획 추천(수치 미정). v 는 테스트용 시험값(전설 기준)\n'
  '    passive: { eff: "현곤이 직접 맞힌 적(5초 표식)에게 썬더리·궁극기 소환수 추가 피해", mode: "add", hook: true, v: 0.15, unit: "%" },\n'
  '    q: { eff: "썬더리 특수 공격 피해량", mode: "mul", hook: true, v: 0.20 },\n'
  '    e: { eff: "간호순 공격력 버프 증가 (현곤·소환수)", mode: "add", hook: true, v: 0.05, unit: "%" },\n'
  '    r: { eff: "궁극기 소환수 공격력", mode: "mul", hook: true, v: 0.15 },'),
 # 지영 Q 전용 옵션: 기획대로 기절 확률 (시험값)
 ('    q: { eff: "따쉬! 피해량", mode: "mul", fields: ["dmg"], v: 0.15 },',
  '    q: { eff: "따쉬! 기절 확률", mode: "add", fields: ["stunChance"], v: 0.10, unit: "%" }, // 2026-12-02 기획: 피해량 → 기절 확률 (시험값)'),
 # --- 표시 ---
 ('character === "summoner" ? "Q 썬더리 소환 · E 뮤린 소환 · X 너희로 정했다!"',
  'character === "summoner" ? "Q 썬더리 소환 · E 간호순 소환 · X 너희로 정했다!"'),
 ('    foot: `기본 공격 5회 적중마다 특수 기술 자동 사용`,',
  '    foot: `등장 즉시, 이후 기본 공격 3회 적중마다 특수 기술 자동 사용`,'),
 ('e:"assets/summons/hyeongon/myurin_icon.webp",r:"assets/icons/summoner-003.webp"}',
  'e:"assets/icons/hye-nurse-e.webp",r:"assets/icons/summoner-003.webp"}'),
]

for old, new in PATCHES:
    o, n = old.replace("\n", NL), new.replace("\n", NL)
    c = t.count(o)
    if c != 1:
        sys.exit(f"패치 위치를 찾지 못함 ({c}회): {old[:80]}")
    t = t.replace(o, n)
# 간호순 아이콘: 기본 아이콘 표가 있으면 E 를 간호순으로
block = open(os.path.join(ROOT, "tools", "patches", "hyeongon_rework.js"), encoding="utf-8").read().replace("\n", NL)
block = block.replace("const HYE_MARK_DUR", 'if (SKILL_ICON_SRC.summoner) SKILL_ICON_SRC.summoner.e = "assets/icons/hye-nurse-e.webp";' + NL + "const HYE_MARK_DUR", 1)
assert t.count("</body>") == 1
t = t.replace("</body>", "<script>" + NL + block + "</script>" + NL + "</body>")

if mode == "test":
    VER = "20261202-hyeongon-qa2"
    live = t[t.index('const VERSION="') + 15: t.index('"', t.index('const VERSION="') + 15)]
    t = t.replace('<meta name="juyeop-live-version" content="' + live + '">', '<meta name="juyeop-live-version" content="' + VER + '">', 1)
    t = t.replace('const VERSION="' + live + '";', 'const VERSION="' + VER + '";', 1)
    t = t.replace("<title>주엽공고</title>", "<title>주엽공고 · 현곤 개편 QA</title>" + NL +
                  '<script>(()=>{const p=Storage.prototype,g=p.getItem,w=p.setItem,d=p.removeItem;const prefix="hyeongonQA.20261202.";'
                  'p.getItem=function(k){return this===localStorage?g.call(this,prefix+k)??g.call(this,k):g.call(this,k)};'
                  'p.setItem=function(k,v){return w.call(this,this===localStorage?prefix+k:k,v)};'
                  'p.removeItem=function(k){return d.call(this,this===localStorage?prefix+k:k)};})();</script>', 1)
    boot_old = ' check(true);' + NL + ' document.addEventListener("visibilitychange",()=>{if(!document.hidden)check(true);});' + NL + \
               ' window.addEventListener("pageshow",e=>{if(e.persisted)check(true);});' + NL + \
               ' setInterval(()=>{if(!document.hidden&&safe())check();},15000);'
    assert t.count(boot_old) == 1, "라이브 확인 코드 위치가 바뀜"
    t = t.replace(boot_old, ' // QA: 라이브 자동 이동·업데이트 확인 안 함 (저장은 hyeongonQA.20261202. 접두사로 분리)', 1)
    t = t.replace('label.textContent="LIVE "+VERSION;', 'label.textContent="QA "+VERSION;', 1)
    old_qa = "  testMode: false, // live: never inherit QA from a previous page or old build"
    assert t.count(old_qa.replace("\n", NL)) == 1
    t = t.replace(old_qa, "  testMode: true, // 현곤 개편 QA 빌드: 전체 해금 · 영입·랭킹·보상 저장 없음", 1)
    # QA 페이지는 qa/ 폴더에 둠: <base href="../"> 로 그림·스크립트 경로는 사이트 맨 위 기준 그대로
    t = t.replace('<meta charset="utf-8">', '<meta charset="utf-8"><base href="../">', 1)
    out = os.path.join(ROOT, "qa", "test-hyeongon.html")
else:
    out = src
open(out, "w", encoding="utf-8", newline="").write(t)
print("ok", mode, out, len(t))
