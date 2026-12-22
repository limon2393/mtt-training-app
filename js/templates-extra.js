/* ---------- extra drill types: villain profiles, ICM, bounties, hand-history spots ---------- */
const PRE_GENS = ['g_bb','g_cold','g_sb','g_3b','g_jam','g_limp','g_rfi','g_ojam'];
function genPre(r){ const tid = pick(r, PRE_GENS); return TEMPLATES[tid].gen(r); }
function profGen(prof){ return r => ({...genPre(r), prof:prof || pick(r, PROF_IDS)}); }
function profPostGen(prof){ return r => ({...genPost(pick(r, ['cbet','vcbet','barrel','rcall']))(r), prof:prof || pick(r, PROF_IDS)}); }
const ICM_SPOTS = [['ftb','ft'],['ft9','ft'],['ft6','ft'],['bub','bubble'],['bubS','bubble'],['bubL','bubble'],['near','late'],['day2','day2']];
function icmCtx(r){ const [preset, stage] = pick(r, ICM_SPOTS); return {stage, ctx:{icm:true, preset}}; }
function pkoCtx(r){ const buyin = pick(r, [5, 11, 22, 55]); return {ctx:{pko:true, buyin, bounty:r1(buyin * pick(r, [0.5, 0.5, 0.75, 1, 1.5, 2, 3])), startBB:pick(r, [20, 25, 30, 40, 50, 60])}}; }
function jamSpot(r){
  const vill = pick(r, ['UTG','UTG2','HJ','CO','BU','BU','SB','SB']);
  const hero = vill === 'SB' ? 'BB' : pick(r, ['BB','BB','BB','SB', ...afterPos(vill).filter(p => p !== 'SB' && p !== 'BB')].filter(p => pIdx(p) > pIdx(vill)));
  return {scen:'jam', hero, vill, stack:pick(r, [6,8,10,12,15,18,22]), jam:pick(r, [5,7,9,11,14,18]), avg:pick(r, [18,22,26,30,35])};
}
// resteal spots: a big or medium stack opens, you (10-20bb) re-jam or fold, bubble / final table
function restealSpot(r){
  const vill = pick(r, ['UTG2','HJ','CO','CO','BU','BU','SB']);
  const hero = vill === 'SB' ? 'BB' : pick(r, afterPos(vill).filter(p => p !== vill));
  const avg = pick(r, [20, 25, 30]);
  const [preset, stage] = pick(r, [['bub','bubble'],['bubS','bubble'],['bubL','bubble'],['ftb','ft'],['ft9','ft'],['near','late']]);
  const stack = pick(r, [8, 10, 12, 14, 16, 18, 20]);
  return {scen:'open', hero, vill, open:vill === 'SB' ? 2.5 : pick(r, [2, 2.2]), stack, vstack:r1(avg * pick(r, [0.8, 1.3, 2, 2.5, 3])), avg, stage, ctx:{icm:true, preset}};
}
function pushSpot(r){ return {scen:'rfi', hero:pick(r, ['UTG','UTG1','UTG2','HJ','CO','BU','SB']), stack:pick(r, [4,5,6,7,8,9,10,11,12]), avg:pick(r, [18,22,26,30])}; }
Object.assign(TEMPLATES, {
  x_pre:{name:'Exploit: any player type', build:solveSpot, gen:profGen()},
  x_fish:{name:'Exploit: vs a fish', build:solveSpot, gen:profGen('fish')},
  x_nit:{name:'Exploit: vs a nit', build:solveSpot, gen:profGen('nit')},
  x_maniac:{name:'Exploit: vs a maniac', build:solveSpot, gen:profGen('maniac')},
  x_post:{name:'Postflop exploit', build:solvePost, gen:profPostGen()},
  i_call:{name:'ICM: calling an all-in', build:solveSpot, gen:r => ({...jamSpot(r), ...icmCtx(r)})},
  i_push:{name:'ICM: push or fold', build:solveSpot, gen:r => ({...pushSpot(r), ...icmCtx(r)})},
  i_bub:{name:'Bubble: calling an all-in', build:solveSpot, gen:r => ({...jamSpot(r), stage:'bubble', ctx:{icm:true, preset:pick(r, ['bub','bubS','bubL'])}})},
  i_rest:{name:'ICM: re-jam vs an open', build:solveSpot, gen:r => restealSpot(r)},
  k_call:{name:'Bounty: calling an all-in', build:solveSpot, gen:r => ({...jamSpot(r), stage:'mid', ...pkoCtx(r)})},
  k_push:{name:'Bounty: push or fold', build:solveSpot, gen:r => ({...pushSpot(r), stage:'mid', ...pkoCtx(r)})},
  u_sb:{name:'Small blind first in', build:solveSpot, gen:r => ({scen:'rfi', hero:'SB', stack:pick(r, [8,10,12,15,18,22,28,35,50,100])})},
  hh:{name:'From your hand history', build:solveSpot, gen:null, hidden:true}
});
const ctxText = (c, sp) => {
  const parts = [];
  if (c.icm){ const P = PAY_PRESETS[c.preset] || PAY_PRESETS.ftb; parts.push(sp && sp.sim ? `ICM maths: ${P.label.toLowerCase()} model.` : `ICM: ${P.label.toLowerCase()}; others average ${r1(sp.avg || sp.stack)}bb.`); }
  if (c.pko && c.mystery) parts.push(`Mystery bounty live: average remaining bounty ≈ $${r1(c.bounty / 2)} on a $${c.buyin} buy-in (≈${r1(bountyBB(c))}bb to you if you cover).`);
  else if (c.pko) parts.push(`Bounty event: their bounty $${c.bounty} on a $${c.buyin} buy-in (≈${r1(bountyBB(c))}bb to you).`);
  return parts.join(' ');
};
