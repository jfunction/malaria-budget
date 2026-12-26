// Automated playthroughs for balancing the game. Run: node simulate.js
// These are bots making legal choices, not people. They test the rules, not how the game feels.
const G = require('./engine.js'), {D, I, START} = G;
let seed = 7;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const pick = a => a[Math.floor(rnd() * a.length)];
const tot = (s, k) => s.years.reduce((a, y) => a + D.reduce((b, d) => b + y.res[d][k], 0), 0);
const G0 = G.newGame(), base = tot(G.rollover(2), 'deaths');
const fits = (s, p) => G.money(s, p).left >= -1e-9;
const step = (p, id, k) => { const v = G.levelOf(p, id) + k; return v < 0 || v > 3 ? null : G.setLevel(p, id, v); };
const open = (s, p) => G.event(s, p).options.filter(o => !o.blocked).map(o => o.id);
const lastDeaths = s => D.reduce((a, d) => a + s.years.at(-1).res[d].deaths, 0);
const randOpt = (s, p) => pick(open(s, p));
const bestOpt = (s, p) => open(s, p).map(o => [lastDeaths(G.play(s, p, o)), o]).sort((a, b) => a[0] - b[0])[0][1];

// A random legal plan: n changes, each one step on one or two items, kept only if affordable.
function wander(s, p, n) {
  while (!fits(s, p)) p = step(p, pick(I), -1) || p;
  for (let i = 0, t = 0; i < n && t < 80; t++) {
    let q = step(p, pick(I), pick([-1, 1]));
    if (q && rnd() < .7) q = step(q, pick(I), pick([-1, 1])) || q;
    if (q && fits(s, q)) { p = q; i++; }
  }
  return p;
}
function goals(s) {
  const b = s.years[1], last = G.baseline().last;
  return {
    manager: b.res.selu.repCases <= last.selu.repCases * .75, // on course for zero by year 4
    finance: s.years.every(y => y.money.donorPaid / y.money.grant >= .9),
    surv: D.every(d => b.res[d].rho >= [.65, .72, .8][D.indexOf(d)]), // halfway from inherited to 80%
    liaison: s.years.every(y => !G.below(y.plan).some(Boolean))
  };
}
// Hill-climb over both years' plans to minimise score(s).
function climb(score, restarts = 6) {
  let top = null;
  const run = (a, b) => { if (!fits(G0, a)) return null; const s1 = G.play(G0, a, bestOpt(G0, a)); if (!fits(s1, b)) return null; return G.play(s1, b, bestOpt(s1, b)); };
  for (let r = 0; r < restarts; r++) {
    let a = wander(G0, START, r * 2), s1 = G.play(G0, a, bestOpt(G0, a)), b = wander(s1, a, r), s = run(a, b), v = score(s);
    for (let i = 0; i < 2500; i++) {
      let x = a, y = b;
      for (let k = 0; k < 1 + (rnd() * 3 | 0); k++) { const id = pick(I), u = pick([-1, 1]), w = rnd(); if (w < .7) x = step(x, id, u) || x; if (w > .3) y = step(y, id, u) || y; }
      const n = run(x, y); if (!n) continue; const nv = score(n); if (nv <= v) { a = x; b = y; s = n; v = nv; }
    }
    if (!top || v < top.v) top = {v, s};
  }
  return top.s;
}
const show = s => s.years.map(y => 'Y' + y.year + ' ' + I.map(id => id + ' ' + G.levelOf(y.plan, id)).join(', ') + ' -> ' + y.choice).join('\n      ');
module.exports = {G, tot, base, goals, wander, climb, bestOpt, randOpt, show, step, fits, G0, pick, lastDeaths, open};

