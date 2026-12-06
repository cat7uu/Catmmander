'use strict';
// =====================================================================
//  WARS: invasions fought over several weeks, shown with flag troops
// =====================================================================

// ---------- Flags ----------
function flagCode(id) {
  if (id === 'usa') return 'us';
  if (id === 'china') return 'cn';
  if (window.FLAG_CODES_EXTRA && FLAG_CODES_EXTRA[id]) return FLAG_CODES_EXTRA[id];
  if (id && id[0] === 'c' && window.FLAG_CODES) return FLAG_CODES[id.slice(1)] || null;
  return null;
}
// An SVG flag on a little pole, drawn at (0,0) = the foot of the pole
function flagToken(id, w, cls = '') {
  const h = w * 0.75, code = flagCode(id);
  const pole = `<line x1="0" y1="0" x2="0" y2="${-h - w * 0.55}" class="tok-pole"/>`;
  const y = -h - w * 0.55;
  const face = code
    ? `<image href="img/flags/${code}.png" x="0.5" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/>`
    : `<rect x="0.5" y="${y}" width="${w}" height="${h}" fill="#64748b"/><text x="${w / 2 + 0.5}" y="${y + h * 0.72}" class="tok-txt" font-size="${h * 0.6}">${esc((C(id) || { name: '?' }).name.slice(0, 2).toUpperCase())}</text>`;
  return `<g class="tok ${cls}">${pole}${face}<rect x="0.5" y="${y}" width="${w}" height="${h}" class="tok-edge"/></g>`;
}
function flagImg(id, cls = 'flag-img') {
  const code = flagCode(id);
  return code ? `<img class="${cls}" src="img/flags/${code}.png" alt="">` : `<span class="${cls} noflag">${esc((C(id) || { name: '?' }).name.slice(0, 2).toUpperCase())}</span>`;
}

// ---------- War state ----------
function warWith(id) { return (G.wars || []).find(w => w.c === id); }
function enemyStrength(c) {
  let def = c.def * (G.mode === 'hard' ? 1.3 : 1);
  if (c.intelUntil >= G.turn) def *= 0.7;
  if (c.relation <= -40 && !c.owner) def *= 1.5;
  if (c.owner === 'rival') def *= 1.6;
  return def;
}
function warOutlook(c) {
  const r = invasionStrength(c) / Math.max(1, enemyStrength(c));
  if (r >= 3) return ['Quick victory expected', 'pos'];
  if (r >= 1.6) return ['A short war, a few weeks', 'warn'];
  if (r >= 1) return ['A hard war', 'warn'];
  return ['A very hard war: you may lose', 'neg'];
}
// Where the attack comes from, where it crosses the border, and where it ends
function ringPoints(feature, step) {
  const g = feature.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const pts = [];
  for (const poly of polys) { const ring = poly[0]; for (let i = 0; i < ring.length; i += step) pts.push(ring[i]); }
  return pts;
}
function warGeometry(c) {
  const feat = id => (COUNTRIES.find(d => d.id === id) || {}).feature;
  const B = geoCenter(c.id);
  const mine = [G.side, ...Object.values(G.countries).filter(x => x.owner === 'player').map(x => x.id)];
  const tp = ringPoints(feat(c.id), 1);
  const tStep = Math.max(1, Math.floor(tp.length / 250));
  const T = tp.filter((_, i) => i % tStep === 0);
  // find the closest stretch between your territory and the target
  let bestD = Infinity, cands = [];
  for (const id of mine) {
    const f = feat(id); if (!f) continue;
    const mp = ringPoints(f, 1), mStep = Math.max(1, Math.floor(mp.length / 250));
    for (let i = 0; i < mp.length; i += mStep) for (const q of T) {
      const d = d3.geoDistance(mp[i], q);
      if (d < bestD - 0.01) { bestD = d; cands = []; }
      if (d <= bestD + 0.01) cands.push([mp[i], q, id]);
    }
  }
  if (!cands.length) { const s0 = geoCenter(G.side); return { A: s0, E: d3.geoInterpolate(s0, B)(0.9), B }; }
  // among the closest points, prefer the one that points most directly at the target's heart
  let best = cands[0], bs = Infinity;
  for (const cd of cands) { const sc = d3.geoDistance(cd[1], B) + d3.geoDistance(cd[0], geoCenter(cd[2])) * 0.3; if (sc < bs) { bs = sc; best = cd; } }
  const [p, E, srcId] = best;
  const A = bestD < 0.02 ? d3.geoInterpolate(p, geoCenter(srcId))(Math.min(0.25, 0.05 / Math.max(0.01, d3.geoDistance(p, geoCenter(srcId))))) : p;
  return { A, E, B };
}

