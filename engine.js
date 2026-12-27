/* The Malaria Budget: rules and transmission model. No page code in here.
   Structure follows the ideas in SPPf (S/E/clinical/asymptomatic/treated/immune, seasonal forcing,
   nets and IRS multiplying the force of infection, imported cases, reactive case detection),
   cut down and written afresh. EVERY effect size and cost is a placeholder for review. */
const G = (() => {
  const D = ['karo', 'bisana', 'selu'];
  const NAME = {karo: 'Karo', bisana: 'Bisana', selu: 'Selu'};
  // inc: true clinical cases per 1,000 people a year that the baseline is calibrated to
  const DIST = {
    karo:   {pop: 2.0e6, inc: 340, amp: .75, imp: 2},
    bisana: {pop: 3.0e6, inc: 45,  amp: .65, imp: 3},
    selu:   {pop: 0.8e6, inc: 1.5, amp: .60, imp: 1.2}
  };
  // each level: [cost $m, effect]
  const LEVER = {
    nets:  {name: 'Nets', donor: true,
      // effect: share of people given new nets this year, on top of older nets still in use
      karo: [[0,0],[1,.1642],[2,.3284],[3,.4926]], bisana: [[0,0],[.9,.1429],[1.8,.2857],[2.7,.4286]], selu: [[0,0],[.2,.1429],[.4,.2857],[.6,.4286]]},
    treat: {name: 'Testing and treatment', donor: true,
      karo: [[.8,.35],[1.6,.5],[2.4,.62],[3.2,.72]], bisana: [[.45,.45],[.9,.6],[1.35,.7],[1.8,.78]], selu: [[.15,.55],[.3,.7],[.45,.8],[.6,.86]]},
    irs:   {name: 'Indoor spraying',
      karo: [[0,0],[1,.35],[2,.65],[3,.85]], bisana: [[0,0],[.8,.2],[1.6,.4],[2.4,.6]], selu: [[0,0],[.3,.4],[.6,.7],[.9,.85]]},
    rcd:   {name: 'Reactive case detection', // effect: investigations a year
      karo: [[0,0],[.3,1500],[.6,3000],[.9,4500]], bisana: [[0,0],[.3,1500],[.6,3000],[.9,4500]], selu: [[0,0],[.3,500],[.6,1000],[.9,1500]]},
    surv:  {name: 'Surveillance', // effect: share of cases reported
      karo: [[0,.35],[.2,.5],[.4,.66],[.6,.82]], bisana: [[0,.5],[.2,.65],[.4,.76],[.6,.85]], selu: [[0,.6],[.2,.75],[.4,.85],[.6,.93]]},
    comm:  {name: 'Community engagement', // effect: the level trust drifts towards
      karo: [[0,.25],[.2,.5],[.4,.72],[.6,.88]], bisana: [[0,.35],[.1,.6],[.2,.75],[.3,.88]], selu: [[0,.35],[.1,.6],[.2,.75],[.3,.88]]}
  };
  const L = Object.keys(LEVER);
  const START = {
    nets: {karo: 2, bisana: 2, selu: 2}, treat: {karo: 1, bisana: 1, selu: 1}, irs: {karo: 2, bisana: 1, selu: 0},
    rcd: {karo: 0, bisana: 0, selu: 2}, surv: {karo: 1, bisana: 1, selu: 1}, comm: {karo: 1, bisana: 1, selu: 1}
  };
  /* What teams choose between. Each of the nine items moves one or more district levels together. */
  const one = (l, d) => [0, 1, 2, 3].map(i => [[l, d, i]]), nat = l => [0, 1, 2, 3].map(i => D.map(d => [l, d, i]));
  const selu = (n, t, s, r) => [['nets', 'selu', n], ['treat', 'selu', t], ['irs', 'selu', s], ['rcd', 'selu', r]];
  const ITEMS = {
    netsK: {name: 'Nets', at: 'karo', set: one('nets', 'karo')}, netsB: {name: 'Nets', at: 'bisana', set: one('nets', 'bisana')},
    seluP: {name: 'Selu programme', at: 'selu', set: [selu(1, 0, 0, 0), selu(1, 1, 0, 1), selu(2, 1, 0, 2), selu(2, 2, 2, 3)]},
    treatK: {name: 'Testing and treatment', at: 'karo', set: one('treat', 'karo')}, treatB: {name: 'Testing and treatment', at: 'bisana', set: one('treat', 'bisana')},
    survN: {name: 'Surveillance', at: 'all', set: nat('surv')},
    irsK: {name: 'Indoor spraying', at: 'karo', set: one('irs', 'karo')}, irsB: {name: 'Indoor spraying', at: 'bisana', set: one('irs', 'bisana')},
    commN: {name: 'Community engagement', at: 'all', set: nat('comm')}
  };
  const I = Object.keys(ITEMS);
  const setLevel = (plan, id, n) => { const p = clone(plan); for (const [l, d, i] of ITEMS[id].set[n]) p[l][d] = i; return p; };
  const levelOf = (plan, id) => ITEMS[id].set.findIndex(c => c.every(([l, d, i]) => plan[l][d] === i));
  const itemCost = (id, n, year) => { let donor = 0, flex = 0; for (const [l, d, i] of ITEMS[id].set[n]) LEVER[l].donor ? donor += cost(l, d, i, year) : flex += cost(l, d, i, year); return {donor: r2(donor), delivery: r2(donor * DELIVERY), flex: r2(flex)}; };
  // Plans saved before the nine-item board may not match any level: move each item to its nearest one by cost.
  function snap(plan) {
    const c = q => q.reduce((a, [l, d, i]) => a + LEVER[l][d][i][0], 0); let p = plan;
    for (const id of I) if (levelOf(p, id) < 0) { const now = c(ITEMS[id].set[0].map(([l, d]) => [l, d, p[l][d]])), gap = ITEMS[id].set.map(q => Math.abs(c(q) - now)); p = setLevel(p, id, gap.indexOf(Math.min(...gap))); }
    return p;
  }
  const NET0 = {karo: .55, bisana: .5, selu: .5}; // people with a usable net at the start
  const TRUST0 = {karo: .5, bisana: .6, selu: .6};
  // DELIVERY: flexible money needed to transport, store and hand out each $1 of nets, tests and medicines
  const FIXED = 6.25, GRANT = 7, FLEX = 6.75, DELIVERY = .25, IRS_RISE = 1.15, YEARS = 4, DONOR_CUT = .85; // the donor cuts every grant before year 4
  const PAR = {
    latent: 1/21, clin: 1/10, asym: 1/150, treated: 1/20, wane: 1/540,
    pClinNaive: .9, pClinImm: .12, infA: .47, netEff: .6, irsEff: .6, cfrUn: .0045, cfrTr: .0004,
    netKeep: .6,
    testLink: .45, // share of case reporting that depends on testing: fewer tests, fewer cases found
    backlash: .15, // trust lost in Bisana when its nets, treatment or spraying are cut
    rcdPeople: 20, rcdCluster: 30
  };
  const clone = x => JSON.parse(JSON.stringify(x));
  const r2 = x => Math.round(x * 100) / 100;

  // One year (July to June) in one district. p gives each lever's strength by month.
  function runYear(d, x, beta, p) {
    const {pop, amp, imp} = DIST[d], q = PAR; p.rep = reporting(d, p);
    let [S, Es, Er, C, A, T, R] = x;
    const out = {cases: [], deaths: []}, impDay = imp * pop / 1000 / 365;
    for (let m = 0; m < 12; m++) {
      let mc = 0, md = 0;
      const protect = (1 - q.netEff * p.nets[m]) * (1 - q.irsEff * p.irs[m]), tau = p.treat[m];
      for (let k = 0; k < 30; k++) {
        const seas = 1 + amp * Math.cos(2 * Math.PI * (m + k / 30 - 7) / 12); // peak at the start of February
        const lam = beta * p.rain[m] * seas * protect * (C + .3 * T + q.infA * A) / pop;
        const eS = q.latent * Es, eR = q.latent * Er, up = lam * q.pClinImm * A;
        const clinical = eS * q.pClinNaive + eR * q.pClinImm + up;
        const visits = Math.min(clinical * p.rep[m], p.rcd / 360);
        const found = Math.min(A * .5, visits * Math.min(q.rcdPeople * q.rcdCluster * A / pop, 5));
        const dS = -lam * S + q.wane * R, dR = -lam * R - q.wane * R + q.asym * A + q.treated * T;
        const dC = clinical * (1 - tau) - q.clin * C;
        const imported = impDay * (p.surge ? p.surge[m] : 1), swept = p.sweep ? p.sweep[m] * A : 0;
        const dA = eS * (1 - q.pClinNaive) + eR * (1 - q.pClinImm) + q.clin * C - q.asym * A - up - found - swept + imported;
        const dT = clinical * tau + found + swept - q.treated * T;
        S += dS - imported; Es += lam * S - eS; Er += lam * R - eR; C += dC; A += dA; T += dT; R += dR;
        const tot = S + Es + Er + C + A + T + R, f = pop / tot;
        S *= f; Es *= f; Er *= f; C *= f; A *= f; T *= f; R *= f;
        mc += clinical; md += clinical * (tau * q.cfrTr + (1 - tau) * q.cfrUn);
      }
      out.cases.push(mc); out.deaths.push(md);
    }
    out.rep = p.rep; out.x = [S, Es, Er, C, A, T, R];
    return out;
  }
  const flat = v => Array(12).fill(v);
  // Reporting by month: surveillance sets the level, testing moves it up or down from what was inherited.
  const reporting = (d, p) => p.treat.map(t => Math.min(.97, p.rho * (1 - PAR.testLink + PAR.testLink * t / eff('treat', d, START.treat[d]))));
  const useNet = t => .6 + .4 * t, accept = t => .55 + .45 * t;
  const eff = (l, d, i) => LEVER[l][d][i][1];
  function params(d, plan, prev, trust) {
    const carry = prev.netCov[d] * PAR.netKeep, cov = carry + (1 - carry) * eff('nets', d, plan.nets[d]);
    return {cov, nets: flat(0).map((_, m) => (m < 3 ? prev.netCov[d] * .85 : cov) * useNet(trust)), // campaign lands in October
      irs: flat(eff('irs', d, plan.irs[d]) * accept(trust)), treat: flat(eff('treat', d, plan.treat[d])),
      rain: flat(1), rcd: eff('rcd', d, plan.rcd[d]), rho: eff('surv', d, plan.surv[d])};
  }
  const sum = a => a.reduce((x, y) => x + y, 0);
  // Fit each district's transmission so the inherited plan, held steady, gives its target incidence.
  let base = null;
  function baseline() {
    if (base) return base;
    base = {x: {}, beta: {}, last: {}};
    const st = {netCov: {}}; D.forEach(d => st.netCov[d] = NET0[d]);
    for (const d of D) {
      const p = params(d, START, st, TRUST0[d]), n = DIST[d].pop; let lo = .005, hi = 3, y;
      for (let i = 0; i < 26; i++) {
        const b = Math.sqrt(lo * hi); let x = [n * .6, 0, 0, n * .001, n * .05, 0, n * .349];
        for (let k = 0; k < 30; k++) { y = runYear(d, x, b, p); x = y.x; }
        if (sum(y.cases) / n * 1000 > DIST[d].inc) hi = b; else lo = b;
        base.beta[d] = b;
      }
      base.x[d] = y.x; base.last[d] = pack(y);
    }
    return base;
  }
  function pack(y) {
    const c = sum(y.cases), dd = sum(y.deaths), rho = sum(y.cases.map((v, m) => v * y.rep[m])) / c;
    return {cases: Math.round(c), deaths: Math.round(dd), rho, repCases: Math.round(c * rho), repDeaths: Math.round(dd * (.5 + .5 * rho)),
      monthly: y.cases.map((v, m) => Math.round(v * y.rep[m])), trueMonthly: y.cases.map(Math.round)};
  }
  function newGame() {
    const b = baseline(), netCov = {};
    D.forEach(d => netCov[d] = NET0[d]);
    return {year: 1, grant: GRANT, x: clone(b.x), trust: clone(TRUST0), netCov, plan: clone(START), years: [], last: clone(b.last)};
  }
  const cost = (l, d, i, year) => r2(LEVER[l][d][i][0] * (l === 'irs' && year > 1 ? IRS_RISE : 1));
  function money(s, plan) {
    let donor = 0, other = 0;
    for (const l of L) for (const d of D) { const c = cost(l, d, plan[l][d], s.year); LEVER[l].donor ? donor += c : other += c; }
    const over = Math.max(0, donor - s.grant), delivery = donor * DELIVERY;
    return {donor: r2(donor), donorPaid: r2(Math.min(donor, s.grant)), over: r2(over), delivery: r2(delivery), flex: r2(other + over + delivery), left: r2(FLEX - other - over - delivery)};
  }
  // Where a net delay leaves the biggest gap: Karo, unless only Bisana ordered nets.
  const gapIn = plan => !plan.nets.karo && plan.nets.bisana ? 'bisana' : 'karo';
  const people = (d, n) => { const v = DIST[d].pop * eff('irs', d, n); return v >= 1e6 ? (v / 1e6).toFixed(1) + ' million' : v.toLocaleString('en-US'); };
  function event(s, plan) {
    const left = money(s, plan).left, anyNets = plan.nets.karo + plan.nets.bisana > 0, gap = gapIn(plan);
    const E = s.year === 1 ? {
      id: 'rain', when: 'December, year 1', title: 'Heavy rains in Karo',
      text: 'Rainfall is far above normal and the clinics are filling up. This year’s spraying and net campaigns are already finished. At this rate, Karo will run out of tests and medicines in January, a month before the usual peak.',
      options: [
        {id: 'full', cost: .6, name: 'Send full emergency supplies', note: 'Every clinic in Karo stays stocked through the season.'},
        {id: 'half', cost: .3, name: 'Supply the largest clinics only', note: 'Smaller, more remote clinics will run short.'},
        {id: 'raid', cost: 0, name: 'Move stock from Bisana’s clinics', note: 'Closes about a third of Karo’s gap. Bisana’s clinics will run low during their own peak.'},
        {id: 'none', cost: 0, name: 'Hold the plan', note: 'Karo’s clinics share out what they have. Many will run out.'}]
    } : s.year === 2 ? {
      id: 'ship', when: 'October, year 2', title: anyNets ? 'The net shipment is late' : 'The old nets are wearing out',
      text: anyNets ? 'Your nets are stuck at a port two countries away. They will not reach households until March, after the peak.'
        : 'You ordered no nets for Karo or Bisana this year. District teams report that many of those already in use are torn, and the rains are close.',
      options: [
        {id: 'air', cost: .5, name: anyNets ? 'Pay for air freight' : 'Buy emergency nets for Karo', note: anyNets ? 'The nets arrive in November, before most of the season.' : 'Enough for some of the worst-affected villages.'},
        {id: 'spray', cost: .4, off: plan.irs[gap] > 2 && `${NAME[gap]}’s spray teams are already at full stretch`, name: `Spray more homes in ${NAME[gap]}`, note: `There is still time before the rains. It protects ${NAME[gap]} only.`},
        {id: 'wait', cost: 0, name: anyNets ? 'Wait, and explain the delay' : 'Do nothing more, and explain why', note: 'Costs nothing now, but communities were expecting better.'}]
    } : s.year === 3 ? {
      id: 'outbreak', when: 'January, year 3', title: 'An outbreak in Selu',
      text: 'Seasonal workers have come home across the border, and clinics near the crossing are suddenly full of malaria cases. Most people carrying the parasite don’t feel ill yet. Programme manager: has the minister been told?',
      options: [
        {id: 'full', cost: .7, name: 'Test and treat every village near the border', note: 'Finds most infections, including people who don’t feel ill.'},
        {id: 'part', cost: .3, name: 'Send extra follow-up teams', note: 'Tests around known cases. Some infections will be missed.'},
        {id: 'move', cost: 0, name: 'Borrow Karo’s health workers', note: 'A fair response in Selu. Karo’s clinics are short-staffed during their peak.'},
        {id: 'none', cost: 0, name: 'Leave it to Selu’s clinics', note: 'They treat the people who come in. The rest keep spreading it.'}]
    } : plan.irs.bisana > 2 ? {
      id: 'vote', when: 'October, year 4', title: 'The minister wants cameras in Bisana',
      text: `The election is five weeks away. Your plan already sprays the homes of ${people('bisana', plan.irs.bisana)} people in Bisana, and the teams there can’t do any more. The minister wants to stand in front of them on the evening news.`,
      options: [
        {id: 'show', cost: 0, name: 'Let the minister join the spray teams', note: 'The spraying stays the same. The minister takes the credit before the vote.'},
        {id: 'refuse', cost: 0, name: 'Keep the campaign out of the election', note: 'The spraying stays the same. The minister will not forget.'}]
    } : {
      id: 'vote', when: 'October, year 4', title: 'The minister wants more spraying in Bisana',
      text: `The election is five weeks away. ${plan.irs.bisana ? `Your plan already sprays the homes of ${people('bisana', plan.irs.bisana)} people in Bisana, but the minister wants more spray teams` : 'Your plan has no spraying in Bisana, and the minister wants spray teams'} on the streets there before people vote. You must answer today.`,
      options: [
        {id: 'pay', cost: .5, name: 'Pay for extra spray teams in Bisana', note: 'Protects about 450,000 more people there. The minister is happy.'},
        {id: 'move', cost: 0, off: !plan.irs.karo && 'There are no spray teams in Karo to move', name: 'Move spray teams from Karo to Bisana', note: 'Protects about 450,000 more people in Bisana and 400,000 fewer in Karo. The minister is happy.'},
        {id: 'refuse', cost: 0, name: 'Say no, and explain your plan', note: 'The plan stays as it is. The minister will not forget.'},
        {id: 'promise', cost: 0, name: 'Promise Bisana extra spraying after the vote', note: 'The minister gets something to announce. But the rains will have started by then, so it protects nobody this season, and Bisana will remember.'}]
    };
    E.options.forEach(o => o.blocked = o.off ? o.off : o.cost > left + 1e-9 ? 'Not enough contingency' : '');
    return E;
  }
  function play(s0, plan, choice) {
    const s = clone(s0), b = baseline(), ev = event(s, plan), m = money(s, plan), res = {};
    const opt = ev.options.find(o => o.id === choice), anyNets = plan.nets.karo + plan.nets.bisana > 0;
    for (const d of D) {
      s.trust[d] += .5 * (eff('comm', d, plan.comm[d]) - s.trust[d]);
      const p = params(d, plan, s, s.trust[d]);
      if (s.year === 1) {
        if (d === 'karo') {
          if (choice !== 'calm') p.rain = p.rain.map((v, i) => i >= 4 && i <= 9 ? 1.3 : v);
          const drop = {full: 0, raid: .11, half: .08, none: .17}[choice] || 0;
          p.treat = p.treat.map((v, i) => i >= 6 && i <= 9 ? v - drop : v);
        }
        if (d === 'bisana' && choice === 'raid') p.treat = p.treat.map((v, i) => i >= 6 && i <= 9 ? v - .2 : v);
      } else if (s.year === 2) {
        const old = s.netCov[d] * PAR.netKeep;
        if (anyNets && choice !== 'air' && choice !== 'calm') p.nets = p.nets.map((v, i) => i >= 3 && i < 8 ? Math.min(v, old * useNet(s.trust[d])) : v);
        if (!anyNets && choice === 'air' && d === 'karo') { p.cov += .1; p.nets = p.nets.map((v, i) => i >= 4 ? v + .1 * useNet(s.trust[d]) : v); }
        if (choice === 'spray' && d === gapIn(plan)) p.irs = p.irs.map((v, i) => i >= 4 ? Math.min(.9, v + (d === 'karo' ? .14 : .1)) : v);
        if (choice === 'wait') s.trust[d] = Math.max(.1, s.trust[d] - .08);
      } else if (s.year === 3) {
        if (d === 'selu' && choice !== 'calm') { p.surge = flat(1).map((v, i) => i >= 5 && i <= 7 ? 14 : 1); p.sweep = flat(0).map((v, i) => i >= 6 && i <= 9 ? {full: .03, part: .01, move: .018, none: 0}[choice] : 0); }
        if (d === 'karo' && choice === 'move') p.treat = p.treat.map((v, i) => i >= 6 && i <= 8 ? v - .07 : v);
      } else {
        const up = {pay: .15, move: .15}[choice] || 0;
        if (d === 'bisana' && up) p.irs = p.irs.map((v, i) => i >= 4 ? Math.min(.9, v + up) : v);
        if (d === 'karo' && choice === 'move') p.irs = p.irs.map((v, i) => i >= 4 ? Math.max(0, v - .2) : v);
        if (d === 'bisana' && choice === 'promise') s.trust[d] = Math.max(.1, s.trust[d] - .15);
      }
      const y = runYear(d, s.x[d], b.beta[d], p);
      s.x[d] = y.x; s.netCov[d] = p.cov; res[d] = pack(y);
    }
    const backlash = below(plan)[1] || choice === 'raid';
    if (backlash) s.trust.bisana = Math.max(.1, s.trust.bisana - PAR.backlash);
    const spent = opt ? opt.cost : 0, spentShare = m.donorPaid / s.grant, claw = spentShare < .9 ? r2(s.grant - m.donorPaid) : 0;
    s.years.push({year: s.year, plan: clone(plan), choice, choiceName: opt ? opt.name : '', eventTitle: ev.title, backlash, money: {...m, event: spent, returned: r2(m.left - spent), grant: s.grant, claw}, res, before: s.last, trust: clone(s.trust)});
    s.last = res; s.plan = clone(plan); s.grant = r2((s.grant - claw) * (s.year === 3 ? DONOR_CUT : 1)); s.year++;
    return s;
  }
  // The comparison run: keep the inherited plan, meet each event as well as its contingency allows.
  function trim(s, plan) {
    let q = clone(plan);
    while (money(s, q).left < -1e-9) {
      let top = null;
      for (const id of I) { const n = levelOf(q, id), c = itemCost(id, n, s.year), f = c.flex + (money(s, q).over ? c.donor : 0); if (n && f && (!top || f > top[0])) top = [f, id, n]; }
      if (!top) break; q = setLevel(q, top[1], top[2] - 1);
    }
    return q;
  }
  const SAFE = [['full', 'half', 'none'], ['air', 'spray', 'wait'], ['full', 'part', 'none'], ['refuse']];
  function carry(plan, years = YEARS) {
    let s = newGame();
    for (let k = 0; k < years; k++) { const p = trim(s, k ? s.plan : plan), e = event(s, p); s = play(s, p, SAFE[k].find(i => !e.options.find(o => o.id === i).blocked)); }
    return s;
  }
  const rollover = years => carry(START, years);
  // Which single decisions mattered most: replay the whole game with one decision undone from that year on.
  function replay(years, change) {
    let s = newGame(); years.forEach((y, k) => { const [p, c] = change(k, y.plan, y.choice); s = play(s, p, c); }); return s;
  }
  const deathsIn = s => s.years.reduce((a, y) => a + D.reduce((b, d) => b + y.res[d].deaths, 0), 0);
  function turning(years) {
    const you = deathsIn({years}), out = [];
    let prev = START, sim = newGame();
    years.forEach((y, k) => {
      for (const id of I) { const a = levelOf(prev, id), b = levelOf(y.plan, id); if (a !== b) out.push({year: k + 1, id, from: a, to: b, saved: deathsIn(replay(years, (j, p, c) => [j >= k && levelOf(p, id) === b ? setLevel(p, id, a) : p, c])) - you}); }
      // an event choice is judged against the best other option the team could afford
      const alts = event(sim, y.plan).options.filter(o => !o.blocked && o.id !== y.choice).map(o => ({year: k + 1, event: y.eventTitle, did: y.choiceName, instead: o.name, saved: deathsIn(replay(years, (j, p, c) => [p, j === k ? o.id : c])) - you})).sort((a, b) => a.saved - b.saved);
      if (alts.length) out.push(alts[0]);
      sim = play(sim, y.plan, y.choice); prev = y.plan;
    });
    return out.sort((a, b) => Math.abs(b.saved) - Math.abs(a.saved));
  }
  /* The modelling team. They use this game's own model with one wrong assumption: that every net is used and every home
     accepts spraying. Their ranges widen when surveillance is weak. 'truth' is kept for the ending. */
  function project(s, plan, ideal) {
    const b = baseline(), n = YEARS - s.year + 1, out = {};
    for (const d of D) {
      let x = s.x[d], tr = s.trust[d], st = {netCov: {...s.netCov}}, deaths = 0, cases = 0, last = 0;
      for (let i = 0; i < n; i++) { tr += .5 * (eff('comm', d, plan.comm[d]) - tr); const p = params(d, plan, st, ideal ? 1 : tr), y = runYear(d, x, b.beta[d], p); x = y.x; st.netCov[d] = p.cov; deaths += sum(y.deaths); last = sum(y.cases); cases += last; }
      out[d] = {deaths, cases, last};
    }
    out.deaths = D.reduce((a, d) => a + out[d].deaths, 0); return out;
  }
  function ask(s, q) {
    const p = s.plan, tot = k => D.reduce((a, d) => a + s.last[d][k], 0), share = tot('repCases') / tot('cases'), w = .1 + .55 * (1 - share);
    const real = project(s, p, false), idea = project(s, p, true), band = v => [v * (1 - w), v * (1 + w)].sort((a, b) => a - b);
    const change = alt => { const t = project(s, alt, false), m = project(s, alt, true); return {truth: t.deaths - real.deaths, est: (m.deaths / idea.deaths - 1) * real.deaths}; };
    const a = {q, year: s.year, years: YEARS - s.year + 1, w};
    if (q === 'spray') { const on = levelOf(p, 'irsK') > 0, c = change(setLevel(p, 'irsK', on ? 0 : 2)); return {...a, on, ...c, range: band(c.est)}; }
    if (q === 'selu') { const f = alt => { const t = project(s, alt, false).selu.last, m = project(s, alt, true).selu.last; return {truth: t, est: m, range: band(m)}; }; return {...a, keep: f(p), high: f(setLevel(p, 'seluP', 3))}; }
    if (q === 'missing') return {...a, rows: D.map(d => ({d, reported: s.last[d].repCases, truth: s.last[d].cases, range: [Math.max(s.last[d].repCases, s.last[d].cases * (1 - w * .6)), s.last[d].cases * (1 + w * .6)]}))};
    const all = (id, k) => { const c = itemCost(id, k, s.year); return c.donor + c.delivery + c.flex; };
    return {...a, rows: I.filter(id => id !== 'survN' && levelOf(p, id) < 3).map(id => { const k = levelOf(p, id), c = change(setLevel(p, id, k + 1)), m = (all(id, k + 1) - all(id, k)) * a.years; return {id, to: k + 1, est: Math.max(0, -c.est / m), truth: -c.truth / m, range: band(Math.max(0, -c.est / m))}; }).sort((x, y) => y.est - x.est)};
  }
  /* Looking back: splits the change in recorded deaths into causes by replaying the year with one thing changed at a time.
     'calm' is a year with no event; in year 1, 'full' keeps the rains but removes the shortage. */
  function explain(years, k) {
    let s = newGame(); for (let i = 0; i < k; i++) s = play(s, years[i].plan, years[i].choice);
    const y = years[k], prev = s.plan, run = (p, c) => play(s, p, c).last, now = run(y.plan, y.choice), was = s.last;
    const f = r => .5 + .5 * r.rho, all = (r, key) => D.reduce((a, d) => a + r[d][key], 0), dd = (a, b) => D.reduce((q, d) => q + f(was[d]) * (b[d].deaths - a[d].deaths), 0);
    const calm = run(prev, 'calm'), season = k ? calm : run(prev, 'full'), mine = run(y.plan, k ? 'calm' : 'full');
    const steps = [k ? [k > 1 ? 'Knock-on effects from earlier years' : 'Knock-on effects from year 1', dd(was, calm)] : ['The heavy rains', dd(was, season)], ['Your plan', dd(season, mine)],
      [['The shortage', 'The net problem', 'The Selu outbreak', 'The minister’s request'][k] + ', and your response', dd(mine, now)], ['How completely deaths were recorded', D.reduce((a, d) => a + now[d].deaths * (f(now[d]) - f(was[d])), 0)]];
    const items = I.filter(id => levelOf(y.plan, id) !== levelOf(prev, id)).map(id => { const r = run(setLevel(y.plan, id, levelOf(prev, id)), y.choice);
      return {id, from: levelOf(prev, id), to: levelOf(y.plan, id), deaths: all(now, 'deaths') - all(r, 'deaths'), rep: all(now, 'repCases') / all(r, 'repCases') - 1, selu: now.selu.cases / r.selu.cases - 1}; }).sort((a, b) => a.deaths - b.deaths);
    return {steps, items, total: all(now, 'repDeaths') - all(was, 'repDeaths'), rep: all(now, 'repCases') / all(was, 'repCases') - 1, real: all(now, 'cases') / all(was, 'cases') - 1};
  }
  // (Selu is left out: it is too small to move the national count.) Things the team can see that change how many cases get found. Nothing here uses the true numbers.
  const SHORT = [['half', 'raid', 'none'], [], ['move'], []]; // event choices that leave clinics short
  function counting(years, k) {
    const y = years[k], prev = k ? years[k - 1].plan : START, more = [], less = [];
    for (const id of ['treatK', 'treatB', 'survN']) { const d = levelOf(y.plan, id) - levelOf(prev, id); if (d) (d > 0 ? more : less).push(id); }
    if (SHORT[k].includes(y.choice)) less.push('short'); else if (k && SHORT[k - 1].includes(years[k - 1].choice)) more.push('restocked');
    return {more, less};
  }
  const below = plan => D.map(d => ['nets', 'treat', 'irs'].some(l => plan[l][d] < START[l][d]));
  // Cost per death averted over two years for one step up from the inherited plan, no events.
  function valueTable() {
    const b = baseline(), run = plan => { const s = newGame(); let t = 0;
      for (const d of D) { let x = s.x[d], st = {netCov: {...s.netCov}}; for (let i = 0; i < 2; i++) { const p = params(d, plan, st, TRUST0[d]), y = runYear(d, x, b.beta[d], p); x = y.x; st.netCov[d] = p.cov; t += sum(y.deaths); } } return t; };
    const ref = run(START);
    return ['treatK', 'netsK', 'irsK', 'treatB', 'irsB', 'netsB', 'seluP'].map(id => {
      const n = levelOf(START, id), sumC = k => { const q = itemCost(id, k, 1); return q.donor + q.delivery + q.flex; }, p = setLevel(START, id, n + 1), c = (sumC(n + 1) - sumC(n)) * 2, a = ref - run(p);
      return {name: ITEMS[id].name + (NAME[ITEMS[id].at] && id !== 'seluP' ? ', ' + NAME[ITEMS[id].at] : ''), cost: r2(c / 2), averted: a, per: a > 10 ? c * 1e6 / a : Infinity};
    }).sort((p, q) => p.per - q.per);
  }
  /* Phone codes: four letters carrying the few facts private briefs depend on, so no server is needed. */
  const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const chk = v => (v * 37 + (v >> 3) * 11 + 173) & 63;
  function facts(s) {
    if (s.year === 1) return {year: 1};
    const y = s.years.at(-1);
    return {year: s.year, claw: y.money.claw > 0, rep: Math.max(0, Math.min(15, Math.round(y.res.karo.rho * 20) - 4)), seluUp: y.res.selu.repCases > y.before.selu.repCases,
      karoUp: y.res.karo.repCases > y.before.karo.repCases, poor: s.year === 4 ? y.choice === 'none' : !['full', 'air'].includes(y.choice), cut: below(y.plan).map((c, i) => c || (i === 1 && y.backlash)), low: y.trust.karo < .45};
  }
  // 20 bits: year (2), facts (12), check (6)
  const MASK = 0b10110011100011110101;
  function encode(f) {
    let v = f.year - 1; if (f.year > 1) [f.claw, f.rep & 1, f.rep & 2, f.rep & 4, f.rep & 8, f.seluUp, f.karoUp, f.poor, ...f.cut, f.low].forEach((b, i) => { if (b) v |= 1 << (i + 2); });
    const w = ((v << 6) | chk(v)) ^ MASK; let o = '';
    for (let i = 0; i < 4; i++) o += AB[(w >> (15 - 5 * i)) & 31];
    return o;
  }
  function decode(c) {
    c = c.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 4) return null;
    let w = 0; for (const h of c) { const i = AB.indexOf(h); if (i < 0) return null; w = w << 5 | i; }
    w ^= MASK; const v = w >> 6; if ((w & 63) !== chk(v)) return null;
    const b = i => !!(v >> i & 1), year = (v & 3) + 1; if (year === 1) return v ? null : {year};
    return {year, claw: b(2), rep: b(3) + 2 * b(4) + 4 * b(5) + 8 * b(6), seluUp: b(7), karoUp: b(8), poor: b(9), cut: [b(10), b(11), b(12)], low: b(13)};
  }
  return {D, L, I, ITEMS, setLevel, levelOf, itemCost, snap, NAME, DIST, LEVER, START, FIXED, GRANT, FLEX, DELIVERY, PAR, clone, r2, baseline, newGame, cost, money, event, YEARS, trim, carry, turning, ask, useNet, accept, play, explain, counting, rollover, below, valueTable, facts, encode, decode};
})();
if (typeof module !== 'undefined') module.exports = G;
