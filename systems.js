'use strict';
/* =====================================================================
   CATMMANDER - extra systems: nation AI, armed forces, generals,
   power paths & decisions, newspaper, social feed people, avatars.
   Loaded after game.js.
   ===================================================================== */

// =====================================================================
//  GENERATED AVATARS (illustrated faces; no real people)
// =====================================================================
function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function seeded(seed) {
  let s = seed || 1;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SKIN = ['#f9d7c0', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#ffdbac', '#d4a07a'];
const HAIRC = ['#1f1a17', '#3b2a20', '#6b4423', '#a0522d', '#d6b370', '#e8d8a8', '#8a8a8a', '#c44b2b', '#111111'];
const BGC = ['#93c5fd', '#fca5a5', '#fde68a', '#a7f3d0', '#c4b5fd', '#fbcfe8', '#bae6fd', '#d9f99d', '#fed7aa', '#e5e7eb'];
const SHIRT = ['#1d4ed8', '#b91c1c', '#065f46', '#374151', '#7c3aed', '#0f766e', '#be185d', '#f59e0b', '#111827'];
function avatarSVG(seedStr, opts = {}) {
  const r = seeded(hashStr(seedStr));
  const P_ = a => a[Math.floor(r() * a.length)];
  const skin = P_(SKIN), hair = P_(HAIRC), bg = opts.bg || P_(BGC), shirt = opts.shirt || P_(SHIRT);
  const style = Math.floor(r() * 6);
  const glasses = r() < 0.25, beard = !opts.noBeard && r() < 0.2 && style !== 1 && style !== 2;
  const smile = 30.5 + r() * 2;
  let back = '', front = '';
  if (style === 1) back = `<path d="M10 26 Q8 9 24 8 Q40 9 38 26 L39 42 L9 42 Z" fill="${hair}"/>`;
  if (style === 2) back = `<circle cx="24" cy="7" r="5" fill="${hair}"/>`;
  if (style === 4) front = `<g fill="${hair}">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<circle cx="${(13 + i * 2.8).toFixed(1)}" cy="${(12 + Math.sin(i) * 1.5).toFixed(1)}" r="4"/>`).join('')}</g>`;
  else if (style === 0) front = `<path d="M13 19 Q13 8.5 24 8.5 Q35 8.5 35 19 Q32 13 24 13 Q16 13 13 19Z" fill="${hair}"/>`;
  else if (style === 1 || style === 2) front = `<path d="M13 21 Q12 8.5 24 8.5 Q36 8.5 35 21 Q30 12 22 14 Q16 15 13 21Z" fill="${hair}"/>`;
  else if (style === 5) front = `<path d="M13 20 Q12 8 25 8.5 Q36 9.5 35 19 Q28 12 18 15 Z" fill="${hair}"/>`;
  else front = `<path d="M15 14 Q24 9.5 33 14" stroke="${hair}" stroke-width="1.6" fill="none" opacity=".45"/>`;
  return `<svg viewBox="0 0 48 48" class="avatar-svg" aria-hidden="true"><rect width="48" height="48" fill="${bg}"/>${back}
    <path d="M7 48 Q9 36 24 35 Q39 36 41 48Z" fill="${shirt}"/>
    <rect x="20" y="28" width="8" height="8" fill="${skin}"/>
    <ellipse cx="12.6" cy="23" rx="2" ry="3" fill="${skin}"/><ellipse cx="35.4" cy="23" rx="2" ry="3" fill="${skin}"/>
    <ellipse cx="24" cy="21" rx="11" ry="13" fill="${skin}"/>
    ${front}
    <circle cx="19.5" cy="22" r="1.3" fill="#1f2937"/><circle cx="28.5" cy="22" r="1.3" fill="#1f2937"/>
    <path d="M17 19 l4 -.6 M27 18.4 l4 .6" stroke="${hair}" stroke-width="1.1" stroke-linecap="round"/>
    <path d="M24 23 l-1.2 4 h2" stroke="rgba(0,0,0,.25)" stroke-width=".9" fill="none"/>
    ${beard ? `<path d="M14 25 Q15 36.5 24 36.5 Q33 36.5 34 25 Q30 31.5 24 31.5 Q18 31.5 14 25Z" fill="${hair}"/>` : ''}
    <path d="M20.5 29 Q24 ${smile.toFixed(1)} 27.5 29" stroke="#7f1d1d" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    ${glasses ? '<g fill="none" stroke="#111" stroke-width=".9"><circle cx="19.5" cy="22" r="3.2"/><circle cx="28.5" cy="22" r="3.2"/><path d="M22.7 22 h2.6"/></g>' : ''}
  </svg>`;
}
// Swap any general photo that fails to load for an illustrated portrait.
document.addEventListener('error', e => {
  const el = e.target;
  if (el && el.tagName === 'IMG' && el.dataset && el.dataset.fallback) {
    const span = document.createElement('span');
    span.className = el.className;
    span.innerHTML = avatarSVG(el.dataset.fallback, { noBeard: true, shirt: '#3f4f2f' });
    el.replaceWith(span);
  }
}, true);

// =====================================================================
//  SOCIAL MEDIA PEOPLE
// =====================================================================
const FIRSTS = ['Jessica', 'Mike', 'Tyler', 'Ashley', 'Marcus', 'Priya', 'Jordan', 'Emily', 'Carlos', 'Hannah', 'Kevin', 'Aaliyah', 'Brandon', 'Sofia',
  'Derek', 'Mei', 'Luis', 'Rachel', 'Andre', 'Olivia', 'Wei', 'Fatima', 'Jake', 'Megan', 'Raj', 'Chloe', 'Daniel', 'Grace', 'Omar', 'Lily', 'Ethan',
  'Nina', 'Hiroshi', 'Zoe', 'Diego', 'Amara', 'Ben', 'Kayla', 'Liam', 'Yuki'];
const LASTS = ['Moreno', 'Thompson', 'Nguyen', 'Patel', 'Johnson', 'Kim', 'Garcia', 'Williams', 'Okafor', 'Chen', 'Rossi', 'Brown', 'Ali', 'Murphy',
  'Wang', 'Silva', 'Novak', 'Lee', 'Hughes', 'Fischer', 'Reyes', 'Clarke', 'Sato', 'Mendes', 'Carter', 'Zhang', 'Dubois', 'Ivanova'];
const NEWS_ORGS = [
  { n: 'The Global Dispatch', h: 'GlobalDispatch', v: true, org: true, color: '#111827', short: 'GD' },
  { n: 'GNN Breaking News', h: 'GNNBreaking', v: true, org: true, color: '#b91c1c', short: 'GNN' },
  { n: 'World Wire', h: 'WorldWire', v: true, org: true, color: '#1d4ed8', short: 'WW' },
];
function makePeople() {
  const used = new Set(), people = [];
  while (people.length < 40) {
    const f = pick(FIRSTS), l = pick(LASTS);
    if (used.has(f + l)) continue;
    used.add(f + l);
    const h = pick([`${f}${l}`, `${f.toLowerCase()}_${l.toLowerCase()}`, `${f.toLowerCase()}${l[0].toLowerCase()}${randi(10, 99)}`,
      `${f.toLowerCase()}${l.toLowerCase()}${randi(1, 9)}`, `real${f}${l[0]}`, `${f}_${l}${randi(80, 99)}`]);
    const n = chance(0.15) ? `${f} ${l} ${pick(['🇺🇸', '🌻', '✨', '🏳️', '☕', '🎮', '🐾', '📚'])}` : chance(0.2) ? `${f.toLowerCase()} ${l[0].toLowerCase()}.` : `${f} ${l}`;
    people.push({ n, h, v: chance(0.08) });
  }
  return people;
}
function pickPerson() {
  if (!G.people) G.people = makePeople();
  return pick(G.people);
}
function casualize(t) {
  if (chance(0.35)) t = t.charAt(0).toLowerCase() + t.slice(1);
  if (chance(0.3)) t = t.replace(/[.!]$/, '');
  if (chance(0.15)) t += pick([' lol', ' ngl', ' tbh', ' 😭', ' fr', ' smh']);
  return t;
}

// =====================================================================
//  ARMED FORCES
// =====================================================================
const TANK_ICON = '<svg viewBox="0 0 36 22" class="unit-svg"><rect x="2" y="13" width="28" height="7" rx="3.5" fill="#3f4a2a"/><g fill="#1f2414"><circle cx="7" cy="16.5" r="2"/><circle cx="13" cy="16.5" r="2"/><circle cx="19" cy="16.5" r="2"/><circle cx="25" cy="16.5" r="2"/></g><rect x="6" y="9" width="21" height="5" rx="1" fill="#556b2f"/><rect x="10" y="4" width="11" height="6" rx="2" fill="#6b7f3a"/><rect x="20" y="5.8" width="15" height="2.2" rx="1" fill="#6b7f3a"/></svg>';
const UNITS = [
  { key: 'soldiers', name: 'Infantry Division', icon: '🪖', cost: 6, upkeep: 0.2, power: 1, kind: 'land', desc: '10,000 soldiers. +1 land strength. Holds conquered land.' },
  { key: 'tanks', name: 'Tank Battalion', icon: TANK_ICON, cost: 10, upkeep: 0.4, power: 2, kind: 'land', desc: '+2 land strength. Great for invading neighbors.' },
  { key: 'ships', name: 'Warship', icon: '🚢', cost: 18, upkeep: 0.8, power: 3, kind: 'naval', desc: '+3 naval power. Needed to invade countries across the sea.' },
  { key: 'planes', name: 'Fighter Squadron', icon: '✈️', cost: 14, upkeep: 0.5, power: 2, kind: 'air', desc: '+2 air power. Supports every invasion.' },
];
function genOn(id) { return !!G.generals && Object.values(G.generals).includes(id); }
function unitCost(u) {
  let c = u.cost;
  if (G.paths && G.paths.military >= 50) c *= 0.85;
  if (leaderIs('military')) c *= 0.75;
  if (u.key === 'soldiers' && genOn('zhude')) c *= 0.7;
  if (u.key === 'planes' && (genOn('arnold') || genOn('liuyalou'))) c *= 0.7;
  if (u.key === 'ships' && genOn('xiaojinguang')) c *= 0.7;
  return Math.max(1, Math.round(c));
}
function landPower() { return G.units.soldiers * 1 + G.units.tanks * 2 * (genOn('suyu') ? 1.5 : 1); }
function airPower() { return G.units.planes * 2 * (genOn('doolittle') || genOn('wanghai') ? 2 : 1); }
function navalPower() { return G.units.ships * 3 * (genOn('nimitz') || genOn('liuhuaqing') ? 1.5 : 1) + G.b.subbase * 3; }
function isNeighborOfMe(c) {
  const mine = new Set([G.side, ...Object.values(G.countries).filter(x => x.owner === 'player').map(x => x.id)]);
  return (NEIGHBORS[c.id] || []).some(n => mine.has(n));
}
function invasionStrength(c) {
  let m = militaryStrength();
  if (!isNeighborOfMe(c)) {
    let need = 15 + c.def * 0.6;
    if (genOn('macarthur')) need *= 0.5;
    m *= clamp(navalPower() / need, 0.3, 1.15);
    if (genOn('halsey')) m *= 1.15;
  }
  return m;
}
function recruit(key, n) {
  const u = UNITS.find(x => x.key === key);
  const cost = unitCost(u) * n;
  if (G.money < cost) return;
  G.money -= cost; G.units[key] += n;
  G.events.push({ type: 'recruit', key, n });
  log(`Recruited ${n}× ${u.name}.`);
  toast(`${u.name} ×${n} ready.`);
  Sound.good();
  refresh();
  openEconomy('military');
}
function invasionLosses(won, overseas) {
  const mult = (won ? 1 : 2) * (genOn('bradley') || genOn('liubocheng') ? 0.5 : 1);
  const lose = (k, f) => { const n = Math.min(G.units[k], Math.round(G.units[k] * f * mult + (chance(0.5) ? 1 : 0))); G.units[k] -= n; return n; };
  const l = { soldiers: lose('soldiers', rand(0.05, 0.12)), tanks: lose('tanks', rand(0.03, 0.1)), planes: lose('planes', rand(0, 0.06)), ships: overseas ? lose('ships', rand(0, 0.08)) : 0 };
  const parts = [];
  if (l.soldiers) parts.push(`${l.soldiers} divisions`); if (l.tanks) parts.push(`${l.tanks} tanks`);
  if (l.planes) parts.push(`${l.planes} squadrons`); if (l.ships) parts.push(`${l.ships} ships`);
  return parts.length ? 'Lost ' + parts.join(', ') + '.' : 'No units lost.';
}
function militaryTabHTML() {
  const cards = UNITS.map(u => {
    const cost = unitCost(u);
    const b = n => `<button class="btn ${n === 1 ? 'primary' : ''}" data-action="recruit" data-key="${u.key}" data-n="${n}" ${G.money < cost * n ? 'disabled' : ''}>${n === 1 ? (u.key === 'soldiers' ? 'Recruit' : 'Build') : '×' + n + ' (' + money(cost * n) + ')'}</button>`;
    return `<div class="card"><div class="icon">${u.icon}</div><h4>${esc(u.name)}</h4>
      <div class="meta">${money(cost)} · upkeep ${money(u.upkeep)}/wk · have: <b>${G.units[u.key]}</b></div>
      <div class="desc">${esc(u.desc)}</div><div class="btns">${b(1)}${b(5)}${b(10)}</div></div>`;
  }).join('');
  return `<div class="stat-grid">
      <div class="stat"><small>Land power</small><b>${Math.round(landPower())}</b></div>
      <div class="stat"><small>Air power</small><b>${Math.round(airPower())}</b></div>
      <div class="stat"><small>Naval power</small><b>${Math.round(navalPower())}</b></div>
      <div class="stat"><small>Military strength</small><b>${militaryStrength()}</b></div>
    </div>
    <p class="note">Neighbors can be invaded over land. Countries across the sea need a navy: without enough warships, overseas invasions are much weaker. Invasions cost some units.</p>
    <div class="cards">${cards}</div>`;
}

// =====================================================================
//  GENERALS (historical commanders, public-domain photos from Wikimedia Commons)
// =====================================================================
const GENERALS = {
  usa: {
    army: [
      { id: 'patton', name: 'George S. Patton', note: 'Commanded the U.S. Third Army in World War II.', trait: 'Blitzkrieg', fx: '+25% invasion strength.' },
      { id: 'eisenhower', name: 'Dwight D. Eisenhower', note: 'Supreme Allied Commander in Europe, WWII.', trait: 'Coalition builder', fx: '+10% strength and allies grow friendlier every week.' },
      { id: 'macarthur', name: 'Douglas MacArthur', note: 'Led the Pacific island-hopping campaign.', trait: 'Island hopper', fx: 'Overseas invasions need half as many warships.' },
      { id: 'bradley', name: 'Omar Bradley', note: 'Known as "the GI\'s General".', trait: 'Careful planner', fx: 'Invasion losses halved.' },
    ],
    navy: [
      { id: 'nimitz', name: 'Chester W. Nimitz', note: 'Commander of the U.S. Pacific Fleet, WWII.', trait: 'Carrier doctrine', fx: 'Warships give 50% more naval power.' },
      { id: 'halsey', name: 'William F. Halsey', note: 'Aggressive WWII fleet commander.', trait: 'Bull', fx: '+15% strength for overseas invasions.' },
      { id: 'spruance', name: 'Raymond A. Spruance', note: 'Victor at the Battle of Midway.', trait: 'Calm and steady', fx: 'Warship upkeep halved.' },
      { id: 'rickover', name: 'Hyman G. Rickover', note: 'Father of the nuclear navy.', trait: 'Nuclear navy', fx: 'Submarine Bases cost 40% less.' },
    ],
    air: [
      { id: 'arnold', name: 'Henry "Hap" Arnold', note: 'Commanding General of the Army Air Forces, WWII.', trait: 'Air power pioneer', fx: 'Fighter squadrons cost 30% less.' },
      { id: 'lemay', name: 'Curtis LeMay', note: 'Led Strategic Air Command in the early Cold War.', trait: 'Strategic bombing', fx: 'Nuclear strikes do 15% more damage, but tension rises faster.' },
      { id: 'doolittle', name: 'James H. Doolittle', note: 'Led the 1942 Doolittle Raid.', trait: 'Daring raids', fx: 'Air power counts double.' },
    ],
  },
  china: {
    army: [
      { id: 'zhude', name: 'Zhu De', note: 'Founding commander-in-chief of the PLA.', trait: 'Founder of the army', fx: 'Infantry divisions cost 30% less.' },
      { id: 'pengdehuai', name: 'Peng Dehuai', note: 'Commanded Chinese forces in the Korean War.', trait: 'Fearless', fx: '+25% invasion strength.' },
      { id: 'liubocheng', name: 'Liu Bocheng', note: 'Marshal known as a master strategist.', trait: 'Master strategist', fx: 'Invasion losses halved.' },
      { id: 'suyu', name: 'Su Yu', note: 'Senior general famous for mobile warfare.', trait: 'Mobile warfare', fx: 'Tanks give 50% more strength.' },
      { id: 'helong', name: 'He Long', note: 'Marshal and early Red Army commander.', trait: 'Hold the ground', fx: 'Occupied countries rebel half as often.' },
      { id: 'yejianying', name: 'Ye Jianying', note: 'Marshal and veteran military statesman.', trait: 'Soldier-diplomat', fx: '+10% strength and allies grow friendlier every week.' },
    ],
    navy: [
      { id: 'xiaojinguang', name: 'Xiao Jinguang', note: 'First commander of the PLA Navy.', trait: 'First fleet', fx: 'Warships cost 30% less.' },
      { id: 'liuhuaqing', name: 'Liu Huaqing', note: 'Often called the father of China\'s modern navy.', trait: 'Blue-water navy', fx: 'Warships give 50% more naval power.' },
      { id: 'zhangaiping', name: 'Zhang Aiping', note: 'General who led defense science programs.', trait: 'Missile programs', fx: 'Submarine Bases cost 40% less.' },
    ],
    air: [
      { id: 'liuyalou', name: 'Liu Yalou', note: 'First commander of the PLA Air Force.', trait: 'Air force founder', fx: 'Fighter squadrons cost 30% less.' },
      { id: 'wanghai', name: 'Wang Hai', note: 'Korean War ace, later Air Force commander.', trait: 'Ace pilot', fx: 'Air power counts double.' },
    ],
  },
};
const ROLE_NAMES = { army: 'Army', navy: 'Navy', air: 'Air Force' };
function genById(id) { for (const s of Object.values(GENERALS)) for (const r of Object.values(s)) { const g = r.find(x => x.id === id); if (g) return g; } return null; }
function portrait(id, cls = 'portrait') { return `<img class="${cls}" src="img/generals/${id}.jpg" alt="" data-fallback="${id}">`; }

function renderBottomBar() {
  if (!G) return;
  ensurePolitics();
  const L = G.leader, st = stabState(), sv = Math.round(G.stability);
  const slot = (role) => {
    const g = G.generals[role] ? genById(G.generals[role]) : null;
    return `<button class="slot" data-action="pick-general" data-role="${role}">
      ${g ? portrait(g.id) : '<span class="portrait empty">+</span>'}
      <span class="slot-text"><small>${ROLE_NAMES[role]}</small><b>${g ? esc(g.name) : 'No commander'}</b><em>${g ? esc(g.trait) : 'Click to appoint'}</em></span>
    </button>`;
  };
  $('#bottombar').innerHTML = `
    <button class="slot leader" data-action="leader" title="State of the nation">
      <span class="portrait">${avatarSVG(L.seed, { noBeard: true, shirt: '#1f2937', bg: '#cbd5e1' })}</span>
      <span class="slot-text"><small>${esc(L.title)}</small><b>${esc(L.name)}</b>
        <span class="mini-stab"><i style="width:${sv}%;background:${st.color}"></i></span><em style="color:${st.color}">${G.civilWar ? 'Civil war!' : `${st.name} · ${sv}%`}</em></span>
    </button>
    ${G.civilWar ? `<button class="slot tool cw-slot" data-action="war-room"><span class="big-ico">⚔️</span><span class="slot-text"><small>Civil war</small><b>War Room</b><em>You hold ${Math.round(cwShare(G.civilWar.side) * 100)}% of the country</em></span></button>` : ''}
    ${slot('army')}${slot('navy')}${slot('air')}
    <button class="slot tool" data-action="open-economy" data-tab="military"><span class="big-ico">🪖</span><span class="slot-text"><small>Armed forces</small><b>${G.units.soldiers} div · ${G.units.tanks} tanks</b><em>${G.units.ships} ships · ${G.units.planes} squadrons</em></span></button>
    <button class="slot tool" data-action="power"><span class="big-ico">🏛️</span><span class="slot-text"><small>Power paths</small><b>${pathSummary()}</b><em>Who really runs things</em></span></button>`;
}
function openGeneralPicker(role) {
  const list = GENERALS[G.side][role];
  const cur = G.generals[role];
  const cards = list.map(g => `<div class="card gen-card ${cur === g.id ? 'done' : ''}">
      ${portrait(g.id, 'portrait big')}
      <h4>${esc(g.name)}</h4>
      <div class="meta">${esc(g.note)}</div>
      <div class="desc"><b>${esc(g.trait)}:</b> ${esc(g.fx)}</div>
      <div class="btns">${cur === g.id ? '<span class="pos">✔ In command</span>' :
        `<button class="btn primary" data-action="appoint" data-role="${role}" data-id="${g.id}" ${cur && G.money < 5 ? 'disabled' : ''}>${cur ? 'Replace ($5B)' : 'Appoint'}</button>`}</div>
    </div>`).join('');
  openModal(`Choose your ${ROLE_NAMES[role]} commander`, `<p class="note">Historical commanders. Each one gives a different bonus. Replacing a commander costs $5B.</p><div class="cards">${cards}</div>
    <p class="note" style="margin-top:1rem">Photos: public domain, via Wikimedia Commons. See img/generals/CREDITS.md.</p>`);
}
function appoint(role, id) {
  if (G.generals[role]) { if (G.money < 5) return; G.money -= 5; }
  G.generals[role] = id;
  const g = genById(id);
  log(`${g.name} now commands the ${ROLE_NAMES[role]}.`);
  G.events.push({ type: 'appoint', role, name: g.name });
  toast(`${g.name} takes command of the ${ROLE_NAMES[role]}.`);
  Sound.good();
  refresh();
  openGeneralPicker(role);
}

// =====================================================================
//  POWER PATHS & DECISIONS
// =====================================================================
function pathNames() {
  return G.side === 'usa'
    ? { intel: 'CIA', military: 'Pentagon', diplo: 'State Department', industry: 'Big Business' }
    : { intel: 'MSS', military: 'PLA generals', diplo: 'Foreign Ministry', industry: 'State Enterprises' };
}
const PATH_INFO = {
  intel: { icon: '🕵️', perk: '+1 intelligence operation per week.', take: 'Your leader is replaced by the agency\'s pick: +2 operations a week, agents rarely get caught, coups succeed more often. The world trusts you less.' },
  military: { icon: '🎖️', perk: 'Army units cost 15% less.', take: 'The generals take over: +30% military strength and units 25% cheaper, but tension rises every week.' },
  diplo: { icon: '🕊️', perk: 'Foreign aid gives 50% more relations.', take: 'A peace-making diplomat takes charge: tension drops sharply and arms treaties succeed more often.' },
  industry: { icon: '🏭', perk: '+10% income.', take: 'A business tycoon takes charge: +25% income.' },
};
function pathSummary() {
  const top = Object.entries(G.paths).sort((a, b) => b[1] - a[1])[0];
  return `${pathNames()[top[0]]} ${Math.round(top[1])}%`;
}
function leaderIs(path) { return !!G && !!G.leader && G.leader.path === path; }
function addPath(k, n) {
  G.paths[k] = clamp(G.paths[k] + n, 0, 100);
  const N = pathNames();
  if (n > 0 && G.paths[k] >= 50 && !G.perkSeen[k]) { G.perkSeen[k] = true; log(`${N[k]} reached 50%: ${PATH_INFO[k].perk}`); }
  if (G.paths[k] >= 100 && !G.takeoverAsked[k] && !G.leader.path) {
    G.takeoverAsked[k] = true;
    G.queue.unshift(takeoverDecision(k));
  }
}
const CN_SURN = ['Zhao', 'Qian', 'Sun', 'Zhou', 'Wu', 'Zheng', 'Feng', 'Chen', 'Han', 'Yang', 'Xu', 'Gao', 'Lu', 'Tang'];
const CN_GIVEN = ['Wenjun', 'Haoran', 'Jianhua', 'Mingyu', 'Zhiwei', 'Guoqiang', 'Yifan', 'Lihua', 'Junjie', 'Xiaoming', 'Weidong', 'Jiahui'];
const US_FIRST = ['Robert', 'Linda', 'James', 'Patricia', 'Michael', 'Karen', 'Thomas', 'Susan', 'Richard', 'Margaret', 'Walter', 'Diane'];
const US_LAST = ['Whitmore', 'Hargrove', 'Caldwell', 'Pemberton', 'Ashford', 'Delaney', 'Brannigan', 'Sutherland', 'Holloway', 'Kensington'];
function fakeLeaderName() { return G.side === 'usa' ? `${pick(US_FIRST)} ${pick(US_LAST)}` : `${pick(CN_SURN)} ${pick(CN_GIVEN)}`; }
function takeoverDecision(k) {
  const N = pathNames(), title = G.leader.title;
  const T = {
    intel: [`The ${N.intel} wants to replace the ${title}`, `"The ${title} is weak," says the ${N.intel} director. "With your blessing, we will quietly remove them and install someone who understands how the world really works."`, `Let the ${N.intel} replace the ${title}`],
    military: [`The generals demand emergency rule`, `Senior commanders say the ${title} cannot keep the nation safe. They propose that the military take direct control "until the crisis ends."`, `Hand power to the military`],
    diplo: [`Diplomats propose a peace government`, `Respected diplomats propose that a Nobel-nominated peacemaker lead the government and end the arms race.`, `Install the peace government`],
    industry: [`Business leaders want to run the country`, `The nation's richest executives propose that a billionaire tycoon take over: "Run the country like a company."`, `Put the tycoon in charge`],
  }[k];
  return {
    title: T[0], icon: PATH_INFO[k].icon, text: T[1] + `<br><br><b>Effect:</b> ${PATH_INFO[k].take}`,
    options: [
      { label: T[2], note: k === 'intel' ? 'You choose the new leader' : 'New leader', fn: () => (k === 'intel' ? G.queue.unshift(leaderPickDecision()) : replaceLeader(k)) },
      { label: 'Refuse', note: `${N[k]} -40`, fn: () => { G.paths[k] = 60; G.takeoverAsked[k] = false; } },
    ],
  };
}
function replaceLeader(k) {
  const old = G.leader.name;
  const titles = { intel: 'Director', military: 'General', diplo: 'Ambassador', industry: '' };
  const name = fakeLeaderName();
  G.leader = { name: (titles[k] ? titles[k] + ' ' : '') + name, title: G.leader.title, path: k, seed: name + k };
  if (k === 'intel') { worldRel(-5); addTension(5); }
  if (k === 'military') addTension(8);
  if (k === 'diplo') addTension(-20);
  timeline(`${old} replaced by ${G.leader.name} (${pathNames()[k]}).`);
  G.events.push({ type: 'new_leader', path: k, old, name: G.leader.name });
  syncDefcon();
}

