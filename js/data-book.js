/* ================= CHART BOOK =================
   Exploit-leaning preflop charts for micro and low stakes MTTs.
   Assumptions: 8-max, 1bb big blind ante, non-bounty, chipEV
   (early/middle stages), no callers in between.
   Written from widely taught micro-stakes population tendencies,
   starting from equilibrium-style baselines. Not a solver export.
   Format: [[action, range], ...] in priority order. A hand takes
   the first action whose range contains it. "A5s@50" = 50% of the
   time; the rest falls to the next listed action that has the hand.
   ============================================================ */
const DEPTHS = {
  '100':{id:'100', label:'100bb', stack:100, open:2.5, sbOpen:3, x3ip:3.5, x3oop:4.5, drill:[80,100,120]},
  '50': {id:'50',  label:'50bb',  stack:50,  open:2.3, sbOpen:3, x3ip:3.2, x3oop:4.2, drill:[45,50,55,60]},
  '30': {id:'30',  label:'30bb',  stack:30,  open:2.2, sbOpen:3, x3ip:2.8, x3oop:3.6, drill:[27,30,33,36]},
  '20': {id:'20',  label:'20bb',  stack:20,  open:2,   sbOpen:2.5, drill:[18,20,22,24]},
  '15': {id:'15',  label:'10–15bb', stack:13, open:2,  sbOpen:2, drill:[11,12,13,14,15]},
  '8':  {id:'8',   label:'5–10bb', stack:8,   open:2,  sbOpen:2, drill:[6,7,8,9,10]}
};
const DEPTH_IDS = ['100','50','30','20','15','8'];
function depthFor(eff){
  if (!(eff >= 4.5)) return null;
  if (eff <= 10.5) return '8';
  if (eff <= 16.5) return '15';
  if (eff <= 25) return '20';
  if (eff <= 40) return '30';
  if (eff <= 70) return '50';
  return '100';
}
const OGRP = {UTG:'EP', UTG1:'EP', UTG2:'MP', HJ:'MP', CO:'CO', BU:'BU', SB:'SB'};
const GRP_LABEL = {EP:'UTG / UTG1', MP:'UTG2 / HJ', CO:'CO', BU:'BU', SB:'SB'};
const GRP_SEATS = {EP:['UTG','UTG1'], MP:['UTG2','HJ'], CO:['CO'], BU:['BU'], SB:['SB']};

const SB_LIMP_DEEP = '22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 96s+, 85s+, 74s+, 63s+, 53s+, 43s, A2o+, K7o+, Q9o+, J9o+, T8o+, 98o, 87o';

