// Follow-up tests: what is advice worth, and what would make the Bisana trade-off bite?
const S = require('./simulate.js'), {G, G0, tot, wander, randOpt, pick, step, fits, lastDeaths, open} = S, {D, I, START} = G;
const med = v => v.sort((a, b) => a - b)[v.length >> 1], pc = x => (x * 100).toFixed(0) + '%';
const gauss = () => { let t = 0; for (let i = 0; i < 12; i++) t += Math.random(); return t - 6; };
const rep = s => D.reduce((a, d) => a + s.years.at(-1).res[d].repCases, 0);
// Each year the team drafts four plans (three changes each) and picks one by some rule. Response is random.
function team(rule) {
  let s = G0;
  for (let y = 0; y < 2; y++) {
    const drafts = Array.from({length: 4}, () => wander(s, s.plan, 3)).map(p => ({p, r: G.play(s, p, open(s, p).at(-1))}));
    const best = drafts.map(x => [rule(x.r), x]).sort((a, b) => a[0] - b[0])[0][1];
    s = G.play(s, best.p, randOpt(s, best.p));
  }
  return tot(s, 'deaths');
}
const rules = {'picks one at random': () => Math.random(), 'picks lowest reported cases': rep, 'modeller, 15% error': r => lastDeaths(r) * (1 + .15 * gauss()), 'modeller, 5% error': r => lastDeaths(r) * (1 + .05 * gauss()), 'perfect modeller': lastDeaths};
console.log('ADVICE: four draft plans a year, 2,500 teams each');
for (const n in rules) { const v = Array.from({length: 2500}, () => team(rules[n])); console.log(n.padEnd(30), 'median', med(v), '| beat inherited', pc(v.filter(x => x < S.base).length / v.length)); }

// Bisana swap, if the minister also takes some year 2 flexible money for a visible campaign
const p = G.clone(START); p.nets.bisana = 1; p.treat.karo = 2; const s1 = G.play(G0, p, 'full');
for (const take of [0, .4, .8]) {
  let best = null;
  const visit = (q, depth) => { const left = G.money(s1, q).left - take; if (left >= -1e-9) { const c = left >= .5 ? 'air' : left >= .4 ? 'spray' : 'wait', v = tot(G.play(s1, q, c), 'deaths'); if (!best || v < best[0]) best = [v, c]; return; } if (depth) for (const id of ['irsK', 'irsB', 'seluP', 'survN', 'commN']) { const n = step(q, id, -1); if (n) visit(n, depth - 1); } };
  visit(p, 3); console.log('swap, minister takes $' + take + 'm in year 2, smallest cuts to fit:', best[0], 'deaths,', best[1], '(inherited', S.base + ')');
}