function decisionCatalog() {
  const N = pathNames(), p = P(), r = R();
  const anyCountry = () => pick(Object.values(G.countries).filter(c => c.lean !== undefined && !c.owner));
  return [
    { id: 'intel_power', title: `The ${N.intel} wants more power`, icon: '🕵️',
      text: `The ${N.intel} director asks for sweeping new authority: secret budgets, fewer rules, and a direct line to your office.`,
      options: [
        { label: `Give the ${N.intel} more power`, note: `${N.intel} +25, +1 agent this week`, fn: () => { addPath('intel', 25); G.opsBonus = (G.opsBonus || 0) + 1; } },
        { label: 'Keep them in check', note: `${N.intel} -10, ${N.diplo} +10`, fn: () => { addPath('intel', -10); addPath('diplo', 10); } }] },
    { id: 'intel_blackops', title: 'A secret program', icon: '📁',
      text: `The ${N.intel} wants $20B for a secret program to sabotage ${r.short}'s missile factories.`,
      options: [
        { label: 'Fund it ($20B)', note: `${N.intel} +20, ${r.short} loses 2-4 nukes`, fn: () => { G.money -= 20; addPath('intel', 20); G.rival.nukes = Math.max(0, G.rival.nukes - randi(2, 4)); } },
        { label: 'Too risky', note: `${N.diplo} +5`, fn: () => addPath('diplo', 5) }] },
    { id: 'intel_leak', title: 'Whistleblower leak', icon: '📰',
      text: `A whistleblower has leaked files about ${N.intel} spying on allies. The press wants answers.`,
      options: [
        { label: `Protect the ${N.intel}`, note: `${N.intel} +15, allies -5`, fn: () => { addPath('intel', 15); Object.values(G.countries).filter(c => c.ally).forEach(c => changeRel(c, -5)); } },
        { label: `Fire the ${N.intel} director`, note: `${N.intel} -20, ${N.diplo} +10, allies +3`, fn: () => { addPath('intel', -20); addPath('diplo', 10); Object.values(G.countries).filter(c => c.ally).forEach(c => changeRel(c, 3)); } }] },
    { id: 'mil_budget', title: 'The generals want a bigger budget', icon: '🎖️',
      text: `The ${N.military} asks for an extra $30B for new divisions and tanks.`,
      options: [
        { label: 'Approve ($30B)', note: `${N.military} +20, +4 divisions, +2 tanks`, fn: () => { G.money -= 30; addPath('military', 20); G.units.soldiers += 4; G.units.tanks += 2; } },
        { label: 'Refuse', note: `${N.military} -10, ${N.industry} +5`, fn: () => { addPath('military', -10); addPath('industry', 5); } }] },
    { id: 'mil_drills', title: 'Live-fire drills', icon: '💥',
      text: `Commanders want to hold huge live-fire drills right next to ${r.short}'s borders "to send a message."`,
      options: [
        { label: 'Allow the drills', note: `${N.military} +15, tension +6`, fn: () => { addPath('military', 15); addTension(6); } },
        { label: 'Cancel them', note: `${N.diplo} +8, ${N.military} -5`, fn: () => { addPath('diplo', 8); addPath('military', -5); } }] },
    { id: 'mil_contract', title: 'A new tank design', icon: '🛠️',
      text: 'A defense contractor offers a new main battle tank. The generals love it.',
      options: [
        { label: 'Buy it ($35B)', note: `+6 tanks, ${N.military} +10, ${N.industry} +10`, fn: () => { G.money -= 35; G.units.tanks += 6; addPath('military', 10); addPath('industry', 10); } },
        { label: 'Pass', note: 'Nothing happens', fn: () => {} }] },
    { id: 'dip_exchange', title: 'Cultural exchange program', icon: '🎭',
      text: `The ${N.diplo} proposes a worldwide program of student exchanges, concerts and film festivals.`,
      options: [
        { label: 'Fund it ($15B)', note: `${N.diplo} +20, 8 countries like you more`, fn: () => { G.money -= 15; addPath('diplo', 20); for (let i = 0; i < 8; i++) changeRel(anyCountry(), 6); } },
        { label: 'Not now', note: 'Nothing happens', fn: () => {} }] },
    { id: 'dip_summit', title: 'World summit invitation', icon: '🌐',
      text: `You are invited to a world summit where ${r.short}'s leader will also speak.`,
      options: [
        { label: 'Attend and shake hands', note: `${N.diplo} +15, tension -8`, fn: () => { addPath('diplo', 15); addTension(-8); } },
        { label: 'Snub the summit', note: `${N.military} +5, tension +3`, fn: () => { addPath('military', 5); addTension(3); } }] },
    { id: 'ind_tax', title: 'Corporations want tax cuts', icon: '💼',
      text: `${p.adj} business leaders promise new factories if you cut their taxes.`,
      options: [
        { label: 'Cut taxes', note: `${N.industry} +20, +1 free factory`, fn: () => { addPath('industry', 20); G.b.factory++; addSite('factory'); } },
        { label: 'Refuse', note: `${N.industry} -10, +$20B now`, fn: () => { addPath('industry', -10); G.money += 20; } }] },
    { id: 'ind_strike', title: 'Factory workers on strike', icon: '🪧',
      text: 'Workers at the biggest weapons plant have walked out, demanding higher pay.',
      options: [
        { label: 'Side with the workers ($15B)', note: `${N.diplo} +5, ${N.industry} -5`, fn: () => { G.money -= 15; addPath('diplo', 5); addPath('industry', -5); } },
        { label: 'Side with the owners', note: `${N.industry} +15, unrest`, fn: () => { addPath('industry', 15); G.money -= 5; } }] },
    { id: 'ind_ai', title: 'AI targeting systems', icon: '🤖',
      text: 'A tech giant offers AI systems that make your forces faster and deadlier.',
      options: [
        { label: 'Buy them ($25B)', note: `${N.industry} +15, ${N.military} +10, +3 squadrons`, fn: () => { G.money -= 25; addPath('industry', 15); addPath('military', 10); G.units.planes += 3; } },
        { label: 'Decline', note: `${N.diplo} +5`, fn: () => addPath('diplo', 5) }] },
  ];
}
function rollDecision() {
  if (G.turn < 2 || !chance(0.42)) return;
  const recent = G.recentDecisions || [];
  const pool = decisionCatalog().filter(d => !recent.includes(d.id));
  const d = pick(pool);
  G.queue.push(d);
  G.recentDecisions = [d.id, ...recent].slice(0, 5);
}
function showNextDecision() {
  if (!G || G.over) return;
  const d = G.queue.shift();
  if (!d) return;
  G.currentDecision = d;
  const btns = d.options.map((o, i) => `<button class="decision-opt" data-action="decide" data-i="${i}"><b>${esc(o.label)}</b><small>${esc(o.note || '')}</small></button>`).join('');
  openModal('Decision', `<div class="decision"><div class="decision-ico">${d.icon}</div><div><h2>${esc(d.title)}</h2><p>${d.text}</p></div></div>
    <div class="decision-opts">${btns}</div>`, { locked: true });
  Sound.ring();
}
function decide(i) {
  const d = G.currentDecision; if (!d) return;
  const o = d.options[i];
  G.currentDecision = null;
  closeModal();
  o.fn();
  G.events.push({ type: 'decision', title: d.title, choice: o.label });
  log(`${d.title}: ${o.label}.`);
  syncDefcon();
  refresh();
  showNextDecision();
}
function openPower() {
  const N = pathNames();
  const rows = Object.keys(PATH_INFO).map(k => {
    const v = Math.round(G.paths[k]);
    return `<div class="card path-card">
      <h4>${PATH_INFO[k].icon} ${esc(N[k])} <span class="note">${v}%</span></h4>
      <div class="bar path-bar"><div style="width:${v}%"></div><i style="left:50%"></i></div>
      <div class="desc"><b>50%:</b> ${esc(PATH_INFO[k].perk)} ${v >= 50 ? '<span class="pos">✔ active</span>' : ''}</div>
      <div class="desc"><b>100%:</b> ${esc(PATH_INFO[k].take)}</div>
    </div>`;
  }).join('');
  const L = G.leader;
  openModal('Power Paths', `
    <div class="decision"><div class="portrait big">${avatarSVG(L.seed, { noBeard: true, shirt: '#1f2937', bg: '#cbd5e1' })}</div>
      <div><h2>${esc(L.title)} ${esc(L.name)}</h2><p>${L.path ? `Put in power by the ${esc(N[L.path])}. ${esc(PATH_INFO[L.path].take)}` : 'Elected leader of ' + esc(P().name) + '.'}</p></div></div>
    <p class="note">Your choices in pop-up decisions give power to different groups. At 50% a group gives you a bonus. At 100% it offers to replace your ${esc(L.title)}.</p>
    <div class="cards">${rows}</div>`);
}

