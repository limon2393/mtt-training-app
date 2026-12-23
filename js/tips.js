/* ---------- daily discipline tips ----------
   Seven a day, the same for everyone on a given date, rotating through the list. Written for this app:
   short, practical lines for staying focused and disciplined at and away from the table. */
const DAILY_TIPS = [
  ['Discipline', 'Decide your stop time before the first hand. When the clock says stop, register nothing new.'],
  ['Discipline', 'A good fold is a win you can repeat. Count the hands you got away from, not just the pots you won.'],
  ['Discipline', 'Play the schedule you planned in the morning, not the one your mood builds at midnight.'],
  ['Discipline', 'If you would not open this hand on a fresh table with no history, do not open it because you are bored.'],
  ['Discipline', 'Never chase a loss by moving up a buy-in level. The bigger game does not owe you anything.'],
  ['Discipline', 'Your edge lives in thousands of small decisions. Respect the boring spots as much as the big ones.'],
  ['Discipline', 'Late registration is a tool, not a habit. Enter when it suits your stack plan, not because the lobby looks fun.'],
  ['Discipline', 'One table fewer, played well, beats one table more, played on autopilot.'],
  ['Discipline', 'Write down one rule for today\'s session and read it again at every break.'],
  ['Discipline', 'If you catch yourself saying "just one more", that is the session ending.'],
  ['Bankroll', 'Keep at least 100 buy-ins for your regular level. Variance in tournaments is bigger than it feels.'],
  ['Bankroll', 'A deep run is variance too. Move up because your roll and results allow it, not because one score felt like proof.'],
  ['Bankroll', 'Track every buy-in and every cash, every day. What you do not measure, you cannot fix.'],
  ['Bankroll', 'Take shots with a set amount and a set number of attempts. When the shot money is gone, step back down without drama.'],
  ['Bankroll', 'Your bankroll is a working tool, not your rent. Keep life money and poker money in separate places.'],
  ['Bankroll', 'Downswings of 300 buy-ins or more happen to winning tournament players. Build your plan to survive them.'],
  ['Tilt', 'After a bad beat, take ten slow breaths before the next decision. The next hand deserves a clear head.'],
  ['Tilt', 'You chose the right line and lost. That is the job working as intended, not a reason to change your game.'],
  ['Tilt', 'Notice your tilt signs early: faster clicks, wider calls, chat messages. When you see them, sit out an orbit.'],
  ['Tilt', 'Do not review hands while you are angry. Mark them and look tomorrow with fresh eyes.'],
  ['Tilt', 'Bad players make bad calls. That is why the game is profitable. Thank them in your head, then fold the next 72o.'],
  ['Tilt', 'Winning tilt is real too. After a big pot, slow down instead of opening wider.'],
  ['Tilt', 'Mute the chat. Nothing typed there will make you a better player today.'],
  ['Focus', 'Before you act, name villain\'s range in one sentence. Then choose your line.'],
  ['Focus', 'Phone away, second screen off. Every distraction is a decision you made with half your brain.'],
  ['Focus', 'Use the time bank for hard spots, not for scrolling. A rushed river call costs more than a slow one.'],
  ['Focus', 'Watch the hands you are not in. Showdowns tell you more about the pool than any chart.'],
  ['Focus', 'Take a real break every hour: stand up, drink water, look at something far away.'],
  ['Focus', 'Start each session with a five-minute warm-up drill. Your first real decisions will be sharper.'],
  ['Focus', 'Quality over volume: stop adding tables when you start missing reads.'],
  ['Focus', 'Know the stack sizes at your table at all times. Effective stacks change every right answer.'],
  ['Study', 'Study one spot deeply rather than ten spots lightly. Depth is what sticks at the table.'],
  ['Study', 'For every hour you play, spend at least twenty minutes reviewing. Players who review improve faster.'],
  ['Study', 'Review your biggest pots and your most marginal folds. The middle hands rarely teach much.'],
  ['Study', 'When a chart surprises you, ask why before you memorise it. Understanding travels to new spots.'],
  ['Study', 'Drill your weakest skill first, while you are fresh. Comfort zones are where leaks hide.'],
  ['Study', 'Keep a short leak list. Fix one item before you add a new one.'],
  ['Study', 'Learn the default lines first, then the exploits. You cannot deviate well from a baseline you do not know.'],
  ['Study', 'Short-stack play decides most tournaments. Push and fold until it is automatic.'],
  ['Study', 'Look at ICM spots away from the table. Bubble decisions are too expensive to learn live.'],
  ['Mindset', 'Judge your session by the quality of your decisions, not the size of your cash.'],
  ['Mindset', 'You will lose most tournaments you play. Winners play on anyway, and play each one well.'],
  ['Mindset', 'The result of one hand is noise. The quality of a thousand decisions is your real score.'],
  ['Mindset', 'Every pro you admire went through long losing stretches. The difference is that they kept doing the work.'],
  ['Mindset', 'Respect every opponent until they show you why you should not.'],
  ['Mindset', 'Confidence comes from preparation. Do the study, and the hard spots stop feeling scary.'],
  ['Mindset', 'Say "good hand", mean it, and move on. Your next decision is the only one you control.'],
  ['Mindset', 'Patience is a skill. Waiting for a good spot is an action, not a lack of one.'],
  ['Mindset', 'You are building a career, not a session. Ask what the long-run version of you would do.'],
  ['Mindset', 'Run good or run bad, keep the same routine. Consistency is what turns an edge into money.'],
  ['Health', 'Sleep is part of your game. A tired brain makes the same mistakes a weak player makes.'],
  ['Health', 'Eat before the session and keep water on your desk. Hunger and thirst look a lot like tilt.'],
  ['Health', 'Move your body every day. Exercise gives you the energy to stay sharp late in a tournament.'],
  ['Health', 'Keep caffeine steady instead of spiking it late. Crashes arrive right at final tables.'],
  ['Health', 'Have a life outside poker. Friends, family and hobbies keep downswings in proportion.'],
  ['Health', 'Set a hard end time a few hours before you need to sleep. Your mind needs room to switch off.'],
  ['Routine', 'Pre-session checklist: rested, fed, roll checked, goal written, distractions off.'],
  ['Routine', 'Post-session checklist: results logged, three hands marked, one lesson written down.'],
  ['Routine', 'Plan your week like a job: study days, play days and a full day off.'],
  ['Routine', 'Pick a fixed start time for sessions. Routine makes discipline easier than willpower.'],
  ['Routine', 'Set a monthly volume goal you can actually hit, then hit it.'],
  ['Routine', 'Once a month, review your results by format and buy-in. Play more of what works.'],
  ['Exploit', 'Against players who call too much, value-bet thinner and bluff less.'],
  ['Exploit', 'Against players who fold too much, steal and 3-bet wider until they show they adjust.'],
  ['Exploit', 'Big bets from passive players are usually strong. Believe them more often than your ego wants to.'],
  ['Exploit', 'Note-taking pays. One line about a player today can win you a pot next month.'],
  ['Exploit', 'Small stakes pools rarely bluff rivers enough. Fold more marginal bluff-catchers there.'],
  ['Exploit', 'Near the bubble, most players tighten up. Steal more from medium stacks who fear busting.']
];
function todayTips(n = 7){
  const k = typeof todayKey === 'function' ? todayKey() : new Date().toISOString().slice(0, 10);
  let h = 2166136261; for (const c of 'tips:' + k) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = rngFrom(h >>> 0);
  return shuffle(DAILY_TIPS.map((t, i) => i), r).slice(0, n).map(i => DAILY_TIPS[i]);
}
function tipsPanel(){
  const t = todayTips(7);
  return `<section class="panel hm-tips"><div class="hm-sh"><div><h2 class="hm-h2">Today's mindset</h2><p class="hint">Seven reminders for staying sharp and disciplined, on and off the table. New ones every day.</p></div></div>
    <ol class="tips-list">${t.map(([cat, txt]) => `<li><span class="tip-cat">${esc(cat)}</span><span>${esc(txt)}</span></li>`).join('')}</ol></section>`;
}
