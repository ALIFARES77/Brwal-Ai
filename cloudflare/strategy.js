// Tactical starter dataset. These are transparent heuristic ratings, NOT live win rates or current-meta rankings.
export const STRATEGY_VERSION = "0.1.0";

export const BRAWLERS = [
  {name:"Piper", role:"قنّاص", tags:["long_range","open_lane","burst"], modes:{Knockout:5,Bounty:5,Heist:3,"Gem Grab":3}, map:{open:5,walls:1,bushes:1}, counters:["Bull","Jacky"], counteredBy:["Bull","Jacky","Nita"], synergy:["Gene","Max","Belle"]},
  {name:"Belle", role:"قنّاص/تحكم", tags:["long_range","mark","lane"], modes:{Knockout:5,Bounty:5,"Gem Grab":4,Heist:3}, map:{open:5,walls:2,bushes:2}, counters:["Bull","Jacky"], counteredBy:["Bull","Jacky"], synergy:["Gene","Max","Piper"]},
  {name:"Brock", role:"ضرر بعيد/فتح جدران", tags:["long_range","wall_break","splash"], modes:{Heist:5,Knockout:4,Bounty:4,"Brawl Ball":3}, map:{open:5,walls:4,bushes:2}, counters:["Nita","Emz"], counteredBy:["Bull","Jacky"], synergy:["Piper","Belle","Gene"]},
  {name:"Nita", role:"ضغط/استدعاء", tags:["control","summon","mid_range"], modes:{"Hot Zone":4,"Gem Grab":4,"Brawl Ball":4,Heist:3}, map:{open:2,walls:4,bushes:4}, counters:["Piper","Belle"], counteredBy:["Emz","Brock"], synergy:["Max","Gene","Bull"]},
  {name:"Bull", role:"دبابة/اقتحام", tags:["tank","close_range","safe_damage"], modes:{Heist:5,"Brawl Ball":5,"Hot Zone":3}, map:{open:1,walls:5,bushes:5}, counters:["Piper","Brock","Belle"], counteredBy:["Emz","Spike"], synergy:["Max","Gene","Nita"]},
  {name:"Jacky", role:"دبابة/قتال قريب", tags:["tank","close_range","wall_pressure"], modes:{"Brawl Ball":5,"Hot Zone":4,"Gem Grab":3}, map:{open:1,walls:5,bushes:4}, counters:["Piper","Brock","Belle"], counteredBy:["Emz","Spike"], synergy:["Max","Gene","Nita"]},
  {name:"Emz", role:"تحكم/مضادة للدبابات", tags:["control","anti_tank","area"], modes:{"Hot Zone":5,"Gem Grab":5,"Brawl Ball":4}, map:{open:2,walls:4,bushes:3}, counters:["Bull","Jacky","Nita"], counteredBy:["Piper","Brock"], synergy:["Gene","Max","Spike"]},
  {name:"Gene", role:"دعم/سحب", tags:["support","pull","lane"], modes:{"Gem Grab":5,Knockout:4,Bounty:4,"Hot Zone":3}, map:{open:4,walls:3,bushes:3}, counters:["Piper","Belle"], counteredBy:["Bull","Jacky"], synergy:["Piper","Belle","Emz","Max"]},
  {name:"Max", role:"دعم/سرعة", tags:["support","speed","engage"], modes:{"Brawl Ball":5,"Gem Grab":5,"Hot Zone":4,Knockout:3}, map:{open:4,walls:3,bushes:3}, counters:["Piper","Brock"], counteredBy:["Emz","Spike"], synergy:["Bull","Jacky","Nita","Gene"]},
  {name:"Crow", role:"إزعاج/تقليل علاج", tags:["assassin","anti_heal","poke"], modes:{"Gem Grab":4,"Hot Zone":4,"Brawl Ball":3}, map:{open:4,walls:2,bushes:3}, counters:["Bull","Nita"], counteredBy:["Piper","Brock"], synergy:["Gene","Max","Emz"]},
  {name:"Spike", role:"ضرر/تحكم", tags:["control","anti_tank","area"], modes:{"Hot Zone":5,"Gem Grab":4,Heist:4,"Brawl Ball":4}, map:{open:3,walls:4,bushes:3}, counters:["Bull","Jacky"], counteredBy:["Piper","Brock"], synergy:["Gene","Emz","Belle"]},
  {name:"Colt", role:"ضرر بعيد/فتح جدران", tags:["long_range","wall_break","safe_damage"], modes:{Heist:5,"Brawl Ball":3,"Gem Grab":3}, map:{open:5,walls:3,bushes:1}, counters:["Bull","Jacky"], counteredBy:["Piper","Belle"], synergy:["Brock","Max","Gene"]}
];

const clamp = n => Math.max(1, Math.min(5, Number(n) || 3));
function mapFit(b, trait) { return trait === "open" ? b.map.open : trait === "walls" ? b.map.walls : trait === "bushes" ? b.map.bushes : (b.map.open+b.map.walls+b.map.bushes)/3; }

export function rankDraft(state) {
  const mode = String(state.mode || "");
  const trait = ["open","walls","bushes"].includes(state.mapTrait) ? state.mapTrait : "unknown";
  const canonical = value => {
    const key = String(value || "").trim().toLowerCase();
    return BRAWLERS.find(b => b.name.toLowerCase() === key)?.name || "";
  };
  const allies = (Array.isArray(state.allies) ? state.allies : []).map(canonical).filter(Boolean);
  const enemies = (Array.isArray(state.enemies) ? state.enemies : []).map(canonical).filter(Boolean);
  const banned = (Array.isArray(state.banned) ? state.banned : []).map(canonical).filter(Boolean);
  const used = new Set([...allies,...enemies,...banned].map(x=>x.toLowerCase()));
  const candidates = BRAWLERS.filter(b=>!used.has(b.name.toLowerCase()));

  const ranked = candidates.map(b => {
    const modeScore = clamp(b.modes[mode] || 3);
    const mapScore = trait === "unknown" ? 3 : mapFit(b,trait);
    const synergy = allies.filter(n=>b.synergy.includes(n)).length;
    const counters = enemies.filter(n=>b.counters.includes(n)).length;
    const danger = enemies.filter(n=>b.counteredBy.includes(n)).length;
    const score = modeScore*2 + mapScore*1.6 + synergy*1.5 + counters*1.8 - danger*2.2;
    return {name:b.name,role:b.role,score:Number(score.toFixed(1)),modeFit:modeScore,mapFit:Number(mapScore.toFixed(1)),synergy,counters,danger};
  }).sort((a,b)=>b.score-a.score);

  const bans = BRAWLERS.filter(b=>!banned.some(n=>n.toLowerCase()===b.name.toLowerCase())).map(b=>{
    const modeScore=clamp(b.modes[mode]||3), mapScore=trait==="unknown"?3:mapFit(b,trait);
    const threat= enemies.filter(n=>b.counters.includes(n)).length;
    return {name:b.name,role:b.role,score:Number((modeScore*2+mapScore*1.5+threat*1.2).toFixed(1)),modeFit:modeScore,mapFit:Number(mapScore.toFixed(1))};
  }).sort((a,b)=>b.score-a.score).slice(0,3);

  return {version:STRATEGY_VERSION,source:"starter heuristic dataset; not live meta data",pick:ranked.slice(0,3),ban:bans};
}
