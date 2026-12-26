// Bots playing all four years. Run: node simulate-full.js
const S = require('./simulate.js'), {G, G0, tot, wander, randOpt} = S, {D, START} = G;
const f = s => s.years.map((y, k) => `Y${k + 1} grant ${y.money.grant} left ${y.money.left} ${y.choice}: ` + D.map(d => `${d} ${y.res[d].cases}/${y.res[d].deaths}`).join(', ') + ` recorded ${D.reduce((a, d) => a + y.res[d].repDeaths, 0)}`).join('\n   ');
const set = o => { let p = START; for (const k in o) p = G.setLevel(p, k, o[k]); return p; };
const base = tot(G.rollover(), 'deaths');
for (const [n, p] of [['inherited', START], ['Bisana nets to Karo treatment', set({netsB: 1, treatK: 2})], ['Selu high', set({seluP: 3, irsB: 0})], ['treatment max', set({netsB: 0, treatK: 3, irsB: 0, commN: 2})], ['stop spraying Karo', set({irsK: 0})]]) { const s = G.carry(p); console.log(n, tot(s, 'deaths'), '\n   ' + f(s)); }
console.log('\nEVENTS from the inherited plan, deaths that year / Selu cases');
let s = G0; for (let k = 0; k < 4; k++) { const p = G.trim(s, s.plan); console.log('Y' + (k + 1), G.event(s, p).options.map(o => { const r = G.play(s, p, o.id).last; return o.id + ' ' + D.reduce((a, d) => a + r[d].deaths, 0) + '/' + r.selu.cases; }).join(', ')); s = G.play(s, p, ['full', 'wait', 'none', 'refuse'][k]); }
console.log('\nMODELLERS at the start of year 3, inherited plan');
const y3 = G.rollover(2); for (const q of ['spray', 'selu', 'money', 'missing']) console.log(JSON.stringify(G.ask(y3, q), (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v));
const v = [], N = 3000; let hit = 0; for (let i = 0; i < N; i++) { let s = G0; for (let y = 0; y < 4; y++) { const p = wander(s, s.plan, 3); s = G.play(s, p, randOpt(s, p)); } v.push(tot(s, 'deaths')); if (D.reduce((a, d) => a + s.last[d].repDeaths, 0) <= 739) hit++; }
v.sort((a, b) => a - b); console.log('\nRANDOM four-year teams: 5/50/95%', v[N * .05 | 0], v[N / 2], v[N * .95 | 0], 'inherited', base, 'beat it', (v.filter(x => x < base).length / N * 100).toFixed(0) + '%', 'halved recorded deaths', (hit / N * 100).toFixed(1) + '%');