function startWar(id) {
  const c = C(id);
  if (G.money < 25 || G.invadedThisTurn) return;
  G.money -= 25; G.invadedThisTurn = true;
  G.wars = G.wars || [];
  const my = invasionStrength(c), en = enemyStrength(c);
  const geo = warGeometry(c);
  const w = { c: id, started: G.turn, my, en, en0: en, progress: 0, shown: 0, weeks: 0,
    overseas: !isNeighborOfMe(c), wasRival: c.owner === 'rival', wasBloc: c.relation <= -40, ...geo, t0: performance.now() };
  G.wars.push(w);
  c.war = null; c.trade = false; c.ally = false;
  changeRel(c, -40);
  addTension(w.wasRival ? 10 : w.wasBloc ? 14 : 6);
  worldRel(-3, id);
  closeModal();
  Globe.zoomTarget = Math.max(Globe.zoom, c.def >= 60 ? 1.6 : 2.4);
  flyTo(geo.E, 1000);
  ensureWarLoop();
  const ratio = my / Math.max(1, en);
  if (ratio >= 3) {
    // Blitz: the troops roll straight to the capital
    w.blitz = true; w.progress = 100;
    log(`${P().adj} troops pour into ${c.name}!`);
    toast(`Invasion of ${c.name} under way...`);
    Sound.alarm();
    setTimeout(() => { if (G && warWith(id)) finishWar(w, true); }, 4200);
  } else {
    battleRound(w, true);
    log(`War with ${c.name} has begun.`);
    toast(ratio >= 1.6 ? `War with ${c.name}! Expect a few weeks of fighting.` : `War with ${c.name}! This will be a hard war.`);
    timeline(`War declared on ${c.name}.`);
    G.events.push({ type: 'war_start', c: id, hard: ratio < 1.6 });
    Sound.alarm();
  }
  syncDefcon(); refresh();
}

function battleRound(w, first) {
  const c = C(w.c);
  w.my = invasionStrength(c) * (1 - Math.min(0.2, w.weeks * 0.01));
  const p = w.my / (w.my + w.en);
  let d = 48 * (p - 0.42) + rand(-7, 7);
  if (first) d = Math.max(4, d + 6);
  w.progress = clamp(w.progress + d, -40, 100);
  w.en = Math.max(3, w.en - w.my * rand(0.07, 0.12) * (d > 0 ? 1.2 : 0.8) + c.def * 0.01);
  return d;
}
// Each week of an ongoing war
function warsTurn() {
  if (!G.wars || !G.wars.length) return;
  for (const w of [...G.wars]) {
    if (w.blitz) continue;
    const c = C(w.c);
    w.weeks++;
    const before = w.progress;
    const d = battleRound(w);
    const losses = weeklyLosses(d > 0, w.overseas);
    G.money -= 4 + Math.round(c.def / 15);
    addStab(w.weeks > 6 ? -2 : -1, `War with ${c.name}`);
    if (w.wasBloc || w.wasRival) addTension(1);
    if (w.progress >= 100) { G.pendingPeace = w.c; G.events.push({ type: 'war_won', c: w.c }); log(`${c.name} has surrendered!`); continue; }
    if (w.progress <= -40) { loseWar(w); continue; }
    const pct = Math.max(0, Math.round(w.progress));
    G.events.push({ type: 'war_turn', c: w.c, d: Math.round(w.progress - before), pct, losses });
    log(`${c.name} front: ${d >= 0 ? 'advance' : 'pushed back'}. ${pct}% taken, ${losses}`);
  }
}
// Casualties for one week of fighting
function weeklyLosses(advancing, overseas) {
  const mult = (advancing ? 1 : 1.6) * (genOn('bradley') || genOn('liubocheng') ? 0.5 : 1);
  const lose = (k, f) => { const n = Math.min(G.units[k], Math.floor(G.units[k] * f * mult + Math.random())); G.units[k] -= n; return n; };
  const l = [['divisions', lose('soldiers', rand(0.02, 0.05))], ['tanks', lose('tanks', rand(0.01, 0.04))], ['squadrons', lose('planes', rand(0, 0.03))], ['ships', overseas ? lose('ships', rand(0, 0.03)) : 0]].filter(x => x[1]);
  return l.length ? 'lost ' + l.map(([n, v]) => `${v} ${n}`).join(', ') + '.' : 'no losses.';
}
function loseWar(w) {
  const c = C(w.c);
  G.wars = G.wars.filter(x => x !== w);
  invasionLosses(false, w.overseas);
  addStab(-10, `Defeat in ${c.name}`);
  addTension(-4);
  changeRel(c, -20);
  timeline(`Defeated in ${c.name}. Troops withdraw.`);
  log(`Your army was defeated in ${c.name}.`);
  G.events.push({ type: 'war_lost', c: w.c });
}
function suePeace(id) {
  const w = warWith(id); if (!w) return;
  const c = C(id);
  G.wars = G.wars.filter(x => x !== w);
  addStab(-4, `Peace deal with ${c.name}`);
  addTension(-6); changeRel(c, 10);
  timeline(`Peace signed with ${c.name}.`);
  log(`You signed a peace deal with ${c.name}.`);
  G.events.push({ type: 'war_peace', c: id });
  closeModal(); toast(`Peace with ${c.name}. Your troops come home.`); refresh();
}