const BOOK = {
  '100':{
    rfi:{
      UTG: [['raise','55+, A2s+, KTs+, QTs+, JTs, T9s, AJo+, KQo']],
      UTG1:[['raise','44+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+']],
      UTG2:[['raise','33+, A2s+, K9s+, Q9s+, J9s+, T8s+, 98s, 87s, ATo+, KJo+, QJo']],
      HJ:  [['raise','22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 97s+, 87s, 76s, 65s, A9o+, KTo+, QTo+, JTo']],
      CO:  [['raise','22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, A7o+, A5o, KTo+, QTo+, JTo']],
      BU:  [['raise','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 85s+, 74s+, 64s+, 53s+, 43s, A2o+, K8o+, Q9o+, J9o+, T8o+, 98o, 87o']],
      SB:  [['raise','66+, A8s+, A5s-A4s, KTs+, QJs, ATo+, KJo+'], ['limp', SB_LIMP_DEEP]]
    },
    vs:{
      'BB>EP':[['3b','QQ+, AKs, AKo'], ['call','22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 64s+, 54s, ATo+, KJo+, QJo']],
      'BB>MP':[['3b','JJ+, AQs+, AKo'], ['call','22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 96s+, 85s+, 74s+, 64s+, 53s+, A8o+, KTo+, QTo+, JTo']],
      'BB>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s@50, A4s@50'], ['call','22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, A5o+, K9o+, Q9o+, J9o+, T9o, 98o']],
      'BB>BU':[['3b','99+, ATs+, KJs+, AJo+, KQo, A5s-A4s'], ['call','22+, A2s+, K2s+, Q2s+, J4s+, T5s+, 95s+, 84s+, 73s+, 63s+, 52s+, 42s+, 32s, A2o+, K5o+, Q7o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o']],
      'BB>SB':[['3b','88+, A9s+, KTs+, QJs, ATo+, KJo+, A5s-A3s'], ['call','22+, A2s+, K2s+, Q2s+, J2s+, T3s+, 94s+, 84s+, 73s+, 62s+, 52s+, 42s+, 32s, A2o+, K3o+, Q6o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o']],
      'SB>EP':[['3b','QQ+, AKs, AKo'], ['call','77-JJ, AJs-AQs, KQs']],
      'SB>MP':[['3b','JJ+, AQs+, AKo'], ['call','66-TT, ATs-AJs, KJs+, QJs, JTs']],
      'SB>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s'], ['call','55-99, ATs, KJs, QJs, JTs, T9s']],
      'SB>BU':[['3b','99+, ATs+, KJs+, AJo+, KQo, A5s-A4s'], ['call','44-88, A8s-A9s, KTs, QTs+, JTs, T9s, 98s']],
      'IP>EP':[['3b','QQ+, AKs, AKo'], ['call','22-JJ, AJs-AQs, KJs+, QJs, JTs, T9s, AQo']],
      'IP>MP':[['3b','JJ+, AQs+, AKo, A5s@50'], ['call','22-TT, ATs-AJs, A5s, KTs+, QTs+, JTs, T9s, 98s, AQo, KQo']],
      'IP>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s-A4s'], ['call','22-99, A8s-ATs, K9s-KJs, Q9s+, J9s+, T9s, 98s, 87s, 76s, AJo, KQo']]
    },
    v3:{
      'EP>IP':[['4b','QQ+, AKs, AKo'], ['call','TT-JJ, AQs, AJs, KQs, 99@50']],
      'EP>BL':[['4b','QQ+, AKs, AKo'], ['call','88-JJ, AJs+, KQs, AQo@50']],
      'MP>IP':[['4b','QQ+, AKs, AKo, A5s@30'], ['call','99-JJ, AJs+, KQs, AQo@50']],
      'MP>BL':[['4b','QQ+, AKs, AKo, A5s@30'], ['call','77-JJ, ATs+, KJs+, QJs, JTs, AQo']],
      'CO>IP':[['4b','QQ+, AKs, AKo, A5s@40, A4s@30'], ['call','88-JJ, ATs+, KJs+, QJs, JTs, T9s, AQo']],
      'CO>BL':[['4b','QQ+, AKs, AKo, A5s@40'], ['call','55-JJ, A9s+, KTs+, QTs+, JTs, T9s, 98s, AJo+, KQo']],
      'BU>BL':[['4b','QQ+, AKs, AKo, JJ@30, A5s@40, A4s@40'], ['call','33-JJ, A7s+, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo+, KJo+']],
      'SB>BB':[['4b','QQ+, AKs, AKo, A5s@40, A4s@40'], ['call','44-JJ, A8s+, KTs+, QTs+, JTs, AJo+, KQo']]
    }
  },
  '50':{
    rfi:{
      UTG: [['raise','55+, A2s+, KTs+, QTs+, JTs, AJo+, KQo']],
      UTG1:[['raise','44+, A2s+, K9s+, QTs+, JTs, T9s, ATo+, KJo+']],
      UTG2:[['raise','33+, A2s+, K9s+, Q9s+, J9s+, T9s, 98s, ATo+, KJo+, QJo']],
      HJ:  [['raise','22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, A9o+, KTo+, QJo']],
      CO:  [['raise','22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, 65s, A7o+, A5o, KTo+, QTo+, JTo']],
      BU:  [['raise','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 85s+, 75s+, 64s+, 54s, A2o+, K8o+, Q9o+, J9o+, T9o, 98o']],
      SB:  [['raise','55+, A7s+, A5s-A3s, KTs+, QJs, A9o+, KJo+'], ['limp', SB_LIMP_DEEP]]
    },
    vs:{
      'BB>EP':[['3b','QQ+, AKs, AKo'], ['call','22+, A2s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 64s+, 54s, ATo+, KJo+, QJo']],
      'BB>MP':[['3b','JJ+, AQs+, AKo'], ['call','22+, A2s+, K5s+, Q7s+, J7s+, T7s+, 96s+, 85s+, 74s+, 64s+, 53s+, A8o+, KTo+, QTo+, JTo']],
      'BB>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s@50, A4s@50'], ['call','22+, A2s+, K2s+, Q4s+, J6s+, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, A5o+, K9o+, Q9o+, J9o+, T9o, 98o']],
      'BB>BU':[['3b','99+, ATs+, KJs+, AJo+, KQo, A5s-A4s'], ['call','22+, A2s+, K2s+, Q2s+, J4s+, T5s+, 95s+, 84s+, 73s+, 63s+, 52s+, 42s+, 32s, A2o+, K5o+, Q7o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o']],
      'BB>SB':[['3b','88+, A9s+, KTs+, QJs, ATo+, KJo+, A5s-A3s'], ['call','22+, A2s+, K2s+, Q2s+, J2s+, T3s+, 94s+, 84s+, 73s+, 62s+, 52s+, 42s+, 32s, A2o+, K3o+, Q6o+, J7o+, T7o+, 97o+, 86o+, 76o, 65o']],
      'SB>EP':[['3b','QQ+, AKs, AKo'], ['call','88-JJ, AQs, KQs']],
      'SB>MP':[['3b','JJ+, AQs+, AKo'], ['call','77-TT, AJs, KJs+']],
      'SB>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s-A4s'], ['call','66-99, ATs, KJs, QJs']],
      'SB>BU':[['3b','99+, ATs+, KJs+, AJo+, KQo, A5s-A3s'], ['call','55-88, A9s, KTs, QJs, JTs']],
      'IP>EP':[['3b','QQ+, AKs, AKo'], ['call','44-JJ, AJs-AQs, KQs, QJs, JTs, AQo']],
      'IP>MP':[['3b','JJ+, AQs+, AKo, A5s@50'], ['call','33-TT, ATs-AJs, A5s, KJs+, QJs, JTs, T9s, AQo']],
      'IP>CO':[['3b','TT+, AJs+, KQs, AQo+, A5s-A4s'], ['call','22-99, A9s-ATs, KTs-KJs, QTs+, JTs, T9s, 98s, AJo, KQo']]
    },
    v3:{
      'EP>IP':[['4b','QQ+, AKs, AKo'], ['jam','JJ@40'], ['call','TT-JJ, AQs, AJs@50, KQs']],
      'EP>BL':[['4b','QQ+, AKs, AKo'], ['jam','JJ@40'], ['call','99-JJ, AQs, AJs, KQs']],
      'MP>IP':[['4b','QQ+, AKs, AKo'], ['jam','JJ@50, AQs@50'], ['call','99-JJ, AQs, AJs, KQs']],
      'MP>BL':[['4b','QQ+, AKs, AKo'], ['jam','JJ@50, TT@30, AQs@50'], ['call','77-JJ, ATs+, KJs+, QJs, AQo']],
      'CO>IP':[['4b','QQ+, AKs, AKo, A5s@30'], ['jam','JJ, TT@50, AQs, AQo@50'], ['call','77-TT, ATs-AJs, KJs+, QJs, JTs']],
      'CO>BL':[['4b','QQ+, AKs, AKo, A5s@30'], ['jam','JJ, TT@50, AQs, AQo@50'], ['call','55-TT, A9s-AJs, KTs+, QTs+, JTs, T9s, AJo, KQo']],
      'BU>BL':[['4b','QQ+, AKs, AKo, A5s@30, A4s@30'], ['jam','JJ, TT, AQs, AJs@50, AQo, KQs@50'], ['call','33-99, A7s-AJs, K9s+, Q9s+, J9s+, T9s, 98s, 87s, ATo-AJo, KJo+']],
      'SB>BB':[['4b','QQ+, AKs, AKo, A5s@30'], ['jam','JJ, TT, AQs, AQo'], ['call','44-99, A8s-AJs, KTs+, QTs+, JTs, AJo, KQo']]
    }
  },
  '30':{
    rfi:{
      UTG: [['raise','55+, A7s+, A5s-A4s, KTs+, QTs+, JTs, AJo+, KQo']],
      UTG1:[['raise','44+, A2s+, KTs+, QTs+, JTs, ATo+, KJo+']],
      UTG2:[['raise','33+, A2s+, K9s+, QTs+, JTs, T9s, ATo+, KJo+, QJo']],
      HJ:  [['raise','22+, A2s+, K8s+, Q9s+, J9s+, T9s, 98s, A9o+, KTo+, QJo']],
      CO:  [['raise','22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 98s, 87s, 76s, A7o+, A5o, KTo+, QTo+, JTo']],
      BU:  [['raise','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, A2o+, K8o+, Q9o+, J9o+, T9o']],
      SB:  [['raise','55+, A7s+, A5s-A3s, KTs+, QJs, A9o+, KJo+'], ['limp','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 86s+, 75s+, 64s+, 54s, A2o+, K8o+, Q9o+, J9o+, T9o']]
    },
    vs:{
      'BB>EP':[['3b','QQ+, AKs, AKo'], ['jam','JJ, TT@50, AQs'], ['call','22+, A2s+, K8s+, Q9s+, J9s+, T8s+, 98s, 87s, 76s, 65s, ATo+, KQo']],
      'BB>MP':[['3b','QQ+, AKs, AKo'], ['jam','TT-JJ, AJs-AQs, AQo'], ['call','22+, A2s+, K6s+, Q8s+, J8s+, T8s+, 97s+, 86s+, 75s+, 65s, 54s, ATo+, KTo+, QJo']],
      'BB>CO':[['3b','QQ+, AKs, AKo, A5s@50, A4s@50'], ['jam','88-JJ, ATs-AQs, KQs, AJo-AQo'], ['call','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 96s+, 85s+, 74s+, 64s+, 53s+, A5o+, K9o+, Q9o+, J9o+, T9o']],
      'BB>BU':[['3b','QQ+, AKs, AKo, A5s-A4s, K9s@50'], ['jam','66-JJ, A8s-AQs, KJs+, ATo-AQo, KQo'], ['call','22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, A2o+, K6o+, Q8o+, J8o+, T8o+, 98o, 87o, 76o']],
      'BB>SB':[['3b','QQ+, AKs, AKo, A5s-A3s, K9s, Q9s'], ['jam','55-JJ, A7s-AQs, KTs+, QJs, A9o-AQo, KJo+'], ['call','22+, A2s+, K2s+, Q2s+, J3s+, T5s+, 95s+, 84s+, 73s+, 63s+, 52s+, 42s+, A2o+, K4o+, Q7o+, J7o+, T7o+, 97o+, 87o, 76o']],
      'SB>EP':[['3b','QQ+, AKs, AKo'], ['jam','JJ, AQs'], ['call','88-TT']],
      'SB>MP':[['3b','QQ+, AKs, AKo'], ['jam','TT-JJ, AJs-AQs, AQo'], ['call','77-99, KQs']],
      'SB>CO':[['3b','QQ+, AKs, AKo, A5s@50'], ['jam','77-JJ, ATs-AQs, KQs, AJo-AQo'], ['call','55-66, KJs, QJs']],
      'SB>BU':[['3b','QQ+, AKs, AKo, A5s-A4s'], ['jam','55-JJ, A8s-AQs, KJs+, ATo-AQo, KQo'], ['call','33-44, KTs, QJs, JTs']],
      'IP>EP':[['3b','QQ+, AKs, AKo'], ['jam','JJ, AQs'], ['call','55-TT, AJs, KQs, QJs, JTs']],
      'IP>MP':[['3b','QQ+, AKs, AKo'], ['jam','TT-JJ, AJs-AQs, AQo'], ['call','44-99, ATs, KJs+, QJs, JTs, T9s']],
      'IP>CO':[['3b','QQ+, AKs, AKo, A5s-A4s'], ['jam','88-JJ, ATs-AQs, KQs, AJo-AQo'], ['call','22-77, A9s, KTs-KJs, QTs+, JTs, T9s, 98s, KQo']]
    },
    v3:{
      'EP>IP':[['jam','TT+, AQs+, AKo'], ['call','99@30']],
      'EP>BL':[['jam','TT+, AQs+, AKo'], ['call','99@50, AJs@50']],
      'MP>IP':[['jam','99+, AJs+, AQo+, KQs@50']],
      'MP>BL':[['jam','99+, AJs+, AQo+, KQs'], ['call','77-88@50, ATs@50']],
      'CO>IP':[['jam','88+, ATs+, KQs, AJo+, A5s@40'], ['call','66-77@50, KJs@50']],
      'CO>BL':[['jam','77+, ATs+, KJs+, AJo+, KQo, A5s@50'], ['call','55-66, A9s, QJs, JTs@50']],
      'BU>BL':[['jam','55+, A8s+, A5s-A4s, KTs+, QJs, ATo+, KQo'], ['call','33-44, A6s-A7s, K9s, QTs, JTs, T9s']],
      'SB>BB':[['jam','55+, A8s+, A5s, KTs+, QJs, ATo+, KJo+'], ['call','33-44, A6s-A7s, K9s, QTs, JTs']]
    }
  },
  '20':{
    rfi:{
      UTG: [['raise','55+, A8s+, A5s-A4s, KTs+, QJs, AJo+, KQo']],
      UTG1:[['raise','44+, A7s+, A5s-A3s, KTs+, QTs+, JTs, ATo+, KJo+']],
      UTG2:[['raise','33+, A2s+, K9s+, QTs+, JTs, ATo+, KJo+']],
      HJ:  [['jam','22-66, A8o-ATo'], ['raise','77+, A2s+, K9s+, Q9s+, J9s+, T9s, AJo+, KTo+, QJo']],
      CO:  [['jam','22-77, A2s-A5s, A5o, A7o-ATo'], ['raise','88+, A6s+, K7s+, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, AJo+, KTo+, QJo']],
      BU:  [['jam','22-77, A2s-A6s, A2o-ATo, KTo-KJo'], ['raise','88+, A7s+, K2s+, Q6s+, J7s+, T7s+, 97s+, 86s+, 75s+, 65s, 54s, AJo+, KQo, K9o, Q9o+, J9o+, T9o']],
      SB:  [['jam','22-88, A2s-A9s, A2o-ATo, KTs-KJs, KTo-KJo, QJs'], ['raise','99+, ATs+, KQs, AJo+, KQo'], ['limp','K2s+, Q5s+, J6s+, T6s+, 96s+, 85s+, 74s+, 64s+, 53s+, K5o+, Q8o+, J8o+, T8o+, 98o, 87o']]
    },
    vs:{
      'BB>EP':[['jam','TT+, AQs+, AKo'], ['call','22-99, A2s-AJs, KTs+, QTs+, JTs, T9s, 98s, 87s, 76s, AJo-AQo, KQo']],
      'BB>MP':[['jam','99+, AJs+, AQo+'], ['call','22-88, A2s-ATs, K8s+, Q9s+, J9s+, T8s+, 97s+, 87s, 76s, 65s, ATo-AJo, KJo+, QJo']],
      'BB>CO':[['jam','77+, A9s+, A5s-A4s, KJs+, ATo+, KQo'], ['call','22-66, A2s-A8s, K4s+, Q6s+, J7s+, T7s+, 96s+, 86s+, 75s+, 64s+, 54s, A5o-A9o, K9o-KJo, QTo+, JTo, T9o']],
      'BB>BU':[['jam','55+, A2s+, KTs+, QJs, A8o+, KJo+'], ['call','22-44, K2s-K9s, Q4s+, J6s+, T6s+, 95s+, 85s+, 74s+, 63s+, 53s+, 43s, A2o-A7o, K5o-KTo, Q8o+, J8o+, T8o+, 97o+, 87o, 76o']],
      'BB>SB':[['jam','44+, A2s+, K9s+, QTs+, JTs, A5o+, KTo+, QJo'], ['call','22-33, K2s-K8s, Q2s-Q9s, J4s+, T5s+, 95s+, 84s+, 74s+, 63s+, 53s+, 43s, A2o-A4o, K5o-K9o, Q8o+, J8o+, T8o+, 97o+, 87o, 76o']],
      'SB>EP':[['jam','TT+, AQs+, AKo']],
      'SB>MP':[['jam','99+, AJs+, AQo+']],
      'SB>CO':[['jam','77+, A9s+, A5s, KQs, AJo+, KQo']],
      'SB>BU':[['jam','55+, A7s+, A5s-A4s, KTs+, QJs, ATo+, KJo+']],
      'IP>EP':[['jam','TT+, AQs+, AKo']],
      'IP>MP':[['jam','99+, AJs+, AQo+']],
      'IP>CO':[['jam','66+, A9s+, A5s, KJs+, AJo+, KQo'], ['call','ATs, KTs, QJs, JTs']]
    }
  },
  '15':{
    rfi:{  // Dec 2026: min-raise is the default at 15bb (RYE free ranges); jams are mostly small pairs and weak aces
      UTG: [['raise','88+, ATs+, KJs+, AJo+, KQo'], ['jam','55-77, A8s-A9s']],
      UTG1:[['raise','77+, A9s+, KTs+, QJs, AJo+, KQo'], ['jam','44-66, A5s-A8s']],
      UTG2:[['raise','77+, A9s+, KTs+, QTs+, JTs, ATo+, KQo'], ['jam','33-66, A2s-A8s']],
      HJ:  [['raise','77+, ATs+, KTs+, QTs+, JTs, T9s, AJo+, KQo'], ['jam','22-66, A2s-A9s, K9s, ATo, KJo']],
      CO:  [['raise','77+, ATs+, KTs+, QTs+, JTs, T9s, AJo+, KQo'], ['jam','22-66, A2s-A9s, K8s-K9s, Q9s, A5o-ATo, KTo-KJo, QJo']],
      BU:  [['raise','88+, ATs+, KTs+, QTs+, JTs, T9s, 98s, AJo+, KQo'], ['jam','22-77, A2s-A9s, K5s-K9s, Q8s-Q9s, J8s-J9s, T8s, A2o-ATo, K9o-KJo, QTo+, JTo']],
      SB:  [['raise','TT+, AJs+, KQs, AQo+'], ['jam','22-99, A2s-ATs, K8s-KJs, Q9s+, J9s+, T9s, A2o-AJo, KTo+, QJo'], ['limp','K2s+, Q2s+, J5s+, T6s+, 96s+, 85s+, 74s+, 63s+, 53s+, 43s, K2o+, Q7o+, J8o+, T8o+, 97o+, 87o, 76o']]
    },
    vs:{
      'BB>EP':[['jam','88+, ATs+, KQs, AJo+'], ['call','22-77, A2s-A9s, KTs-KJs, QTs+, JTs, T9s, 98s, ATo, KQo']],
      'BB>MP':[['jam','66+, A8s+, A5s, KJs+, ATo+, KQo'], ['call','22-55, A2s-A7s, K9s-KTs, Q9s+, J9s+, T8s+, 98s, 87s, A9o, KJo, QJo']],
      'BB>CO':[['jam','44+, A2s+, KTs+, QJs, A8o+, KJo+'], ['call','22-33, K6s-K9s, Q8s+, J8s+, T8s+, 97s+, 87s, 76s, A5o-A7o, KTo, QTo+, JTo']],
      'BB>BU':[['jam','22+, A2s+, K8s+, QTs+, JTs, A2o+, KTo+, QJo'], ['call','K2s-K7s, Q6s-Q9s, J7s-J9s, T7s+, 96s+, 86s+, 75s+, 65s, 54s, K8o-K9o, QTo, JTo']],
      'BB>SB':[['jam','22+, A2s+, K5s+, Q8s+, J9s+, T9s, A2o+, K9o+, QTo+, JTo'], ['call','K2s-K4s, Q2s-Q7s, J5s-J8s, T6s-T8s, 95s+, 85s+, 74s+, 64s+, 53s+, 43s, K5o-K8o, Q8o-Q9o, J8o-J9o, T8o+, 98o, 87o']],
      'SB>EP':[['jam','88+, AJs+, KQs, AQo+']],
      'SB>MP':[['jam','77+, ATs+, KQs, AJo+']],
      'SB>CO':[['jam','55+, A8s+, A5s, KJs+, ATo+, KQo']],
      'SB>BU':[['jam','33+, A2s+, KTs+, QJs, A8o+, KJo+']],
      'IP>EP':[['jam','88+, AJs+, KQs, AQo+']],
      'IP>MP':[['jam','66+, ATs+, KQs, AJo+']],
      'IP>CO':[['jam','44+, A7s+, A5s-A4s, KTs+, QJs, ATo+, KJo+']]
    },
    cj:{
      'BB>EP':[['call','TT+, AJs+, AKo']],
      'BB>MP':[['call','88+, ATs+, KQs, AQo+']],
      'BB>CO':[['call','66+, A9s+, KQs, AJo+, KQo']],
      'BB>BU':[['call','44+, A7s+, A5s, KTs+, QJs, A9o+, KJo+']],
      'BB>SB':[['call','22+, A2s+, K7s+, Q9s+, JTs, A2o+, K9o+, QJo']],
      'SB>BU':[['call','66+, A9s+, KQs, AJo+']]
    }
  },
  '8':{
    rfi:{
      UTG: [['jam','33+, A2s+, KTs+, QJs, ATo+, KJo+']],
      UTG1:[['jam','33+, A2s+, KTs+, QTs+, JTs, A9o+, KJo+']],
      UTG2:[['jam','22+, A2s+, K9s+, QTs+, JTs, A8o+, KTo+, QJo']],
      HJ:  [['jam','22+, A2s+, K7s+, Q9s+, J9s+, T9s, A5o+, KTo+, QJo']],
      CO:  [['jam','22+, A2s+, K4s+, Q8s+, J8s+, T8s+, 98s, A2o+, K9o+, QTo+, JTo']],
      BU:  [['jam','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 87s, 76s, A2o+, K7o+, Q9o+, J9o+, T9o']],
      SB:  [['jam','22+, A2s+, K2s+, Q2s+, J5s+, T6s+, 96s+, 86s+, 75s+, 65s, 54s, A2o+, K5o+, Q8o+, J8o+, T8o+, 98o'], ['limp','J2s+, T2s+, 92s+, 82s+, 72s+, 62s+, 52s+, 42s+, 32s, K2o+, Q5o+, J7o+, T7o+, 97o, 86o+, 76o, 65o']]
    },
    vs:{
      'BB>EP':[['jam','55+, A7s+, A5s, KTs+, QJs, A9o+, KJo+']],
      'BB>MP':[['jam','44+, A2s+, K9s+, QTs+, A8o+, KTo+, QJo']],
      'BB>CO':[['jam','22+, A2s+, K7s+, Q9s+, J9s+, A5o+, KTo+, QJo']],
      'BB>BU':[['jam','22+, A2s+, K5s+, Q8s+, J8s+, T8s+, 98s, A2o+, K8o+, QTo+, JTo']],
      'BB>SB':[['jam','22+, A2s+, K2s+, Q5s+, J7s+, T7s+, 97s+, 87s, A2o+, K7o+, Q9o+, J9o+, T9o']],
      'SB>EP':[['jam','66+, A9s+, KJs+, AJo+']],
      'SB>MP':[['jam','55+, A8s+, KTs+, ATo+, KQo']],
      'SB>CO':[['jam','44+, A2s+, K9s+, QJs, A8o+, KJo+']],
      'SB>BU':[['jam','22+, A2s+, K8s+, QTs+, A5o+, KTo+, QJo']],
      'IP>EP':[['jam','66+, A9s+, KJs+, AJo+']],
      'IP>MP':[['jam','55+, A8s+, KTs+, ATo+, KQo']],
      'IP>CO':[['jam','33+, A2s+, K9s+, QTs+, A7o+, KJo+']]
    },
    cj:{
      'BB>EP':[['call','55+, A7s+, KJs+, ATo+, KQo']],
      'BB>MP':[['call','33+, A2s+, KTs+, A8o+, KJo+']],
      'BB>CO':[['call','22+, A2s+, K8s+, QTs+, A5o+, KTo+']],
      'BB>BU':[['call','22+, A2s+, K5s+, Q8s+, J9s+, A2o+, K9o+, QTo+, JTo']],
      'BB>SB':[['call','22+, A2s+, K2s+, Q6s+, J8s+, T8s+, 98s, A2o+, K6o+, Q9o+, J9o+, T9o']],
      'SB>BU':[['call','33+, A2s+, KTs+, QJs, A7o+, KJo+']]
    }
  }
};

