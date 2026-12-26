// Can the strategic plan's targets be met? Hill-climbs over all four years. Run: node simulate-targets.js deaths|recorded|selu|bisana
const S = require('./simulate.js'), {G, G0, tot, wander, step, fits, bestOpt, pick, show} = S, {D, I, START} = G;
const what = process.argv[2] || 'deaths', rec = s => D.reduce((a, d) => a + s.last[d].repDeaths, 0);
const score = {deaths: s => tot(s, 'deaths'), recorded: rec, selu: s => s.last.selu.cases, bisana: s => tot(s, 'deaths') + 2000 * s.years.filter(y => y.backlash).length}[what];
const run = plans => { let s = G0; for (const p of plans) { if (!fits(s, p)) return null; s = G.play(s, p, bestOpt(s, p)); } return s; };
const end = Date.now() + 40000; let top = null, r = 0;
while (Date.now() < end) {
  let s = G0, plans = []; for (let y = 0; y < 4; y++) { const p = wander(s, s.plan, r % 5); plans.push(p); s = G.play(s, p, bestOpt(s, p)); }
  let v = score(s), stale = 0;
  while (stale < 700 && Date.now() < end) {
    let q = plans.slice(); for (let k = 0; k < 1 + Math.floor(Math.random() * 4); k++) { const id = pick(I), u = Math.random() < .5 ? 1 : -1, from = Math.floor(Math.random() * 4), one = Math.random() < .5; q = q.map((p, y) => (one ? y === from : y >= from) ? step(p, id, u) || p : p); }
    const n = run(q); if (n && score(n) <= v) { stale = score(n) < v ? 0 : stale + 1; v = score(n); plans = q; s = n; } else stale++;
  }
  if (!top || v < top.v) top = {v, s}; r++;
}
console.log(what, 'best', Math.round(top.v), '| total deaths', tot(top.s, 'deaths'), '| recorded by year', top.s.years.map(y => D.reduce((a, d) => a + y.res[d].repDeaths, 0)).join(' '), '| Selu', top.s.years.map(y => y.res.selu.cases).join(' '), '| restarts', r, '\n     ', show(top.s));
