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
function warLayer(now) {
  if (!G || !G.wars || !G.wars.length) return '';
  let out = '';
  const zs = clamp(Math.sqrt(Globe.zoom), 1, 2.4);
  for (const w of G.wars) {
    // smooth movement of the front line
    if (w.blitz) w.shown = clamp((now - w.t0) / 3600 * 100, 0, 100);
    else w.shown += (Math.max(0, w.progress) - w.shown) * 0.06;
    const F = d3.geoInterpolate(w.E, w.B)(clamp(w.shown, 0, 100) / 100 * 0.92);
    const arrow = Globe.path({ type: 'LineString', coordinates: [w.A, w.E, F] });
    if (arrow) out += `<path class="war-arrow" d="${arrow}" style="stroke:${P().color}"/>`;
    if (!visible(F)) continue;
    const pF = Globe.proj(F), pA = Globe.proj(w.A), pB = visible(w.B) ? Globe.proj(w.B) : null;
    let dx = (pB ? pB[0] : pF[0]) - pA[0], dy = (pB ? pB[1] : pF[1]) - pA[1];
    const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    const px = -dy, py = dx;
    const s = 15 * zs, fw = 11 * zs;
    const c = C(w.c);
    const nMine = clamp(Math.round(w.my / 9), 2, 12);
    const nEn = w.blitz ? clamp(Math.round(w.en / 4 * (1 - w.shown / 100)), 0, 6) : clamp(Math.round(w.en / 9), 1, 12);
    const place = (n, side, id, cls) => {
      const cols = Math.min(4, n);
      for (let i = 0; i < n; i++) {
        const row = Math.floor(i / cols), col = i % cols;
        const off = (col - (cols - 1) / 2) * s;
        const back = 10 * zs + row * s * 0.9;
        const x = pF[0] + side * dx * back + px * off, y = pF[1] + side * dy * back + py * off;
        out += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><g class="bob" style="animation-delay:${((i * 0.17) % 1).toFixed(2)}s">${flagToken(id, fw, cls)}</g></g>`;
      }
    };
    place(nEn, 1, c.id, 'enemy');
    place(nMine, -1, G.side, 'mine');
    // battle flashes along the front
    if (!w.won && !(w.blitz && w.shown >= 100)) {
      const tick = Math.floor(now / 280);
      for (let k = 0; k < 3; k++) {
        const r = Math.sin((tick + k * 7.3) * 12.9898) * 43758.5453; const f = r - Math.floor(r);
        const off = (f - 0.5) * s * 4, x = pF[0] + px * off + dx * (f * 6 - 3), y = pF[1] + py * off + dy * (f * 6 - 3);
        out += `<circle class="blast-small" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(3 + f * 5) * zs}"/>`;
      }
    } else if (pB) {
      out += `<g transform="translate(${pB[0].toFixed(1)},${pB[1].toFixed(1)})" class="victory-flag">${flagToken(G.side, 24 * zs, 'mine big')}</g>`;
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
