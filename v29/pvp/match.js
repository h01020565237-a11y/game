/* Independent PvP match state; engine integration pending. */
(function(root){
"use strict";
const defaults=Object.freeze({duration:300,scoreLimit:20,respawn:5,assistWindow:10,teamSize:3});
class Match{
 constructor(roster,options={}){
  this.config={...defaults,...options};
  if(roster.length!==this.config.teamSize*2||new Set(roster.map(p=>p.id)).size!==roster.length||[0,1].some(t=>roster.filter(p=>p.team===t).length!==this.config.teamSize))throw Error("Invalid roster");
  this.players=roster.map(p=>({...p,kills:0,deaths:0,assists:0,dead:false,respawnAt:0,contributors:new Map()}));
  this.time=0;this.score=[0,0];this.phase="ready";this.winner=null;
 }
 start(){if(this.phase!=="ready")return false;this.phase="playing";return true;}
 hit(sourceId,targetId){const a=this.players.find(p=>p.id===sourceId),b=this.players.find(p=>p.id===targetId);if(this.phase!=="playing"||!a||!b||a.dead||b.dead||a.team===b.team)return false;b.contributors.set(a.id,this.time);return true;}
 kill(sourceId,targetId){if(!this.hit(sourceId,targetId))return false;const a=this.players.find(p=>p.id===sourceId),b=this.players.find(p=>p.id===targetId);a.kills++;b.deaths++;b.dead=true;b.respawnAt=this.time+this.config.respawn;this.score[a.team]++;for(const [id,t] of b.contributors){if(id!==a.id&&this.time-t<=this.config.assistWindow)this.players.find(p=>p.id===id).assists++;}b.contributors.clear();if(this.score[a.team]>=this.config.scoreLimit)this.finish();return true;}
 tick(dt){if(this.phase!=="playing"||!Number.isFinite(dt)||dt<0)return [];this.time=Math.min(this.config.duration,this.time+dt);if(this.time>=this.config.duration){this.finish();return [];}const respawns=[];for(const p of this.players){if(p.dead&&p.respawnAt<=this.time){p.dead=false;p.respawnAt=0;p.contributors.clear();respawns.push(p.id);}}return respawns;}
 finish(){this.phase="ended";this.winner=this.score[0]===this.score[1]?null:this.score[0]>this.score[1]?0:1;}
}
const api={Match,defaults};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.PvPMatch=api;
})(globalThis);