/* ---- range text -> hand list ---- */
function expandToken(tok){
  tok = tok.trim(); if (!tok) return [];
  let freq = 1; const at = tok.indexOf('@');
  if (at >= 0){ freq = +tok.slice(at + 1) / 100; tok = tok.slice(0, at); }
  const R = c => RANKS.indexOf(c);
  const out = []; const add = h => out.push([h, freq]);
  const single = t => t.length === 2 ? (t[0] === t[1] ? [t] : [t + 's', t + 'o']) : [t];
  if (tok.includes('-')){
    const [a, b] = tok.split('-');
    if (a[0] === a[1]){
      let i1 = R(a[0]), i2 = R(b[0]); if (i1 > i2) [i1, i2] = [i2, i1];
      for (let i = i1; i <= i2; i++) add(RANKS[i] + RANKS[i]);
    } else {
      const suf = a.slice(2); let k1 = R(a[1]), k2 = R(b[1]); if (k1 > k2) [k1, k2] = [k2, k1];
      for (let k = k1; k <= k2; k++) single(a[0] + RANKS[k] + suf).forEach(add);
    }
  } else if (tok.endsWith('+')){
    const t = tok.slice(0, -1);
    if (t[0] === t[1]){ for (let i = R(t[0]); i >= 0; i--) add(RANKS[i] + RANKS[i]); }
    else { const suf = t.slice(2); for (let j = R(t[1]); j > R(t[0]); j--) single(t[0] + RANKS[j] + suf).forEach(add); }
  } else single(tok).forEach(add);
  return out;
}
function compileSpec(spec){
  const m = {};
  for (const [act, str] of spec){
    for (const tok of str.split(',')) for (const [h, fr] of expandToken(tok)){
      const e = m[h] || (m[h] = {});
      const used = Object.values(e).reduce((a, b) => a + b, 0);
      const take = Math.min(fr, 1 - used);
      if (take > 0.001) e[act] = (e[act] || 0) + take;
    }
  }
  return m;
}
function chartKey(kind, hero, vill){
  if (kind === 'rfi') return hero;
  if (kind === 'v3') return hero === 'SB' ? 'SB>BB' : `${OGRP[hero]}>${vill === 'SB' || vill === 'BB' ? 'BL' : 'IP'}`;
  const hg = hero === 'BB' ? 'BB' : hero === 'SB' ? 'SB' : 'IP';
  return `${hg}>${OGRP[vill]}`;
}
/* ---- range audit (Dec 2026) ----
   Checked against published solver benchmarks for 8-max BB-ante MTTs (e.g. 40bb BB vs a 2.3x button
   open plays ~79%, vs a 2.25x early open ~60%; 40bb UTG opens ~17-19%) and pool data (the micro pool
   folds its big blind far too often). Several charts were tighter than both, so these floors widen
   them: target share of hands played (all non-fold actions, %). Exploit stance kept: still a few
   points under equilibrium early (the pool cold-calls and overplays multiway), wide late. */
