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
console.log('all checks passed; year 1 code', G.encode({year: 1}));
