// Load after enemies.js. Every accepted spawn gets one unique token per run.
// Call only for the current story run. Do not use the endless wave pool.
function newRecruitWave(mission) {
  const d = MINIONS.find(v=>v.mission===mission);
  if (!d) throw new Error('Unknown story mission '+mission);
  const alive = new Set();
  let phase='wave', kills=0, serial=0;
  const snapshot=()=>({phase,kills,alive:alive.size,remaining:d.kills-kills});
  return {
    snapshot,
    spawn() {
      if (phase!=='wave'||alive.size>=d.cap||alive.size+kills>=d.kills) return null;
      const token={mission,n:++serial};
      alive.add(token);
      return token;
    },
    remove(token,killed=true) {
      if(phase!=='wave'||!alive.delete(token)) return false;
      if(killed && ++kills===d.kills) phase=mission==='daegeon_trial'?'maze':'intro';
      return true;
    },
    mazeExit(){if(phase!=='maze')return false;phase='intro';return true},
    startBoss(){if(phase!=='intro')return false;phase='boss';return true},
    bossDefeated(){if(phase!=='boss')return false;phase='clear';return true},
    fail(){if(phase==='clear'||phase==='failed')return false;alive.clear();phase='failed';return true}
  };
}
