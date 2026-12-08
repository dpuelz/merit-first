/* Merit-first simulation engine: a line-for-line port of code/sim (model.py, run_sim.py,
   higher_thresholds.py).  Pure functions, no dependencies. */
(function (G) {
  "use strict";
  // erfc with fractional error < 1.2e-7 (Numerical Recipes erfcc) — accurate deep in the tails
  function erfc(x) {
    const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
    const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
      t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 +
      t * (-0.82215223 + t * 0.17087277)))))))));
    return x >= 0 ? r : 2 - r;
  }
  const Phi = x => 0.5 * erfc(-x / Math.SQRT2);
  const phi = x => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);

  // Survival function of a skew-normal SN(xi, omega, alpha), tabulated once on a fine z grid.
  const Z0 = -9, Z1 = 9, DZ = 0.0025, NZ = Math.round((Z1 - Z0) / DZ) + 1;
  const cache = new Map();
  function snSF(d) {
    const key = d.xi + "|" + d.omega + "|" + d.alpha;
    if (cache.has(key)) return cache.get(key);
    let f;
    if (Math.abs(d.alpha) < 1e-9) {
      f = x => 0.5 * erfc((x - d.xi) / d.omega / Math.SQRT2);
    } else {
      const sf = new Float64Array(NZ);
      let acc = 0, prev = 2 * phi(Z1) * Phi(d.alpha * Z1);
      for (let i = NZ - 2; i >= 0; i--) {
        const z = Z0 + i * DZ, p = 2 * phi(z) * Phi(d.alpha * z);
        acc += 0.5 * (p + prev) * DZ; prev = p; sf[i] = acc;
      }
      const tot = sf[0];
      f = x => {
        const u = ((x - d.xi) / d.omega - Z0) / DZ;
        if (u <= 0) return 1; if (u >= NZ - 1) return 0;
        const i = Math.floor(u), w = u - i;
        return ((1 - w) * sf[i] + w * sf[i + 1]) / tot;
      };
    }
    cache.set(key, f);
    return f;
  }

  const DEFAULTS = {
    T: 1460,               // SAT threshold
    family: "skewnormal",  // national score distributions inside the pool model: skewnormal | normal
    tail: "main",          // above 1460: main (Kane-refit) | lower (baseline SN) | upper (Grossman) | shift (no reweighting)
    mix: "enrolled",       // applicant race mix: enrolled | ca | cdf
    gamma: 170,            // pool strength: applicant mean = SAT midpoint - gamma*(1 - admit rate)
    delta: null,           // race selection offsets {Asian, Black, Hispanic}; null = calibrated
    fill: "top",           // if qualifiers < seats: top (next-highest scores) | lottery
    tilt: 0                // extra Asian upper-tail gradient above 1460, log-points per 100 SAT points
  };

  function interp(x, xs, ys) {
    if (x <= xs[0]) return ys[0]; if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    return ys[i] + (ys[i + 1] - ys[i]) * (x - xs[i]) / (xs[i + 1] - xs[i]);
  }

  // Build a school's pool under options o.  Returns {cells, n, tail(t)}
  function buildPool(M, s, o) {
    const fam = o.family, D = M.dists[fam];
    const dcal = M.delta[fam];
    const dl = Object.assign({ White: 0 }, dcal, o.delta || {});
    let mix = s.mix;
    if (o.mix === "ca" && s.mix_ca) mix = s.mix_ca;
    if (o.mix === "cdf" && s.ivyplus) mix = M.cdf_mix;
    const pw = { Men: 1 - s.women_app, Women: s.women_app };
    const cells = [];
    for (const r of M.races) {
      if (!(mix[r] > 0)) continue;
      for (const sx of ["Men", "Women"]) cells.push({ race: r, sex: sx, n: s.N * mix[r] * pw[sx],
        d: D[r][sx], sf: snSF(D[r][sx]), o: dl[r] || 0 });
    }
    const ntot = cells.reduce((a, c) => a + c.n, 0);
    const mid = (s.p25 + s.p75) / 2, target = mid - o.gamma * (1 - s.K / s.N);
    const base = cells.reduce((a, c) => a + c.n / ntot * (c.d.mean + c.o), 0);
    const shift = target - base;
    const poolTail = t => cells.map(c => c.sf(t - shift - c.o));
    let tail = poolTail;
    if (o.tail !== "shift") {
      const B = M.base;
      const natFam = o.tail === "lower" ? "skewnormal" : (fam === "normal" ? "normal" : "sn_tail");
      const nat = cells.map(c => snSF(M.dists[natFam][c.race][c.sex]));
      const p0 = poolTail(B), n0 = nat.map(f => f(B));
      tail = t => {
        if (t < B) return poolTail(t);
        let a = 1;
        if (o.tail === "upper") a = interp(t, M.grossman.T, M.grossman.adj);
        const g = Math.exp((o.tilt || 0) * (t - B) / 100);
        return cells.map((c, i) => {
          let r = nat[i](t) / n0[i];
          if (c.race === "Asian") r *= a * g;
          return p0[i] * Math.min(r, 1);
        });
      };
    }
    return { cells, shift, target, tail, school: s };
  }

  // Expected admits per cell under the merit-first rule
  function admit(P, T, fill) {
    const K = P.school.K, n = P.cells.map(c => c.n);
    const q = P.tail(T).map((p, i) => n[i] * p);
    const Q = q.reduce((a, b) => a + b, 0);
    if (Q >= K) return { adm: q.map(x => x * K / Q), Q, binds: true, Teff: T };
    if (fill === "lottery") {
      const nq = n.map((x, i) => x - q[i]), NQ = nq.reduce((a, b) => a + b, 0);
      return { adm: q.map((x, i) => x + nq[i] * (K - Q) / NQ), Q, binds: false, Teff: NaN };
    }
    const tot = t => P.tail(t).reduce((a, p, i) => a + n[i] * p, 0) - K;
    let lo = -1500, hi = T;
    for (let k = 0; k < 60 && hi - lo > 0.05; k++) { const m = (lo + hi) / 2; if (tot(m) > 0) lo = m; else hi = m; }
    const Te = (lo + hi) / 2;
    return { adm: P.tail(Te).map((p, i) => n[i] * p), Q, binds: false, Teff: Te };
  }

  const GROUPS = ["Asian", "White", "Hispanic", "Black", "Other"];
  const grp = r => (GROUPS.includes(r) ? r : "Other");

  function shares(cells, v) {
    const tot = v.reduce((a, b) => a + b, 0), out = { Women: 0 };
    GROUPS.forEach(g => (out[g] = 0));
    cells.forEach((c, i) => { out[grp(c.race)] += v[i] / tot; if (c.sex === "Women") out.Women += v[i] / tot; });
    return out;
  }

  function counts(cells, v) {
    const out = { Women: 0 }; GROUPS.forEach(g => (out[g] = 0));
    cells.forEach((c, i) => { out[grp(c.race)] += v[i]; if (c.sex === "Women") out.Women += v[i]; });
    return out;
  }

  function actual(M, s) {
    const out = { Women: s.women_adm }; GROUPS.forEach(g => (out[g] = 0));
    M.races.forEach(r => (out[grp(r)] += s.mix[r] || 0));
    return out;
  }

  // Simulate one school
  function simSchool(M, s, opt) {
    const o = Object.assign({}, DEFAULTS, opt);
    if (!(isFinite(s.p25) && isFinite(s.p75)) || s.p25 == null || s.p75 == null) return null;
    const P = buildPool(M, s, o);
    const r = admit(P, o.T, o.fill);
    const qv = P.tail(o.T).map((p, i) => P.cells[i].n * p);
    return { school: s, sim: shares(P.cells, r.adm), qual: shares(P.cells, qv),
      cnt: { app: counts(P.cells, P.cells.map(c => c.n)), qual: counts(P.cells, qv), adm: counts(P.cells, r.adm) },
      act: actual(M, s), ratio: r.Q / s.K, Q: r.Q, binds: r.binds, Teff: r.Teff, K: s.K, pool: P };
  }

  // Admit-weighted aggregate over a set of schools
  function aggregate(rows) {
    rows = rows.filter(Boolean);
    const W = rows.reduce((a, r) => a + r.K, 0), sim = {}, act = {};
    for (const k of GROUPS.concat("Women")) {
      sim[k] = rows.reduce((a, r) => a + r.K * r.sim[k], 0) / W;
      act[k] = rows.reduce((a, r) => a + r.K * r.act[k], 0) / W;
    }
    const ratios = rows.map(r => r.ratio).sort((a, b) => a - b);
    const med = ratios.length % 2 ? ratios[(ratios.length - 1) / 2] : (ratios[ratios.length / 2 - 1] + ratios[ratios.length / 2]) / 2;
    const cnt = {};
    for (const st of ["app", "qual", "adm"]) {
      cnt[st] = {};
      for (const k of GROUPS.concat("Women")) cnt[st][k] = rows.reduce((a, r) => a + r.cnt[st][k], 0);
    }
    const Q = rows.reduce((a, r) => a + r.Q, 0);
    return { sim, act, cnt, Q, K: W, ratio: Q / W, n: rows.length, binds: rows.filter(r => r.binds).length, medRatio: med };
  }

  G.MFEngine = { DEFAULTS, GROUPS, simSchool, aggregate, buildPool, admit, snSF };
})(typeof window !== "undefined" ? window : globalThis);
