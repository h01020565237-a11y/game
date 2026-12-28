// gear-mul30.js — 무기 배율을 스킬·소환수·보조 공격에 반영 (2026-12-14, Juyeop_Gear_AI_Claude.md 1장)
// 피해 배율 = 1 + (M − 1) × 반영률. M 은 menu21.js weaponM30 (기본 공격은 menu21 basicProfile 에서 이미 100%).
//   고유 스킬 100% · 소환수(summon) 80% · 보조 무기·지원 공격(카드·카드 소환수·화상, autoHit14 경로) 50%.
// 소환수 자체 공격에는 80%만 한 번: summon() 으로 생긴 아군은 a 에 summon30 표시 → 그 a 로 들어온 skillHit 는 80%.
// wear27.js 뒤에 로드 (치명타 래퍼 바깥에서 곱해도 결과는 같음 — 둘 다 곱셈).
(() => {
  'use strict';
  const CFG = { skill: 1, summon: 0.8, support: 0.5, hyeongonRaidPet: 0.75 };
  // 전투 모드와 소환수 출처를 모두 확인: 현곤 본체, 다른 캐릭터, 웨이브는 변경 없음.
  const raidPetMul = a => a?.summon30 && a.actor === 'hyeongon' && typeof enemyMode === 'string' && enemyMode.startsWith('raid_') ? CFG.hyeongonRaidPet : 1;
  const M = () => (typeof window.weaponM30 === 'function' ? window.weaponM30() : 1);
  const mul = rate => { const m = M(); return m === 1 ? 1 : 1 + (m - 1) * rate; };

  if (typeof summon === 'function') {
    const prev = summon;
    summon = function (a, ...rest) { return prev.call(this, a && !a.summon30 ? { ...a, summon30: true } : a, ...rest); };
  }
  if (typeof skillHit === 'function') {
    const prev = skillHit;
    skillHit = function (d, num, a, o) {
      if (num) num *= mul(a && a.summon30 ? CFG.summon : CFG.skill) * raidPetMul(a);
      return prev.call(this, d, num, a, o);
    };
  }
  if (typeof autoHit14 === 'function') {
    const prev = autoHit14;
    autoHit14 = function (d, damage, color) { return prev.call(this, d, damage * mul(CFG.support), color); };
  }
  window.GearMul30 = { CFG, M, mul };
})();