if (require.main === module) {
  const part = process.argv[2] || 'all', pad = (x, n) => String(x).padEnd(n), pc = x => (x * 100).toFixed(0) + '%';
  const on = k => part === 'all' || part === k;
  if (on('levers')) {
    console.log('Inherited plan', base, 'deaths\nONE STEP from inherited, held two years, same event responses');
    const two = p => G.play(G.play(G0, p, 'full'), p, 'air'), ref = two(START);
    for (const id of I) for (const k of [1, -1]) {
      const q = step(START, id, k); if (!q) continue; const s = two(q), all = n => { const c = G.itemCost(id, n, 1); return c.donor + c.delivery + c.flex; };
      const c = all(G.levelOf(q, id)) - all(G.levelOf(START, id));
      console.log(pad(id + (k > 0 ? ' +' : ' -'), 16), pad('$' + c.toFixed(2) + 'm/yr', 13), 'deaths', pad(tot(s, 'deaths') - tot(ref, 'deaths'), 7), 'true cases', pad(((tot(s, 'cases') / tot(ref, 'cases') - 1) * 100).toFixed(1) + '%', 8), 'reported', ((tot(s, 'repCases') / tot(ref, 'repCases') - 1) * 100).toFixed(1) + '%');
    }
  }
  if (on('random')) {
    console.log('RANDOM TEAMS deaths 5/25/50/75/95th percentile');
    for (const [n, f, nm, N] of [[1, randOpt, '1 change, random response', 8000], [3, randOpt, '3 changes, random response', 8000], [6, randOpt, '6 changes, random response', 8000], [3, bestOpt, '3 changes, best response', 3000]]) {
      const v = [], ss = [];
      for (let i = 0; i < N; i++) { let s = G0; for (let y = 0; y < 2; y++) { const p = wander(s, s.plan, n); s = G.play(s, p, f(s, p)); } v.push(tot(s, 'deaths')); ss.push(s); }
      const o = v.slice().sort((a, b) => a - b);
      console.log(pad(nm, 28), [.05, .25, .5, .75, .95].map(q => o[o.length * q | 0]).join(' / '), '| beat inherited', pc(v.filter(x => x < base).length / N));
      if (n === 3 && f === randOpt) {
        const g = ss.map(goals), R = Object.keys(g[0]);
        console.log('  goals on track:', R.map(r => r + ' ' + pc(g.filter(x => x[r]).length / N)).join(', '), '| all four', pc(g.filter(x => R.every(r => x[r])).length / N));
        const y1 = ss.map(s => s.years[0]), up = y => D.reduce((a, d) => a + y.res[d].repCases, 0) > D.reduce((a, d) => a + y.before[d].repCases, 0);
        const mis = ss.filter(s => { const [a, b] = s.years; const rc = D.reduce((q, d) => q + b.res[d].repCases - a.res[d].repCases, 0), tc = D.reduce((q, d) => q + b.res[d].cases - a.res[d].cases, 0); return rc * tc < 0; }).length;
        console.log('  year 1 headline says cases rose:', pc(y1.filter(up).length / N), '| year 2 reported trend has the wrong direction:', pc(mis / N), '| Bisana backlash in year 1:', pc(y1.filter(y => y.backlash).length / N), '| grant cut:', pc(y1.filter(y => y.money.claw).length / N));
        // which items explain the spread: squared correlation of each level (sum of two years) with deaths
        const mean = a => a.reduce((x, y) => x + y, 0) / a.length, mv = mean(v), r2 = xs => { const m = mean(xs); let a = 0, b = 0, c = 0; xs.forEach((x, i) => { a += (x - m) * (v[i] - mv); b += (x - m) ** 2; c += (v[i] - mv) ** 2; }); return b ? a * a / b / c : 0; };
        console.log('  share of the spread in deaths linked to each item:', I.map(id => [id, r2(ss.map(s => G.levelOf(s.years[0].plan, id) + G.levelOf(s.years[1].plan, id)))]).sort((a, b) => b[1] - a[1]).map(([n, x]) => n + ' ' + pc(x)).join(', '));
      }
    }
  }
  if (on('best')) {
    const rep = (n, s) => console.log(pad(n, 34), tot(s, 'deaths'), 'deaths', JSON.stringify(goals(s)), '\n     ', show(s));
    rep('fewest deaths', climb(s => tot(s, 'deaths')));
    rep('fewest, no Bisana backlash', climb(s => tot(s, 'deaths') + 5000 * s.years.filter(y => y.backlash).length));
    rep('manager: fewest Selu reports', climb(s => s.years[1].res.selu.repCases * 10 + tot(s, 'deaths') / 100));
    rep('surveillance: best reporting', climb(s => -1e5 * Math.min(...D.map(d => s.years[1].res[d].rho)) + tot(s, 'deaths') / 100));
    rep('minister: fewest reported cases', climb(s => D.reduce((a, d) => a + s.years[1].res[d].repCases, 0)));
    rep('fewest deaths, all four goals', climb(s => tot(s, 'deaths') + 5000 * Object.values(goals(s)).filter(x => !x).length));
  }
  if (on('events')) {
    for (const [n, k] of [['inherited', {}], ['Bisana nets to Karo treatment', {'nets.bisana': 1, 'treat.karo': 2}]]) {
      const p = G.clone(START); for (const q in k) { const [l, d] = q.split('.'); p[l][d] = k[q]; }
      for (const b of [0, G.PAR.backlash]) { const was = G.PAR.backlash; G.PAR.backlash = b;
        const s1 = open(G0, p).map(o => [o, G.play(G0, p, o)]); console.log(n, 'backlash', b, s1.map(([o, s]) => o + ' ' + lastDeaths(s)).join(', '), '| two-year', tot(G.play(s1[0][1], p, open(s1[0][1], p)[0]), 'deaths'), 'Y2 options', open(s1[0][1], p).map(o => o + ' ' + lastDeaths(G.play(s1[0][1], p, o))).join(', '));
        G.PAR.backlash = was; }
    }
    const s = G.play(G0, START, 'none'), f = G.play(G0, START, 'full'); console.log('Karo year 1, hold plan vs supplies: true', s.last.karo.cases, f.last.karo.cases, 'reported', s.last.karo.repCases, f.last.karo.repCases, 'recorded deaths', s.last.karo.repDeaths, f.last.karo.repDeaths);
  }
}