// ---------- Victory and peace terms ----------
function finishWar(w, blitz) {
  const c = C(w.c);
  w.progress = 100; w.won = true;
  if (blitz) { G.events.push({ type: 'war_won', c: w.c, blitz: true }); timeline(`${c.name} conquered in days.`); }
  Sound.good();
  openPeace(w.c);
}
function openPeace(id) {
  const c = C(id), w = warWith(id);
  if (!w) return;
  G.pendingPeace = null;
  const loot = c.wealth * 2;
  const opts = [
    ['annex', '🗺️ Annex it', `${c.name} becomes part of ${P().name}. The border moves. Big income, but the world is outraged and locals may rebel.`, `+${money(c.wealth * 1.5)}/wk · tension +${w.wasRival ? 10 : 18} · world relations −8`],
    ['puppet', '🎭 Make it a puppet state', `${c.name} keeps its flag, but you pull the strings. It pays you tribute and follows your lead.`, `+${money(c.wealth * 0.8)}/wk tribute · counts as an ally · tension +8`],
    ['friendly', '🤝 Install a friendly government', `Hold elections under your protection. A friendly government takes over and your troops leave.`, `New ally and trade partner · world relations −2 · stability +3`],
    ['reparations', '💰 Demand reparations', `Withdraw your troops, but ${c.name} must pay for the war over the next 10 weeks.`, `+${money(c.wealth * 2 + 3)}/wk for 10 weeks · ${c.name} will hate you`],
  ];
  openModal(`${c.name} has surrendered`, `
    <div class="peace-head">${flagImg(G.side, 'flag-big')}<span>⚔️</span>${flagImg(id, 'flag-big')}</div>
    <p>After ${w.blitz ? 'a lightning campaign' : `${w.weeks} week${w.weeks === 1 ? '' : 's'} of fighting`}, ${c.name}'s government has surrendered. Your troops seized ${money(loot)} in state assets. What are your terms?</p>
    <div class="decision-opts">${opts.map(([k, l, d, n], i) => `<button class="decision-opt" style="animation-delay:${0.15 + i * 0.08}s" data-action="peace" data-id="${id}" data-term="${k}"><b>${l}</b><small>${esc(d)}</small><small class="pos">${esc(n)}</small></button>`).join('')}</div>`, { locked: true });
}
function applyPeace(id, term) {
  const c = C(id), w = warWith(id);
  if (!w) return;
  G.wars = G.wars.filter(x => x !== w);
  G.money += c.wealth * 2;
  addStab(4, `Victory over ${c.name}`);
  c.war = null; c.puppet = false; c.annexed = false; c.reparations = null;
  if (term === 'annex') {
    c.owner = 'player'; c.annexed = true; c.ally = false; c.trade = false; c.relation = w.wasRival ? 20 : -50;
    addTension(w.wasRival ? 10 : 18); worldRel(-8, id);
    addStab(-Math.min(6, Math.round(c.def / 15)), `Annexation of ${c.name}`);
  } else if (term === 'puppet') {
    c.owner = null; c.puppet = true; c.ally = true; c.trade = true; c.relation = 70;
    addTension(8); worldRel(-4, id);
  } else if (term === 'friendly') {
    c.owner = null; c.ally = true; c.trade = true; c.relation = 75;
    addTension(4); worldRel(-2, id); addStab(3, `New friendly government in ${c.name}`);
  } else {
    c.owner = null; c.relation = -45; c.reparations = { amt: c.wealth * 2 + 3, until: G.turn + 10 };
    addTension(3); worldRel(-1, id);
  }
  const names = { annex: 'annexed', puppet: 'made a puppet state', friendly: 'given a friendly government', reparations: 'forced to pay reparations' };
  timeline(`${c.name} ${names[term]}.`);
  log(`${c.name} ${names[term]}.`);
  G.events.push({ type: 'peace_terms', c: id, term });
  closeModal();
  syncDefcon(); refresh();
  setTimeout(() => showNextDecision(), 500);
}

