// Quick checks on the rules. Run: node test.js
const G = require('./engine.js'), assert = require('assert');
const m = G.money(G.newGame(), G.START);
assert.equal(m.left, .6); assert.equal(m.donorPaid, 7);
// every phone code survives a round trip
for (const year of [2, 3, 4]) for (let i = 0; i < 4096; i++) {
  const q = k => !!(i >> k & 1);
  const f = {year, claw: q(0), rep: q(1) + 2 * q(2) + 4 * q(3) + 8 * q(4), seluUp: q(5), karoUp: q(6), poor: q(7), cut: [q(8), q(9), q(10)], low: q(11)};
  assert.deepEqual(G.decode(G.encode(f)), f);
}
assert.deepEqual(G.decode(G.encode({year: 1})), {year: 1});
// stockouts hide cases but not deaths
const none = G.play(G.newGame(), G.START, 'none').last.karo, full = G.play(G.newGame(), G.START, 'full').last.karo;
assert(none.cases > full.cases && none.rho < full.rho && none.deaths > full.deaths);
// cutting Bisana costs trust there and nowhere else
const cut = G.clone(G.START); cut.nets.bisana = 1;
const a = G.play(G.newGame(), cut, 'full'), b = G.play(G.newGame(), G.START, 'full');
assert(a.years[0].backlash && !b.years[0].backlash && a.trust.bisana < b.trust.bisana && a.trust.karo === b.trust.karo);
// the nine items cover the inherited plan, and an old plan snaps onto the board
for (const id of G.I) assert(G.levelOf(G.START, id) >= 0, id);
const old = G.clone(G.START); old.surv.karo = 3; old.rcd.bisana = 2; old.irs.selu = 1;
for (const id of G.I) assert(G.levelOf(G.snap(old), id) >= 0, id);
for (const id of G.I) for (let n = 0; n < 4; n++) assert.equal(G.levelOf(G.setLevel(G.START, id, n), id), n);
// every extra step of nets protects more people, and the yearly explanation adds up to the recorded change
for (const [id, d] of [['netsK', 'karo'], ['netsB', 'bisana']]) for (let n = 1; n < 4; n++) assert(G.play(G.newGame(), G.setLevel(G.START, id, n), 'full').last[d].cases < G.play(G.newGame(), G.setLevel(G.START, id, n - 1), 'full').last[d].cases * .99, id + n);
let plan = G.setLevel(G.setLevel(G.START, 'netsB', 1), 'treatK', 2), g = G.play(G.newGame(), plan, 'none'); g = G.play(g, G.setLevel(plan, 'survN', 2), 'wait'); g = G.play(g, G.setLevel(plan, 'commN', 2), 'part'); g = G.play(g, plan, 'move');
assert(g.year === 5 && g.years.length === 4 && G.turning(g.years).length > 5);
for (const k of [0, 1, 2, 3]) { const e = G.explain(g.years, k); assert(Math.abs(e.steps.reduce((x, s) => x + s[1], 0) - e.total) < 4, 'explanation ' + k); }
// moving stock helps Karo, hurts Bisana, and leaves spraying alone
const mv = G.play(G.newGame(), G.START, 'raid').last; assert(mv.karo.deaths < none.deaths && mv.karo.deaths > full.deaths && mv.bisana.deaths > G.play(G.newGame(), G.START, 'none').last.bisana.deaths);
// the hints about case counts must never point the wrong way: compare them with the hidden truth over many random games
{ let n = 0, bad = {more: 0, less: 0, none: 0}, seen = {more: 0, less: 0, none: 0, both: 0}, rnd = 7; const R = m => (rnd = rnd * 16807 % 2147483647) % m;
  for (let i = 0; i < 1500; i++) { let s = G.newGame(), p = s.plan; for (let k = 0; k < 4; k++) { p = G.clone(p); for (let j = R(4); j > 0; j--) { const id = G.I[R(9)]; p = G.setLevel(p, id, Math.max(0, Math.min(3, G.levelOf(p, id) + (R(2) ? 1 : -1)))); } p = G.trim(s, p); const o = G.event(s, p).options.filter(x => !x.blocked); s = G.play(s, p, o[R(o.length)].id);
    const y = s.years[k], t = (r, q) => G.D.reduce((a, d) => a + r[d][q], 0), gap = t(y.res, 'repCases') / t(y.before, 'repCases') - t(y.res, 'cases') / t(y.before, 'cases'), c = G.counting(s.years, k), kind = c.more.length ? (c.less.length ? 'both' : 'more') : c.less.length ? 'less' : 'none';
    seen[kind]++; n++; if (kind === 'more' && gap < -.01 || kind === 'less' && gap > .01 || kind === 'none' && Math.abs(gap) > .05) bad[kind]++; } }
  console.log('case-count hints', JSON.stringify({n, seen, bad})); assert(bad.more + bad.less + bad.none < n * .02); }
// the election event must fit the plan: with Bisana already on High, only the publicity is in question
{ let s = G.newGame(); for (const c of ['full', 'wait', 'none']) s = G.play(s, G.trim(s, s.plan), c); const at = n => G.event(s, G.setLevel(s.plan, 'irsB', n)), sum = o => { const q = G.play(s, G.setLevel(s.plan, 'irsB', 3), o).last; return G.D.reduce((a, d) => a + q[d].deaths, 0); };
  assert.deepEqual(at(3).options.map(o => o.id), ['show', 'refuse']); assert(at(3).text.includes('1.8 million')); assert(at(0).text.includes('no spraying')); assert(at(1).text.includes('600,000')); assert.equal(sum('show'), sum('refuse')); }
console.log('all checks passed; year 1 code', G.encode({year: 1}));