// =====================================================================
//  EVERY NATION ACTS
// =====================================================================
let NEIGHBORS = {};
(function buildNeighbors() {
  const geoms = WORLD.topo.objects.countries.geometries;
  const nb = topojson.neighbors(geoms);
  const idOf = g => { const iso = g.id || ''; return iso === SIDE_ISO.usa ? 'usa' : iso === SIDE_ISO.china ? 'china' : iso ? 'c' + iso : 'n-' + g.properties.name.toLowerCase().replace(/[^a-z]+/g, '-'); };
  geoms.forEach((g, i) => { NEIGHBORS[idOf(g)] = nb[i].map(j => idOf(geoms[j])); });
})();

function nationsAct() {
  const p = P(), r = R();
  const notes = [];
  const note = (c, text, imp = 1, head = null) => { c.lastAction = text; notes.push({ c: c.id, text, imp: imp + c.wealth / 3 + c.def / 30, head }); };
  const list = Object.values(G.countries).filter(c => c.lean !== undefined);
  const done = new Set();
  for (const c of list) {
    if (c.stability === undefined) c.stability = randi(40, 80);
    if (c.owner === 'player') {
      if (chance(0.3)) { changeRel(c, -2); c.lastAction = 'Resistance fighters attack occupying troops.'; }
      else c.lastAction = `Living under ${p.adj} occupation.`;
      continue;
    }
    if (c.owner) {
      c.lastAction = `Under occupation by ${c.owner === 'rival' ? r.name : C(c.owner).name}.`;
      if (c.owner !== 'rival' && chance(0.05)) {
        const occ = C(c.owner); c.owner = null; c.stability = 40;
        note(c, `Rose up and won independence from ${occ.name}.`, 3, `${c.name} breaks free from ${occ.name}`);
      }
      continue;
    }
    // Ongoing wars
    if (c.war) {
      const e = C(c.war);
      if (!e || e.owner || done.has(c.id)) { if (!e || e.owner) c.war = null; continue; }
      done.add(c.id); done.add(e.id);
      c.stability -= 3; e.stability -= 3;
      if (chance(0.3)) {
        const pa = c.def * rand(0.6, 1.4), pb = e.def * rand(0.6, 1.4);
        const [win, lose] = pa >= pb ? [c, e] : [e, c];
        win.war = null; lose.war = null;
        if (Math.max(pa, pb) > 1.6 * Math.min(pa, pb) && chance(0.5) && !lose.ally) {
          lose.owner = win.id; lose.trade = false;
          win.wealth += 1; win.def = Math.min(120, win.def + 3);
          note(win, `Conquered ${lose.name}.`, 6, `${win.name} conquers ${lose.name}`);
          lose.lastAction = `Was conquered by ${win.name}.`;
        } else {
          note(win, `Signed a ceasefire with ${lose.name} after a costly war.`, 3, `${win.name} and ${lose.name} agree to ceasefire`);
          lose.lastAction = `Signed a ceasefire with ${win.name}.`;
        }
      } else note(c, `Fighting continues in the war with ${e.name}.`, 2);
      continue;
    }
    const nbs = (NEIGHBORS[c.id] || []).map(C).filter(x => x && x.lean !== undefined && !x.owner && !x.war);
    const opts = [
      ['develop', 40], ['arm', 10], ['trade_pact', 6], ['festival', 3], ['disaster', 2],
      ['praise', c.relation > 30 ? 5 : 1], ['condemn', c.relation < -20 ? 5 : 1],
      ['lean_player', 4], ['lean_rival', 4], ['protest', c.stability < 50 ? 6 : 2], ['election', 3],
      ['coup', c.stability < 30 ? 6 : 0.3], ['clash', nbs.length ? 1.2 : 0],
      ['nukes', c.def >= 30 && !c.nukeProgram ? 0.4 : 0],
      ['ask_alliance', c.relation > 55 && !c.ally ? 0.8 : 0], ['ask_aid', c.wealth <= 3 && c.relation > 10 ? 1.2 : 0],
      ['join_rival', c.relation < -25 && c.relation > -40 ? 3 : 0],
    ];
    let tot = opts.reduce((s, o) => s + o[1], 0), roll = Math.random() * tot, act = 'develop';
    for (const [k, w] of opts) { roll -= w; if (roll <= 0) { act = k; break; } }
    switch (act) {
      case 'develop':
        c.stability = Math.min(90, c.stability + 1);
        if (chance(0.08)) { c.wealth++; note(c, 'Economy is booming.', 1); }
        else c.lastAction = pick(['Focused on domestic affairs.', 'Built new roads and schools.', 'Passed a new budget.', 'Held a quiet week of parliament debates.']);
        break;
      case 'arm':
        c.def = Math.min(120, c.def + randi(1, 3));
        note(c, 'Expanded its armed forces.', c.def >= 30 ? 1.5 : 0.5);
        break;
      case 'trade_pact': {
        const o = pick(list.filter(x => x !== c && !x.owner));
        c.wealth += chance(0.3) ? 1 : 0;
        note(c, `Signed a trade pact with ${o.name}.`, 1, `${c.name} and ${o.name} sign trade pact`);
        break;
      }
      case 'festival': c.stability += 3; note(c, pick(['Hosted an international film festival.', 'Held a national holiday celebration.', 'Hosted a major sporting event.']), 0.5); break;
      case 'disaster':
        c.wealth = Math.max(1, c.wealth - 1); c.stability -= 8;
        note(c, `Hit by ${pick(['a powerful earthquake', 'severe flooding', 'a cyclone', 'wildfires', 'a drought'])}.`, 3, `Disaster strikes ${c.name}`);
        break;
      case 'praise': changeRel(c, 3); note(c, `Praised ${p.name} in a speech.`, 1); break;
      case 'condemn': changeRel(c, -3); note(c, `Condemned ${p.name}'s policies.`, 1.5, `${c.name} slams ${p.short}`); break;
      case 'lean_player': changeRel(c, randi(3, 6)); note(c, `Moved closer to ${p.name}.`, 1); break;
      case 'lean_rival': changeRel(c, -randi(3, 6)); note(c, `Moved closer to ${r.name}.`, 1); break;
      case 'protest': c.stability -= 8; note(c, 'Mass protests filled the streets.', 2, `Mass protests sweep ${c.name}`); break;
      case 'election': {
        const shift = randi(-15, 15); changeRel(c, shift); c.stability = 60;
        note(c, `Held elections. The new government is ${shift >= 0 ? `friendlier to ${p.short}` : `closer to ${r.short}`}.`, 2.5, `${c.name} elects new government`);
        break;
      }
      case 'coup': {
        const shift = randi(-25, 25); changeRel(c, shift); c.stability = 50;
        if (c.ally && shift < 0) { c.ally = false; }
        note(c, `Military coup! The new junta is ${shift >= 0 ? `friendly to ${p.short}` : `friendly to ${r.short}`}.`, 4, `Military seizes power in ${c.name}`);
        break;
      }
      case 'clash': {
        const o = pick(nbs);
        c.stability -= 4; o.stability -= 4;
        if (chance(0.15) && !c.war && !o.war && !o.owner && Object.values(G.countries).filter(x => x.war).length < 8) {
          c.war = o.id; o.war = c.id; done.add(c.id); done.add(o.id);
          note(c, `Declared war on ${o.name}!`, 5, `War breaks out between ${c.name} and ${o.name}`);
          o.lastAction = `Was attacked by ${c.name}.`;
          if (o.ally && G.queue.length < 3) G.queue.push(defendAllyDecision(o, c));
        } else note(c, `Border clash with ${o.name}.`, 2, `Deadly border clash between ${c.name} and ${o.name}`);
        break;
      }
      case 'nukes': c.nukeProgram = true; addTension(3); note(c, 'Announced a nuclear weapons program.', 5, `${c.name} announces nuclear weapons program`); break;
      case 'ask_alliance': note(c, `Asked to join an alliance with ${p.short}.`, 1.5); if (G.queue.length < 3) G.queue.push(allianceDecision(c)); break;
      case 'ask_aid': note(c, `Asked ${p.short} for economic aid.`, 1); c.wantsAid = G.turn; break;
      case 'join_rival': c.relation = -45; c.trade = false; note(c, `Joined the ${r.short} bloc.`, 3, `${c.name} joins ${r.short}-led bloc`); break;
    }
    c.stability = clamp(c.stability, 0, 100);
  }
  // allies warm up under coalition-building commanders
  if (genOn('eisenhower') || genOn('yejianying')) Object.values(G.countries).filter(c => c.ally).forEach(c => changeRel(c, 1));
  notes.sort((a, b) => b.imp - a.imp);
  G.worldNotes = notes;
}
function aidDecision(c, disaster) {
  return {
    title: disaster ? `${c.name} asks for disaster relief` : `${c.name} asks for help`, icon: disaster ? '🆘' : '🤲',
    text: disaster ? `${c.name} was hit by a disaster and asks ${P().short} for emergency aid.` : `${c.name}'s economy is struggling. Its leaders ask ${P().short} for a $15B aid package.`,
    options: [
      { label: 'Send aid ($15B)', note: `${c.name} relations +20, ${pathNames().diplo} +5`, fn: () => { G.money -= 15; changeRel(c, 20); addPath('diplo', 5); } },
      { label: 'Refuse', note: `${c.name} relations -10`, fn: () => changeRel(c, -10) }],
  };
}
function allianceDecision(c) {
  return {
    title: `${c.name} wants to be your ally`, icon: '🤝',
    text: `${c.name}'s government asks to join a formal alliance with ${P().short}. ${R().short} will not be happy.`,
    options: [
      { label: 'Accept the alliance', note: 'New ally, tension +3', fn: () => { c.ally = true; c.trade = true; changeRel(c, 5); addTension(3); timeline(`Alliance signed with ${c.name}.`); } },
      { label: 'Politely decline', note: `${c.name} relations -10`, fn: () => changeRel(c, -10) }],
  };
}
function defendAllyDecision(ally, attacker) {
  return {
    title: `${attacker.name} attacked your ally ${ally.name}!`, icon: '⚔️',
    text: `Troops from ${attacker.name} have crossed into ${ally.name}. Your ally is begging for help.`,
    options: [
      { label: 'Send troops ($20B, risks units)', note: `War ends, ${attacker.name} relations -30, ${pathNames().military} +10`, fn: () => {
        G.money -= 20; ally.war = null; attacker.war = null; changeRel(attacker, -30); changeRel(ally, 10); addPath('military', 10);
        if (attacker.relation <= -40) addTension(4);
        const msg = invasionLosses(true, !isNeighborOfMe(attacker));
        log(`Your forces drove ${attacker.name} out of ${ally.name}. ${msg}`);
        G.events.push({ type: 'defended', c: ally.id, a: attacker.id });
      } },
      { label: 'Stay out of it', note: `${ally.name} relations -25`, fn: () => changeRel(ally, -25) }],
  };
}

