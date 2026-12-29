// Shared base stats, before equipment, progression and temporary effects.
// r32: Ranged roles (사수형·마법형·지원형) attack tuned down so melee risk is rewarded
// hp = 기존 체력(2700~3500: PvP·스토리·월드 레이드), waveHp = 100단위 체력(80~125: 웨이브 전용)
(function(root){
 const roles={},byHero={}
 function role(name,hp,waveHp,attack,attackSpeed,speed,defense,ids){
  const row=roles[name]=Object.freeze({role:name,hp,waveHp,attack,attackSpeed,speed,defense})
  for(const id of ids)byHero[id]=row
 }
 role('수호형',3500,125,.94,.92,.98,.15,['jeongyong','jiyoung'])
 role('근접 전사',3200,110,1.10,1.06,1.07,.10,['donggi','daegeon'])
 role('기동형',2800,90,1.03,1.12,1.11,.05,['gyeongsu','jaehan'])
 role('중거리 전사',3100,105,1.01,1.02,1.04,.08,['sanghun','yungon'])
 role('사수형',2700,80,.86,.98,1.00,.03,['giseop'])
 role('마법형',2750,85,.84,1.00,1.01,.04,['fallen','gyeongchan'])
 role('지원형',2900,100,.82,.96,1.02,.06,['eunsuk','hyeongon'])
 const fallback=Object.freeze({role:'기본',hp:2900,waveHp:100,attack:1,attackSpeed:1,speed:1,defense:0})
 root.HeroStats=Object.freeze({get:id=>byHero[id]||fallback,byHero:Object.freeze(byHero),roles:Object.freeze(roles)})
})(globalThis)
