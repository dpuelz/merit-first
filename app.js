/* Merit First — interactive figures. Vanilla JS + SVG, no dependencies. */
(function () {
  "use strict";
  const M = window.MF, E = window.MFEngine;
  const G = ["Asian", "White", "Hispanic", "Black", "Other"];
  const G5 = ["Asian", "White", "Hispanic", "Black", "Women"];
  const TS = []; for (let t = 1300; t <= 1590; t += 10) TS.push(t);
  const VALID = M.schools.filter(s => s.p25 != null && s.p75 != null);
  const IVY = VALID.filter(s => s.ivyplus);
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";

  // ---------- state ----------
  const MAIN = () => ({ mix: "enrolled", tail: "main", family: "skewnormal", gamma: 170, fill: "top", tilt: 0,
    delta: calDelta("skewnormal") });
  function calDelta(f) { const d = M.delta[f]; return { Asian: d.Asian, Black: d.Black, Hispanic: d.Hispanic }; }
  const S = { T: 1460, scope: "ivy", opt: MAIN(), sweepView: "area", tailView: "race", dgroup: "Asian", dset: "ivy", sgroup: "Asian" };

  // ---------- helpers ----------
  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) { if (k === "style") Object.assign(e.style, attrs[k]); else if (k === "text") e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (parent) parent.appendChild(e); return e;
  }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  const col = g => `var(--${g})`;
  const pct = (x, d) => { const v = 100 * x; if (d != null) return v.toFixed(d) + "%"; return (v < 9.95 ? v.toFixed(1) : v.toFixed(0)) + "%"; };
  const pts = x => (x >= 0 ? "+" : "−") + Math.abs(100 * x).toFixed(Math.abs(x) < 0.0995 ? 1 : 0);
  const fmtN = n => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : n >= 1e3 ? (n / 1e3).toFixed(1) + "k" : Math.round(n).toString();
  const scale = (d0, d1, r0, r1) => x => r0 + (x - d0) / (d1 - d0) * (r1 - r0);
  function act(T) { return T >= 1570 ? 36 : T >= 1530 ? 35 : T >= 1490 ? 34 : T >= 1450 ? 33 : T >= 1420 ? 32 : T >= 1390 ? 31 : T >= 1360 ? 30 : T >= 1330 ? 29 : 28; }
  function largestRemainder(shares, total) {
    const raw = shares.map(s => s * total), fl = raw.map(Math.floor);
    let left = total - fl.reduce((a, b) => a + b, 0);
    raw.map((r, i) => [r - fl[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { fl[i]++; left--; } });
    return fl;
  }
  function spread(items, minGap, lo, hi) {   // label collision avoidance on y
    items.sort((a, b) => a.y - b.y);
    for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < minGap) items[i].y = items[i - 1].y + minGap;
    if (items.length && items[items.length - 1].y > hi) {
      items[items.length - 1].y = hi;
      for (let i = items.length - 2; i >= 0; i--) if (items[i + 1].y - items[i].y < minGap) items[i].y = items[i + 1].y - minGap;
    }
    if (items.length && items[0].y < lo) { const d = lo - items[0].y; items.forEach(it => (it.y += d)); }
    return items;
  }

  // tooltip
  const tip = $("tip");
  function showTip(ev, html) {
    tip.innerHTML = html; tip.style.opacity = 1;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 16, y = ev.clientY + 16;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 16;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 16;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const hideTip = () => (tip.style.opacity = 0);
  const trow = (g, label, val) => `<div class="tr"><span>${g ? `<i style="background:${col(g)}"></i>` : ""}${label}</span><span>${val}</span></div>`;
  function svgX(svg, ev) { const p = svg.createSVGPoint(); p.x = ev.clientX; p.y = ev.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }

  // ---------- model runs ----------
  function scopeSchools() { if (S.scope === "ivy") return IVY; if (S.scope === "top") return VALID; return VALID.filter(s => String(s.unitid) === S.scope); }
  function scopeLabel(short) {
    if (S.scope === "ivy") return short ? "Ivy-Plus" : "Ivy-Plus (12 schools)";
    if (S.scope === "top") return short ? "Top 100" : `Top 100 (${VALID.length} schools with SAT data)`;
    return scopeSchools()[0].short;
  }
  const optAt = (T, o) => Object.assign({}, o || S.opt, { T });
  const runSet = (set, T, o) => set.map(s => E.simSchool(M, s, optAt(T, o)));
  let sweep = null;
  function computeSweep() {
    const set = scopeSchools();
    sweep = TS.map(T => { const rows = runSet(set, T); return Object.assign(E.aggregate(rows), { T, rows }); });
  }
  const atT = () => sweep[TS.indexOf(S.T)];

  // ---------- 0. tiles ----------
  function renderTiles() {
    const a = atT(), box = $("tiles"); box.innerHTML = "";
    for (const g of G5) {
      const d = a.sim[g] - a.act[g];
      box.insertAdjacentHTML("beforeend", `<div class="tile"><div class="lab"><i style="background:${col(g)}"></i>${g}</div>
        <div class="big">${pct(a.sim[g])}</div><div class="was">actual ${pct(a.act[g])} <span class="delta">${pts(d)} pts</span></div></div>`);
    }
    $("tilesnote").textContent = `${scopeLabel()} · merit-first at SAT ${S.T} (ACT ${act(S.T)}) vs actual entering class · ` +
      (a.n > 1 ? `lottery binds at ${a.binds} of ${a.n} schools · median ${a.medRatio.toFixed(1)} qualifiers per seat`
        : (a.binds ? `lottery binds: ${a.ratio.toFixed(1)} qualifiers per seat` : `qualifiers fill ${Math.round(100 * a.ratio)}% of seats; the rest go to the next-highest scorers`));
  }

  // ---------- 1. waffles ----------
  const waff = {};
  function initWaffle(id) {
    const svg = $(id); svg.setAttribute("viewBox", "0 0 460 172"); clear(svg);
    const dots = [];
    for (let i = 0; i < 100; i++) {
      const c = i % 20, r = Math.floor(i / 20);
      dots.push(el("circle", { cx: 11 + c * 22.4, cy: 11 + r * 22.4, r: 9, style: { transition: "fill .45s ease" } }, svg));
    }
    const wbg = el("rect", { x: 1, y: 132, width: 448, height: 12, rx: 4, style: { fill: "var(--line)" } }, svg);
    const wbar = el("rect", { x: 1, y: 132, width: 0, height: 12, rx: 4, style: { fill: col("Women"), transition: "width .45s ease" } }, svg);
    const wlab = el("text", { x: 1, y: 166, class: "ink" }, svg);
    waff[id] = { dots, wbar, wlab, wbg };
  }
  function drawWaffle(id, sh) {
    const w = waff[id], n = largestRemainder(G.map(g => sh[g]), 100);
    let k = 0; G.forEach((g, gi) => { for (let j = 0; j < n[gi]; j++) w.dots[k++].style.fill = col(g); });
    w.wbar.setAttribute("width", Math.max(0, 448 * sh.Women));
    w.wlab.textContent = `Women ${pct(sh.Women)} · Men ${pct(1 - sh.Women)}`;
  }
  function renderWaffles() {
    const a = atT();
    drawWaffle("wA", a.act); drawWaffle("wB", a.sim);
    $("wBsub").textContent = `SAT ≥ ${S.T}, lottery`;
    $("wlegend").innerHTML = G.map(g => `<span><i style="background:${col(g)}"></i>${g} <b style="font-weight:600;color:var(--ink)">${pct(a.act[g])} → ${pct(a.sim[g])}</b></span>`).join("");
  }

  // ---------- 2. threshold sweep ----------
  function renderSweep() {
    const svg = $("sweep"); clear(svg);
    const table = $("sweeptable");
    $("slegend").innerHTML = G.map(g => `<span><i style="background:${col(g)}"></i>${g}</span>`).join("");
    if (S.sweepView === "table") {
      svg.style.display = "none"; table.hidden = false;
      let h = `<table class="data"><thead><tr><th>SAT ≥</th><th>ACT</th>${G.concat("Women").map(g => `<th>${g}</th>`).join("")}<th>Qual./seat</th><th>Binds</th></tr></thead><tbody>`;
      const a0 = sweep[0];
      h += `<tr><td>Actual</td><td></td>${G.concat("Women").map(g => `<td>${pct(a0.act[g])}</td>`).join("")}<td></td><td></td></tr>`;
      for (const a of sweep) h += `<tr${a.T === S.T ? ' style="font-weight:600"' : ""}><td>${a.T}</td><td>${act(a.T)}</td>${G.concat("Women").map(g => `<td>${pct(a.sim[g])}</td>`).join("")}<td>${(a.n > 1 ? a.medRatio : a.ratio).toFixed(1)}</td><td>${a.binds}/${a.n}</td></tr>`;
      table.innerHTML = h + "</tbody></table>"; return;
    }
    svg.style.display = ""; table.hidden = true;
    const W = 960, H = 400, x0 = 110, x1 = 790, y0 = 16, y1 = 356;
    const X = scale(1300, 1590, x0, x1);
    const a0 = sweep[0];
    let ymax = 1;
    if (S.sweepView === "lines") ymax = Math.min(1, Math.ceil(10 * Math.max(...sweep.flatMap(a => G.map(g => Math.max(a.sim[g], a.act[g])))) + 0.5) / 10);
    const Y = scale(0, ymax, y1, y0);
    const gr = el("g", { class: "grid" }, svg);
    const ystep = ymax > 0.6 ? 0.25 : 0.1;
    for (let v = 0; v <= ymax + 1e-9; v += ystep) {
      el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v) }, gr);
      el("text", { x: x0 - 8, y: Y(v) + 4, "text-anchor": "end", text: Math.round(100 * v) + "%" }, svg);
    }
    for (let t = 1300; t <= 1590; t += 50) el("text", { x: X(t), y: y1 + 22, "text-anchor": "middle", text: t }, svg);
    for (const t of [1460, 1500]) el("text", { x: X(t), y: y1 + 38, "text-anchor": "middle", class: "muted", style: { fontSize: "11px" }, text: t === 1460 ? "UATX bar" : "UATX top scholarship" }, svg);
    el("line", { x1: X(1460), x2: X(1460), y1: y1, y2: y1 + 6, style: { stroke: "var(--ink3)" } }, svg);
    el("line", { x1: X(1500), x2: X(1500), y1: y1, y2: y1 + 6, style: { stroke: "var(--ink3)" } }, svg);
    // actual column
    el("text", { x: 44, y: y1 + 22, "text-anchor": "middle", text: "Actual" }, svg);
    const labels = [];
    if (S.sweepView === "area") {
      let acc = 0;
      G.forEach(g => {
        const h = a0.act[g];
        el("rect", { x: 26, y: Y(acc + h), width: 36, height: Math.max(0, Y(acc) - Y(acc + h)), style: { fill: col(g), stroke: "var(--surface)", strokeWidth: 2 } }, svg);
        acc += h;
      });
      const cum = sweep.map(() => 0);
      G.forEach(g => {
        const top = sweep.map((a, i) => cum[i] + a.sim[g]);
        let d = "M" + sweep.map((a, i) => `${X(a.T)},${Y(top[i])}`).join("L");
        d += "L" + sweep.slice().reverse().map((a, j) => `${X(a.T)},${Y(cum[sweep.length - 1 - j])}`).join("L") + "Z";
        el("path", { d, style: { fill: col(g), stroke: "var(--surface)", strokeWidth: 2, strokeLinejoin: "round" } }, svg);
        const last = sweep.length - 1;
        labels.push({ g, y: Y((cum[last] + top[last]) / 2), v: sweep[last].sim[g], yt: Y((cum[last] + top[last]) / 2) });
        sweep.forEach((a, i) => (cum[i] = top[i]));
      });
    } else {
      G.forEach(g => {
        el("circle", { cx: 44, cy: Y(a0.act[g]), r: 5, style: { fill: "var(--surface)", stroke: col(g), strokeWidth: 2 } }, svg);
        el("path", { d: "M" + sweep.map(a => `${X(a.T)},${Y(a.sim[g])}`).join("L"), style: { fill: "none", stroke: col(g), strokeWidth: 2, strokeLinejoin: "round" } }, svg);
        const last = sweep[sweep.length - 1];
        labels.push({ g, y: Y(last.sim[g]), v: last.sim[g], yt: Y(last.sim[g]) });
      });
    }
    spread(labels, 17, y0 + 6, y1 - 4).forEach(l => {
      el("path", { d: `M${x1 + 4},${l.yt}L${x1 + 14},${l.y}`, style: { stroke: "var(--ink3)", fill: "none" } }, svg);
      el("rect", { x: x1 + 18, y: l.y - 5, width: 10, height: 10, rx: 3, style: { fill: col(l.g) } }, svg);
      el("text", { x: x1 + 34, y: l.y + 4, class: "ink", text: `${l.g} ${pct(l.v)}` }, svg);
    });
    el("text", { x: x1 + 18, y: y0 - 2, class: "muted", style: { fontSize: "11px" }, text: "at 1590" }, svg);
    // current threshold marker
    const mx = X(S.T);
    el("line", { x1: mx, x2: mx, y1: y0 - 4, y2: y1, style: { stroke: "var(--ink)", strokeWidth: 2 } }, svg);
    const tag = el("g", {}, svg);
    el("rect", { x: mx - 26, y: y0 - 16, width: 52, height: 20, rx: 6, style: { fill: "var(--ink)" } }, tag);
    el("text", { x: mx, y: y0 - 2, "text-anchor": "middle", style: { fill: "var(--bg)", fontWeight: 600, fontFamily: "var(--mono)" }, text: S.T }, tag);
    // hover + drag
    const guide = el("line", { y1: y0, y2: y1, style: { stroke: "var(--ink)", strokeWidth: 1, strokeDasharray: "3 3", opacity: 0 } }, svg);
    const hit = el("rect", { x: x0 - 6, y: y0, width: x1 - x0 + 12, height: y1 - y0, class: "hit" }, svg);
    const nearest = ev => { const p = svgX(svg, ev); return Math.max(1300, Math.min(1590, Math.round((1300 + (p.x - x0) / (x1 - x0) * 290) / 10) * 10)); };
    hit.addEventListener("pointermove", ev => {
      const t = nearest(ev), a = sweep[TS.indexOf(t)];
      guide.setAttribute("x1", X(t)); guide.setAttribute("x2", X(t)); guide.style.opacity = 1;
      showTip(ev, `<b>SAT ≥ ${t}</b> <span style="color:var(--ink3)">ACT ${act(t)}</span>` + G.slice().reverse().map(g => trow(g, g, `${pct(a.sim[g])} <span style="color:var(--ink3)">(${pct(a0.act[g])})</span>`)).join("") +
        trow("Women", "Women", pct(a.sim.Women)) + `<div style="color:var(--ink3);font-size:12px;margin-top:4px">(actual) · click or drag to set</div>`);
      if (ev.buttons === 1 && t !== S.T) setT(t);
    });
    hit.addEventListener("pointerdown", ev => { hit.setPointerCapture(ev.pointerId); setT(nearest(ev)); });
    hit.addEventListener("pointerleave", () => { guide.style.opacity = 0; hideTip(); });
  }

  function smallChart(id, key, opts) {
    const svg = $(id); clear(svg);
    const x0 = 40, x1 = 308, y0 = 12, y1 = 172;
    const X = scale(1300, 1590, x0, x1);
    const vals = sweep.map(a => key(a));
    let lo = opts.lo != null ? opts.lo : Math.min(...vals, opts.ref != null ? opts.ref : Infinity);
    let hi = opts.hi != null ? opts.hi : Math.max(...vals, opts.ref != null ? opts.ref : -Infinity);
    if (opts.log) { lo = Math.max(0.05, Math.min(lo, 0.8)); hi = Math.max(hi, 1.5); }
    else { const pad = (hi - lo) * 0.15 || 0.02; lo = opts.lo != null ? lo : lo - pad; hi = opts.hi != null ? hi : hi + pad; }
    const f = opts.log ? Math.log : (v => v);
    const Yr = scale(f(lo), f(hi), y1, y0), Y = v => Yr(f(v));
    const gr = el("g", { class: "grid" }, svg);
    const ticks = opts.ticks(lo, hi);
    ticks.forEach(v => { el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v) }, gr); el("text", { x: x0 - 6, y: Y(v) + 4, "text-anchor": "end", text: opts.fmt(v) }, svg); });
    [1300, 1400, 1500, 1590].forEach(t => el("text", { x: X(t), y: y1 + 20, "text-anchor": "middle", text: t }, svg));
    if (opts.ref != null) {
      el("line", { x1: x0, x2: x1, y1: Y(opts.ref), y2: Y(opts.ref), style: { stroke: opts.refColor || "var(--ink2)", strokeWidth: opts.refW || 1.5, strokeDasharray: opts.refDash || "5 4" } }, svg);
      if (opts.refLabel) el("text", { x: x1, y: Y(opts.ref) - 6, "text-anchor": "end", class: "muted", style: { fontSize: "11px" }, text: opts.refLabel }, svg);
    }
    const path = opts.step
      ? "M" + sweep.map((a, i) => `${X(a.T)},${Y(vals[i])}` + (i < sweep.length - 1 ? `L${X(sweep[i + 1].T)},${Y(vals[i])}` : "")).join("L")
      : "M" + sweep.map((a, i) => `${X(a.T)},${Y(vals[i])}`).join("L");
    el("path", { d: path, style: { fill: "none", stroke: opts.color, strokeWidth: 2, strokeLinejoin: "round" } }, svg);
    const i = TS.indexOf(S.T), cx = X(S.T), cy = Y(vals[i]);
    el("line", { x1: cx, x2: cx, y1: y0, y2: y1, style: { stroke: "var(--ink3)", strokeWidth: 1 } }, svg);
    el("circle", { cx, cy, r: 5, style: { fill: opts.color, stroke: "var(--surface)", strokeWidth: 2 } }, svg);
    el("text", { x: cx + (cx > 230 ? -9 : 9), y: cy - 9, "text-anchor": cx > 230 ? "end" : "start", class: "ink halo", style: { fontWeight: 600 }, text: opts.fmt(vals[i], true) }, svg);
    const hit = el("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, class: "hit" }, svg);
    hit.addEventListener("pointermove", ev => {
      const p = svgX(svg, ev), t = Math.max(1300, Math.min(1590, Math.round((1300 + (p.x - x0) / (x1 - x0) * 290) / 10) * 10));
      showTip(ev, `<b>SAT ≥ ${t}</b>` + trow(null, opts.name, opts.fmt(vals[TS.indexOf(t)], true)));
    });
    hit.addEventListener("pointerleave", hideTip);
    hit.addEventListener("click", ev => { const p = svgX(svg, ev); setT(Math.max(1300, Math.min(1590, Math.round((1300 + (p.x - x0) / (x1 - x0) * 290) / 10) * 10))); });
  }
  function renderSmall() {
    const a0 = sweep[0], single = a0.n === 1;
    smallChart("women", a => a.sim.Women, { color: col("Women"), ref: a0.act.Women, refLabel: "actual " + pct(a0.act.Women), name: "Women",
      fmt: (v, b) => b ? pct(v) : Math.round(100 * v) + "%", ticks: (lo, hi) => { const o = []; for (let v = Math.ceil(lo * 50) / 50; v <= hi; v += 0.02) o.push(v); return o.length > 6 ? o.filter((_, i) => i % 2 === 0) : o; } });
    $("ratiosub").textContent = single ? "Below 1 the lottery stops binding" : "Median school; below 1 the lottery stops binding";
    smallChart("ratio", a => single ? a.ratio : a.medRatio, { color: "var(--ink)", log: true, ref: 1, refDash: "0", refW: 1.5, refColor: "var(--ink3)", refLabel: "1 qualifier per seat", name: "Qualifiers per seat",
      fmt: (v, b) => b ? v.toFixed(1) + "×" : (v >= 1 ? v.toFixed(0) : v.toFixed(1)) + "×", ticks: (lo, hi) => [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].filter(v => v >= lo * 0.999 && v <= hi * 1.001) });
    $("bindsub").textContent = single ? "1 = qualifiers outnumber seats" : `Of the ${a0.n} schools in view`;
    smallChart("binds", a => a.binds, { color: "var(--ink)", lo: 0, hi: a0.n, step: true, name: "Lottery binds at",
      fmt: (v, b) => b ? `${Math.round(v)} of ${a0.n}` : String(Math.round(v)), ticks: (lo, hi) => hi <= 1 ? [0, 1] : [0, Math.round(hi / 2), hi] });
  }

  // ---------- 3. funnel ----------
  function renderFunnel() {
    const a = atT(), svg = $("fun"); clear(svg);
    $("flegend").innerHTML = G.map(g => `<span><i style="background:${col(g)}"></i>${g}</span>`).join("");
    const norm = c => { const t = G.reduce((s, g) => s + c[g], 0); const o = {}; G.forEach(g => (o[g] = c[g] / t)); return o; };
    const appT = G.reduce((s, g) => s + a.cnt.app[g], 0), qT = G.reduce((s, g) => s + a.cnt.qual[g], 0);
    const rr = a.rows.filter(Boolean), wsh = st => { const o = {}; G.forEach(g => (o[g] = rr.reduce((t, r) => t + r.K / a.K * norm(r.cnt[st])[g], 0))); return o; };
    const rows = [
      ["Applicants", wsh("app"), `${fmtN(appT)} domestic applicants`],
      [`Score ≥ ${S.T}`, wsh("qual"), `${fmtN(qT)} qualifiers · ${(qT / a.K).toFixed(1)} per seat`],
      ["Merit-first admits", a.sim, `${fmtN(a.K)} seats` + (a.binds === a.n ? " · by lottery" : a.binds ? ` · lottery at ${a.binds}/${a.n}` : " · filled by score")],
      ["Actual class", a.act, "fall 2024 entering class"]];
    const x0 = 150, x1 = 720, bh = 44, gap = 26;
    const X = scale(0, 1, x0, x1);
    rows.forEach(([lab, sh, note], r) => {
      const y = 8 + r * (bh + gap);
      el("text", { x: 0, y: y + bh / 2 + 5, class: "ink", style: { fontWeight: 600, fontSize: "13px" }, text: lab }, svg);
      const cp = el("clipPath", { id: "fc" + r }, svg); el("rect", { x: x0, y, width: x1 - x0, height: bh, rx: 6 }, cp);
      const g = el("g", { "clip-path": `url(#fc${r})` }, svg);
      let acc = 0;
      G.forEach(gname => {
        const w = X(acc + sh[gname]) - X(acc);
        const rect = el("rect", { x: X(acc), y, width: Math.max(0, w), height: bh, style: { fill: col(gname), stroke: "var(--surface)", strokeWidth: 2 } }, g);
        rect.addEventListener("pointermove", ev => showTip(ev, `<b>${lab}</b>` + trow(gname, gname, pct(sh[gname]))));
        rect.addEventListener("pointerleave", hideTip);
        if (w > 40) el("text", { x: X(acc) + w / 2, y: y + bh / 2 + 4, "text-anchor": "middle", style: { fill: "#191919", fontWeight: 600, pointerEvents: "none" }, text: pct(sh[gname]) }, svg);
        acc += sh[gname];
      });
      el("text", { x: x1 + 14, y: y + bh / 2 + 4, text: note }, svg);
      if (r === 0 || r === 1) el("path", { d: `M${x0 + 6},${y + bh + 5}l0,${gap - 10}`, style: { stroke: "var(--ink3)", strokeWidth: 1.5, markerEnd: "" } }, svg);
    });
    el("text", { x: x0 + 14, y: 8 + bh + gap / 2 + 4, class: "muted", style: { fontSize: "11px" }, text: "the bar" }, svg);
    el("text", { x: x0 + 14, y: 8 + 2 * bh + gap * 1.5 + 4, class: "muted", style: { fontSize: "11px" }, text: a.binds === a.n ? "the lottery (class mirrors qualifiers)" : a.binds ? `lottery at ${a.binds} of ${a.n} schools; the rest fill seats by score` : "seats filled by score rank (bar does not bind)" }, svg);

    // clear-the-bar rates
    const c = $("clear"); clear(c);
    const rate = g => a.cnt.qual[g] / a.cnt.app[g];
    const allRate = qT / appT;
    $("clearsub").textContent = `Share of each group's applicants (modelled pool, ${scopeLabel(true)}) scoring ${S.T} or more. Overall: ${pct(allRate)}.`;
    const mx = Math.max(...G.map(rate), allRate) * 1.12;
    const Xr = scale(0, mx, x0, x1);
    G.forEach((g, i) => {
      const y = 6 + i * 27, v = rate(g);
      el("text", { x: 0, y: y + 12, class: "ink", style: { fontSize: "13px" }, text: g }, c);
      el("rect", { x: x0, y, width: Math.max(2, Xr(v) - x0), height: 16, rx: 4, style: { fill: col(g) } }, c);
      el("text", { x: Xr(v) + 8, y: y + 12, class: "ink halo", style: { fontWeight: 600 }, text: `${pct(v)}` }, c);
      el("text", { x: x1 + 14, y: y + 12, class: "muted", text: `${Math.round(1000 * v)} per 1,000 applicants` }, c);
    });
    el("line", { x1: Xr(allRate), x2: Xr(allRate), y1: 0, y2: 138, style: { stroke: "var(--ink2)", strokeDasharray: "4 3", strokeWidth: 1.5 } }, c);
    el("text", { x: Xr(allRate) + 4, y: 146, class: "muted", style: { fontSize: "11px" }, text: "all applicants" }, c);
  }

  // ---------- 4. tails ----------
  function renderTail() {
    const svg = $("tail"); clear(svg);
    const fam = S.opt.tail === "lower" ? "skewnormal" : S.opt.family === "normal" ? "normal" : "sn_tail";
    const D = M.dists[fam];
    let series;
    if (S.tailView === "race") {
      series = ["Asian", "White", "Hispanic", "Black"].map(r => ({ g: r, name: r, f: t => 0.5 * (E.snSF(D[r].Men)(t) + E.snSF(D[r].Women)(t)) }));
      series.push({ g: "Other", name: "Two or more", f: t => 0.5 * (E.snSF(D.TwoPlus.Men)(t) + E.snSF(D.TwoPlus.Women)(t)) });
    } else {
      const races = M.races.filter(r => D[r]);
      const nt = races.reduce((a, r) => a + D[r].Men.n, 0);
      series = ["Men", "Women"].map(sx => ({ g: sx === "Women" ? "Women" : "Other", name: sx, color: sx === "Women" ? col("Women") : "var(--ink2)",
        f: t => races.reduce((a, r) => a + D[r][sx].n * E.snSF(D[r][sx])(t), 0) / nt }));
    }
    $("tlegend").innerHTML = series.map(s => `<span><i style="background:${s.color || col(s.g)}"></i>${s.name}</span>`).join("");
    const x0 = 70, x1 = 800, y0 = 16, y1 = 340, lo = 1e-4, hi = 1;
    const X = scale(1100, 1600, x0, x1), Yl = scale(Math.log(lo), Math.log(hi), y1, y0), Y = v => Yl(Math.log(Math.max(lo, v)));
    const gr = el("g", { class: "grid" }, svg);
    [1e-4, 1e-3, 1e-2, 1e-1, 1].forEach(v => { el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v) }, gr); el("text", { x: x0 - 8, y: Y(v) + 4, "text-anchor": "end", text: (v >= 0.01 ? (100 * v).toFixed(0) : (100 * v).toFixed(v >= 1e-3 ? 1 : 2)) + "%" }, svg); });
    for (let t = 1100; t <= 1600; t += 100) el("text", { x: X(t), y: y1 + 22, "text-anchor": "middle", text: t }, svg);
    el("text", { x: x0, y: y1 + 38, class: "muted", style: { fontSize: "11px" }, text: "SAT score →   share of group scoring at or above (log scale) ↑" }, svg);
    const xs = []; for (let t = 1100; t <= 1600; t += 5) xs.push(t);
    const labels = [];
    series.forEach(s => {
      el("path", { d: "M" + xs.map(t => `${X(t)},${Y(s.f(t))}`).join("L"), style: { fill: "none", stroke: s.color || col(s.g), strokeWidth: 2, strokeLinejoin: "round" } }, svg);
      labels.push({ s, y: Y(s.f(S.T)), yt: Y(s.f(S.T)), v: s.f(S.T) });
    });
    const mx = X(S.T);
    el("line", { x1: mx, x2: mx, y1: y0, y2: y1, style: { stroke: "var(--ink)", strokeWidth: 2 } }, svg);
    el("text", { x: mx + 6, y: y0 + 10, class: "ink", style: { fontWeight: 600, fontFamily: "var(--mono)" }, text: `${S.T}` }, svg);
    series.forEach(s => el("circle", { cx: mx, cy: Y(s.f(S.T)), r: 4.5, style: { fill: s.color || col(s.g), stroke: "var(--surface)", strokeWidth: 2 } }, svg));
    spread(labels, 17, y0, y1).forEach(l => {
      el("path", { d: `M${x1 + 4},${Y(l.s.f(1600))}L${x1 + 14},${l.y}`, style: { stroke: "var(--ink3)", fill: "none" } }, svg);
      el("text", { x: x1 + 18, y: l.y + 4, class: "ink", text: `${l.s.name} ${l.v < 0.001 ? (100 * l.v).toFixed(2) : pct(l.v)}` }, svg);
    });
    el("text", { x: x1 + 18, y: y0 - 2, class: "muted", style: { fontSize: "11px" }, text: `share at ${S.T}+` }, svg);
    // ratio annotation (HTML, below the chart)
    const note = $("tailnote");
    if (S.tailView === "race") {
      const f = (t, a, b) => series[a].f(t) / series[b].f(t);
      note.innerHTML = `At <b>${S.T}</b>, Asian test-takers are <b>${f(S.T, 0, 1).toFixed(1)}×</b> as likely as White test-takers to clear the bar and <b>${f(S.T, 0, 3).toFixed(0)}×</b> as likely as Black test-takers. ` +
        `<span style="color:var(--ink2)">At 1200 the same ratios are ${f(1200, 0, 1).toFixed(1)}× and ${f(1200, 0, 3).toFixed(0)}×.</span>`;
    } else {
      note.innerHTML = `At <b>${S.T}</b>, men are <b>${(series[0].f(S.T) / series[1].f(S.T)).toFixed(2)}×</b> as likely as women to clear the bar. <span style="color:var(--ink2)">Average scores differ by about 18 points, but men's scores are more spread out, so more men land in the upper tail.</span>`;
    }
    const guide = el("line", { y1: y0, y2: y1, style: { stroke: "var(--ink)", strokeDasharray: "3 3", opacity: 0 } }, svg);
    const hit = el("rect", { x: x0, y: y0, width: x1 - x0, height: y1 - y0, class: "hit" }, svg);
    hit.addEventListener("pointermove", ev => {
      const p = svgX(svg, ev), t = Math.round((1100 + (p.x - x0) / (x1 - x0) * 500) / 10) * 10;
      guide.setAttribute("x1", X(t)); guide.setAttribute("x2", X(t)); guide.style.opacity = 1;
      showTip(ev, `<b>SAT ≥ ${t}</b>` + series.map(s => trow(s.g, s.name, (100 * s.f(t)).toFixed(s.f(t) < 0.01 ? 2 : 1) + "%")).join(""));
    });
    hit.addEventListener("pointerleave", () => { guide.style.opacity = 0; hideTip(); });
    hit.addEventListener("click", ev => { const p = svgX(svg, ev), t = Math.round((1100 + (p.x - x0) / (x1 - x0) * 500) / 10) * 10; if (t >= 1300) setT(Math.min(1590, t)); });
  }

  // ---------- 5. dumbbell ----------
  function renderDumb() {
    const svg = $("dumb"); clear(svg);
    const g = S.dgroup, set = S.dset === "ivy" ? IVY : VALID.filter(s => s.rank <= 40);
    $("dlegdot").style.background = col(g);
    const rows = runSet(set, S.T).filter(Boolean).sort((a, b) => b.sim[g] - a.sim[g]);
    const rh = 30, top = 34, H = top + rows.length * rh + 10;
    svg.setAttribute("viewBox", `0 0 960 ${H}`);
    const x0 = 190, x1 = 800;
    const mx = Math.min(1, Math.ceil(10 * Math.max(...rows.map(r => Math.max(r.sim[g], r.act[g])))) / 10 + 0.0001);
    const X = scale(0, mx, x0, x1);
    const gr = el("g", { class: "grid" }, svg);
    const step = mx > 0.5 ? 0.1 : mx > 0.2 ? 0.05 : 0.02;
    for (let v = 0; v <= mx + 1e-9; v += step) { el("line", { x1: X(v), x2: X(v), y1: top - 6, y2: H - 6 }, gr); el("text", { x: X(v), y: top - 14, "text-anchor": "middle", text: Math.round(100 * v) + "%" }, svg); }
    el("text", { x: 900, y: top - 14, "text-anchor": "middle", text: "Qualifiers / seat" }, svg);
    rows.forEach((r, i) => {
      const y = top + i * rh + rh / 2, sel = String(r.school.unitid) === S.scope;
      const grp = el("g", { style: { cursor: "pointer" } }, svg);
      el("rect", { x: 0, y: y - rh / 2, width: 960, height: rh, rx: 6, style: { fill: sel ? "var(--soft)" : "transparent" } }, grp);
      el("text", { x: 4, y: y + 4, class: "ink", style: { fontWeight: sel ? 700 : 400, fontSize: "13px" }, text: r.school.short }, grp);
      const xa = X(r.act[g]), xs = X(r.sim[g]);
      el("line", { x1: xa, x2: xs, y1: y, y2: y, style: { stroke: "var(--ink3)", strokeWidth: 2 } }, grp);
      el("circle", { cx: xa, cy: y, r: 6, style: { fill: "var(--surface)", stroke: "var(--ink)", strokeWidth: 2 } }, grp);
      el("circle", { cx: xs, cy: y, r: 6.5, style: { fill: col(g), stroke: "var(--surface)", strokeWidth: 2 } }, grp);
      const right = xs >= xa;
      el("text", { x: xs + (right ? 12 : -12), y: y + 4, "text-anchor": right ? "start" : "end", class: "ink halo", style: { fontWeight: 600, fontSize: "12px" }, text: pct(r.sim[g]) }, grp);
      el("text", { x: 900, y: y + 4, "text-anchor": "middle", class: r.binds ? "ink" : "muted", style: { fontFamily: "var(--mono)", fontSize: "12px" }, text: r.ratio.toFixed(1) + "×" }, grp);
      grp.addEventListener("pointermove", ev => showTip(ev, `<b>${r.school.name}</b>` + G5.map(k => trow(k, k, `${pct(r.act[k])} → ${pct(r.sim[k])}`)).join("") +
        `<div style="color:var(--ink3);font-size:12px;margin-top:4px">${r.ratio.toFixed(1)} qualifiers per seat · ${r.binds ? "lottery binds" : "filled by score"}<br>click to focus the page on this school</div>`));
      grp.addEventListener("pointerleave", hideTip);
      grp.addEventListener("click", () => { setScope(sel ? "ivy" : String(r.school.unitid)); });
    });
    stats5(rows, g);
  }

  // ---------- 6. spec curve ----------
  const SPECS = [];
  for (const mix of ["enrolled", "ca", "cdf"]) for (const dm of ["cal", "none"]) for (const family of ["skewnormal", "normal"]) for (const tail of ["main", "lower", "upper"])
    SPECS.push({ mix, dm, family, tail });
  const MROWS = [["mix", "enrolled", "Applicant mix: entering class"], ["mix", "ca", "Common App tier"], ["mix", "cdf", "Chetty et al."],
    ["dm", "cal", "Offsets: calibrated"], ["dm", "none", "none (national gaps)"], ["family", "skewnormal", "Shape: skew-normal"], ["family", "normal", "normal"],
    ["tail", "main", "Tail: Kane refit"], ["tail", "lower", "thinner Asian"], ["tail", "upper", "Grossman gradient"]];
  function currentSpecKey() {
    const o = S.opt, cal = calDelta(o.family);
    const dm = ["Asian", "Black", "Hispanic"].every(k => Math.abs(o.delta[k] - cal[k]) < 0.5) ? "cal" : ["Asian", "Black", "Hispanic"].every(k => Math.abs(o.delta[k]) < 0.5) ? "none" : null;
    if (!dm || o.tail === "shift") return null;
    return [o.mix, dm, o.family, o.tail].join("|");
  }
  function renderSpec() {
    const svg = $("spec"); clear(svg);
    const g = S.sgroup, set = scopeSchools();
    const res = SPECS.map(sp => {
      const o = Object.assign({}, S.opt, { mix: sp.mix, family: sp.family, tail: sp.tail, delta: sp.dm === "cal" ? calDelta(sp.family) : { Asian: 0, Black: 0, Hispanic: 0 } });
      return Object.assign({ v: E.aggregate(runSet(set, S.T, o)).sim[g], key: [sp.mix, sp.dm, sp.family, sp.tail].join("|") }, sp);
    }).sort((a, b) => a.v - b.v);
    const actual = atT().act[g], mine = atT().sim[g];
    const vs = res.map(r => r.v).concat(actual, mine);
    let lo = Math.min(...vs), hi = Math.max(...vs); const pad = (hi - lo) * 0.12 || 0.01; lo = Math.max(0, lo - pad); hi = hi + pad;
    const x0 = 200, x1 = 940, y0 = 14, y1 = 240, my0 = 270, mrh = 15.5;
    const cw = (x1 - x0) / res.length, X = i => x0 + cw * (i + 0.5), Y = scale(lo, hi, y1, y0);
    const gr = el("g", { class: "grid" }, svg);
    const st = (hi - lo) > 0.2 ? 0.05 : (hi - lo) > 0.08 ? 0.02 : 0.01;
    for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) { el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v) }, gr); el("text", { x: x0 - 8, y: Y(v) + 4, "text-anchor": "end", text: (100 * v).toFixed(st < 0.02 ? 0 : 0) + "%" }, svg); }
    el("line", { x1: x0, x2: x1, y1: Y(actual), y2: Y(actual), style: { stroke: "var(--ink2)", strokeDasharray: "5 4", strokeWidth: 1.5 } }, svg);
    el("text", { x: x1, y: Y(actual) + (Y(actual) < y0 + 20 ? 15 : -6), "text-anchor": "end", class: "muted", style: { fontSize: "11px" }, text: `actual ${pct(actual)}` }, svg);
    el("text", { x: 0, y: y0 + 10, class: "ink", style: { fontWeight: 600, fontSize: "13px" }, text: `${g} share` }, svg);
    el("text", { x: 0, y: y0 + 28, class: "muted", style: { fontSize: "12px" }, text: `${scopeLabel(true)}, SAT ≥ ${S.T}` }, svg);
    const ck = currentSpecKey();
    res.forEach((r, i) => {
      const cx = X(i), cy = Y(r.v), isCur = r.key === ck, isMain = r.key === "enrolled|cal|skewnormal|main";
      if (isCur) el("circle", { cx, cy, r: 10, style: { fill: "none", stroke: "var(--ink)", strokeWidth: 2 } }, svg);
      el("circle", { cx, cy, r: 5, style: { fill: col(g), stroke: "var(--surface)", strokeWidth: 2 } }, svg);
      if (isMain) el("text", { x: cx, y: cy - 14, "text-anchor": "middle", class: "ink halo", style: { fontSize: "11px", fontWeight: 600 }, text: "main" }, svg);
      MROWS.forEach(([k, v], j) => {
        const on = r[k] === v;
        el("circle", { cx, cy: my0 + j * mrh, r: on ? 3.6 : 1.6, style: { fill: on ? "var(--ink)" : "var(--line)" } }, svg);
      });
      const hit = el("rect", { x: cx - cw / 2, y: y0, width: cw, height: my0 + MROWS.length * mrh - y0, class: "hit" }, svg);
      hit.addEventListener("pointermove", ev => showTip(ev, `<b>${g}: ${pct(r.v)}</b>` +
        `<div style="color:var(--ink2);font-size:12px">${MROWS.filter(([k, v]) => r[k] === v).map(m => m[2].replace(/^.*?: /, "")).join(" · ")}</div><div style="color:var(--ink3);font-size:12px;margin-top:4px">click to apply</div>`));
      hit.addEventListener("pointerleave", hideTip);
      hit.addEventListener("click", () => { S.opt.mix = r.mix; S.opt.family = r.family; S.opt.tail = r.tail; S.opt.delta = r.dm === "cal" ? calDelta(r.family) : { Asian: 0, Black: 0, Hispanic: 0 }; syncControls(); update(true); });
    });
    MROWS.forEach(([, , lab], j) => el("text", { x: x0 - 10, y: my0 + j * mrh + 4, "text-anchor": "end", style: { fontSize: "11.5px" }, text: lab }, svg));
    [3, 5, 7].forEach(j => el("line", { x1: 40, x2: x1, y1: my0 + (j - 0.5) * mrh, y2: my0 + (j - 0.5) * mrh, style: { stroke: "var(--grid)" } }, svg));
    const vals = res.map(r => r.v);
    $("specsub").textContent = `${g} share across 36 specifications: ${pct(Math.min(...vals))} to ${pct(Math.max(...vals))} (actual ${pct(actual)}). ` +
      (vals.every(v => v > actual) ? "Every specification is above the actual class." : vals.every(v => v < actual) ? "Every specification is below the actual class." : "");
    stats6(res, g, actual);
  }

  // ---------- 6b. validation (static, from the paper) ----------
  const VAL = {
    vY: { groups: ["White", "Asian", "Hispanic", "Black"], obs: [18.7, 34.7, 6.6, 2.4], main: [18.9, 34.5, 6.2, 3.4], alts: { "National gaps": [14.9, 40.7, 4.5, 3.4], "Floor model": [16.1, 32.5, 12.1, 10.9] }, max: 45 },
    vH: { groups: ["White", "Asian", "Hispanic", "Black"], obs: [35.5, 51.7, 2.7, 0.9], main: [37.4, 57.4, 3.7, 1.5], alts: { "National gaps": [26.3, 69.8, 2.4, 1.4], "Floor model": [32.0, 54.2, 8.1, 5.7] }, max: 75 }
  };
  function renderVal(id) {
    const v = VAL[id], svg = $(id); clear(svg);
    const x0 = 72, x1 = 420, X = scale(0, v.max, x0, x1);
    const gr = el("g", { class: "grid" }, svg);
    for (let t = 0; t <= v.max; t += v.max > 50 ? 25 : 10) { el("line", { x1: X(t), x2: X(t), y1: 4, y2: 160 }, gr); el("text", { x: X(t), y: 178, "text-anchor": "middle", text: t + "%" }, svg); }
    v.groups.forEach((g, i) => {
      const y = 22 + i * 38;
      el("text", { x: 0, y: y + 4, class: "ink", style: { fontSize: "13px" }, text: g }, svg);
      Object.entries(v.alts).forEach(([, a]) => el("circle", { cx: X(a[i]), cy: y, r: 3.5, style: { fill: "var(--ink3)" } }, svg));
      el("circle", { cx: X(v.obs[i]), cy: y, r: 7, style: { fill: "none", stroke: "var(--ink)", strokeWidth: 2 } }, svg);
      el("circle", { cx: X(v.main[i]), cy: y, r: 4.5, style: { fill: "var(--ink)", stroke: "var(--surface)", strokeWidth: 1.5 } }, svg);
      const hit = el("rect", { x: 0, y: y - 16, width: x1, height: 32, class: "hit" }, svg);
      hit.addEventListener("pointermove", ev => showTip(ev, `<b>${g}</b>` + trow(null, "Observed", v.obs[i].toFixed(1) + "%") + trow(null, "Calibrated model", v.main[i].toFixed(1) + "%") +
        Object.entries(v.alts).map(([k, a]) => trow(null, k, a[i].toFixed(1) + "%")).join("")));
      hit.addEventListener("pointerleave", hideTip);
    });
  }

  // ---------- live statistics ----------
  const card = o => `<div class="stat${o.wide ? " wide" : ""}"><div class="k">${o.k}</div>${o.v != null ? `<div class="v">${o.v}</div>` : ""}${o.body || ""}` +
    (o.f ? `<div class="f">${o.f}</div>` : "") + `<p><b>Why it matters.</b> ${o.why}</p><p class="as"><b>Assumes</b> ${o.as}</p></div>`;
  const aref = n => `<a href="#a${n}">08.${String(n).padStart(2, "0")}</a>`;
  const mini = (rows, hd) => `<div class="mini">${hd ? `<div class="hd"><span>${hd[0]}</span><span>${hd[1]}</span></div>` : ""}` +
    rows.map(([g, l, v]) => `<div><span>${g ? `<i style="background:${col(g)}"></i>` : ""}${l}</span><span>${v}</span></div>`).join("") + "</div>";
  const sgn = (x, d) => (x >= 0 ? "+" : "−") + Math.abs(x).toFixed(d);
  const tvd = (a, b) => 0.5 * G.reduce((s, g) => s + Math.abs(a[g] - b[g]), 0);
  const normG = c => { const t = G.reduce((s, g) => s + c[g], 0); const o = {}; G.forEach(g => (o[g] = c[g] / t)); return o; };
  const ratioAt = a => (a.n > 1 ? a.medRatio : a.ratio);

  function stats1() {
    const a = atT(), W = a.K, rows = a.rows.filter(Boolean);
    const sd = g => Math.sqrt(rows.reduce((s, r) => {
      if (!r.binds || r.Q <= 1) return s;
      const p = r.sim[g], v = p * (1 - p) / r.K * Math.max(0, (r.Q - r.K) / (r.Q - 1));
      return s + (r.K / W) ** 2 * v;
    }, 0));
    const gs = sh => 1 - G.reduce((s, g) => s + sh[g] ** 2, 0);
    const d = tvd(a.sim, a.act), anyBind = rows.some(r => r.binds);
    $("st1").innerHTML = card({ k: "Seats that change hands", v: `${Math.round(100 * d)} <small>of every 100</small>`,
      f: "TVD = ½ Σ<sub>g</sub> | s<sub>g</sub><sup>merit</sup> − s<sub>g</sub><sup>actual</sup> |",
      why: "Total variation distance: the fewest students you would have to swap between groups to turn one class into the other. One number for how far apart the two classes are, whichever groups gain or lose.",
      as: `${aref(2)} applicants have the entering class's race mix. Under that assumption today's process takes no group out of proportion to its applicants, so the whole distance is the effect of the bar.` }) +
      card({ k: "Lottery noise in one draw (1 SD)", body: anyBind ? mini(G.map(g => [g, g, `±${(100 * sd(g)).toFixed(2)} pts`])) : `<div class="v">0 <small>no lottery at this threshold</small></div>`,
        f: "SD(s<sub>g</sub>) = √[ p(1−p)/K · (Q−K)/(Q−1) ], per school, admit-weighted",
        why: "The class shown is an <em>expected</em> class. One actual lottery is a hypergeometric draw, and it lands within about this distance of the expectation, far less than the change itself. The shift comes from the rule, not from luck in the draw.",
        as: `${aref(1)} a uniform lottery among qualifiers, run independently at each school.` }) +
      card({ k: "Diversity index", v: `${gs(a.act).toFixed(2)} → ${gs(a.sim).toFixed(2)}`,
        f: "D = 1 − Σ<sub>g</sub> s<sub>g</sub><sup>2</sup> &nbsp;(Gini–Simpson)",
        why: "The chance that two randomly chosen admits belong to different groups. A class can be reshuffled a lot while D barely moves, so D separates how mixed a class is from which groups are in it.",
        as: `${aref(7)} five categories. Mixing inside “Other” is invisible to D.` });
  }

  function stats2() {
    const i = TS.indexOf(S.T), lo = Math.max(0, i - 1), hi = Math.min(TS.length - 1, i + 1);
    const slope = g => (sweep[hi].sim[g] - sweep[lo].sim[g]) / (TS[hi] - TS[lo]) * 10;
    const j0 = i < TS.length - 1 ? i : i - 1, A = sweep[j0], B = sweep[j0 + 1];
    const half = g => { const r = A.cnt.qual[g] / B.cnt.qual[g]; return r > 1 ? 10 * Math.LN2 / Math.log(r) : Infinity; };
    const single = sweep[0].n === 1;
    const firstBelow = sweep.find(a => ratioAt(a) < 1);
    let allBind = null; for (const a of sweep) { if (a.binds === a.n) allBind = a.T; else break; }
    const a = atT();
    $("st2").innerHTML = card({ k: "Change per +10 SAT points", body: mini(G5.map(g => [g, g, `${sgn(100 * slope(g), 2)} pts`]), ["at SAT " + S.T, "∂s / ∂T × 10"]),
      f: "∂s<sub>g</sub>/∂T, central difference on the sweep",
      why: "How hard the dial bites at the current setting. Where these numbers are large, a small disagreement about the right threshold becomes a large disagreement about the class.",
      as: `${aref(6)} above 1460, each group's qualifier pool thins at its national upper-tail rate.` }) +
      card({ k: "Points to halve each qualifier pool", body: mini(G.map(g => [g, g, isFinite(half(g)) ? `${Math.round(half(g))} pts` : "—"]), [`near SAT ${A.T}`, "half-distance"]),
        f: "d ln(s<sub>A</sub>/s<sub>B</sub>) / dT = λ<sub>B</sub>(T) − λ<sub>A</sub>(T), &nbsp;λ = −d ln <span class='ov'>F</span> / dT",
        why: "While the lottery binds, two groups' shares diverge at the difference of their tail hazard rates. The group whose pool halves fastest loses share fastest. This, not the gap in average scores, drives the sweep chart.",
        as: `${aref(4)} applicant scores are shifted national distributions, and ${aref(6)} applying is flat in score above 1460.` }) +
      card({ k: "Where the lottery stops binding", v: firstBelow ? `SAT ${firstBelow.T}` : `above 1590`,
        body: mini([[null, single ? "Qualifiers per seat at " + S.T : "Median qualifiers per seat at " + S.T, ratioAt(a).toFixed(2) + "×"],
          [null, single ? "Binds at every threshold up to" : "All schools bind up to", allBind ? "SAT " + allBind : "not even 1300"]]),
        f: "Lottery binds at school j when Q<sub>j</sub>(T) ≥ K<sub>j</sub>",
        why: `${single ? "Here" : "For the median school,"} the threshold at which qualifiers no longer fill the class. Below it the bar decides the class and chance decides who within it. Above it seats go to the highest scorers, and the rule becomes a pure ranking.`,
        as: `${aref(3)} pool strength γ = ${S.opt.gamma}. Weaker pools (higher γ) stop binding at lower thresholds.` });
  }

  function stats3() {
    const a = atT(), rows = a.rows.filter(Boolean), W = a.K;
    const wavg = f => { const o = {}; G.forEach(g => (o[g] = rows.reduce((t, r) => t + r.K / W * f(r)[g], 0))); return o; };
    const app = wavg(r => normG(r.cnt.app)), q = wavg(r => normG(r.cnt.qual));
    const wtvd = (f1, f2) => rows.reduce((t, r) => t + r.K / W * tvd(f1(r), f2(r)), 0);
    const appT = G.reduce((t, g) => t + a.cnt.app[g], 0), qT = G.reduce((t, g) => t + a.cnt.qual[g], 0);
    const trs = G.map(g => `<tr><td><i style="display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px;background:${col(g)}"></i>${g}</td><td>${pct(app[g])}</td><td>× ${(q[g] / app[g]).toFixed(2)}</td><td>= ${pct(q[g])}</td><td>${pct(a.sim[g])}</td></tr>`).join("");
    const bind = rows.filter(r => r.binds), Kb = bind.reduce((t, r) => t + r.K, 0), Qb = bind.reduce((t, r) => t + r.Q, 0);
    const allBind = bind.length === rows.length;
    $("st3").innerHTML = card({ k: "The decomposition", wide: true,
      body: `<div style="overflow-x:auto"><table class="data" style="max-width:660px"><thead><tr><th>Group</th><th>Applicants</th><th>Clears the bar vs. average</th><th>Qualifiers</th><th>Merit-first admits</th></tr></thead><tbody>${trs}</tbody></table></div>`,
      f: "s<sub>jg</sub><sup>qual</sup> = s<sub>jg</sub><sup>app</sup> × r<sub>jg</sub> / r̄<sub>j</sub>, &nbsp;r<sub>jg</sub> = Pr(S ≥ T ∣ j, g), &nbsp;then admit-weighted over schools j",
      why: `Every number in the class is the product of two numbers: who applies, and how often they clear the bar relative to everyone else at the same school. The first column is assumed (no elite school publishes it). The multiplier comes from the score model. ${allBind ? "The lottery binds at every school in view, so the last two columns are identical." : "The lottery does not bind everywhere, so where seats are filled by score the last two columns differ."}`,
      as: `${aref(2)} for the applicant column and ${aref(4)}, ${aref(6)} for the multiplier.` }) +
      card({ k: "Odds for a qualifier", v: bind.length ? `1 in ${(Qb / Kb).toFixed(1)}` : "certain",
        f: "Pr(admit ∣ S ≥ T) = K / Q &nbsp;when Q ≥ K",
        why: `Above the bar, every qualifier has the same chance, whether they score ${S.T} or 1600. That flat chance is what makes the expected class mirror the qualifier pool. A tiebreak that favored higher scores would move the class further in the direction of the sweep chart.`,
        as: `${aref(1)} no further screening of qualifiers on grades, essays or score.` }) +
      card({ k: "Where the movement happens", body: mini([[null, "Applicants → qualifiers (the bar)", `${(100 * wtvd(r => normG(r.cnt.app), r => normG(r.cnt.qual))).toFixed(1)} pts`],
        [null, "Qualifiers → admits (the lottery)", `${(100 * wtvd(r => normG(r.cnt.qual), r => r.sim)).toFixed(1)} pts`],
        [null, "Applicants → actual class", `${(100 * wtvd(r => normG(r.cnt.app), r => r.act)).toFixed(1)} pts`]], ["step, school by school", "TVD"]),
        f: "E[s<sup>adm</sup>] = s<sup>qual</sup> &nbsp;under a binding uniform lottery",
        why: "A fair lottery cannot change composition in expectation, so where it binds all of the movement comes from the bar. Movement in the lottery row means some schools fill seats by score instead. Under the main assumption the last row is zero by construction.",
        as: `${aref(2)} applicant mix = entering class. Switch the applicant mix in section 06 and the last row stops being zero.` }) +
      card({ k: "Admission rate by group", body: mini(G.map(g => [g, g, pct(a.cnt.adm[g] / a.cnt.app[g], 1)]).concat([[null, "All applicants", pct(a.K / appT, 1)]]), ["Pr(admit ∣ applied, group)", ""]),
        f: "Pr(admit ∣ g) = Σ<sub>j</sub> E[A<sub>jg</sub>] / Σ<sub>j</sub> n<sub>jg</sub>",
        why: "The rule seen from an applicant's side. Under the main specification today's admit rate is the same for every group, because applicants are assumed to mirror the class. Any spread in this column is therefore the rule's doing.",
        as: `${aref(2)}. If some group actually applies in larger numbers than it enrolls, its true current admit rate is lower than average, and this comparison overstates its decline.` });
  }

  function natGroup(D, races, sx) {   // mean and SD of a mixture of national cells
    const cells = []; races.forEach(r => (sx ? [sx] : ["Men", "Women"]).forEach(x => cells.push(D[r][x])));
    const w = sx ? cells.map(c => c.n) : cells.map(() => 1), W = w.reduce((a, b) => a + b, 0);
    const mu = cells.reduce((a, c, i) => a + w[i] * c.mean, 0) / W;
    const v = cells.reduce((a, c, i) => a + w[i] * (c.sd ** 2 + (c.mean - mu) ** 2), 0) / W;
    return { mu, sd: Math.sqrt(v), sf: t => cells.reduce((a, c, i) => a + w[i] * E.snSF(c)(t), 0) / W };
  }
  function stats4() {
    const fam = S.opt.tail === "lower" ? "skewnormal" : S.opt.family === "normal" ? "normal" : "sn_tail", D = M.dists[fam];
    const R = r => natGroup(D, [r]), A = R("Asian"), Wh = R("White"), Bl = R("Black"), Hi = R("Hispanic");
    const pair = (x, y) => { const sp = Math.sqrt((x.sd ** 2 + y.sd ** 2) / 2); return { d: (x.mu - y.mu) / sp, r: x.sf(S.T) / y.sf(S.T), r12: x.sf(1200) / y.sf(1200) }; };
    const p1 = pair(A, Wh), p2 = pair(Wh, Hi), p3 = pair(Wh, Bl);
    const races = M.races.filter(r => D[r]), men = natGroup(D, races, "Men"), wom = natGroup(D, races, "Women");
    const rows = [["Asian vs White", p1], ["White vs Hispanic", p2], ["White vs Black", p3]];
    const N = M.dists.normal, SN = M.dists.sn_tail;
    const rr = (Dx, a, b) => natGroup(Dx, [a]).sf(S.T) / natGroup(Dx, [b]).sf(S.T);
    $("st4").innerHTML = card({ k: "Mean gap vs tail gap",
      body: `<div class="mini"><div class="hd"><span>national test-takers</span><span>d &nbsp;·&nbsp; ratio at 1200 &nbsp;·&nbsp; at ${S.T}</span></div>` +
        rows.map(([l, p]) => `<div><span>${l}</span><span>${p.d.toFixed(2)} · ${p.r12.toFixed(1)}× · <b>${p.r.toFixed(1)}×</b></span></div>`).join("") + "</div>",
      f: "d = (μ<sub>A</sub> − μ<sub>B</sub>) / σ &nbsp;vs&nbsp; <span class='ov'>F</span><sub>A</sub>(T) / <span class='ov'>F</span><sub>B</sub>(T) &nbsp;≈ e<sup>d·z</sup> for normals",
      why: "Cohen's d measures a gap in averages, in standard deviations. A gap that looks moderate as a d becomes a large ratio in the tail, because the ratio of two normal tails grows roughly exponentially in z, the number of SDs between the mean and the bar.",
      as: `${aref(4)} national College Board distributions with the shape in use (${fam === "normal" ? "normal" : "skew-normal"}). Applicant pools are shifted versions of these.` }) +
      card({ k: "Spread, not average: sex", body: mini([[null, "Mean, men − women", `${sgn(men.mu - wom.mu, 0)} pts`], [null, "SD ratio, men / women", `${(men.sd / wom.sd).toFixed(2)}`],
        [null, `Ratio scoring ≥ ${S.T}, men / women`, `${(men.sf(S.T) / wom.sf(S.T)).toFixed(2)}×`], [null, "Ratio scoring ≥ 1000, men / women", `${(men.sf(1000) / wom.sf(1000)).toFixed(2)}×`]]),
        f: "Var ratio σ<sub>M</sub><sup>2</sup>/σ<sub>W</sub><sup>2</sup> = " + ((men.sd / wom.sd) ** 2).toFixed(2),
        why: "With nearly equal means, a wider distribution alone puts more of one group above any high bar, and the excess grows as the bar rises. This is why the women's share falls as the threshold rises, even though women are the majority of applicants.",
        as: `${aref(4)} men's and women's spreads as reported by College Board, carried unchanged into each school's pool.` }) +
      card({ k: "How much the shape matters", body: mini([[null, "Asian / White, skew-normal tail", rr(SN, "Asian", "White").toFixed(2) + "×"], [null, "Asian / White, normal", rr(N, "Asian", "White").toFixed(2) + "×"],
        [null, "White / Black, skew-normal tail", rr(SN, "White", "Black").toFixed(1) + "×"], [null, "White / Black, normal", rr(N, "White", "Black").toFixed(1) + "×"]], [`share scoring ≥ ${S.T}`, "ratio"]),
        f: "<span class='ov'>F</span> depends on skewness α, not just μ and σ",
        why: "Above 1400 the published data are thin, so the parametric family partly decides the answer. The two shapes agree where the data are dense and diverge in the far tail. That is why the tail model is a stress-test control.",
        as: `${aref(6)} skew-normals refit to College Board's 1400+ shares and Kane's 1500 and 1550 falloff.` });
  }

  function stats5(rows, g) {
    const dl = rows.map(r => r.sim[g] - r.act[g]), agg = dl.reduce((a, b) => a + b, 0);
    const same = dl.filter(x => Math.sign(x) === Math.sign(agg)).length;
    const corr = (x, y) => { const n = x.length, mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
      let sxy = 0, sxx = 0, syy = 0; for (let k = 0; k < n; k++) { sxy += (x[k] - mx) * (y[k] - my); sxx += (x[k] - mx) ** 2; syy += (y[k] - my) ** 2; } return sxy / Math.sqrt(sxx * syy); };
    const ar = rows.map(r => r.school.K / r.school.N), lq = rows.map(r => Math.log(r.ratio)), act0 = rows.map(r => r.act[g]);
    const iMin = dl.indexOf(Math.min(...dl)), iMax = dl.indexOf(Math.max(...dl));
    const sd = Math.sqrt(dl.reduce((a, x) => a + (x - agg / dl.length) ** 2, 0) / (dl.length - 1));
    $("st5").innerHTML = card({ k: `Direction, ${g}`, v: `${same} <small>of ${rows.length} schools move ${agg >= 0 ? "up" : "down"}</small>`,
      f: "sign( s<sub>j,g</sub><sup>merit</sup> − s<sub>j,g</sub><sup>actual</sup> )",
      why: "If the aggregate change came from a few unusual schools, it would say little about the rule. A consistent sign across schools with very different pools means the result reflects the rule itself, not a handful of schools.",
      as: `${aref(4)} the same national distributions and race offsets at every school. Only the level c<sub>j</sub> differs.` }) +
      card({ k: `Spread of the change, ${g}`, body: mini([[null, "Smallest: " + rows[iMin].school.short, `${pts(dl[iMin])} pts`], [null, "Largest: " + rows[iMax].school.short, `${pts(dl[iMax])} pts`],
        [null, "SD across schools", `${(100 * sd).toFixed(1)} pts`]]),
        f: "Δ<sub>j</sub> = s<sub>j,g</sub><sup>merit</sup> − s<sub>j,g</sub><sup>actual</sup>",
        why: "Schools differ in how far into the national tail their applicants reach, and in how different their current class is from a score-ranked one. Both show up as spread here.",
        as: `${aref(3)} each school's pool is located by its own published SAT midpoint and admit rate.` }) +
      card({ k: "What predicts the change?", body: mini([[null, "Admit rate", corr(ar, dl).toFixed(2)], [null, "ln(qualifiers per seat)", corr(lq, dl).toFixed(2)], [null, `Actual ${g} share`, corr(act0, dl).toFixed(2)]], [`Pearson r with Δ, n = ${rows.length}`, "r"]),
        f: "r = cov(x, Δ) / (σ<sub>x</sub> σ<sub>Δ</sub>)",
        why: (() => { const rc = corr(act0, dl); return (rc > 0.3 ? `Schools that already enroll more ${g === "Women" ? "women" : g + " students"} see larger ${agg >= 0 ? "gains" : "changes"} (r = ${rc.toFixed(2)}): the rule amplifies existing differences between schools rather than evening them out.`
          : rc < -0.3 ? `Schools that currently enroll more ${g === "Women" ? "women" : g + " students"} move ${agg >= 0 ? "up less" : "down more"} (r = ${rc.toFixed(2)}): the rule pulls schools toward a common composition.`
          : "The change is roughly unrelated to where each school starts.") + " Correlation with admit rate and qualifiers per seat shows how much selectivity itself matters. With few schools in view, treat these as descriptive."; })(),
        as: `${aref(2)} each school's applicant mix equals its own entering class, so schools differ in where they start.` });
  }

  function stats6(res, g, actual) {
    const vals = res.map(r => r.v), m = vals.reduce((a, b) => a + b) / vals.length, sst = vals.reduce((a, v) => a + (v - m) ** 2, 0);
    const fac = [["mix", "Applicant mix"], ["dm", "Race offsets"], ["family", "Distribution shape"], ["tail", "Tail above 1460"]];
    const ss = fac.map(([k]) => { const lv = {}; res.forEach(r => (lv[r[k]] = lv[r[k]] || []).push(r.v)); return Object.values(lv).reduce((a, l) => a + l.length * (l.reduce((x, y) => x + y) / l.length - m) ** 2, 0); });
    const resid = Math.max(0, sst - ss.reduce((a, b) => a + b, 0));
    const share = x => (sst > 1e-12 ? x / sst : 0);
    const vd = `<div class="vd">` + fac.map(([, l], i) => `<span>${l}</span><div class="bt"><div class="b" style="width:${(100 * share(ss[i])).toFixed(1)}%"></div></div><span class="pv">${Math.round(100 * share(ss[i]))}%</span>`).join("") +
      `<span>Interactions</span><div class="bt"><div class="b" style="width:${(100 * share(resid)).toFixed(1)}%;background:var(--ink3)"></div></div><span class="pv">${Math.round(100 * share(resid))}%</span></div>`;
    // breakdown point: offset needed to restore the actual share
    let bd;
    if (["Asian", "Black", "Hispanic"].includes(g)) {
      const set = scopeSchools();
      const f = d => E.aggregate(runSet(set, S.T, Object.assign({}, S.opt, { delta: Object.assign({}, S.opt.delta, { [g]: d }) }))).sim[g] - actual;
      let lo = -600, hi = 600, flo = f(lo), fhi = f(hi);
      if (flo * fhi > 0) bd = mini([[null, `No δ<sub>${g}</sub> in ±600 restores ${pct(actual)}`, ""]]);
      else {
        for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2, fm = f(mid); if (fm * flo > 0) { lo = mid; flo = fm; } else hi = mid; }
        const d = (lo + hi) / 2, cur = S.opt.delta[g];
        bd = `<div class="v">${sgn(d - cur, 0)} <small>SAT points</small></div>` +
          mini([[null, `δ<sub>${g}</sub> in use`, sgn(cur, 0)], [null, `δ<sub>${g}</sub> that restores ${pct(actual)}`, sgn(d, 0)]]);
      }
    } else bd = `<div class="v" style="font-size:20px">n/a <small>for ${g}</small></div><p style="margin-top:6px">${g === "White" ? "White is the reference group (δ = 0). Pick Asian, Black or Hispanic above." : "Offsets are by race. Pick Asian, Black or Hispanic above."}</p>`;
    const mae = (a, b) => a.reduce((s, x, i) => s + Math.abs(x - b[i]), 0) / a.length;
    const vrow = (l, k) => [null, l, `${mae(k === "main" ? VAL.vY.main : VAL.vY.alts[k], VAL.vY.obs).toFixed(1)} · ${mae(k === "main" ? VAL.vH.main : VAL.vH.alts[k], VAL.vH.obs).toFixed(1)}`];
    $("st6").innerHTML = card({ k: `Which assumption matters, ${g}`, body: vd,
      f: "ANOVA on the 36 specifications: SS<sub>factor</sub> / SS<sub>total</sub>",
      why: `The specification curve shows the range. This shows where the range comes from: the share of its variance explained by each of the four discrete choices (total SD ${(100 * Math.sqrt(sst / vals.length)).toFixed(1)} pts). An assumption that explains little variance is not worth arguing about.${S.T < 1460 ? " Tail models differ only above 1460." : ""}`,
      as: "the four choices are crossed in a full factorial, so the main effects are orthogonal." }) +
      card({ k: "Breakdown point", body: bd, f: "solve s<sub>g</sub>(δ<sub>g</sub>) = s<sub>g</sub><sup>actual</sup> &nbsp;for δ<sub>g</sub>",
        why: `How far ${g} applicants' scores would have to move, relative to the calibrated offset, to erase the simulated change entirely, holding everything else at the current settings. For scale, an SAT standard deviation is about 200 points. A large required shift means the conclusion survives large errors in the calibration.`,
        as: `${aref(4)} the offset is the one free parameter per group. It is calibrated, not observed.` }) +
      card({ k: "Out-of-sample error", body: mini([vrow("Calibrated model", "main"), vrow("National gaps (δ = 0)", "National gaps"), vrow("Floor model", "Floor model")], ["mean absolute error, pts", "Yale · Harvard"]),
        f: "MAE = (1/4) Σ<sub>g</sub> | model<sub>g</sub> − observed<sub>g</sub> |",
        why: `The two benchmarks below were never used in fitting. The calibrated model misses by ${mae(VAL.vY.main, VAL.vY.obs).toFixed(1)} points per group at Yale and ${mae(VAL.vH.main, VAL.vH.obs).toFixed(1)} at Harvard, less than either simple alternative. This is the main evidence that the unobserved applicant pools are modelled reasonably well.`,
        as: `${aref(5)} academic-index rankings, which include grades, are close proxies for score rankings.` });
  }

  function renderModel() {
    const f = x => (x >= 0 ? "+" : "−") + Math.abs(Math.round(x));
    $("eqdA").textContent = f(S.opt.delta.Asian); $("eqdB").textContent = f(S.opt.delta.Black); $("eqdH").textContent = f(S.opt.delta.Hispanic);
    $("eqg").textContent = S.opt.gamma; $("eqT").textContent = S.T;
    const t = s => (s.p25 + s.p75) / 2 - S.opt.gamma * (1 - s.K / s.N);
    $("eqgm").textContent = Math.round(IVY.reduce((a, s) => a + s.N * t(s), 0) / IVY.reduce((a, s) => a + s.N, 0));
    const cal = calDelta(S.opt.family), o = S.opt;
    const tailName = { main: "Kane refit", lower: "baseline skew-normal (thin Asian tail)", upper: "Kane refit × Grossman gradient", shift: "none (shift model throughout)" }[o.tail];
    const P = [
      ["T", "Threshold", `<b>${S.T}</b>`, "UATX automatic admission (1460)", "who qualifies"],
      ["γ", "Pool-strength slope", `<b>${o.gamma}</b>`, "Ivy-Plus applicant mean 1374 (Chetty, Deming & Friedman 2023)", "applicant mean, eq. 3"],
      ["δ<sub>A</sub>, δ<sub>B</sub>, δ<sub>H</sub>", "Race offsets (Asian, Black, Hispanic)", `<b>${f(o.delta.Asian)}, ${f(o.delta.Black)}, ${f(o.delta.Hispanic)}</b>` + (["Asian", "Black", "Hispanic"].some(k => Math.abs(o.delta[k] - cal[k]) > 0.5) ? `<br><span style="color:var(--ink3)">calibrated ${f(cal.Asian)}, ${f(cal.Black)}, ${f(cal.Hispanic)}</span>` : ""),
        "Race mix of Common App high scorers (SAT ≥ 1468) applying to the most selective colleges: 55.0% White, 29.0% Asian, 6.5% Hispanic, 2.1% Black (Avery, Shi & Magouirk 2025)", "eq. 2"],
      ["ξ, ω, α", "National score shape, 8 races × 2 sexes", o.family === "normal" ? "<b>normal</b> (α = 0)" : "<b>skew-normal</b>", "College Board 2025 means, SDs, shares at 1400+", "eq. 2"],
      ["<span class='ov'>F</span><sup>nat</sup>", "Upper-tail model", `<b>${tailName}</b>`, "College Board 1400+ shares; Kane (2026) 1500 and 1550 falloff; Grossman et al. ACT 34–36", "eq. 4 above 1460"],
      ["τ", "Extra Asian tail tilt", `<b>${o.tilt.toFixed(2)}</b>`, "Sensitivity only (0 = none)", "eq. 4 above 1460"],
      ["m<sub>jr</sub>", "Applicant race mix", `<b>${{ enrolled: "entering class", ca: "Common App tier", cdf: "Chetty et al. (Ivy-Plus)" }[o.mix]}</b>`, "IPEDS EF fall 2024 / Common App 2023–24 / CDF 2023", "eq. 1"],
      ["N<sub>j</sub>, K<sub>j</sub>, p25, p75", "Applicants, admits, SAT quartiles", "data", "IPEDS ADM fall 2024, domestic", "eqs. 1, 3, 5"]];
    $("ptable").innerHTML = `<thead><tr><th>Symbol</th><th>Meaning</th><th>Value now</th><th>Pinned by</th><th>Enters</th></tr></thead><tbody>` +
      P.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("") + "</tbody>";
  }

  // ---------- controls ----------
  function setT(t) { if (t === S.T) return; S.T = t; $("T").value = t; update(false); }
  function setScope(v) { S.scope = v; $("scope").value = v; update(true); }
  function isMain() { const m = MAIN(), o = S.opt; return o.mix === m.mix && o.tail === m.tail && o.family === m.family && o.gamma === m.gamma && o.fill === m.fill && Math.abs(o.tilt) < 1e-9 && currentSpecKey() === "enrolled|cal|skewnormal|main"; }
  function syncControls() {
    document.querySelectorAll("#controls .seg").forEach(sg => sg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(S.opt[sg.dataset.k] === b.dataset.v))));
    [["dA", "Asian"], ["dB", "Black"], ["dH", "Hispanic"]].forEach(([id, k]) => { $(id).value = Math.round(S.opt.delta[k]); $(id + "o").textContent = (S.opt.delta[k] >= 0 ? "+" : "−") + Math.abs(Math.round(S.opt.delta[k])); });
    $("gamma").value = S.opt.gamma; $("gammao").textContent = S.opt.gamma;
    $("tilt").value = S.opt.tilt; $("tilto").textContent = (S.opt.tilt >= 0 ? "+" : "−") + Math.abs(S.opt.tilt).toFixed(2);
    const t = s => (s.p25 + s.p75) / 2 - S.opt.gamma * (1 - s.K / s.N);
    const m = IVY.reduce((a, s) => a + s.N * t(s), 0) / IVY.reduce((a, s) => a + s.N, 0);
    $("gammanote").textContent = `Implied Ivy-Plus applicant mean SAT: ${Math.round(m)} (Chetty, Deming & Friedman report 1374).`;
    const chip = $("specchip"), main = isMain();
    chip.textContent = main ? "Main specification" : "Modified assumptions"; chip.classList.toggle("mod", !main);
  }
  function wire() {
    const sel = $("scope");
    const opts = list => list.slice().sort((a, b) => a.short.localeCompare(b.short)).map(s => `<option value="${s.unitid}">${s.short}</option>`).join("");
    sel.innerHTML = `<option value="ivy">All Ivy-Plus (12)</option><option value="top">All top 100 (${VALID.length})</option>` +
      `<optgroup label="Ivy-Plus">${opts(IVY)}</optgroup><optgroup label="Rest of the top 100">${opts(VALID.filter(s => !s.ivyplus))}</optgroup>`;
    sel.addEventListener("change", () => setScope(sel.value));
    let raf = 0;
    $("T").addEventListener("input", e => { const v = +e.target.value; cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setT(v)); });
    const segs = (id, k) => document.querySelectorAll(`${id} button`).forEach(b => b.addEventListener("click", () => {
      S[k] = b.dataset.v; b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      if (k === "sweepView") { renderSweep(); } else if (k === "tailView") renderTail(); else if (k === "dgroup" || k === "dset") renderDumb(); else renderSpec();
    }));
    document.querySelectorAll("#threshold .seg button").forEach(b => b.addEventListener("click", () => { S.sweepView = b.dataset.v; b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderSweep(); }));
    document.querySelectorAll("#tails .seg button").forEach(b => b.addEventListener("click", () => { S.tailView = b.dataset.v; b.parentNode.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); renderTail(); }));
    segs("#dgroup", "dgroup"); segs("#dset", "dset"); segs("#sgroup", "sgroup");
    document.querySelectorAll("#controls .seg").forEach(sg => sg.querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
      const k = sg.dataset.k, wasCal = currentSpecKey() && currentSpecKey().split("|")[1] === "cal";
      S.opt[k] = b.dataset.v;
      if (k === "family" && wasCal) S.opt.delta = calDelta(b.dataset.v);
      syncControls(); update(true);
    })));
    let raf2 = 0;
    const live = (id, fn) => $(id).addEventListener("input", e => { fn(+e.target.value); syncControls(); cancelAnimationFrame(raf2); raf2 = requestAnimationFrame(() => update(true)); });
    live("dA", v => (S.opt.delta.Asian = v)); live("dB", v => (S.opt.delta.Black = v)); live("dH", v => (S.opt.delta.Hispanic = v));
    live("gamma", v => (S.opt.gamma = v)); live("tilt", v => (S.opt.tilt = v));
    $("dcal").addEventListener("click", () => { S.opt.delta = calDelta(S.opt.family); syncControls(); update(true); });
    $("dzero").addEventListener("click", () => { S.opt.delta = { Asian: 0, Black: 0, Hispanic: 0 }; syncControls(); update(true); });
    $("reset").addEventListener("click", () => { S.opt = MAIN(); syncControls(); update(true); });
  }

  function writeHash() {
    const h = `scope=${S.scope}&T=${S.T}`;
    if (location.hash.slice(1) !== h) history.replaceState(null, "", "#" + h);
  }
  function readHash() {
    const q = new URLSearchParams(location.hash.slice(1));
    const t = +q.get("T"); if (TS.includes(t)) { S.T = t; $("T").value = t; }
    const sc = q.get("scope"); if (sc && (sc === "ivy" || sc === "top" || VALID.some(s => String(s.unitid) === sc))) { S.scope = sc; $("scope").value = sc; }
  }
  function update(recompute) {
    if (recompute || !sweep) computeSweep();
    if (hashReady) writeHash();
    $("Tval").innerHTML = `${S.T} <small>ACT ${act(S.T)}</small>`;
    renderTiles(); renderWaffles(); renderSweep(); renderSmall(); renderFunnel(); renderTail(); renderDumb(); renderSpec();
    stats1(); stats2(); stats3(); stats4(); renderModel();
  }

  let hashReady = false;
  initWaffle("wA"); initWaffle("wB");
  wire(); readHash(); hashReady = true; syncControls(); renderVal("vY"); renderVal("vH"); update(true);
})();