// ---------- Drawing the war on the globe ----------
let warLoop = null;
function ensureWarLoop() {
  if (warLoop) return;
  warLoop = setInterval(() => {
    if (!G || !G.wars || !G.wars.length) { clearInterval(warLoop); warLoop = null; requestGlobe(); return; }
    if ($('#screen-game').classList.contains('active')) renderWarOnly();
  }, 90);
}
// ---------- Spherical helpers ----------
const R2D = 180 / Math.PI, D2R = Math.PI / 180;
function bearing(a, b) {
  const f1 = a[1] * D2R, f2 = b[1] * D2R, dl = (b[0] - a[0]) * D2R;
  return Math.atan2(Math.sin(dl) * Math.cos(f2), Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl));
}
function destination(a, brg, dist) {
  const f1 = a[1] * D2R, l1 = a[0] * D2R;
  const f2 = Math.asin(Math.sin(f1) * Math.cos(dist) + Math.cos(f1) * Math.sin(dist) * Math.cos(brg));
  const l2 = l1 + Math.atan2(Math.sin(brg) * Math.sin(dist) * Math.cos(f1), Math.cos(dist) - Math.sin(f1) * Math.sin(f2));
  return [((l2 * R2D + 540) % 360) - 180, f2 * R2D];
}
function angDiff(a, b) { let d = Math.abs(a - b) % (2 * Math.PI); return d > Math.PI ? 2 * Math.PI - d : d; }
function sampleInside(feature, n) {
  const b = d3.geoBounds(feature), pts = [];
  let l0 = b[0][0], l1 = b[1][0];
  if (l1 < l0) l1 += 360;
  for (let i = 0; i < n * 40 && pts.length < n; i++) {
    const p = [((l0 + Math.random() * (l1 - l0) + 540) % 360) - 180, b[0][1] + Math.random() * (b[1][1] - b[0][1])];
    if (d3.geoContains(feature, p)) pts.push(p);
  }
  return pts;
}
function along(path, t) {
  // position at fraction t along a list of points
  const segs = [];
  let tot = 0;
  for (let i = 1; i < path.length; i++) { const d = d3.geoDistance(path[i - 1], path[i]); segs.push(d); tot += d; }
  let want = clamp(t, 0, 1) * tot;
  for (let i = 0; i < segs.length; i++) {
    if (want <= segs[i] || i === segs.length - 1) return d3.geoInterpolate(path[i], path[i + 1])(segs[i] ? clamp(want / segs[i], 0, 1) : 1);
    want -= segs[i];
  }
  return path[path.length - 1];
}

