const BAT = ['A Sharma','R Iyer','K Patel','S Khan','M Das','V Rao','H Singh','D Nair','J Bose','P Yadav','T Ali'];
const BOWL = ['B Kumar','C Joseph','N Verma','F Ahmed','L Pillai'];
const teamOf = i => (i % 2 ? 'Kolkata Kites' : 'Mumbai Mariners');
const fresh = innings => ({innings,team:teamOf(innings),runs:0,wickets:0,legal:0,striker:0,non:1,next:2,over:1,done:false});

function apply(s, b) {
  s.runs += b.runs; if (b.legal) s.legal++;
  if (b.wicket) { s.wickets++; s.striker = s.next++; }
  else if (b.legal && b.batRuns % 2) [s.striker, s.non] = [s.non, s.striker];
  if (b.legal && s.legal % 6 === 0) { [s.striker, s.non] = [s.non, s.striker]; s.over++; }
  s.done = s.wickets >= 10 || s.legal >= 120;
  return s;
}
function nextBall(s, rand = Math.random) {
  const r = rand();
  const kind = r < .03 ? 'wide' : r < .04 ? 'noball' : r < .09 ? 'wicket' : 'run';
  const x = rand();
  const batRuns = kind !== 'run' ? 0 : x < .35 ? 0 : x < .67 ? 1 : x < .76 ? 2 : x < .77 ? 3 : x < .91 ? 4 : 6;
  const extra = kind === 'wide' || kind === 'noball' ? 1 : 0;
  return {innings:s.innings, team:s.team, over:s.over, ball:(s.legal % 6) + 1, batter:BAT[s.striker],
    bowler:BOWL[(s.over - 1) % 5], batRuns, runs:batRuns + extra, extra:extra ? kind : null,
    legal:!extra, wicket:kind === 'wicket'};
}
const score = s => ({innings:s.innings, team:s.team, runs:s.runs, wickets:s.wickets,
  overs:`${Math.floor(s.legal / 6)}.${s.legal % 6}`, runRate:s.legal ? +(s.runs * 6 / s.legal).toFixed(2) : 0});
const BUCKETS = ['0-5','6-10','11+'];
const bucketOf = n => (n <= 5 ? 0 : n <= 10 ? 1 : 2);
const points = (pick, runs) => [10, 3, 0][Math.abs(BUCKETS.indexOf(pick) - bucketOf(runs))];
// An over is open only if it has not started.
const isOpen = (s, innings, over) => Number.isInteger(over) && over >= 1 && over <= 20 && (
  (innings === s.innings && !s.done && (over > s.over || (over === s.over && s.legal % 6 === 0 && !s.started))) ||
  (innings === s.innings + 1 && over === 1));

// All answer numbers are computed here. The LLM only chooses the intent.
function answer(intent, name, balls, s) {
  const sc = score(s), tally = (key, f) => balls.reduce((m, b) => (m[b[key]] = (m[b[key]] || 0) + f(b), m), {});
  const top = m => Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  if (!balls.length) return 'No balls have been bowled in this innings yet.';
  if (intent === 'score') return `${sc.team} are ${sc.runs}/${sc.wickets} after ${sc.overs} overs.`;
  if (intent === 'run_rate') return `The run rate is ${sc.runRate}.`;
  if (intent === 'top_scorer') { const [n, v] = top(tally('batter', b => b.batRuns)); return `${n} is the top scorer with ${v} runs.`; }
  if (intent === 'top_bowler') { const [n, v] = top(tally('bowler', b => +b.wicket)); return v ? `${n} has the most wickets: ${v}.` : 'No wickets have fallen yet.'; }
  if (intent === 'fours' || intent === 'sixes') { const n = intent === 'fours' ? 4 : 6; return `${balls.filter(b => b.batRuns === n).length} ${intent} so far this innings.`; }
  if (intent === 'batter') {
    const mine = balls.filter(b => name && b.batter.toLowerCase().includes(String(name).toLowerCase()));
    if (mine.length) return `${mine[0].batter} has ${mine.reduce((a, b) => a + b.batRuns, 0)} runs from ${mine.filter(b => b.extra !== 'wide').length} balls.`;
  }
  return "I can't answer that from this innings' ball data. Ask about the score, run rate, top scorer, wickets, fours, sixes or a batter.";
}
function guessIntent(q) {
  q = q.toLowerCase();
  if (/will|predict|who.*win|yesterday|last (match|season)/.test(q)) return {intent:'unsupported'};
  const name = BAT.find(n => q.includes(n.split(' ')[1].toLowerCase()));
  if (name && /run|score|ball/.test(q)) return {intent:'batter', name};
  const map = [['top_scorer',/top.*scor|most runs/],['top_bowler',/most wickets|best bowler|top bowler/],['run_rate',/run ?rate/],['fours',/fours/],['sixes',/sixe?s/],['score',/score|how many (runs|wickets|overs)/]];
  return {intent:(map.find(([, re]) => re.test(q)) || ['unsupported'])[0]};
}
const describe = b => `${b.over}.${b.ball} ${b.bowler} to ${b.batter}: ${b.wicket ? 'OUT' : b.extra ? b.extra : b.batRuns + ' run(s)'}`;
// Reject LLM text containing any number absent from the facts.
const grounded = (text, facts) => (text.match(/\d+(\.\d+)?/g) || []).every(n => (facts.match(/\d+(\.\d+)?/g) || []).includes(n));
module.exports = {fresh, apply, nextBall, score, points, isOpen, answer, guessIntent, describe, grounded, BUCKETS};
