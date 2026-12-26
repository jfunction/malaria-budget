// Prints every distinct event wording the game can show, with the kinds of plan that lead to it. Run: node audit-options.js
const G = require('./engine.js'), seen = new Map();
for (const year of [1, 2, 3, 4]) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) for (let d = 0; d < 4; d++) {
  const s = G.newGame(); s.year = year;
  let p = G.START; for (const [id, n] of [['netsK', a], ['netsB', b], ['irsK', c], ['irsB', d]]) p = G.setLevel(p, id, n);
  const e = G.event(s, p);
  for (const o of e.options) {
    const key = `Y${year} ${e.when} | ${e.title} | ${o.name} ($${o.cost}m) | ${o.note}${o.blocked && o.blocked !== 'Not enough contingency' ? ' | BLOCKED: ' + o.blocked : ''}`;
    if (!seen.has(key)) seen.set(key, `first seen: nets Karo ${a}, Bisana ${b}; spraying Karo ${c}, Bisana ${d}`);
  }
}
for (const [k, v] of seen) console.log(k + '\n    ' + v);