// ---------- Divisions: each flag has its own route into the country ----------
function ensureDivs(w) {
  if (w.divs) return;
  const feature = COUNTRIES.find(d => d.id === w.c).feature;
  const n = clamp(Math.round(w.my / 9), 3, 12);
  // objectives: real cities first, then random places inside the country
  const cities = (window.CITIES || []).map(c => [c[1], c[2]]).filter(p => d3.geoContains(feature, p));
  const pts = cities.concat(sampleInside(feature, 80));
  if (!pts.length) pts.push(w.B);
  const axis = bearing(w.E, w.B);
  const scored = pts.map(p => ({ p, b: bearing(w.E, p), d: d3.geoDistance(w.E, p) }));
  // spread the divisions across the directions the country lies in
  const spread = Math.min(Math.PI * 0.9, Math.max(0.5, ...scored.map(x => angDiff(x.b, axis))));
  // starting points along the border near the landing / crossing point
  const border = ringPoints(feature, 1).filter(p => d3.geoDistance(p, w.E) < Math.max(0.02, Math.min(0.06, scored.reduce((m, x) => Math.max(m, x.d), 0) * 0.35)));
  w.divs = [];
  for (let k = 0; k < n; k++) {
    const target = axis + (n === 1 ? 0 : (k / (n - 1) - 0.5) * 2 * spread * 0.85);
    const sector = scored.filter(x => angDiff(x.b, target) < spread / n + 0.25);
    const pool = sector.length ? sector : scored;
    const obj = pool.reduce((a, x) => (x.d > a.d ? x : a), pool[0]).p;
    const mids = pool.filter(x => x.d < d3.geoDistance(w.E, obj) * 0.7 && x.d > 0.002);
    const mid = mids.length ? pick(mids).p : d3.geoInterpolate(w.E, obj)(0.5);
    const start = border.length ? border[Math.floor((k + 0.5) / n * border.length)] : w.E;
    w.divs.push({ path: [start, mid, obj], speed: rand(0.78, 1.15), ph: Math.random() * 6.28 });
  }
}
function divT(w, d, now) {
  const base = clamp(w.shown, 0, 100) / 100;
  if (base >= 0.999) return 1;
  const wig = Math.sin(now / 1700 + d.ph) * 0.012;
  return clamp(base * d.speed + wig, 0.02, 1);
}
// The occupied zone: a shape stretched around where each division has reached
function occupiedZone(w, positions) {
  const reach = positions.map(p => ({ b: bearing(w.E, p), d: d3.geoDistance(w.E, p) }));
  const maxD = Math.max(0.004, ...reach.map(r => r.d));
  const ring = [];
  for (let i = 0; i < 72; i++) {
    const th = i / 72 * 2 * Math.PI;
    let sw = 0, sd = 0;
    for (const r of reach) { const wt = Math.exp(-Math.pow(angDiff(th, r.b) / 0.45, 2)) + 0.002; sw += wt; sd += wt * r.d; }
    const d = Math.max(maxD * 0.22, (sd / sw) * 1.12 + 0.004);
    ring.push(destination(w.E, th, d));
  }
  ring.push(ring[0]);
  let poly = { type: 'Polygon', coordinates: [ring] };
  if (d3.geoArea(poly) > 2 * Math.PI) poly = { type: 'Polygon', coordinates: [ring.slice().reverse()] };
  return poly;
}

