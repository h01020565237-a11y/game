// 임시 모션 (피격·기절·사망). 정식 원화가 오면 이 파일만 고치면 된다.
//  1) 새 그림을 assets/bosses/<보스>/ 에 넣고 manifest.json 에 추가
//  2) node tools/build-boss-data.js
//  3) 아래 anim 이름을 새 이름으로 변경 (예: hit_qa → hit)
// 여기서는 "어떤 그림을 언제 보여줄지"만 정한다. 피해·기절·사망 판정은 게임 로직이 한다.
window.BossTempMotions = {
  lee_seungwoo: {
    // whileMoving: 임시 피격 그림은 서 있는 자세라 걷는 중에 쓰면 미끄러져 보인다. 정식 그림이 오면 true 로.
    hit: { anim: 'hit_qa', effect: 'hit_spark', whileMoving: false },
    // 현재 보스는 기절 면역이라 실제 전투에서는 나오지 않는다.
    stun: { anim: 'stun_qa', effect: 'stun_stars' },
    death: { anim: 'death_qa' },
  },
};