// =====================================================================
//  NEWSPAPER
// =====================================================================
const REPORTERS = ['Maria Delgado', 'Tom Whitfield', 'Priya Raman', 'Chen Lin', 'Samuel Okafor', 'Anna Kowalski', 'David Brennan', 'Leila Haddad', 'Kenji Morita', 'Grace Adeyemi'];
const NEWS_IMG = {
  Security: ['🚀', 'linear-gradient(135deg,#1c1917,#7f1d1d)', 'Missile launchers on parade. (Wire photo)'],
  War: ['🪖', 'linear-gradient(135deg,#3f4a2a,#78716c)', 'Troops move toward the front. (Wire photo)'],
  Business: ['📈', 'linear-gradient(135deg,#064e3b,#0f766e)', 'Traders watch screens on the exchange floor.'],
  Diplomacy: ['🤝', 'linear-gradient(135deg,#1e3a8a,#475569)', 'Delegations meet behind closed doors.'],
  Science: ['🔬', 'linear-gradient(135deg,#312e81,#0e7490)', 'Researchers at a government laboratory.'],
  Politics: ['🏛️', 'linear-gradient(135deg,#44403c,#a8a29e)', 'Crowds gather outside the capitol.'],
  Disaster: ['🌪️', 'linear-gradient(135deg,#334155,#64748b)', 'Rescue teams search the damage.'],
  World: ['🌍', 'linear-gradient(135deg,#0c4a6e,#0369a1)', 'A view of the capital at dawn.'],
};
const DECKS = {
  Security: ['Officials in {cap} declined to comment as analysts warned the standoff with {rival} could escalate further.', 'Defense experts say the move raises the risk of a miscalculation that neither side can control.', 'Military planners were seen arriving at the defense ministry late into the night.'],
  War: ['The move drew swift international reaction, with several governments calling emergency sessions.', 'Witnesses described columns of armored vehicles and long lines of civilians fleeing.', 'The fighting threatens to draw in regional powers and disrupt trade routes.'],
  Business: ['Economists said the development could ripple through global supply chains in the coming weeks.', 'Shares in shipping and energy companies moved sharply on the news.', 'Analysts called it a sign of shifting alliances in the world economy.'],
  Diplomacy: ['Diplomats described the talks as "frank," though details remain scarce.', 'The agreement was signed in a brief ceremony attended by senior ministers.', 'Observers said the move could reshape the balance of power in the region.'],
  Science: ['Scientists said the breakthrough had been years in the making.', 'The program has been shrouded in secrecy since its launch.'],
  Politics: ['The shake-up caught many longtime observers by surprise.', 'Opposition figures called it "a dark day," while supporters celebrated in the streets.', 'Experts said the change could shift the country\'s foreign policy.'],
  Disaster: ['Rescue teams worked through the night as the death toll rose.', 'Aid agencies appealed for international help.'],
  World: ['Officials offered few details, and reactions around the world were mixed.', 'The development is being closely watched in {cap} and {rcap}.'],
};
function newsCategory(h) {
  const s = h.toLowerCase();
  if (/defcon|nuclear|missile|warhead|launch|alert|radar|silo|submarine/.test(s)) return 'Security';
  if (/invade|invasion|troops|forces|war |war$|conquer|clash|occupation|liberat|uprising|resistance|ceasefire/.test(s)) return 'War';
  if (/trade|stock|market|oil|econom|tax|factory|deal/.test(s)) return 'Business';
  if (/alliance|summit|treaty|aid|envoy|talks|ambassador|diplomat|bloc/.test(s)) return 'Diplomacy';
  if (/research|scientist|program|technology/.test(s)) return 'Science';
  if (/election|coup|government|leader|president|premier|protest|replaced|power|scandal|leak/.test(s)) return 'Politics';
  if (/disaster|earthquake|flood|cyclone|wildfire|drought/.test(s)) return 'Disaster';
  return 'World';
}
const KEEP_CAPS = new Set(['DEFCON', 'UN', 'CIA', 'MSS', 'PLA', 'AI', 'US', 'U.S.', 'WWII']);
function newsCase(h) {
  const letters = h.replace(/[^A-Za-z]/g, '');
  if (!letters || letters !== letters.toUpperCase()) return h;
  const small = new Set(['a', 'an', 'the', 'of', 'in', 'on', 'to', 'and', 'with', 'for', 'from', 'at', 'by']);
  return h.split(' ').map((w, i) => {
    const bare = w.replace(/[^A-Za-z.]/g, '');
    if (KEEP_CAPS.has(bare) || /\d/.test(w)) return w;
    const lw = w.toLowerCase();
    if (i > 0 && small.has(lw)) return lw;
    return lw.replace(/[a-z]/, ch => ch.toUpperCase());
  }).join(' ');
}
function makeArticles(news) {
  const p = P(), r = R();
  return news.map((h, i) => {
    const loud = h.replace(/[^A-Za-z]/g, '') === h.replace(/[^A-Za-z]/g, '').toUpperCase() && /[A-Z]{3}/.test(h);
    const cat = newsCategory(h);
    const deck = pick(DECKS[cat]).replace('{cap}', p.capital).replace('{rival}', r.name).replace('{rcap}', r.capital);
    return { h: newsCase(h.replace(/^[☢️⚠️\s]+/u, '')), cat, deck, by: pick(REPORTERS), mins: randi(5, 300), loud, i };
  }).sort((a, b) => (b.loud - a.loud) || (a.i - b.i));
}
function updateMarkets() {
  if (!G.markets) G.markets = { idx: 5200, oil: 78, gold: 2050, idxCh: 0, oilCh: 0, goldCh: 0 };
  const m = G.markets;
  const fear = (5 - G.defcon) * 0.6;
  m.idxCh = rand(-1.2, 1.6) - fear * rand(0.5, 1.5);
  m.oilCh = rand(-2, 2) + fear * rand(0.3, 1.2);
  m.goldCh = rand(-0.8, 0.9) + fear * rand(0.2, 0.9);
  m.idx *= 1 + m.idxCh / 100; m.oil *= 1 + m.oilCh / 100; m.gold *= 1 + m.goldCh / 100;
  return { ...m };
}
function renderNews(rep) {
  const arts = rep.articles || makeArticles(rep.news);
  const lead = arts[0], rest = arts.slice(1);
  const img = NEWS_IMG[lead.cat] || NEWS_IMG.World;
  const time = a => a.mins < 60 ? `${a.mins} min ago` : `${Math.floor(a.mins / 60)}h ago`;
  const mk = rep.markets;
  const row = (name, v, ch, fmtv) => `<tr><td>${name}</td><td class="num">${fmtv(v)}</td><td class="num ${ch >= 0 ? 'up' : 'down'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(2)}%</td></tr>`;
  const briefs = (rep.briefs || []).slice(0, 10).map(b => `<li><b>${esc(C(b.c).name)}</b> ${esc(b.text)}</li>`).join('');
  return `<div class="np">
    <div class="np-meta"><span>${esc(rep.date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</span><span>World Edition · Week ${rep.turn}</span></div>
    <div class="np-mast">The Global Dispatch</div>
    <nav class="np-nav"><span>World</span><span>Politics</span><span>Business</span><span>Security</span><span>Science</span><span>Opinion</span></nav>
    ${lead.loud ? `<div class="np-breaking"><b>BREAKING</b><span>${esc(lead.h)}</span></div>` : ''}
    <div class="np-grid">
      <div class="np-main">
        <article class="np-lead">
          <div class="np-img" style="background:${img[1]}"><span>${img[0]}</span><small>${esc(img[2])}</small></div>
          <div class="np-cat">${esc(lead.cat)}</div>
          <h1>${esc(lead.h)}</h1>
          <p class="np-deck">${esc(lead.deck)}</p>
          <div class="np-by">By ${esc(lead.by)} · ${time(lead)}</div>
        </article>
        <div class="np-secondary">${rest.slice(0, 4).map(a => `<article><div class="np-cat">${esc(a.cat)}</div><h3>${esc(a.h)}</h3><p>${esc(a.deck)}</p><div class="np-by">${esc(a.by)} · ${time(a)}</div></article>`).join('')}</div>
        ${rest.length > 4 ? `<div class="np-more"><h4>More headlines</h4><ul>${rest.slice(4).map(a => `<li><span class="np-cat">${esc(a.cat)}</span> ${esc(a.h)}</li>`).join('')}</ul></div>` : ''}
      </div>
      <aside class="np-side">
        ${mk ? `<div class="np-box"><h4>Markets</h4><table class="np-mk"><tbody>
          ${row('Global 500', mk.idx, mk.idxCh, v => v.toFixed(0))}${row('Crude oil', mk.oil, mk.oilCh, v => '$' + v.toFixed(2))}${row('Gold', mk.gold, mk.goldCh, v => '$' + v.toFixed(0))}
        </tbody></table></div>` : ''}
        ${briefs ? `<div class="np-box"><h4>Around the World</h4><ul class="np-briefs">${briefs}</ul></div>` : ''}
        <div class="np-box"><h4>Most Read</h4><ol class="np-most">${arts.slice(0, 5).map(a => `<li>${esc(a.h)}</li>`).join('')}</ol></div>
      </aside>
    </div>
  </div>`;
}