function warLayer(now) {
  if (!G || !G.wars || !G.wars.length) return '';
  let out = '';
  const zs = clamp(Math.sqrt(Globe.zoom), 1, 2.4);
  const fw = 10 * zs;
  for (const w of G.wars) {
    ensureDivs(w);
    if (w.blitz) w.shown = clamp((now - w.t0) / 3800 * 100, 0, 100);
    else w.shown += (Math.max(0, w.progress) - w.shown) * 0.05;
    const c = C(w.c), id = w.c.replace(/[^a-z0-9-]/gi, '');
    const done = w.won || w.shown >= 99.5;
    const d = COUNTRIES.find(x => x.id === w.c);
    const feat = Globe.hi && Globe.zoom >= 2 && Globe.hi[w.c] ? Globe.hi[w.c] : d.feature;
    const cpath = Globe.path(feat);
    // sea landing / border crossing arrow
    const arrow = Globe.path({ type: 'LineString', coordinates: [w.A, w.E] });
    if (arrow) out += `<path class="war-arrow" d="${arrow}" style="stroke:${P().color}"/>`;
    const pos = w.divs.map(dv => along(dv.path, divT(w, dv, now)));
    // occupied land, outlined in red
    if (cpath) {
      const zpath = done ? cpath : Globe.path(occupiedZone(w, pos));
      if (zpath) {
        out += `<clipPath id="wc-${id}"><path d="${cpath}"/></clipPath><clipPath id="wz-${id}"><path d="${zpath}"/></clipPath>`;
        out += `<path class="occ-zone" d="${zpath}" clip-path="url(#wc-${id})" style="fill:${P().color}"/>`;
        out += `<path class="occ-hatch" d="${zpath}" clip-path="url(#wc-${id})"/>`;
        if (!done) out += `<path class="occ-front" d="${zpath}" clip-path="url(#wc-${id})"/>`;
        out += `<path class="occ-border" d="${cpath}" clip-path="url(#wz-${id})"/>`;
      }
    }
    // each division's own route
    const alive = Math.max(1, Math.min(w.divs.length, Math.round(w.my / 9)));
    w.divs.forEach((dv, k) => {
      if (k >= alive) return;
      const t = divT(w, dv, now);
      const trail = [];
      for (let i = 0; i <= 8; i++) trail.push(along(dv.path, t * i / 8));
      const tp = Globe.path({ type: 'LineString', coordinates: trail });
      if (tp) out += `<path class="div-trail" d="${tp}" style="stroke:${P().color}"/>`;
    });
    // enemy divisions dig in just ahead of yours
    const enemyN = done ? 0 : clamp(Math.round(w.en / 9), 1, 12);
    const marks = [];
    for (let k = 0; k < enemyN; k++) {
      const dv = w.divs[k % w.divs.length];
      const t = divT(w, dv, now) + 0.07 + 0.08 * Math.floor(k / w.divs.length);
      if (t >= 1) continue;
      marks.push({ ll: along(dv.path, t), id: c.id, cls: 'enemy', k });
    }
    w.divs.forEach((dv, k) => { if (k < alive) marks.push({ ll: pos[k], id: G.side, cls: 'mine', k }); });
    // draw farther ones first so nearer flags overlap them
    const drawn = marks.filter(m => visible(m.ll)).map(m => ({ ...m, p: Globe.proj(m.ll) })).sort((a, b) => a.p[1] - b.p[1]);
    for (const m of drawn) {
      const wob = Math.sin(now / 600 + m.k * 1.7) * 1.2;
      out += `<g transform="translate(${(m.p[0] + wob).toFixed(1)},${m.p[1].toFixed(1)})"><g class="bob" style="animation-delay:${((m.k * 0.23) % 1).toFixed(2)}s">${flagToken(m.id, fw, m.cls)}</g></g>`;
    }
    // fighting where the two sides meet
    if (!done) {
      const tick = Math.floor(now / 260);
      for (let k = 0; k < Math.min(4, alive); k++) {
        const r = Math.sin((tick + k * 7.3) * 12.9898) * 43758.5453, f = r - Math.floor(r);
        if (f < 0.35) continue;
        const dv = w.divs[(tick + k) % alive];
        const ll = along(dv.path, divT(w, dv, now) + 0.035);
        if (!visible(ll)) continue;
        const q = Globe.proj(ll);
        out += `<circle class="blast-small" cx="${(q[0] + (f - 0.5) * 8).toFixed(1)}" cy="${(q[1] - 6 + f * 4).toFixed(1)}" r="${((2 + f * 4) * zs).toFixed(1)}"/>`;
      }
    } else if (visible(w.B)) {
      const pB = Globe.proj(w.B);
      out += `<g transform="translate(${pB[0].toFixed(1)},${pB[1].toFixed(1)})" class="victory-flag">${flagToken(G.side, 22 * zs, 'mine big')}</g>`;
    }
  }
  return out;
}