const WIDEN = {
  /* Dec 2026 (2): retuned toward the Raise Your Edge free tournament ranges on Pairrd (8-max, BB ante,
     50/30/15bb). Targets sit 1-3 points under those charts: same shape, small exploit margin.
     20bb is interpolated between 30 and 15bb; 100bb has no reference set and keeps the older floors. */
  vs:{
    '100':{'BB>EP':38, 'BB>MP':44, 'BB>CO':55, 'BB>BU':65, 'BB>SB':62, 'SB>EP':8, 'SB>MP':10, 'SB>CO':14, 'SB>BU':20, 'IP>EP':9, 'IP>MP':12, 'IP>CO':17},
    '50': {'BB>EP':60, 'BB>MP':68, 'BB>CO':77, 'BB>BU':85, 'BB>SB':66, 'SB>EP':18, 'SB>MP':22, 'SB>CO':27, 'SB>BU':31, 'IP>EP':15, 'IP>MP':18, 'IP>CO':27},
    '30': {'BB>EP':68, 'BB>MP':74, 'BB>CO':81, 'BB>BU':86, 'BB>SB':73, 'SB>EP':19, 'SB>MP':23, 'SB>CO':27, 'SB>BU':29, 'IP>EP':14, 'IP>MP':18, 'IP>CO':25},
    '20': {'BB>EP':70, 'BB>MP':74, 'BB>CO':78, 'BB>BU':82, 'BB>SB':73},
    '15': {'BB>EP':72, 'BB>MP':74, 'BB>CO':75, 'BB>BU':76, 'BB>SB':73, 'SB>EP':12, 'SB>MP':15, 'SB>CO':20, 'SB>BU':25, 'IP>EP':9, 'IP>MP':12, 'IP>CO':17},
    '8':  {'BB>EP':30, 'BB>MP':36, 'BB>CO':45, 'BB>BU':55, 'BB>SB':62}
  },
  cj:{  // calling a jam (chart path; tournament maths uses exact EV instead)
    '15':{'BB>EP':10, 'BB>MP':13.5, 'BB>CO':18.5, 'BB>BU':24, 'BB>SB':30},
    '8': {'BB>EP':14, 'BB>MP':19, 'BB>CO':25, 'BB>BU':36, 'BB>SB':46}
  },
  rfi:{
    '100':{UTG:15, UTG1:17, UTG2:19.5, HJ:23.5, CO:31, BU:48},
    '50': {UTG:16.5, UTG1:18.5, UTG2:22.5, HJ:27, CO:35.5, BU:52, SB:82},
    '30': {UTG:16.5, UTG1:20, UTG2:23.5, HJ:28, CO:35, BU:47, SB:80},
    '20': {UTG:15.5, UTG1:18, UTG2:21, HJ:25, CO:31.5, BU:42, SB:78},
    '15': {UTG:15, UTG1:16.5, UTG2:19.5, HJ:23, CO:29, BU:37, SB:78}
  },
  // facing a 3-bet: share of ALL hands that continue (call, 4-bet or jam); never more than the open range
  v3:{
    '50': {'EP>IP':11, 'EP>BL':9.5, 'MP>IP':13.5, 'MP>BL':15, 'CO>IP':22.5, 'CO>BL':20, 'BU>BL':27, 'SB>BB':11.5},
    '30': {'EP>IP':11.5, 'EP>BL':10.5, 'MP>IP':14, 'MP>BL':15.5, 'CO>IP':20.5, 'CO>BL':20, 'BU>BL':25, 'SB>BB':17}
  }
};
// defending order: playability first (pairs, suited, connected), weak offsuit kickers last
const ORDER_DEF = (() => {
  const v = h => {
    const a = 12 - RANKS.indexOf(h[0]), b = 12 - RANKS.indexOf(h[1]);
    if (h.length === 2) return 9 + a * 0.9;
    const gap = a - b - 1, suited = h[2] === 's';
    let x = a * 0.75 + b * 0.85 - Math.max(0, gap) * (suited ? 1.3 : 1.6);
    if (suited) x += 3.6 + (gap <= 1 ? 1.5 : 0) + (a === 12 ? 1.5 : 0);
    else x -= b < 7 ? 3 : 0;
    return x;
  };
  return ORDER_OPEN.slice().sort((p, q) => v(q) - v(p));
})();
function widenMap(map, acts, kind, d, key){
  const to = WIDEN[kind] && WIDEN[kind][d] && WIDEN[kind][d][key]; if (!to) return;
  const hg = key.split('>')[0];
  const deepish = d === '100' || d === '50' || d === '30';
  const act = kind === 'rfi' ? (key === 'SB' && acts.includes('limp') ? 'limp' : 'raise')
    : kind === 'v3' ? (acts.includes('call') ? 'call' : 'jam')
    : hg === 'SB' ? (deepish && acts.includes('call') ? 'call' : acts.includes('3b') ? '3b' : 'jam')
    : acts.includes('call') ? 'call' : acts.includes('jam') ? 'jam' : acts[0];
  if (!acts.includes(act)) acts.push(act);
  const order = act === 'limp' ? ORDER_DEF : act === 'jam' || kind === 'cj' ? ORDER_PUSH : kind === 'vs' && hg === 'BB' ? ORDER_DEF : ORDER_OPEN;
  let cur = 0; for (const h in map) cur += combos(h) * Object.values(map[h]).reduce((a, b) => a + b, 0);
  let need = to / 100 * 1326 - cur;
  for (const h of order){
    if (need <= 0.5) break;
    const e = map[h] || (map[h] = {}); const free = 1 - Object.values(e).reduce((a, b) => a + b, 0);
    if (free < 0.02) continue;
    const take = Math.min(free, need / combos(h));
    e[act] = (e[act] || 0) + take; need -= take * combos(h);
  }
}
const BOOK_CACHE = new Map();
function bookChart(kind, d, hero, vill){
  const key = chartKey(kind, hero, vill);
  const spec = BOOK[d] && BOOK[d][kind] && BOOK[d][kind][key];
  if (!spec) return null;
  const ck = `${d}|${kind}|${key}`;
  if (!BOOK_CACHE.has(ck)){
    const map = compileSpec(spec), acts = spec.map(s => s[0]);
    if (kind === 'rfi' || kind === 'vs' || kind === 'cj' || kind === 'v3') widenMap(map, acts, kind, d, key);
    BOOK_CACHE.set(ck, {map, acts, key});
  }
  return BOOK_CACHE.get(ck);
}
// fresh, mutable strategy object in the engine's {hand:{w,f,near}} format
function bookStrat(kind, d, hero, vill){
  const c = bookChart(kind, d, hero, vill); if (!c) return null;
  const top = h => { const e = c.map[h]; if (!e) return 'fold'; let best = 'fold', bv = 1 - Object.values(e).reduce((a, b) => a + b, 0); for (const k in e) if (e[k] > bv){ best = k; bv = e[k]; } return best; };
  const strat = {};
  for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++){
    const h = handAt(i, j); const e = c.map[h] || {};
    const f = {...e}; f.fold = Math.max(0, 1 - Object.values(e).reduce((a, b) => a + b, 0));
    const t = top(h);
    const nb = [[i-1,j],[i+1,j],[i,j-1],[i,j+1]].filter(([a, b]) => a >= 0 && a < 13 && b >= 0 && b < 13);
    const near = nb.some(([a, b]) => top(handAt(a, b)) !== t) || Object.keys(e).length > 1 || (Object.keys(e).length === 1 && f.fold > 0.02);
    strat[h] = {w:1, f, near};
  }
  return {strat, acts:c.acts, key:c.key};
}
// move the weakest part of a range to fold (ICM pressure, bigger sizes)
function tighten(strat, acts, frac, order){
  if (!(frac > 0.001)) return;
  let tot = 0;
  for (const h in strat){ const f = strat[h].f; if (f) for (const a of acts) tot += (f[a] || 0) * combos(h); }
  let need = tot * Math.min(frac, 0.9);
  for (let i = order.length - 1; i >= 0 && need > 0.01; i--){
    const h = order[i]; const e = strat[h]; if (!e || !e.f) continue;
    for (const a of acts){
      const v = e.f[a] || 0; if (!v) continue;
      const c = combos(h), cut = Math.min(v * c, need);
      e.f[a] = v - cut / c; e.f.fold = (e.f.fold || 0) + cut / c; need -= cut; e.near = true;
      if (need <= 0.01) break;
    }
  }
}
function rangeShare(strat, acts){
  let s = 0; for (const h in strat){ const f = strat[h].f; if (f) for (const a of acts) s += (f[a] || 0) * combos(h) * (strat[h].w ?? 1); }
  return s / 1326;
}
// compact range text for display/copy, e.g. "TT+, AJs+, KQs"
function rangeText(map, act){
  const has = h => (map[h] && map[h][act] || 0) >= 0.03;
  const fq = h => { const v = map[h][act]; return v < 0.97 ? `@${Math.round(v * 100)}` : ''; };
  const parts = [];
  // pairs
  let run = [];
  const flushPairs = () => { if (!run.length) return; const hi = run[0], lo = run[run.length - 1];
    parts.push(run.length === 1 ? hi + hi : hi === 'A' ? `${lo}${lo}+` : `${lo}${lo}-${hi}${hi}`); run = []; };
  for (const r of RANKS){ const h = r + r; if (has(h) && !fq(h)) run.push(r); else { flushPairs(); if (has(h)) parts.push(h + fq(h)); } }
  flushPairs();
  for (const suf of ['s','o']){
    for (let i = 0; i < 12; i++){
      let seg = [];
      const flush = () => { if (!seg.length) return; const hiK = seg[0], loK = seg[seg.length - 1], top = RANKS[i];
        if (seg.length === 1) parts.push(top + hiK + suf);
        else if (RANKS.indexOf(hiK) === i + 1) parts.push(`${top}${loK}${suf}+`);
        else parts.push(`${top}${loK}${suf}-${top}${hiK}${suf}`);
        seg = []; };
      for (let j = i + 1; j < 13; j++){
        const h = RANKS[i] + RANKS[j] + suf;
        if (has(h) && !fq(h)) seg.push(RANKS[j]); else { flush(); if (has(h)) parts.push(h + fq(h)); }
      }
      flush();
    }
  }
  return parts.join(', ');
}