// ---------- Country panel additions ----------
function warPanelHTML(id) {
  const w = warWith(id); if (!w) return '';
  const c = C(id), pct = Math.max(0, Math.round(w.progress));
  return `<div class="war-panel">
    <div class="war-flags">${flagImg(G.side)}<b>⚔️ At war</b>${flagImg(id)}</div>
    <div class="war-bar"><i style="width:${pct}%"></i></div>
    <p class="note">${w.blitz ? 'Your troops are racing to the capital.' : `Week ${w.weeks + 1} of the war. You hold ${pct}% of ${esc(c.name)}. Your strength ${Math.round(w.my)} vs. theirs ${Math.round(w.en)}. You don't command the troops directly: recruit more units and appoint good generals to help them.`}</p>
    ${w.blitz ? '' : `<button class="btn" data-action="sue-peace" data-id="${id}">🕊️ Sue for peace (end the war)</button>`}
  </div>`;
}

// ---------- Report lines ----------
function warReport(e, news, post, react) {
  const p = P();
  const nm = id => C(id).name;
  switch (e.type) {
    case 'war_start':
      news.push(`${p.adj.toUpperCase()} TROOPS INVADE ${nm(e.c).toUpperCase()}`);
      post(`${p.short} just invaded ${nm(e.c)}. ${e.hard ? 'This is not going to be quick.' : 'Praying for everyone there.'} ${tag(nm(e.c))}`, 'tanks', true);
      react(e.c, `"We will defend every inch of our homeland."`);
      break;
    case 'war_turn':
      news.push(e.d >= 0 ? `${p.adj} forces push deeper into ${nm(e.c)}` : `${nm(e.c)} counterattack throws back ${p.adj} troops`);
      if (chance(0.5)) post(e.d >= 0 ? `Week ${e.pct}% of ${nm(e.c)} gone. When does this end? #${nm(e.c).replace(/\W/g, '')}War` : `${nm(e.c)} is actually holding the line?? #${nm(e.c).replace(/\W/g, '')}War`);
      break;
    case 'war_won':
      news.push(e.blitz ? `${nm(e.c).toUpperCase()} FALLS IN DAYS AS ${p.adj.toUpperCase()} ARMOR SWEEPS IN` : `${nm(e.c).toUpperCase()} SURRENDERS TO ${p.short.toUpperCase()}`);
      post(`${nm(e.c)} surrendered. Just like that. ${tag(nm(e.c))}`, 'tanks', true);
      break;
    case 'war_lost':
      news.push(`${p.adj} army routed in ${nm(e.c)}`);
      post(`${p.short} got beaten in ${nm(e.c)}. Bring the troops home. #BringThemHome`);
      react(e.c, `"The invaders have been driven from our land."`);
      break;
    case 'war_peace':
      news.push(`${p.short} and ${nm(e.c)} sign peace deal`);
      break;
    case 'peace_terms': {
      const t = { annex: `${p.short} annexes ${nm(e.c)}; borders redrawn`, puppet: `${nm(e.c)} becomes ${p.adj} puppet state`, friendly: `New ${p.adj}-backed government sworn in in ${nm(e.c)}`, reparations: `${nm(e.c)} forced to pay war reparations to ${p.short}` }[e.term];
      news.push(t);
      if (e.term === 'annex') { react(e.c, `"Our nation will rise again."`); post(`They just redrew the map. ${nm(e.c)} is part of ${p.short} now?? 🗺️`, null, true); }
      break;
    }
  }
}

// ---------- Hooks ----------
Object.assign(actions, {
  peace: b => applyPeace(b.dataset.id, b.dataset.term),
  'sue-peace': b => suePeace(b.dataset.id),
});
countryActions.invade = id => startWar(id);

// One outline around your homeland plus annexed land, so the old border disappears
let realmCache = { key: '' };
function realmOutline(useHi, path) {
  const svg = $('#map');
  const ann = G && !G.civilWar ? Object.values(G.countries).filter(c => c.annexed && c.owner === 'player') : [];
  svg.classList.toggle('has-realm', ann.length > 0);
  if (!ann.length) return '';
  const isos = new Set([SIDE_ISO[G.side], ...ann.map(c => c.id.slice(1))]);
  const topo = useHi && window.WORLD50 ? WORLD50 : WORLD.topo;
  const key = (topo === WORLD.topo ? 'lo:' : 'hi:') + [...isos].sort().join(',');
  if (realmCache.key !== key) realmCache = { key, geo: topojson.merge(topo, topo.objects.countries.geometries.filter(g => isos.has(g.id))) };
  return path(realmCache.geo) || '';
}
// Cheap redraw of only the troops layer, used while a war is animating
function renderWarOnly() { if (Globe.proj && $('#war')) $('#war').innerHTML = warLayer(performance.now()); }
