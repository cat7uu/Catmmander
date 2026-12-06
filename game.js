'use strict';
/* =====================================================================
   CATMMANDER - a turn-based nuclear strategy game
   ===================================================================== */

// ---------- Small helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const chance = p => Math.random() < p;
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)) + 'B';
const signed = n => (n >= 0 ? '+' : '') + money(n);
const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- Cat artwork ----------
const CAT_SVG = `
<svg viewBox="0 0 120 120" aria-hidden="true">
  <polygon points="18,58 20,14 46,36" fill="#f4a261" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="102,58 100,14 74,36" fill="#f4a261" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>
  <polygon points="24,48 25,24 40,37" fill="#f9c6a8"/>
  <polygon points="96,48 95,24 80,37" fill="#f9c6a8"/>
  <ellipse cx="60" cy="72" rx="44" ry="37" fill="#f4a261" stroke="#2b2b2b" stroke-width="3"/>
  <path d="M33 44 Q60 10 87 44 Z" fill="#3f5f3a" stroke="#2b2b2b" stroke-width="3" stroke-linejoin="round"/>
  <rect x="26" y="40" width="68" height="9" rx="4" fill="#27401f" stroke="#2b2b2b" stroke-width="2"/>
  <polygon points="60,22 63,30 71,30 65,35 67,43 60,38 53,43 55,35 49,30 57,30" fill="#facc15" stroke="#a16207" stroke-width="1"/>
  <g class="eye"><ellipse cx="44" cy="70" rx="7" ry="9" fill="#1f2937"/><circle cx="46" cy="67" r="2.5" fill="#fff"/></g>
  <g class="eye"><ellipse cx="76" cy="70" rx="7" ry="9" fill="#1f2937"/><circle cx="78" cy="67" r="2.5" fill="#fff"/></g>
  <polygon points="55,82 65,82 60,88" fill="#e76f51" stroke="#2b2b2b" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M60 88 Q55 96 48 91 M60 88 Q65 96 72 91" stroke="#2b2b2b" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <g stroke="#2b2b2b" stroke-width="1.6" stroke-linecap="round">
    <line x1="30" y1="82" x2="8" y2="78"/><line x1="30" y1="87" x2="9" y2="90"/>
    <line x1="90" y1="82" x2="112" y2="78"/><line x1="90" y1="87" x2="111" y2="90"/>
  </g>
</svg>`;
$$('.cat-art').forEach(el => (el.innerHTML = CAT_SVG));

// =====================================================================
//  SETTINGS
// =====================================================================
const DEFAULT_SETTINGS = { master: 80, music: 35, sfx: 80, graphics: 'high', animations: true, labels: true, textSize: 'normal', autoReport: true };
let settings = { ...DEFAULT_SETTINGS };
try { Object.assign(settings, JSON.parse(localStorage.getItem('catmmander-settings') || '{}')); } catch (e) { /* ignore */ }

function saveSettings() {
  try { localStorage.setItem('catmmander-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
}
function applySettings() {
  document.documentElement.dataset.graphics = settings.graphics;
  document.documentElement.dataset.text = settings.textSize;
  document.body.classList.toggle('no-anim', !settings.animations || settings.graphics === 'low');
  document.body.classList.toggle('hide-labels', !settings.labels);
  Sound.updateMusic();
  if (G && Globe.built) requestGlobe();
}
function fillSettingsForm() {
  $$('[data-setting]').forEach(el => {
    const k = el.dataset.setting;
    if (el.type === 'checkbox') el.checked = !!settings[k];
    else el.value = settings[k];
    const v = el.parentElement.querySelector('.val');
    if (v) v.textContent = settings[k];
  });
}
$$('[data-setting]').forEach(el => {
  el.addEventListener('input', () => {
    const k = el.dataset.setting;
    settings[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value;
    const v = el.parentElement.querySelector('.val');
    if (v) v.textContent = settings[k];
    saveSettings();
    applySettings();
  });
});

// =====================================================================
//  SOUND (generated with the Web Audio API, no files needed)
// =====================================================================
const Sound = {
  ctx: null, music: null,
  init() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.updateMusic();
  },
  vol(kind) { return (settings.master / 100) * ((kind === 'music' ? settings.music : settings.sfx) / 100); },
  tone(freq, dur = 0.08, type = 'square', v = 0.15, when = 0) {
    if (!this.ctx) return;
    const g = this.vol('sfx') * v;
    if (g <= 0) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), gn = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    gn.gain.setValueAtTime(g, t);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gn).connect(this.ctx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  },
  click() { this.tone(660, 0.05, 'square', 0.06); },
  good() { this.tone(523, 0.1, 'triangle', 0.2); this.tone(784, 0.15, 'triangle', 0.2, 0.1); },
  bad() { this.tone(300, 0.15, 'sawtooth', 0.12); this.tone(200, 0.25, 'sawtooth', 0.12, 0.15); },
  ring() { for (let i = 0; i < 8; i++) this.tone(i % 2 ? 480 : 440, 0.09, 'sine', 0.3, i * 0.1); },
  alarm() { for (let i = 0; i < 3; i++) { this.tone(880, 0.2, 'sawtooth', 0.1, i * 0.45); this.tone(620, 0.2, 'sawtooth', 0.1, i * 0.45 + 0.22); } },
  boom() {
    if (!this.ctx) return;
    const g = this.vol('sfx') * 0.6;
    if (g <= 0) return;
    const len = this.ctx.sampleRate * 1.5;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    const gn = this.ctx.createGain(); gn.gain.value = g;
    src.connect(f).connect(gn).connect(this.ctx.destination); src.start();
  },
  updateMusic() {
    if (!this.ctx) return;
    if (!this.music) {
      const gain = this.ctx.createGain(); gain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 300;
      [55, 82.4, 110.3].forEach(fq => {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fq;
        const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07 + Math.random() * 0.05;
        const lg = this.ctx.createGain(); lg.gain.value = 1.5;
        lfo.connect(lg).connect(o.frequency); lfo.start();
        o.connect(filter); o.start();
      });
      filter.connect(gain).connect(this.ctx.destination);
      this.music = gain;
    }
    this.music.gain.setTargetAtTime(this.vol('music') * 0.05, this.ctx.currentTime, 0.5);
  },
};
document.addEventListener('pointerdown', () => Sound.init(), { once: false });

// =====================================================================
//  GAME DATA
// =====================================================================
const SIDES = {
  usa: { name: 'United States', short: 'America', adj: 'American', capital: 'Washington', leader: 'the President', color: '#3b82f6', base: 30, pop: 335 },
  china: { name: 'China', short: 'China', adj: 'Chinese', capital: 'Beijing', leader: 'the Premier', color: '#ef4444', base: 28, pop: 1410 },
};

// ---------- Countries: real shapes from world-atlas (Natural Earth) ----------
// lean: +1 = friendly to America, -1 = friendly to China. wealth = trade value. def = defense strength.
// Countries not listed get values based on their size.
const COUNTRY_INFO = {
  '124': [.9, 8, 20], '484': [.4, 5, 15], '170': [.3, 3, 12], '076': [.1, 7, 22], '032': [.1, 4, 14],
  '826': [.9, 9, 35], '250': [.7, 9, 38], '276': [.7, 10, 30], '804': [.5, 3, 25], '643': [-.8, 8, 80],
  '792': [.2, 5, 30], '012': [-.1, 3, 15], '818': [.1, 4, 20], '682': [.4, 9, 25], '364': [-.8, 4, 30],
  '586': [-.5, 3, 30], '356': [.2, 8, 50], '410': [.8, 8, 35], '392': [.9, 10, 35], '704': [-.2, 4, 25],
  '360': [0, 5, 20], '036': [.9, 8, 28], '566': [0, 4, 15], '404': [.1, 2, 10], '710': [.1, 4, 18],
  '408': [-.9, 1, 40], '158': [.8, 7, 30], '380': [.7, 8, 25], '724': [.6, 7, 22], '616': [.8, 5, 25],
  '528': [.7, 6, 15], '056': [.7, 5, 12], '752': [.6, 5, 18], '578': [.7, 5, 15], '246': [.6, 4, 18],
  '208': [.7, 4, 10], '300': [.6, 3, 18], '620': [.6, 3, 10], '376': [.9, 6, 40], '368': [.1, 3, 15],
  '760': [-.7, 1, 15], '400': [.5, 2, 12], '784': [.4, 7, 15], '634': [.3, 6, 6], '414': [.5, 4, 8],
  '512': [.3, 3, 10], '887': [-.2, 1, 10], '004': [-.2, 1, 20], '398': [-.3, 4, 15], '860': [-.3, 2, 12],
  '112': [-.8, 2, 18], '050': [0, 3, 12], '104': [-.5, 2, 15], '764': [.3, 5, 18], '458': [.1, 5, 12],
  '608': [.6, 4, 14], '116': [-.6, 1, 8], '418': [-.6, 1, 6], '496': [0, 1, 8], '554': [.8, 4, 10],
  '192': [-.8, 1, 12], '862': [-.8, 3, 12], '604': [.2, 3, 10], '152': [.4, 4, 12], '068': [-.2, 1, 8],
  '218': [.2, 2, 8], '231': [-.2, 2, 15], '024': [-.3, 2, 12], '180': [-.1, 1, 10], '504': [.4, 3, 15],
  '434': [-.2, 2, 10], '788': [.2, 2, 8], '729': [-.4, 1, 10], '834': [-.1, 2, 8], '716': [-.5, 1, 8],
  '288': [.2, 2, 8], '384': [.2, 2, 8], '686': [.2, 1, 6], '756': [.3, 6, 15], '040': [.4, 5, 10],
  '348': [.3, 3, 10], '642': [.7, 3, 15], '203': [.6, 4, 10], '703': [.5, 2, 8], '688': [-.3, 2, 12],
  '268': [.4, 1, 8], '031': [.1, 2, 10], '051': [-.1, 1, 8], '372': [.7, 5, 6], '352': [.8, 2, 3],
  '702': [.3, 7, 12], '048': [.5, 3, 5],
};
const NAME_FIX = { '840': 'United States', '180': 'DR Congo', '410': 'South Korea', '408': 'North Korea' };
const NO_PLAY = ['010', '260']; // Antarctica, French Southern Lands
const SIDE_ISO = { usa: '840', china: '156' };

const WORLD_FEATURES = (() => {
  const f = topojson.feature(WORLD.topo, WORLD.topo.objects.countries).features.concat(WORLD.extra);
  return f.filter(x => !NO_PLAY.includes(x.id));
})();
const COUNTRIES = WORLD_FEATURES.map(f => {
  const iso = f.id || '';
  const id = iso === SIDE_ISO.usa ? 'usa' : iso === SIDE_ISO.china ? 'china'
    : iso ? 'c' + iso : 'n-' + f.properties.name.toLowerCase().replace(/[^a-z]+/g, '-');
  const d = { id, name: NAME_FIX[iso] || f.properties.name, feature: f, area: d3.geoArea(f) };
  f.gameId = id;
  if (id !== 'usa' && id !== 'china') {
    const info = COUNTRY_INFO[iso];
    d.lean = info ? info[0] : 0;
    d.wealth = info ? info[1] : clamp(1 + Math.round(d.area * 25), 1, 4);
    d.def = info ? info[2] : clamp(6 + Math.round(d.area * 150), 5, 25);
  }
  return d;
});
COUNTRIES.sort((a, b) => a.name.localeCompare(b.name));

const BUILDS = [
  { key: 'silo', color: '#fb923c', name: 'Missile Silo', icon: '🚀', cost: 40, upkeep: 3, desc: '+5 launch capacity per turn and +5% strike damage.' },
  { key: 'factory', color: '#facc15', name: 'Factory', icon: '🏭', cost: 30, desc: '+$8B income per week and +3 military strength.' },
  { key: 'missile', name: 'Nuclear Missile', icon: '☢️', cost: 12, desc: '+1 nuclear weapon. Needs at least one factory.', multi: true },
  { key: 'lab', color: '#c084fc', name: 'Research Lab', icon: '🔬', cost: 35, desc: '+5 research points per week.' },
  { key: 'airbase', color: '#ffffff', name: 'Air Base', icon: '✈️', cost: 35, upkeep: 3, desc: '+8 military strength for invasions.' },
  { key: 'plant', color: '#a3e635', name: 'Nuclear Power Plant', icon: '⚡', cost: 50, req: 'nuclear_energy', desc: '+$12B income and +2 research points per week.' },
  { key: 'radar', color: '#22d3ee', name: 'Radar Station', icon: '📡', cost: 30, upkeep: 1, req: 'radar', max: 4, desc: '-5% nuclear damage taken each. Reveals enemy launch preparations.' },
  { key: 'defense', color: '#4ade80', name: 'Missile Defense Battery', icon: '🛡️', cost: 55, upkeep: 2, req: 'interceptors', max: 8, desc: 'Shoots down 8% of incoming missiles each (max 60%).' },
  { key: 'shelter', color: '#a16207', name: 'Fallout Shelters', icon: '🏠', cost: 25, req: 'civil', max: 5, desc: '-6% nuclear damage taken each.' },
  { key: 'agency', color: '#2dd4bf', name: 'Intelligence Agency', icon: '🕵️', cost: 45, upkeep: 2, max: 3, desc: '+1 intelligence operation per week (see Intelligence in the file cabinet).' },
  { key: 'subbase', color: '#111827', name: 'Submarine Base', icon: '🌊', cost: 70, upkeep: 4, req: 'subs', desc: '+3 free nukes, +5 launch capacity, +10% strike damage. Hides 6 nukes from enemy strikes.' },
];

const TECHS = [
  { key: 'nuclear_energy', name: 'Nuclear Energy', cost: 12, desc: 'Unlocks Nuclear Power Plants.' },
  { key: 'radar', name: 'Early Warning Radar', cost: 15, desc: 'Unlocks Radar Stations.' },
  { key: 'civil', name: 'Civil Defense', cost: 15, desc: 'Unlocks Fallout Shelters.' },
  { key: 'diplomacy', name: 'Advanced Diplomacy', cost: 18, desc: 'Trade income +50% and foreign aid is cheaper.' },
  { key: 'logistics', name: 'Rapid Logistics', cost: 20, desc: '+25% military strength for invasions.' },
  { key: 'interceptors', name: 'Interceptor Missiles', cost: 25, req: 'radar', desc: 'Unlocks Missile Defense Batteries.' },
  { key: 'cyber', name: 'Cyber Warfare', cost: 25, desc: 'Unlocks cyber sabotage on the red phone menu.' },
  { key: 'subs', name: 'Ballistic Submarines', cost: 30, req: 'nuclear_energy', desc: 'Unlocks Submarine Bases.' },
  { key: 'mirv', name: 'MIRV Warheads', cost: 35, req: 'subs', desc: 'Each nuke does 60% more damage.' },
];

const POSTERS = [
  { n: 'Night Owl News', h: 'NightOwlNews', av: '🦉', bg: '#4338ca', v: true },
  { n: 'Map Nerd', h: 'MapNerd99', av: '🗺️', bg: '#0f766e' },
  { n: 'Coffee & Crisis', h: 'CoffeeAndCrisis', av: '☕', bg: '#78350f' },
  { n: 'Grandpa Joe', h: 'grandpa_joe_77', av: '👴', bg: '#57534e' },
  { n: 'Peace Now', h: 'PeaceNowPlz', av: '☮️', bg: '#0369a1' },
  { n: 'Tactical Taco', h: 'TacticalTaco', av: '🌮', bg: '#b45309' },
  { n: 'Cat Facts Daily', h: 'CatFactsDaily', av: '🐱', bg: '#c2410c', v: true },
  { n: 'Bunker Builder', h: 'BunkerBuilder', av: '🧱', bg: '#3f3f46' },
  { n: 'Stock Watcher', h: 'StockWatcherX', av: '📈', bg: '#15803d', v: true },
  { n: 'just a student', h: 'JustAStudent21', av: '🎒', bg: '#9d174d' },
  { n: 'World Watch', h: 'WorldWatchBlog', av: '🌍', bg: '#1d4ed8', v: true },
  { n: 'Meme Lord of War', h: 'MemeLordOfWar', av: '🤡', bg: '#7c3aed' },
  { n: 'Local Weather Gal', h: 'LocalWeatherGal', av: '⛅', bg: '#0891b2' },
  { n: 'History Buff Hank', h: 'HistoryBuffHank', av: '📜', bg: '#854d0e' },
];
const POST_IMAGES = {
  tanks: ['🪖', 'linear-gradient(135deg,#3f4a2a,#6b7a3a)', 'Footage: armored columns crossing the border'],
  nuke: ['☢️', 'radial-gradient(circle at 50% 70%,#fff7ad,#fb923c 25%,#7f1d1d 60%,#1c0a0a)', 'The view from 40 miles away'],
  peace: ['🕊️', 'linear-gradient(135deg,#0ea5e9,#e0f2fe)', 'Huge crowds downtown today'],
  parade: ['🚀', 'linear-gradient(135deg,#7f1d1d,#44403c)', 'Missile trucks rolling past the reviewing stand'],
  cat: ['🐱', 'linear-gradient(135deg,#fdba74,#fde68a)', '▶ 0:42 · 18M views'],
  silo: ['🛰️', 'linear-gradient(135deg,#27272a,#71717a)', 'Satellite image: new construction site'],
  shop: ['🛒', 'linear-gradient(135deg,#e5e7eb,#9ca3af)', 'Empty shelves at my local store'],
  handshake: ['🤝', 'linear-gradient(135deg,#1e3a8a,#0f766e)', 'Leaders shake hands after signing'],
  party: ['🎉', 'linear-gradient(135deg,#a21caf,#f59e0b)', 'Celebrations in the capital'],
  stocks: ['📈', 'linear-gradient(135deg,#052e16,#16a34a)', 'Markets this morning'],
  spy: ['🕵️', 'linear-gradient(135deg,#111827,#374151)', 'Leaked documents'],
};
const tag = s => '#' + String(s).replace(/[^A-Za-z0-9]/g, '');

// =====================================================================
//  GAME STATE
// =====================================================================
let G = null;
const P = () => SIDES[G.side];
const R = () => SIDES[G.rivalId];
const has = t => G.research.done.includes(t);
const C = id => G.countries[id];

function newGame(mode, side) {
  const hard = mode === 'hard';
  const start = new Date(); start.setMinutes(0, 0, 0);
  G = {
    mode, side, rivalId: side === 'usa' ? 'china' : 'usa',
    money: hard ? 120 : 200,
    nukes: 35, integrity: 100, casualties: 0,
    b: { silo: 3, factory: 2, lab: 1, airbase: 1, plant: 0, radar: 0, defense: 0, shelter: 0, subbase: 0, agency: 0 },
    research: { done: [], active: null, progress: 0 },
    rival: { nukes: hard ? 45 : 35, integrity: 100, defense: 0.05, shelter: 0, preparing: false },
    tension: 10, defcon: 5,
    turn: 1, maxTurns: 52,
    startDate: start, date: new Date(start),
    countries: {},
    events: [],
    timeline: [{ date: new Date(start), text: `Campaign begins at DEFCON 5.` }],
    history: [{ defcon: 5, integrity: 100 }],
    log: [],
    call: null,
    cool: { deesc: 0, warn: 0, treaty: 0, cyber: 0 },
    launchedThisTurn: 0, invadedThisTurn: false, pendingRetaliation: false,
    lastIncome: 0, over: false,
    sites: [], opsUsed: 0, opsBonus: 0,
    units: { soldiers: 10, tanks: 4, ships: 4, planes: 4 },
    generals: { army: null, navy: null, air: null },
    paths: { intel: 10, military: 20, diplo: 15, industry: 15 },
    perkSeen: {}, takeoverAsked: {}, queue: [], recentDecisions: [],
    worldNotes: [],
  };
  const leaderName = (side === 'usa' ? pick(US_FIRST) + ' ' + pick(US_LAST) : pick(CN_SURN) + ' ' + pick(CN_GIVEN));
  G.leader = { name: leaderName, title: side === 'usa' ? 'President' : 'Premier', path: null, seed: leaderName };
  for (const d of COUNTRIES) {
    const c = { ...d, owner: null, ally: false, trade: false, relation: 0, aidThisTurn: false, stability: randi(40, 85), war: null, lastAction: '' };
    if (d.lean !== undefined) {
      const lean = side === 'usa' ? d.lean : -d.lean;
      c.relation = clamp(Math.round(lean * 70 + (side === 'china' ? 10 : 0) + randi(-8, 8)), -90, 90);
      c.ally = c.relation >= 60;
      c.trade = c.relation >= 20;
    }
    G.countries[d.id] = c;
  }
  for (const [k, n] of Object.entries(G.b)) for (let i = 0; i < n; i++) addSite(k);
}

// ---------- Building sites shown on the globe ----------
const SITE_BOUNDS = { usa: [-123, -70, 27, 48], china: [80, 124, 22, 46] };
const PORTS = {
  usa: [[-122.4, 37.8], [-117.2, 32.7], [-122.6, 47.6], [-81.5, 30.8], [-76.3, 36.9], [-72.1, 41.4], [-89.1, 30.4], [-158, 21.4]],
  china: [[121.5, 31.2], [120.3, 36.1], [109.5, 18.3], [113.3, 22.1], [118.1, 24.5], [121.6, 38.9], [119.3, 26.1], [110.4, 21.2]],
};
function addSite(key) {
  if (!BUILDS.find(b => b.key === key && b.color)) return;
  let pt = null;
  if (key === 'subbase') {
    const used = G.sites.filter(s => s.key === 'subbase').length;
    const base = PORTS[G.side][used % PORTS[G.side].length];
    pt = [base[0] + rand(-.4, .4), base[1] + rand(-.3, .3)];
  } else {
    const [x0, x1, y0, y1] = SITE_BOUNDS[G.side];
    const feat = C(G.side).feature;
    for (let tries = 0; tries < 400 && !pt; tries++) {
      const q = [rand(x0, x1), rand(y0, y1)];
      if (!d3.geoContains(feat, q)) continue;
      if (tries < 300 && G.sites.some(s => d3.geoDistance(s.ll, q) < 0.025)) continue;
      pt = q;
    }
    if (!pt) pt = geoCenter(G.side);
  }
  G.sites.push({ key, ll: pt, born: G.turn });
}
function removeSite(key) {
  const i = G.sites.map(s => s.key).lastIndexOf(key);
  if (i >= 0) G.sites.splice(i, 1);
}

// =====================================================================
//  ECONOMY & STATS
// =====================================================================
function militaryStrength() {
  let m = 30 + G.b.factory * 3 + G.b.airbase * 8 + landPower() + airPower();
  if (has('logistics')) m *= 1.25;
  if (genOn('patton') || genOn('pengdehuai')) m *= 1.25;
  if (genOn('eisenhower') || genOn('yejianying')) m *= 1.1;
  if (leaderIs('military')) m *= 1.3;
  if (G.leader.perk === 'hawk') m *= 1.2;
  return Math.round(m * (G.integrity / 100));
}
function buildCost(bd) {
  let c = bd.cost;
  if (bd.key === 'subbase' && (genOn('rickover') || genOn('zhangaiping'))) c *= 0.6;
  return Math.round(c);
}
function researchPerTurn() { return 4 + G.b.lab * 5 + G.b.plant * 2; }
function launchCapacity() { return 5 + G.b.silo * 5 + G.b.subbase * 5; }
function strikeMultiplier() { return (has('mirv') ? 1.6 : 1) * (1 + 0.05 * G.b.silo + 0.1 * G.b.subbase) * (genOn('lemay') ? 1.15 : 1); }
function interceptRate() { return Math.min(0.6, G.b.defense * 0.08); }
function damageReduction() { return Math.min(0.2, G.b.radar * 0.05) + Math.min(0.3, G.b.shelter * 0.06); }
function aidCost() { return has('diplomacy') ? 7 : 10; }

function incomeBreakdown() {
  const b = G.b, m = G.mode === 'hard' ? 0.8 : 1;
  const rows = [];
  rows.push(['Domestic economy', P().base * m]);
  if (b.factory) rows.push([`Factories (${b.factory})`, b.factory * 8]);
  if (b.plant) rows.push([`Nuclear power plants (${b.plant})`, b.plant * 12]);
  const list = Object.values(G.countries);
  const traders = list.filter(c => c.trade);
  if (traders.length) rows.push([`Trade deals (${traders.length})`, traders.reduce((s, c) => s + c.wealth * 0.35, 0) * (has('diplomacy') ? 1.5 : 1)]);
  const allies = list.filter(c => c.ally);
  if (allies.length) rows.push([`Alliance contributions (${allies.length})`, allies.reduce((s, c) => s + c.wealth * 0.25, 0)]);
  const occ = list.filter(c => c.owner === 'player');
  if (occ.length) rows.push([`Occupied & annexed lands (${occ.length})`, occ.reduce((s, c) => s + c.wealth * 1.5, 0)]);
  const puppets = list.filter(c => c.puppet);
  if (puppets.length) rows.push([`Puppet state tribute (${puppets.length})`, puppets.reduce((s, c) => s + c.wealth * 0.8, 0)]);
  const rep = list.filter(c => c.reparations && c.reparations.until >= G.turn);
  if (rep.length) rows.push([`War reparations (${rep.length})`, rep.reduce((s, c) => s + c.reparations.amt, 0)]);
  let gross = rows.reduce((s, r) => s + r[1], 0);
  if (G.paths.industry >= 50) { rows.push([`${pathNames().industry} boom (+10%)`, gross * 0.1]); }
  if (leaderIs('industry')) rows.push(['Tycoon government (+25%)', gross * 0.25]);
  if (G.leader.perk === 'tech') rows.push(['Technocrat leader (+20%)', gross * 0.2]);
  gross = rows.reduce((s, r) => s + r[1], 0);
  if (G.civilWar) { const f = civilWarIncomeFactor(); rows.push(['Civil war chaos', -gross * (1 - f)]); }
  const uk = UNITS.reduce((s, u) => s + G.units[u.key] * u.upkeep * (u.key === 'ships' && genOn('spruance') ? 0.5 : 1), 0);
  if (uk) rows.push([`Armed forces upkeep`, -uk]);
  const upkeep = b.silo * 3 + b.airbase * 3 + b.radar * 1 + b.defense * 2 + b.subbase * 4;
  if (upkeep) rows.push(['Base upkeep', -upkeep]);
  if (G.nukes) rows.push([`Warhead maintenance (${G.nukes})`, -G.nukes * 0.3]);
  if (G.defcon < 5) rows.push([`Market panic (DEFCON ${G.defcon})`, -gross * (5 - G.defcon) * 0.04]);
  if (G.integrity < 100) rows.push(['War damage', -gross * (1 - G.integrity / 100)]);
  const net = rows.reduce((s, r) => s + r[1], 0);
  return { rows, net };
}

function defconFor(t) { return t >= 85 ? 1 : t >= 65 ? 2 : t >= 45 ? 3 : t >= 25 ? 4 : 5; }
function addTension(n) {
  G.tension = clamp(G.tension + n, 0, 100);
}
function syncDefcon(report = true) {
  const d = defconFor(G.tension);
  if (d !== G.defcon) {
    const from = G.defcon;
    G.defcon = d;
    if (report) {
      G.events.push({ type: 'defcon', from, to: d });
      timeline(`DEFCON ${from} → DEFCON ${d}`);
      log(`DEFCON is now ${d}.`);
    }
    if (d < from) Sound.alarm();
  }
}
function statusOf(c) {
  if (c.id === G.side) return 'Your country';
  if (c.id === G.rivalId) return 'Rival superpower';
  if (warWith(c.id)) return 'At war with you';
  if (c.owner === 'player') return c.annexed ? `Annexed: part of ${P().short}` : 'Occupied by you';
  if (c.puppet) return 'Your puppet state';
  if (c.owner === 'rival') return `Occupied by ${R().short}`;
  if (c.owner) return `Occupied by ${C(c.owner).name}`;
  if (c.ally) return 'Ally';
  if (c.trade) return 'Trade partner';
  if (c.relation <= -40) return `${R().short} bloc`;
  return 'Neutral';
}
function classOf(c) {
  if (c.id === G.side) return G.civilWar ? 'you cw-home' : 'you';
  if (warWith(c.id)) return 'atwar ' + (c.owner === 'rival' ? 'occ-r' : 'neutral');
  if (c.owner === 'player' && c.annexed) return G.civilWar ? 'you cw-home' : 'you annexed';
  if (c.puppet) return 'puppet';
  if (c.id === G.rivalId) return 'rival';
  if (c.owner === 'player') return 'occ-p';
  if (c.owner === 'rival') return 'occ-r';
  if (c.owner) return 'occ-o';
  if (c.ally) return 'ally';
  if (c.trade) return 'trade';
  if (c.relation <= -40) return 'bloc';
  return 'neutral';
}
function log(text) {
  G.log.unshift(text);
  G.log = G.log.slice(0, 30);
  renderLog();
}
function timeline(text) { G.timeline.push({ date: new Date(G.date), text }); }

// =====================================================================
//  SCREENS & UI
// =====================================================================
let settingsReturn = 'menu';
function show(id) { $$('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + id)); }

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2600);
}

function fmtDate(d) {
  return d.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
    ' · ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function shortDate(d) { return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }); }

// ---------- Modal ----------
let modalOnClose = null;
function openModal(title, html, { onClose = null, locked = false } = {}) {
  $('#modal-title').textContent = title;
  $('#modal-body').innerHTML = html;
  const box = $('#modal .modal-box');
  if ($('#modal').classList.contains('hidden') || title === 'Decision') { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
  $('#modal').classList.remove('hidden');
  $('#modal .close-btn').classList.toggle('hidden', locked);
  modalOnClose = onClose;
  $('#modal-body').scrollTop = 0;
}
function closeModal() {
  $('#modal').classList.add('hidden');
  const cb = modalOnClose; modalOnClose = null;
  if (cb) cb();
}
$('#modal').addEventListener('click', e => {
  if (e.target.id === 'modal' && !$('#modal .close-btn').classList.contains('hidden')) closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#modal').classList.contains('hidden') && !$('#modal .close-btn').classList.contains('hidden')) closeModal();
});

// ---------- Globe ----------
const Globe = {
  proj: null, path: null, rotate: [0, -20], zoom: 1, w: 1000, h: 600,
  els: {}, missiles: [], blasts: [], raf: 0, dragged: false, built: false,
};
const graticule = d3.geoGraticule10();
function geoCenter(id) {
  if (id === 'usa') return [-98, 39];
  if (id === 'china') return [104, 34];
  return d3.geoCentroid(C(id).feature);
}
function buildMap() {
  const svg = $('#map');
  svg.style.setProperty('--p', P().color);
  svg.style.setProperty('--r', R().color);
  svg.innerHTML = `<defs>
    <pattern id="hatch-p" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" style="fill:var(--p)" fill-opacity=".35"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--p)" stroke-width="3"/></pattern>
    <pattern id="hatch-r" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
      <rect width="6" height="6" style="fill:var(--r)" fill-opacity=".25"/><line x1="0" y1="0" x2="0" y2="6" style="stroke:var(--r)" stroke-width="3"/></pattern>
    <pattern id="hatch-o" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="6" height="6" fill="#6b7280" fill-opacity=".45"/><line x1="0" y1="0" x2="0" y2="6" stroke="#1f2937" stroke-width="2.5"/></pattern>
    <pattern id="hatch-war" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="7" stroke="#ff2d2d" stroke-opacity=".55" stroke-width="1.6"/></pattern>
    <radialGradient id="ocean-grad" cx="40%" cy="35%" r="70%"><stop offset="0%" stop-color="#11405a"/><stop offset="100%" stop-color="#04121b"/></radialGradient>
    <radialGradient id="atmo-grad" r="50%"><stop offset="86%" stop-color="#4ade80" stop-opacity=".22"/><stop offset="100%" stop-color="#4ade80" stop-opacity="0"/></radialGradient>
  </defs>
  <circle class="atmo" fill="url(#atmo-grad)"/>
  <path class="sphere" fill="url(#ocean-grad)"/>
  <path class="graticule"/>
  <g id="countries"></g><path class="grid-fine"/><g id="dots"></g><g id="cities"></g><g id="labels"></g><g id="sites"></g><path class="realm"/><g id="war"></g><g id="fx"></g>`;
  const g = $('#countries'), dots = $('#dots');
  Globe.els = {};
  for (const d of COUNTRIES) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('class', 'country');
    p.dataset.id = d.id;
    const t = document.createElementNS(NS, 'title'); p.appendChild(t);
    g.appendChild(p);
    let dot = null;
    if (d.area < 0.0004) { // tiny countries get a clickable dot
      dot = document.createElementNS(NS, 'circle');
      dot.setAttribute('class', 'country dot'); dot.dataset.id = d.id;
      dot.appendChild(document.createElementNS(NS, 'title'));
      dots.appendChild(dot);
    }
    Globe.els[d.id] = { path: p, dot, center: d3.geoCentroid(d.feature) };
  }
  const onClick = e => {
    const el = e.target.closest('.country');
    if (!el || Globe.dragged) return;
    // wait a moment so a double-click can zoom instead of opening the panel
    clearTimeout(Globe.clickT);
    if (e.detail > 1) return;
    const id = el.dataset.id;
    Globe.clickT = setTimeout(() => { Sound.click(); openCountry(id); }, 260);
  };
  g.onclick = onClick; dots.onclick = onClick;
  $('#sites').onclick = () => { if (!Globe.dragged) { Sound.click(); openCountry(G.side); } };
  if (!Globe.built) setupGlobeInput();
  Globe.built = true;
  const c = geoCenter(G.side);
  Globe.rotate = [-c[0], -c[1] * 0.7]; Globe.zoom = 1; Globe.zoomTarget = 1;
  $('#country-list').innerHTML = COUNTRIES.map(d => `<option value="${esc(d.name)}">`).join('');
  $('#legend').innerHTML = [
    ['You', P().color], ['Ally', P().color + '99'], ['Trade partner', '#14b8a699'],
    ['Neutral', '#4b5563'], [`${R().short} bloc`, R().color + '66'], ['Rival', R().color],
  ].map(([label, col]) => `<span><i style="background:${col}"></i>${esc(label)}</span>`).join('') +
    `<span><i style="background:repeating-linear-gradient(45deg,${P().color} 0 2px,transparent 2px 5px)"></i>Occupied</span>` +
    `<span class="hint">Drag to spin · scroll to zoom</span>`;
  resizeGlobe();
}
function resizeGlobe() {
  const svg = $('#map');
  const r = svg.getBoundingClientRect();
  Globe.w = Math.max(300, r.width); Globe.h = Math.max(260, r.height);
  svg.setAttribute('viewBox', `0 0 ${Globe.w} ${Globe.h}`);
  renderGlobe();
}
function setupGlobeInput() {
  const svg = $('#map');
  let start = null;
  const pts = new Map();
  let pinch = null;
  const local = (x, y) => { const r = svg.getBoundingClientRect(); return [x - r.left, y - r.top]; };
  svg.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: Globe.zoomTarget || Globe.zoom };
      start = null; Globe.dragged = true;
      return;
    }
    start = { x: e.clientX, y: e.clientY, r: [...Globe.rotate] };
    Globe.dragged = false; Globe.flying = null;
  });
  svg.addEventListener('dblclick', e => { e.preventDefault(); clearTimeout(Globe.clickT); zoomGlobe(2.2, local(e.clientX, e.clientY)); });
  window.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      Globe.zoomTarget = Globe.zoom = clamp(pinch.z * d / pinch.d, 0.8, 40);
      requestGlobe();
      return;
    }
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) Globe.dragged = true;
    if (!Globe.dragged) return;
    const k = 0.32 / Globe.zoom;
    Globe.rotate = [start.r[0] + dx * k, clamp(start.r[1] - dy * k, -85, 85)];
    requestGlobe();
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; start = null; setTimeout(() => (Globe.dragged = false), 0); };
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  svg.addEventListener('wheel', e => {
    e.preventDefault();
    zoomGlobe(e.deltaY < 0 ? 1.3 : 1 / 1.3, local(e.clientX, e.clientY));
  }, { passive: false });
  window.addEventListener('resize', () => { if (G && Globe.built) resizeGlobe(); });
  $('#country-search').addEventListener('change', e => {
    const d = COUNTRIES.find(c => c.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (d) { e.target.value = ''; e.target.blur(); openCountry(d.id); }
    else toast('No country by that name.');
  });
}
function zoomGlobe(f, at) {
  const cur = Globe.zoomTarget || Globe.zoom;
  const next = clamp(cur * f, 0.8, 40);
  if (at && f > 1 && Globe.proj) {
    // keep the point under the cursor moving toward the center
    const ll = Globe.proj.invert(at);
    if (ll && visible(ll)) {
      const c = d3.geoInterpolate([-Globe.rotate[0], -Globe.rotate[1]], ll)(1 - cur / next);
      Globe.rotate = [-c[0], clamp(-c[1], -85, 85)];
    }
  }
  Globe.zoomTarget = next;
  if (next >= 2 && !window.WORLD50 && !Globe.loadingHi) loadHiRes();
  requestGlobe();
}
function loadHiRes() {
  Globe.loadingHi = true;
  const sc = document.createElement('script');
  sc.src = 'lib/world50.js';
  sc.onload = () => {
    const feats = topojson.feature(WORLD50, WORLD50.objects.countries).features;
    Globe.hi = {};
    for (const f of feats) {
      const iso = f.id || '';
      const id = iso === SIDE_ISO.usa ? 'usa' : iso === SIDE_ISO.china ? 'china' : iso ? 'c' + iso : 'n-' + f.properties.name.toLowerCase().replace(/[^a-z]+/g, '-');
      Globe.hi[id] = f;
    }
    requestGlobe();
  };
  document.head.appendChild(sc);
}
function flyTo(lonlat, dur = 900) {
  const from = [...Globe.rotate];
  const to = [-lonlat[0], clamp(-lonlat[1], -85, 85)];
  let dLon = ((to[0] - from[0]) % 360 + 540) % 360 - 180;
  const t0 = performance.now();
  Globe.flying = { from, dLon, dLat: to[1] - from[1], t0, dur };
  requestGlobe();
}
function requestGlobe() {
  if (Globe.raf) return;
  Globe.raf = requestAnimationFrame(() => {
    Globe.raf = 0;
    renderGlobe();
    if (Globe.flying || Globe.missiles.length || Globe.blasts.length || (Globe.zoomTarget && Math.abs(Globe.zoomTarget - Globe.zoom) > 0.001)) requestGlobe();
  });
}
function visible(lonlat) {
  return d3.geoDistance(lonlat, [-Globe.rotate[0], -Globe.rotate[1]]) < Math.PI / 2 - 0.02;
}
function renderGlobe() {
  if (!G || !Globe.els[G.side]) return;
  const now = performance.now();
  if (Globe.flying) {
    const f = Globe.flying;
    let t = clamp((now - f.t0) / f.dur, 0, 1);
    const e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    Globe.rotate = [f.from[0] + f.dLon * e, f.from[1] + f.dLat * e];
    if (t >= 1) Globe.flying = null;
  }
  if (Globe.zoomTarget && Globe.zoomTarget !== Globe.zoom) {
    const z = Globe.zoom + (Globe.zoomTarget - Globe.zoom) * 0.28;
    Globe.zoom = Math.abs(Globe.zoomTarget - z) < 0.002 ? Globe.zoomTarget : z;
  }
  const R0 = Math.min(Globe.w, Globe.h) / 2 * 0.92;
  const scale = R0 * Globe.zoom;
  Globe.proj = d3.geoOrthographic().translate([Globe.w / 2, Globe.h / 2]).scale(scale).rotate(Globe.rotate).clipAngle(90).precision(0.6);
  const path = Globe.path = d3.geoPath(Globe.proj);
  const svg = $('#map');
  const atmo = $('.atmo', svg);
  atmo.setAttribute('cx', Globe.w / 2); atmo.setAttribute('cy', Globe.h / 2); atmo.setAttribute('r', scale * 1.12);
  $('.sphere', svg).setAttribute('d', path({ type: 'Sphere' }));
  $('.graticule', svg).setAttribute('d', path(graticule) || '');
  const labels = [];
  const showAll = settings.labels;
  const viewC = [-Globe.rotate[0], -Globe.rotate[1]];
  const viewR = Math.asin(Math.min(1, Math.hypot(Globe.w, Globe.h) / 2 / scale)) + 0.05;
  const useHi = Globe.hi && Globe.zoom >= 2;
  for (const d of COUNTRIES) {
    const el = Globe.els[d.id];
    if (el.radius === undefined) {
      const b = d3.geoBounds(d.feature);
      el.radius = (b[1][0] < b[0][0] || b[1][0] - b[0][0] > 180) ? Math.PI : d3.geoDistance(b[0], b[1]) / 2 + 0.02;
      el.bc = el.radius >= Math.PI ? el.center : d3.geoInterpolate(b[0], b[1])(0.5);
    }
    const offscreen = d3.geoDistance(el.bc, viewC) - el.radius > viewR;
    const dstr = offscreen ? '' : (path(useHi && Globe.hi[d.id] ? Globe.hi[d.id] : d.feature) || '');
    el.path.setAttribute('d', dstr);
    if (el.dot) {
      const on = visible(el.center);
      el.dot.style.display = on ? '' : 'none';
      if (on) { const p = Globe.proj(el.center); el.dot.setAttribute('cx', p[0]); el.dot.setAttribute('cy', p[1]); el.dot.setAttribute('r', clamp(2 + Globe.zoom * 0.6, 2.5, 6)); }
    }
    if (!showAll || !dstr) continue;
    const big = d.id === G.side || d.id === G.rivalId;
    const a = offscreen ? 0 : path.area(d.feature);
    if (big || a > 1400) {
      const ll = big ? geoCenter(d.id) : el.center;
      if (!visible(ll)) continue;
      const p = Globe.proj(ll);
      labels.push(`<text x="${p[0].toFixed(1)}" y="${(p[1] + 3).toFixed(1)}" class="${big ? 'big' : ''}">${esc(d.name)}</text>`);
    }
  }
  $('#labels').innerHTML = labels.join('');
  // Zoomed-in detail: a finer lat/long grid over land, and cities
  const z = Globe.zoom;
  const fine = z >= 3 ? (z >= 8 ? Globe.grid1 || (Globe.grid1 = d3.geoGraticule().step([1, 1])()) : Globe.grid5 || (Globe.grid5 = d3.geoGraticule().step([5, 5])())) : null;
  $('.grid-fine', svg).setAttribute('d', fine ? path(fine) || '' : '');
  let cities = '';
  if (z >= 2.2 && window.CITIES) {
    const taken = [];
    const cwNames = G.civilWar ? new Set(G.civilWar.cities.map(c => c.name)) : null;
    for (const [name, lon, lat, rank] of CITIES) {
      if (rank > 1 && z < 4) continue;
      if (cwNames && cwNames.has(name)) continue;
      const ll = [lon, lat];
      if (!visible(ll)) continue;
      const q = Globe.proj(ll);
      if (q[0] < -20 || q[1] < -20 || q[0] > Globe.w + 20 || q[1] > Globe.h + 20) continue;
      if (taken.some(t => Math.abs(t[0] - q[0]) < 70 && Math.abs(t[1] - q[1]) < 14)) continue;
      taken.push(q);
      cities += `<g class="city r${rank}" transform="translate(${q[0].toFixed(1)},${q[1].toFixed(1)})">${rank === 1 ? '<rect x="-3" y="-3" width="6" height="6"/>' : '<circle r="2.6"/>'}<text x="6" y="4">${esc(name)}</text></g>`;
    }
  }
  $('#cities').innerHTML = cities + civilWarMarkers();
  // Building sites
  const sr = clamp(3 + Globe.zoom * 0.9, 3.5, 8);
  let sites = '';
  for (const st of G.sites) {
    if (!visible(st.ll)) continue;
    const bd = BUILDS.find(b => b.key === st.key);
    const q = Globe.proj(st.ll);
    const fresh = st.born === G.turn ? ' fresh' : '';
    sites += `<circle class="site${fresh}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${sr}" fill="${bd.color}" stroke="${st.key === 'subbase' ? '#fff' : '#0b1210'}"><title>${esc(bd.name)}</title></circle>`;
  }
  $('#sites').innerHTML = sites;
  $('.realm', svg).setAttribute('d', realmOutline(useHi, path));
  $('#war').innerHTML = warLayer(now);
  // Missiles & blasts
  let fx = '';
  Globe.missiles = Globe.missiles.filter(m => {
    const t = (now - m.start) / m.dur;
    if (t < 0) return true;
    if (t >= 1) {
      Globe.blasts.push({ c: m.b, start: now });
      if (m.i === 0) Sound.boom();
      return false;
    }
    const interp = d3.geoInterpolate(m.a, m.b);
    const pts = [];
    for (let k = 0; k <= 24; k++) pts.push(interp((k / 24) * t));
    const line = path({ type: 'LineString', coordinates: pts });
    if (line) fx += `<path class="missile" d="${line}" style="stroke:${m.color}"/>`;
    const head = pts[pts.length - 1];
    if (visible(head)) { const p = Globe.proj(head); fx += `<circle class="m-head" cx="${p[0]}" cy="${p[1]}" r="2.5"/>`; }
    return true;
  });
  Globe.blasts = Globe.blasts.filter(b => {
    const age = (now - b.start) / 1500;
    if (age >= 1) return false;
    if (visible(b.c)) {
      const p = Globe.proj(b.c);
      const col = age < .25 ? '#fff7ad' : age < .55 ? '#fb923c' : '#7f1d1d';
      fx += `<circle cx="${p[0]}" cy="${p[1]}" r="${(3 + 22 * age) * Math.sqrt(Globe.zoom)}" fill="${col}" opacity="${1 - age}"/>`;
    }
    return true;
  });
  $('#fx').innerHTML = fx;
}
function updateMap() {
  if (!Globe.built || !G) return;
  for (const d of COUNTRIES) {
    const el = Globe.els[d.id]; if (!el) continue;
    const c = C(d.id);
    const cls = 'country ' + classOf(c) + (d.id === selectedCountry ? ' selected' : '');
    el.path.setAttribute('class', cls);
    el.path.firstChild.textContent = `${c.name}: ${statusOf(c)}`;
    if (el.dot) { el.dot.setAttribute('class', cls + ' dot'); el.dot.firstChild.textContent = el.path.firstChild.textContent; }
  }
}
function animateStrike(fromId, toId, count, color) {
  const a = geoCenter(fromId), b = geoCenter(toId);
  flyTo(d3.geoInterpolate(a, b)(0.5), 700);
  if (document.body.classList.contains('no-anim')) { Sound.boom(); return; }
  const n = Math.min(Math.max(count, 1), 14);
  const now = performance.now();
  for (let i = 0; i < n; i++) {
    Globe.missiles.push({ a, b: [b[0] + rand(-7, 7), b[1] + rand(-4, 4)], start: now + 700 + i * 120, dur: 1500, color, i });
  }
  requestGlobe();
}
function flashScreen() {
  if (document.body.classList.contains('no-anim')) return;
  const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go');
}

// ---------- HUD ----------
function updateHUD() {
  $('#hud-side').innerHTML = `<span style="color:${P().color}">★</span> ${P().short}`;
  $('#hud-money').textContent = `💰 ${money(G.money)}`;
  $('#hud-nukes').textContent = `☢️ ${G.nukes}`;
  $('#hud-integrity').textContent = `🏛️ ${Math.max(0, Math.round(G.integrity))}%`;
  $('#hud-integrity').style.color = G.integrity > 60 ? '' : G.integrity > 30 ? 'var(--warn)' : 'var(--danger)';
  let d = '';
  for (let i = 5; i >= 1; i--) d += `<div class="lvl d${i} ${G.defcon === i ? 'on' : ''}">DEF${i}</div>`;
  $('#defcon').innerHTML = d;
  $('#hud-date').textContent = `Week ${G.turn}/${G.maxTurns} · ${fmtDate(G.date)}`;
  const r = G.research;
  $('#hud-research').textContent = r.active ? `(${Math.floor(r.progress)}/${TECHS.find(t => t.key === r.active).cost})` : '(idle)';
  const counts = BUILDS.filter(b => b.color && G.b[b.key] > 0)
    .map(b => `<li><i style="background:${b.color}${b.key === 'subbase' ? ';border-color:#fff' : ''}"></i>${esc(b.name)} <b>${G.b[b.key]}</b></li>`).join('');
  $('#site-legend').innerHTML = `<h4>Your sites</h4><ul>${counts || '<li>None yet</li>'}</ul>`;
  $('#phone').classList.toggle('ringing', !!G.call);
  $('#phone-badge').classList.toggle('hidden', !G.call);
  updateMap();
}
function renderLog() { $('#log').innerHTML = G.log.slice(0, 12).map(t => `<li>${esc(t)}</li>`).join(''); }
function refresh() { updateHUD(); renderLog(); renderBottomBar(); }

// =====================================================================
//  COUNTRY PANEL
// =====================================================================
let selectedCountry = null;
function invadeChance(c) {
  let def = c.def * (G.mode === 'hard' ? 1.3 : 1);
  if (c.intelUntil >= G.turn) def *= 0.7;
  if (c.relation <= -40 && !c.owner) def *= 1.5;
  if (c.owner === 'rival') def *= 1.6;
  const m = invasionStrength(c);
  return clamp(m / (m + def), 0.08, 0.9);
}
function relBar(rel) { return `<div class="rel-bar"><i style="left:calc(${(rel + 100) / 2}% - 2px)"></i></div>`; }

function openCountry(id) {
  if (selectedCountry !== id && Globe.built) flyTo(geoCenter(id), 700);
  selectedCountry = id;
  updateMap();
  const c = C(id);
  const onClose = () => { selectedCountry = null; updateMap(); };
  if (id === G.side) {
    openModal(c.name + ' (you)', `
      <div class="stat-grid">
        <div class="stat"><small>Country intact</small><b>${Math.round(G.integrity)}%</b></div>
        <div class="stat"><small>Population</small><b>${Math.round(P().pop - G.casualties)}M</b></div>
        <div class="stat"><small>Nuclear weapons</small><b>${G.nukes}</b></div>
        <div class="stat"><small>Launch capacity / turn</small><b>${launchCapacity()}</b></div>
        <div class="stat"><small>Military strength</small><b>${militaryStrength()}</b></div>
        <div class="stat"><small>Missile defense</small><b>${Math.round(interceptRate() * 100)}%</b></div>
        <div class="stat"><small>Damage reduction</small><b>${Math.round(damageReduction() * 100)}%</b></div>
        <div class="stat"><small>Research / week</small><b>${researchPerTurn()} RP</b></div>
      </div>
      <p class="note">Build more silos and submarine bases in Economy → Build for more strike power, and radar, shelters and missile defense to protect your country.</p>
      <div class="actions"><button class="btn primary" data-action="open-economy" data-tab="build">Open Build menu</button></div>`, { onClose });
    return;
  }
  if (id === G.rivalId) {
    const canLaunch = G.defcon <= 2 && G.nukes > 0 && G.launchedThisTurn < launchCapacity();
    const maxN = Math.max(1, Math.min(G.nukes, launchCapacity() - G.launchedThisTurn));
    const intel = G.b.radar > 0 ? `${G.rival.nukes}` : `~${Math.max(0, G.rival.nukes + randi(-6, 6))} (estimate; build radar for exact intel)`;
    openModal(c.name + ' (rival)', `
      <div class="stat-grid">
        <div class="stat"><small>Their country intact</small><b>${Math.max(0, Math.round(G.rival.integrity))}%</b></div>
        <div class="stat"><small>Their nukes</small><b>${intel}</b></div>
        <div class="stat"><small>Their missile defense</small><b>${Math.round(G.rival.defense * 100)}%</b></div>
        <div class="stat"><small>Tension</small><b>${Math.round(G.tension)}/100</b></div>
      </div>
      <h3>☢️ Nuclear strike</h3>
      ${G.defcon > 2 ? `<p class="note">Launch is locked until DEFCON 2 or lower. (Currently DEFCON ${G.defcon}.) That's a good thing.</p>` :
        G.nukes <= 0 ? `<p class="note">You have no nuclear weapons left.</p>` :
        `<p>Launching will start a nuclear war. ${R().short} <b>will</b> retaliate with everything it has left. The whole world will turn against you.</p>
         <div class="slider-row"><span>Missiles:</span><input type="range" id="launch-n" min="1" max="${maxN}" value="${Math.min(maxN, 10)}"><b id="launch-val">${Math.min(maxN, 10)}</b></div>
         <p class="note">Launch capacity left this turn: ${launchCapacity() - G.launchedThisTurn}. Damage per hit is boosted by silos, submarine bases and MIRV warheads.</p>`}
      <div class="actions">
        <button class="btn danger" data-action="launch" ${canLaunch ? '' : 'disabled'}>LAUNCH</button>
        <button class="btn" data-action="phone">Use the red phone instead</button>
        <button class="btn" data-action="intel" data-id="${id}">🕵️ Intelligence ops</button>
      </div>`, { onClose });
    const s = $('#launch-n');
    if (s) s.addEventListener('input', () => ($('#launch-val').textContent = s.value));
    return;
  }

  const ch = Math.round(invadeChance(c) * 100);
  const isOcc = c.owner === 'player';
  const rivalOcc = c.owner === 'rival';
  const canTrade = !c.owner && c.relation >= 0;
  const actions = [];
  if (isOcc) {
    actions.push(`<button class="btn" data-action="release" data-id="${id}">Grant independence</button>`);
  } else if (rivalOcc) {
    if (!warWith(id)) actions.push(`<button class="btn danger" data-action="invade" data-id="${id}" ${G.invadedThisTurn || G.money < 25 ? 'disabled' : ''}>Liberate by force ($25B) · ${warOutlook(c)[0]}</button>`);
  } else {
    actions.push(c.trade
      ? `<button class="btn" data-action="trade" data-id="${id}">Cancel trade deal</button>`
      : `<button class="btn primary" data-action="trade" data-id="${id}" ${canTrade ? '' : 'disabled'}>Start trade deal</button>`);
    actions.push(`<button class="btn" data-action="aid" data-id="${id}" ${c.aidThisTurn || G.money < aidCost() ? 'disabled' : ''}>Send aid ($${aidCost()}B)</button>`);
    actions.push(c.ally
      ? `<button class="btn" data-action="alliance" data-id="${id}">Break alliance</button>`
      : `<button class="btn primary" data-action="alliance" data-id="${id}" ${c.relation >= 60 ? '' : 'disabled'}>Propose alliance</button>`);
    if (!c.ally && !warWith(id)) actions.push(`<button class="btn danger" data-action="invade" data-id="${id}" ${G.invadedThisTurn || G.money < 25 ? 'disabled' : ''}>⚔️ Invade ($25B) · ${warOutlook(c)[0]}</button>`);
  }
  const hints = [];
  if (!c.owner && !c.trade && c.relation < 0) hints.push('Relations must be 0 or higher to trade. Try sending aid.');
  if (!c.ally && !c.owner && c.relation < 60) hints.push('Alliances need relations of 60 or more.');
  if (c.ally) hints.push('You cannot invade an ally.');
  if (G.invadedThisTurn) hints.push('You can only launch one invasion per turn.');
  openModal(c.name, `
    <div class="panel-flag">${flagImg(id, 'flag-big')}</div>
    <div class="stat-grid">
      <div class="stat"><small>Status</small><b>${esc(statusOf(c))}</b></div>
      <div class="stat"><small>Trade value</small><b>${money(c.wealth * 0.35 * (has('diplomacy') ? 1.5 : 1))}/wk</b></div>
      <div class="stat"><small>Defense</small><b>${c.def}</b></div>
      <div class="stat"><small>Your military</small><b>${militaryStrength()}</b></div>
    </div>
    ${warPanelHTML(id)}
    ${c.lastAction ? `<p class="last-act">📰 <b>This week:</b> ${esc(c.lastAction)}</p>` : ''}
    <p class="note">Stability ${Math.round(c.stability)}/100${c.war ? ` · <b class="neg">At war with ${esc(C(c.war).name)}</b>` : ''}${c.nukeProgram ? ' · ☢️ Nuclear program' : ''} · ${isNeighborOfMe(c) ? 'Borders your territory' : 'Overseas (invasion needs warships)'}</p>
    <p>Relations with you: <b class="${c.relation >= 0 ? 'pos' : 'neg'}">${Math.round(c.relation)}</b></p>
    ${relBar(c.relation)}
    <div class="actions">${actions.join('')}${isOcc ? '' : `<button class="btn" data-action="intel" data-id="${id}">🕵️ Intelligence ops</button>`}</div>
    ${hints.length ? `<p class="note">${hints.join(' ')}</p>` : ''}
    <p class="note">Invading earns money but raises world tension and angers other countries. Invading a country in the ${R().short} bloc raises tension a lot more.</p>`,
  { onClose });
}

function changeRel(c, n) { c.relation = clamp(c.relation + n, -100, 100); }
function worldRel(n, except) {
  for (const c of Object.values(G.countries)) {
    if (c.id === G.side || c.id === G.rivalId || c.id === except || c.owner) continue;
    changeRel(c, c.ally ? Math.round(n / 2) : n);
  }
}

const countryActions = {
  trade(id) {
    const c = C(id);
    if (c.trade) {
      c.trade = false; changeRel(c, -10);
      G.events.push({ type: 'trade_end', c: id });
      log(`Trade deal with ${c.name} cancelled.`);
    } else {
      c.trade = true; changeRel(c, 4);
      if (c.relation < 15) addTension(1);
      G.events.push({ type: 'trade_start', c: id });
      log(`New trade deal with ${c.name}.`);
      Sound.good();
    }
  },
  aid(id) {
    const c = C(id);
    G.money -= aidCost(); c.aidThisTurn = true; changeRel(c, Math.round(12 * (G.paths.diplo >= 50 ? 1.5 : 1) * (leaderIs('diplo') ? 1.3 : 1)));
    G.events.push({ type: 'aid', c: id });
    log(`Sent aid to ${c.name}.`);
    Sound.good();
  },
  alliance(id) {
    const c = C(id);
    if (c.ally) {
      c.ally = false; changeRel(c, -30);
      G.events.push({ type: 'alliance_break', c: id });
      log(`Alliance with ${c.name} ended.`);
    } else {
      c.ally = true; c.trade = true; changeRel(c, 5); addTension(4);
      G.events.push({ type: 'alliance', c: id });
      timeline(`Alliance signed with ${c.name}.`);
      log(`${c.name} is now your ally!`);
      Sound.good();
    }
  },
  invade(id) {
    const c = C(id);
    const wasRival = c.owner === 'rival';
    const wasBloc = c.relation <= -40;
    const p = invadeChance(c);
    const overseas = !isNeighborOfMe(c);
    G.money -= 25; G.invadedThisTurn = true;
    const won = chance(p);
    const losses = invasionLosses(won, overseas);
    log(losses);
    if (won) {
      c.war = null;
      const loot = c.wealth * 4;
      G.money += loot;
      c.owner = 'player'; c.ally = false; c.trade = false;
      c.relation = wasRival ? 20 : -60;
      addTension((wasRival ? 18 : wasBloc ? 25 : 12) + (genOn('patton') ? 2 : 0));
      worldRel(wasRival ? -2 : -8, id);
      G.events.push({ type: wasRival ? 'liberate' : 'invade_ok', c: id, loot });
      timeline(`${wasRival ? 'Liberated' : 'Invaded'} ${c.name}.`);
      log(`${wasRival ? 'Liberated' : 'Conquered'} ${c.name}! Gained ${money(loot)}.`);
      toast(`Invasion of ${c.name} succeeded! +${money(loot)}. ${losses}`);
      Sound.good();
    } else {
      changeRel(c, -30); addTension(6); worldRel(-3, id);
      G.events.push({ type: 'invade_fail', c: id });
      timeline(`Failed invasion of ${c.name}.`);
      log(`The invasion of ${c.name} failed.`);
      toast(`The invasion of ${c.name} failed. ${losses}`);
      Sound.bad();
    }
    syncDefcon();
  },
  release(id) {
    const c = C(id);
    c.owner = null; c.relation = 10; addTension(-5); worldRel(4, id);
    G.events.push({ type: 'release', c: id });
    timeline(`Granted independence to ${c.name}.`);
    log(`${c.name} is independent again.`);
    syncDefcon();
  },
};

function launchStrike() {
  const n = Number(($('#launch-n') || {}).value || 0);
  if (!n || G.defcon > 2) return;
  if (!holdsCapital()) { toast(`You don't hold ${P().capital}. The launch codes are out of your reach.`); return; }
  closeModal();
  G.nukes -= n; G.launchedThisTurn += n;
  const intercepted = Math.round(n * G.rival.defense * rand(0.7, 1.3));
  const hits = Math.max(0, n - intercepted);
  const dmg = hits * 2.0 * strikeMultiplier() * (1 - G.rival.shelter);
  G.rival.integrity -= dmg;
  G.rival.nukes = Math.max(0, G.rival.nukes - Math.round(hits * 0.3));
  G.tension = 100; syncDefcon();
  worldRel(-15);
  G.pendingRetaliation = true;
  G.events.push({ type: 'player_strike', n, hits, dmg });
  timeline(`You launched ${n} nuclear missiles at ${R().short}.`);
  log(`Launched ${n} nukes: ${hits} hit, ${intercepted} intercepted.`);
  animateStrike(G.side, G.rivalId, n, P().color);
  setTimeout(flashScreen, 1500);
  refresh();
  setTimeout(() => toast(`${hits} missiles hit ${R().short}. ${R().short} is ${Math.max(0, Math.round(G.rival.integrity))}% intact. Expect retaliation.`), 2000);
}

// =====================================================================
//  FILE CABINET: Research, Diplomacy, Economy
// =====================================================================
function openCabinet() {
  openModal('File Cabinet', `
    <p class="note">Pick a drawer.</p>
    <div class="drawers">
      <button class="drawer" data-action="research"><span class="tab-label">RESEARCH</span><br>🔬<small>Unlock new buildings and weapons</small></button>
      <button class="drawer" data-action="diplomacy"><span class="tab-label">DIPLOMACY</span><br>🤝<small>Relations with every country</small></button>
      <button class="drawer" data-action="open-economy" data-tab="income"><span class="tab-label">ECONOMY</span><br>💰<small>Your income, and the Build tab</small></button>
      <button class="drawer" data-action="intel"><span class="tab-label">INTELLIGENCE</span><br>🕵️<small>Covert operations to influence countries</small></button>
    </div>`);
}

// =====================================================================
//  INTELLIGENCE OPERATIONS
// =====================================================================
let intelTarget = null;
function opsPerTurn() { return 1 + (G.leader.perk === 'spy' ? 1 : 0) + G.b.agency + (G.paths.intel >= 50 ? 1 : 0) + (leaderIs('intel') ? 2 : 0) + (G.opsBonus || 0); }
function exposeMod() { return (has('cyber') ? -0.05 : 0) + (leaderIs('intel') ? -0.15 : 0); }
function intelOps(c) {
  const ops = [];
  if (c.id === G.rivalId) {
    ops.push({ key: 'steal', name: 'Steal military secrets', icon: '📂', cost: 25, chance: 0.5, expose: 0.3,
      desc: '+10 research points to your current project and weakens their missile defense. If exposed, tension +6.' });
    ops.push({ key: 'unrest', name: 'Stir up unrest', icon: '📢', cost: 20, chance: 0.45, expose: 0.35,
      desc: `Distracts ${R().short}: they lose a few missiles and tension drops a little. If exposed, tension +8.` });
    return ops;
  }
  if (c.owner === 'rival') {
    ops.push({ key: 'resist', name: 'Arm the resistance', icon: '✊', cost: 20, chance: 0.4, expose: 0.4,
      desc: `Help locals throw out ${R().short}. Success frees the country and makes it like you (+30). Tension +6.` });
    return ops;
  }
  if (c.owner === 'player') return ops;
  ops.push({ key: 'propaganda', name: 'Propaganda campaign', icon: '📻', cost: 8, chance: 1, expose: 0.1,
    desc: 'Radio, posters and online ads. Relations +6 to +12. If exposed, relations -12 instead.' });
  ops.push({ key: 'fund', name: 'Fund friendly politicians', icon: '💼', cost: 18, chance: 1, expose: 0.2,
    desc: 'Relations +15 to +25. If exposed, relations -20 and tension +3.' });
  ops.push({ key: 'shield', name: 'Counter-intelligence', icon: '🛡️', cost: 10, chance: 1, expose: 0,
    desc: `Protects this country from ${R().short}'s influence for 6 weeks.${c.shield >= G.turn ? ` (Active until week ${c.shield}.)` : ''}` });
  ops.push({ key: 'spies', name: 'Plant spies in the military', icon: '🕵️', cost: 12, chance: 1, expose: 0.15,
    desc: `Your invasions of this country are 30% easier for 5 weeks.${c.intelUntil >= G.turn ? ` (Active until week ${c.intelUntil}.)` : ''} If exposed, relations -10.` });
  if (!c.ally) {
    const ch = clamp(0.25 + (c.relation + 100) / 400 - c.def / 300 + (leaderIs('intel') ? 0.2 : 0), 0.1, 0.8);
    ops.push({ key: 'coup', name: 'Stage a coup', icon: '🎖️', cost: 40, chance: ch, expose: 1,
      desc: 'Replace the government with one that becomes your ally. Everyone will know. Failure: relations -40, tension +8.' });
  }
  return ops;
}
function openIntel(id) {
  if (id) intelTarget = id;
  if (!intelTarget || intelTarget === G.side || !C(intelTarget)) intelTarget = null;
  const c = intelTarget ? C(intelTarget) : null;
  const left = opsPerTurn() - G.opsUsed;
  let body = `<p>Agents available this week: <b>${left} / ${opsPerTurn()}</b>. Build Intelligence Agencies for more.${has('cyber') ? ' Cyber Warfare makes your agents harder to catch.' : ''}</p>
    <input id="intel-target" class="search" list="country-list" placeholder="🎯 Choose a target country…" autocomplete="off" value="${c ? esc(c.name) : ''}">`;
  if (!c) body += '<p class="note">Pick a country to see the operations you can run there. You can also open Intelligence from any country\'s panel on the globe.</p>';
  else {
    const ops = intelOps(c);
    body += `<p><b>${esc(c.name)}</b> · ${esc(statusOf(c))} · relations <b class="${c.relation >= 0 ? 'pos' : 'neg'}">${Math.round(c.relation)}</b></p>`;
    if (!ops.length) body += '<p class="note">You already control this country. No operations needed.</p>';
    body += '<div class="cards">' + ops.map(o => {
      const ch = Math.round(o.chance * 100), ex = Math.round(clamp(o.expose + exposeMod(), 0, 1) * 100);
      const ok = left > 0 && G.money >= o.cost;
      return `<div class="card"><div class="icon">${o.icon}</div><h4>${esc(o.name)}</h4>
        <div class="meta">${money(o.cost)} · success ${ch}%${o.expose < 1 ? ` · risk of exposure ${ex}%` : ''}</div>
        <div class="desc">${esc(o.desc)}</div>
        <div class="btns"><button class="btn primary" data-action="run-op" data-key="${o.key}" ${ok ? '' : 'disabled'}>Launch operation</button></div></div>`;
    }).join('') + '</div>';
  }
  openModal('🕵️ Intelligence Operations', body);
  $('#intel-target').addEventListener('change', e => {
    const d = COUNTRIES.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
    if (!d || d.id === G.side) { toast(d ? 'You cannot spy on yourself.' : 'No country by that name.'); return; }
    openIntel(d.id);
  });
}
function runOp(key) {
  const c = C(intelTarget);
  const o = intelOps(c).find(x => x.key === key);
  if (!o || G.money < o.cost || G.opsUsed >= opsPerTurn()) return;
  G.money -= o.cost; G.opsUsed++;
  const ok = chance(o.chance);
  const exposed = key !== 'shield' && (o.expose >= 1 || chance(clamp(o.expose + exposeMod(), 0, 1)));
  let msg = '';
  switch (key) {
    case 'propaganda':
      if (exposed) { changeRel(c, -12); msg = `Your propaganda in ${c.name} was exposed. Relations -12.`; }
      else { const n = randi(6, 12); changeRel(c, n); msg = `Propaganda worked in ${c.name}. Relations +${n}.`; }
      break;
    case 'fund':
      if (exposed) { changeRel(c, -20); addTension(3); msg = `Scandal! Your payments to politicians in ${c.name} were exposed.`; }
      else { const n = randi(15, 25); changeRel(c, n); msg = `Friendly politicians in ${c.name} are rising. Relations +${n}.`; }
      break;
    case 'shield':
      c.shield = G.turn + 6; msg = `${c.name} is protected from ${R().short}'s influence until week ${c.shield}.`;
      break;
    case 'spies':
      c.intelUntil = G.turn + 5;
      if (exposed) { changeRel(c, -10); msg = `Spies are in place in ${c.name}, but one was caught. Relations -10.`; }
      else msg = `Spies are in place in ${c.name}. Invasions there are easier until week ${c.intelUntil}.`;
      break;
    case 'coup': {
      const bloc = c.relation <= -40;
      if (ok) {
        c.relation = 70; c.ally = true; c.trade = true; addTension(bloc ? 10 : 4); worldRel(-2, c.id);
        timeline(`Coup in ${c.name}: new government allies with ${P().short}.`);
        msg = `The coup in ${c.name} succeeded! It is now your ally.`;
      } else {
        changeRel(c, -40); addTension(8); worldRel(-4, c.id);
        timeline(`Failed coup attempt in ${c.name}.`);
        msg = `The coup in ${c.name} failed and everyone knows you were behind it.`;
      }
      break;
    }
    case 'resist':
      if (ok) { c.owner = null; c.relation = Math.max(30, c.relation + 30); addTension(6); timeline(`Resistance freed ${c.name} from ${R().short}.`); msg = `The resistance drove ${R().short} out of ${c.name}!`; }
      else { addTension(3); msg = `The uprising in ${c.name} was crushed.`; }
      break;
    case 'steal':
      if (ok) {
        if (G.research.active) G.research.progress += 10;
        G.rival.defense = Math.max(0, G.rival.defense - 0.04);
        msg = `Your agents stole ${R().adj} military secrets!`;
      } else msg = 'The operation found nothing useful.';
      if (exposed) { addTension(6); msg += ' But they were caught.'; }
      break;
    case 'unrest':
      if (ok) { G.rival.nukes = Math.max(0, G.rival.nukes - randi(1, 3)); addTension(-3); msg = `Protests are distracting ${R().short}'s government.`; }
      else msg = 'The unrest fizzled out.';
      if (exposed) { addTension(8); msg += ' And they know it was you.'; }
      break;
  }
  G.events.push({ type: 'intel', op: key, name: o.name, c: c.id, ok, exposed, msg });
  syncDefcon();
  log(msg);
  toast(msg);
  if ((ok && !exposed) || key === 'shield') Sound.good(); else Sound.bad();
  refresh();
  openIntel();
}

function openResearch() {
  const r = G.research;
  const rp = researchPerTurn();
  const cards = TECHS.map(t => {
    const done = has(t.key), active = r.active === t.key;
    const locked = t.req && !has(t.req);
    const reqName = t.req ? TECHS.find(x => x.key === t.req).name : '';
    const turns = Math.ceil((t.cost - (active ? r.progress : 0)) / rp);
    return `<div class="card ${done ? 'done' : ''} ${active ? 'active' : ''} ${locked ? 'locked' : ''}">
      <h4>${esc(t.name)}</h4>
      <div class="meta">${t.cost} RP · about ${turns} week${turns === 1 ? '' : 's'}</div>
      <div class="desc">${esc(t.desc)}</div>
      ${active ? `<div class="bar"><div style="width:${(r.progress / t.cost) * 100}%"></div></div>` : ''}
      <div class="btns">${done ? '<span class="pos">✔ Researched</span>' :
        locked ? `<span class="note">🔒 Requires ${esc(reqName)}</span>` :
        active ? '<span class="note">In progress…</span>' :
        `<button class="btn primary" data-action="set-research" data-key="${t.key}">Research</button>`}</div>
    </div>`;
  }).join('');
  openModal('Research', `
    <p>You make <b>${rp} research points</b> per week (build Research Labs and Nuclear Power Plants for more).
    ${r.active ? `Currently researching <b>${esc(TECHS.find(t => t.key === r.active).name)}</b>.` : '<b class="neg">Nothing is being researched. Pick a project!</b>'}</p>
    <p class="note">Switching projects loses the progress on the current one.</p>
    <div class="cards">${cards}</div>`);
}

function openDiplomacy() {
  const rows = Object.values(G.countries).filter(c => c.id !== G.side && c.id !== G.rivalId)
    .sort((a, b) => b.relation - a.relation)
    .map(c => `<tr class="click" data-action="country" data-id="${c.id}">
      <td>${esc(c.name)}</td><td>${esc(statusOf(c))}</td>
      <td class="num ${c.relation >= 0 ? 'pos' : 'neg'}">${Math.round(c.relation)}</td>
      <td class="num">${c.trade ? money(c.wealth * 0.35 * (has('diplomacy') ? 1.5 : 1)) : '-'}</td></tr>`).join('');
  const list = Object.values(G.countries);
  openModal('Diplomacy', `
    <div class="stat-grid">
      <div class="stat"><small>Allies</small><b>${list.filter(c => c.ally).length}</b></div>
      <div class="stat"><small>Trade partners</small><b>${list.filter(c => c.trade).length}</b></div>
      <div class="stat"><small>Occupied by you</small><b>${list.filter(c => c.owner === 'player').length}</b></div>
      <div class="stat"><small>World tension</small><b>${Math.round(G.tension)}/100</b></div>
    </div>
    <p class="note">Click a country to trade, send aid, ally or invade. ${R().short} will try to pull countries into its bloc every week.</p>
    <input id="diplo-filter" class="search" placeholder="Filter countries…" autocomplete="off">
    <table class="data"><thead><tr><th>Country</th><th>Status</th><th class="num">Relations</th><th class="num">Trade/wk</th></tr></thead><tbody>${rows}</tbody></table>`);
  $('#diplo-filter').addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#modal-body tbody tr').forEach(tr => (tr.style.display = tr.cells[0].textContent.toLowerCase().includes(q) ? '' : 'none'));
  });
}

function openEconomy(tab = 'income') {
  const tabs = `<div class="tabs"><button class="${tab === 'income' ? 'on' : ''}" data-action="open-economy" data-tab="income">💰 Income</button><button class="${tab === 'build' ? 'on' : ''}" data-action="open-economy" data-tab="build">🏗️ Build</button><button class="${tab === 'military' ? 'on' : ''}" data-action="open-economy" data-tab="military">🪖 Military</button></div>`;
  if (tab === 'military') { openModal('Economy', tabs + `<p>Treasury: <b>${money(G.money)}</b>. Recruit soldiers and build tanks, warships and planes.</p>` + militaryTabHTML()); return; }
  if (tab === 'income') {
    const { rows, net } = incomeBreakdown();
    openModal('Economy', tabs + `
      <p>Treasury: <b>${money(G.money)}</b>. This is how you make (and spend) your money every week:</p>
      <table class="data"><tbody>
        ${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num ${v >= 0 ? 'pos' : 'neg'}">${signed(v)}</td></tr>`).join('')}
        <tr class="total"><td>Net income per week</td><td class="num ${net >= 0 ? 'pos' : 'neg'}">${signed(net)}</td></tr>
      </tbody></table>
      <p class="note">More ways to earn: start trade deals and alliances (Diplomacy), invade countries for loot and occupation income, build factories and nuclear power plants. Higher DEFCON alerts scare the markets.</p>`);
    return;
  }
  const cards = BUILDS.map(bd => {
    const locked = bd.req && !has(bd.req);
    const owned = bd.key === 'missile' ? G.nukes : G.b[bd.key];
    const atMax = bd.max && owned >= bd.max;
    const needFactory = bd.key === 'missile' && G.b.factory < 1;
    const reqName = bd.req ? TECHS.find(t => t.key === bd.req).name : '';
    const dis = n => (G.money < buildCost(bd) * n || atMax || needFactory) ? 'disabled' : '';
    return `<div class="card ${locked ? 'locked' : ''}">
      <div class="icon">${bd.icon}</div>
      <h4>${esc(bd.name)}</h4>
      <div class="meta">${money(buildCost(bd))}${bd.upkeep ? ` · upkeep ${money(bd.upkeep)}/wk` : ''} · ${bd.key === 'missile' ? 'have' : 'built'}: ${owned}${bd.max ? '/' + bd.max : ''}</div>
      <div class="desc">${esc(bd.desc)}</div>
      <div class="btns">${locked ? `<span class="note">🔒 Research ${esc(reqName)} first</span>` :
        `<button class="btn primary" data-action="build" data-key="${bd.key}" data-n="1" ${dis(1)}>Build</button>` +
        (bd.multi ? `<button class="btn" data-action="build" data-key="${bd.key}" data-n="5" ${dis(5)}>×5 (${money(buildCost(bd) * 5)})</button>` : '')}</div>
    </div>`;
  }).join('');
  openModal('Economy', tabs + `<p>Treasury: <b>${money(G.money)}</b>. Silos and submarine bases are your strategic sites: more of them means a bigger strike.</p><div class="cards">${cards}</div>`);
}

function build(key, n) {
  const bd = BUILDS.find(b => b.key === key);
  if (!bd || G.money < buildCost(bd) * n) return;
  if (bd.req && !has(bd.req)) return;
  G.money -= buildCost(bd) * n;
  if (key === 'missile') { G.nukes += n; if (n >= 5) addTension(1); }
  else {
    G.b[key] += n;
    if (key === 'silo') addTension(2);
    if (key === 'subbase') { G.nukes += 3; addTension(4); }
    for (let i = 0; i < n; i++) addSite(key);
    if (Globe.built) requestGlobe();
  }
  syncDefcon();
  G.events.push({ type: 'build', key, n });
  log(`Built ${n > 1 ? n + '× ' : ''}${bd.name}.`);
  toast(`${bd.icon} ${bd.name}${n > 1 ? ' ×' + n : ''} built.`);
  Sound.good();
  refresh();
  openEconomy('build');
}

// =====================================================================
//  RED PHONE
// =====================================================================
function openPhone() {
  if (G.call) { openCall(); return; }
  const t = G.turn;
  const cost = G.mode === 'hard' ? 30 : 20;
  const opt = (key, label, desc, enabled = true, cls = '') =>
    `<div class="card"><h4>${label}</h4><div class="desc">${desc}</div><div class="btns"><button class="btn ${cls}" data-action="hotline" data-key="${key}" ${enabled ? '' : 'disabled'}>${label}</button></div></div>`;
  openModal('☎️ Red Phone: hotline to ' + R().capital, `
    <p>The line to ${R().leader} of ${R().name} is open. Tension: <b>${Math.round(G.tension)}/100</b> (DEFCON ${G.defcon}).</p>
    <div class="cards">
      ${opt('deesc', 'De-escalate', `Offer concessions worth $${cost}B. Tension -15.${G.cool.deesc > t ? ` (Available in ${G.cool.deesc - t} week(s))` : ''}`, G.cool.deesc <= t && G.money >= cost, 'primary')}
      ${opt('warn', 'Issue a warning', `Tension +10. They might back down and pay you to calm things down... or not.${G.cool.warn > t ? ' (Used this week)' : ''}`, G.cool.warn <= t)}
      ${opt('treaty', 'Propose arms treaty', `Both sides scrap nukes (you -5, them -8). Tension -20. Only at DEFCON 3 or higher.${G.cool.treaty > t ? ` (Available in ${G.cool.treaty - t} week(s))` : ''}`, G.cool.treaty <= t && G.defcon >= 3 && G.nukes >= 5)}
      ${has('cyber') ? opt('cyber', 'Cyber sabotage', `Secretly disable 3-6 of their missiles. Tension +8, and you might get caught.${G.cool.cyber > t ? ` (Available in ${G.cool.cyber - t} week(s))` : ''}`, G.cool.cyber <= t, 'danger') : ''}
    </div>`);
}

function hotline(key) {
  const t = G.turn;
  const cost = G.mode === 'hard' ? 30 : 20;
  let msg = '';
  if (key === 'deesc') {
    G.money -= cost; addTension(-15); G.cool.deesc = t + 2;
    G.rival.preparing = false;
    msg = `${R().leader} accepts your concessions. Tension drops.`;
    G.events.push({ type: 'deesc' });
    Sound.good();
  } else if (key === 'warn') {
    G.cool.warn = t + 1;
    addTension(10);
    const ok = chance(G.mode === 'hard' ? 0.3 : 0.45);
    if (ok) { G.money += 30; addTension(-6); msg = `${R().short} backs down and offers $30B in trade concessions.`; Sound.good(); }
    else { msg = `${R().leader} hangs up on you. Tension rises.`; Sound.bad(); }
    G.events.push({ type: 'warn', ok });
  } else if (key === 'treaty') {
    G.cool.treaty = t + 4;
    const ok = chance((G.mode === 'hard' ? 0.35 : 0.5) + (leaderIs('diplo') ? 0.25 : 0));
    if (ok) {
      G.nukes = Math.max(0, G.nukes - 5); G.rival.nukes = Math.max(0, G.rival.nukes - 8); addTension(-20);
      msg = 'Treaty signed! Both sides dismantle warheads.'; timeline(`Arms reduction treaty signed with ${R().short}.`); Sound.good();
    } else { addTension(3); msg = `${R().short} rejects the treaty.`; Sound.bad(); }
    G.events.push({ type: 'treaty', ok });
  } else if (key === 'cyber') {
    G.cool.cyber = t + 3;
    const n = randi(3, 6);
    G.rival.nukes = Math.max(0, G.rival.nukes - n); addTension(8);
    const caught = chance(0.25);
    if (caught) { addTension(10); worldRel(-5); }
    msg = `Your hackers disabled ${n} enemy missiles.${caught ? ' But they got caught!' : ''}`;
    G.events.push({ type: 'cyber', n, caught });
  }
  syncDefcon();
  log(msg);
  closeModal();
  toast(msg);
  refresh();
}

function makeCall() {
  const occ = Object.values(G.countries).filter(c => c.owner === 'player');
  const trade = Object.values(G.countries).filter(c => c.trade && !c.ally && c.relation < 40);
  const options = [];
  if (occ.length) { const c = pick(occ); options.push({ kind: 'withdraw', c: c.id, text: `${R().leader} demands that you withdraw from ${c.name} immediately, "or face the consequences."`, accept: 'Withdraw', refuse: 'Refuse' }); }
  if (trade.length) { const c = pick(trade); options.push({ kind: 'trade', c: c.id, text: `${R().leader} demands you stop trading with ${c.name}, "a country in our sphere of interest."`, accept: 'Cancel the deal', refuse: 'Refuse' }); }
  if (G.defcon <= 2 && G.b.silo > 0) options.push({ kind: 'silo', text: `${R().leader} demands you dismantle one of your missile silos as a sign of good faith.`, accept: 'Dismantle a silo', refuse: 'Refuse' });
  options.push({ kind: 'summit', text: `${R().leader} proposes a summit. Hosting it will cost about $15B.`, accept: 'Hold the summit ($15B)', refuse: 'Decline' });
  G.call = pick(options);
  Sound.ring();
}

function openCall() {
  const c = G.call;
  openModal('☎️ The red phone is ringing!', `
    <div style="display:flex;gap:1rem;align-items:center"><div class="cat-art" style="flex:none">${CAT_SVG}</div>
    <p><i>"Commander, it's ${R().capital} on the line."</i><br><br><b>${esc(c.text)}</b></p></div>
    <div class="actions">
      <button class="btn primary" data-action="answer" data-ok="1" ${c.kind === 'summit' && G.money < 15 ? 'disabled' : ''}>${esc(c.accept)}</button>
      <button class="btn danger" data-action="answer" data-ok="0">${esc(c.refuse)}</button>
    </div>
    <p class="note">If you ignore the call until next turn, it counts as refusing.</p>`);
}

function answerCall(accept, ignored = false) {
  const call = G.call;
  if (!call) return;
  G.call = null;
  let text;
  if (accept) {
    if (call.kind === 'withdraw') { const c = C(call.c); c.owner = null; c.relation = 0; addTension(-12); text = `You withdrew from ${c.name}.`; }
    else if (call.kind === 'trade') { const c = C(call.c); c.trade = false; changeRel(c, -10); addTension(-8); text = `You cancelled trade with ${c.name}.`; }
    else if (call.kind === 'silo') { G.b.silo = Math.max(0, G.b.silo - 1); removeSite('silo'); addTension(-15); text = 'You dismantled a missile silo.'; }
    else { G.money -= 15; addTension(-18); text = `A summit with ${R().short} eased tensions.`; timeline(text); }
  } else {
    addTension(call.kind === 'summit' ? 3 : ignored ? 8 : 12);
    text = ignored ? `You ignored a call from ${R().capital}.` : `You refused ${R().short}'s demand.`;
  }
  G.events.push({ type: 'call', kind: call.kind, accept, ignored, text });
  log(text);
  syncDefcon();
  if (!ignored) { closeModal(); toast(text); refresh(); }
}

// =====================================================================
//  END OF TURN
// =====================================================================
function rivalStrike(retaliation) {
  const cap = G.mode === 'hard' ? 30 : 20;
  let n = Math.min(G.rival.nukes, retaliation ? Math.max(cap, 15) : Math.round(cap * rand(0.6, 1)));
  if (n <= 0) return null;
  G.rival.nukes -= n;
  const intercepted = Math.round(n * interceptRate() * rand(0.7, 1.3));
  const hits = Math.max(0, n - intercepted);
  const dmg = hits * 2.0 * (G.mode === 'hard' ? 1.25 : 1) * (1 - damageReduction());
  G.integrity -= dmg;
  const protectedNukes = G.b.subbase * 6;
  const lost = Math.min(Math.max(0, G.nukes - protectedNukes), Math.round(hits * 0.4));
  G.nukes -= lost;
  const cas = Math.round(P().pop * (dmg / 100) * 0.4);
  G.casualties += cas;
  G.tension = 100;
  G.rival.preparing = false;
  const e = { type: 'rival_strike', n, hits, intercepted, dmg, lost, cas, retaliation };
  G.events.push(e);
  timeline(`${R().short} launched ${n} nuclear missiles at you${retaliation ? ' in retaliation' : ''}.`);
  log(`☢️ ${R().short} launched ${n} missiles! ${hits} hit.`);
  return e;
}

function endTurn() {
  if (G.over || G.busy) return;
  closeModal();
  if (G.call) answerCall(false, true);

  // Income
  const { net } = incomeBreakdown();
  G.money += net; G.lastIncome = net;

  // Research
  const r = G.research;
  if (r.active) {
    r.progress += researchPerTurn();
    const t = TECHS.find(x => x.key === r.active);
    if (r.progress >= t.cost) {
      r.done.push(t.key); r.active = null; r.progress = 0;
      G.events.push({ type: 'research_done', name: t.name });
      timeline(`Research complete: ${t.name}.`);
      log(`Research complete: ${t.name}!`);
    }
  }

  // Occupations & relations drift
  for (const c of Object.values(G.countries)) {
    c.aidThisTurn = false;
    if (c.puppet && c.relation < 50 && chance(0.04)) { c.puppet = false; c.ally = false; c.relation = -20; G.events.push({ type: 'rebellion', c: c.id }); log(`${c.name} broke free of your control!`); }
    if (c.owner === 'player' && chance((c.annexed ? 0.35 : 1) * (0.05 + (c.relation < -30 ? 0.04 : 0)) * (genOn('helong') ? 0.5 : 1) * (G.units.soldiers >= 15 ? 0.7 : 1))) {
      c.owner = null; c.relation = -40; c.annexed = false;
      G.events.push({ type: 'rebellion', c: c.id });
      timeline(`${c.name} rebelled and threw out your forces.`);
      log(`${c.name} rebelled!`);
    }
    if (c.ally) { changeRel(c, 1); if (c.relation < 40) { c.ally = false; G.events.push({ type: 'alliance_lost', c: c.id }); log(`${c.name} left your alliance.`); } }
    if (c.trade && !c.ally && c.relation < -10) { c.trade = false; G.events.push({ type: 'trade_lost', c: c.id }); }
  }

  // Rival AI: influence, expansion, armament
  const hard = G.mode === 'hard';
  const targets = Object.values(G.countries).filter(c => c.lean !== undefined && !c.owner && !(c.shield >= G.turn));
  for (let i = 0; i < (hard ? randi(2, 3) : randi(1, 2)); i++) {
    const rich = targets.filter(x => x.wealth >= 3);
    const c = pick(chance(0.7) && rich.length ? rich : targets);
    const before = c.trade;
    changeRel(c, c.ally ? -randi(1, 3) : -randi(hard ? 4 : 2, hard ? 9 : 7));
    let cancelled = false;
    if (before && !c.ally && c.relation < -10) { c.trade = false; cancelled = true; }
    G.events.push({ type: 'rival_influence', c: c.id, cancelled });
  }
  if (chance(hard ? 0.12 : 0.06)) {
    const weak = targets.filter(c => !c.ally && c.relation > -40 && c.relation < 15 && c.def < 32);
    if (weak.length) {
      const c = pick(weak);
      c.owner = 'rival'; c.trade = false;
      addTension(6);
      G.events.push({ type: 'rival_invade', c: c.id });
      timeline(`${R().short} invaded ${c.name}.`);
      log(`${R().short} invaded ${c.name}!`);
    }
  }
  G.rival.nukes += hard ? randi(1, 3) : randi(0, 2);
  if (G.turn % 3 === 0) G.rival.defense = Math.min(hard ? 0.5 : 0.4, G.rival.defense + 0.02);
  if (G.turn % 6 === 0) G.rival.shelter = Math.min(0.25, G.rival.shelter + 0.03);
  G.rival.integrity = Math.min(100, G.rival.integrity + (G.rival.integrity < 100 ? 0.5 : 0));

  // Every nation takes its own action
  nationsAct();

  // Random world event
  if (chance(0.55)) randomEvent();

  if (genOn('lemay') && G.defcon <= 3) addTension(1);
  if (leaderIs('military') || G.leader.perk === 'hawk') addTension(1);
  // Tension drift
  addTension(hard ? randi(-1, 5) : randi(-2, 3));
  syncDefcon();

  // Nuclear decisions
  let strike = null;
  if (G.pendingRetaliation) {
    G.pendingRetaliation = false;
    strike = rivalStrike(true);
  } else if (G.defcon === 1) {
    if (G.rival.preparing) strike = rivalStrike(false);
    else {
      let p = hard ? 0.5 : 0.3;
      if (G.nukes < G.rival.nukes / 2) p += 0.15;
      if (chance(p)) {
        G.rival.preparing = true;
        G.events.push({ type: 'preparing', seen: G.b.radar > 0 });
        if (G.b.radar > 0) log(`⚠️ Radar: ${R().short} is preparing a launch!`);
      }
    }
  } else G.rival.preparing = false;

  warsTurn();
  politicsTurn(net);
  rollDecision();
  const markets = updateMarkets();
  // Phone calls
  if (!strike && chance(G.defcon <= 3 ? 0.35 : 0.2)) makeCall();
  if (strike && G.rival.nukes >= 0 && G.integrity > 0) {
    G.call = { kind: 'summit', text: `${R().leader} is on the line, shaken. "Let us stop this before there is nothing left." They propose an emergency ceasefire summit ($15B).`, accept: 'Accept ceasefire ($15B)', refuse: 'Refuse' };
  }

  // Advance time
  G.launchedThisTurn = 0; G.invadedThisTurn = false; G.opsUsed = 0; G.opsBonus = 0;
  G.turn++;
  G.date = new Date(G.startDate.getTime() + (G.turn - 1) * 7 * 86400000);
  G.history.push({ defcon: G.defcon, integrity: Math.max(0, G.integrity) });

  const events = G.events; G.events = [];
  const report = buildReport(events, net);
  report.markets = markets;

  const finish = () => {
    refresh();
    const outcome = checkGameOver();
    if (outcome) { showGameOver(outcome); return; }
    if (G.call) setTimeout(() => Sound.ring(), 400);
    if (settings.autoReport) openReport(report, 'news', true);
    else { toast(`Week ${G.turn} begins. Open Progress to see the report.`); showNextDecision(); }
    G.lastReport = report;
  };
  if (strike) {
    animateStrike(G.rivalId, G.side, strike.n, R().color);
    setTimeout(() => { flashScreen(); }, 1500);
    G.busy = true; $('#btn-next').disabled = true;
    setTimeout(() => { G.busy = false; $('#btn-next').disabled = false; finish(); }, 2800);
  } else finish();
  G.lastReport = report;
  refresh();
}

function randomEvent() {
  const others = Object.values(G.countries).filter(c => c.lean !== undefined);
  const c = pick(others);
  const evs = [
    () => { addTension(8); return { text: `Border incident: ${P().adj} and ${R().adj} patrol ships collide in disputed waters.`, tag: 'incident' }; },
    () => { addTension(5); changeRel(c, -8); return { text: `Spy scandal: an ${P().adj} agent is arrested in ${c.name}.`, tag: 'spy' }; },
    () => { addTension(-6); return { text: `Millions march for peace in cities around the world.`, tag: 'peace' }; },
    () => { G.money += 15; return { text: `Stock markets rally on hopes of calm. Treasury +$15B.`, tag: 'stocks' }; },
    () => { G.money -= 10; return { text: `Oil price spike hits the economy. Treasury -$10B.`, tag: 'oil' }; },
    () => { addTension(G.b.radar ? 2 : 9); return { text: `False alarm! A radar glitch shows incoming missiles${G.b.radar ? ', but your modern radar network quickly catches the error' : ' and officers nearly panic'}.`, tag: 'alarm' }; },
    () => { changeRel(c, 6); return { text: `${c.name} hosts a sports tournament. ${P().adj} fans are welcomed warmly.`, tag: 'sports' }; },
    () => { addTension(4); return { text: `${R().short} holds a massive military parade showing off new missiles.`, tag: 'parade' }; },
    () => { addTension(-3); return { text: `A cat video from an ${P().adj} army base goes viral in ${R().short}. Everyone feels a little calmer.`, tag: 'cat' }; },
  ];
  const e = pick(evs)();
  G.events.push({ type: 'random', ...e });
  log(e.text);
}

function checkGameOver() {
  if (G.over) return null;
  if (G.integrity <= 0) return 'lose';
  if (G.cwLost) return 'civil_lose';
  if (G.rival.integrity <= 0) return 'pyrrhic';
  if (G.turn > G.maxTurns) return 'survive';
  return null;
}

// =====================================================================
//  TURN REPORT: news, social media, diplomatic reactions
// =====================================================================
function kfmt(n) { return n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); }
function postStats(viral) {
  const likes = Math.round(Math.pow(10, rand(1.3, viral ? 5.6 : 4.6)));
  return { likes, reposts: Math.round(likes * rand(0.08, 0.35)), replies: Math.round(likes * rand(0.02, 0.12)), views: Math.round(likes * rand(12, 40)),
    time: pick(['2m', '9m', '23m', '41m', '1h', '2h', '3h', '5h', '8h', '12h', '19h']) };
}

function buildReport(events, income) {
  const p = P(), r = R();
  const news = [], posts = [], reactions = [];
  const nm = id => C(id).name;
  const post = (text, img = null, viral = false) => posts.push({ who: pickPerson(), text: casualize(text), img, ...postStats(viral || !!img) });
  const react = (id, text) => reactions.push({ who: nm(id), text });
  const others = Object.values(G.countries).filter(c => c.lean !== undefined && !c.owner);
  const allies = others.filter(c => c.ally);
  const bloc = others.filter(c => c.relation <= -40);
  const someone = (list) => (list.length ? pick(list) : pick(others)).id;

  for (const e of events) {
    switch (e.type) {
      case 'invade_ok':
        news.push(`${p.adj.toUpperCase()} FORCES TAKE CONTROL OF ${nm(e.c).toUpperCase()}`);
        post(`Woke up and ${p.short} invaded ${nm(e.c)}?? What is happening 😳 ${tag(nm(e.c))}`, 'tanks');
        post(`${nm(e.c)} today. ${p.short}, explain yourselves. #HandsOff${tag(nm(e.c)).slice(1)}`);
        react(someone(bloc), `"This act of aggression in ${nm(e.c)} will not be forgotten."`);
        react(someone(allies), `"We urge restraint, but we stand with ${p.short}."`);
        react(e.c === 'c643' ? 'c356' : someone(others.filter(c => c.id !== e.c)), `"We condemn the invasion of ${nm(e.c)} in the strongest terms."`);
        break;
      case 'liberate':
        news.push(`${nm(e.c).toUpperCase()} FREED FROM ${r.adj.toUpperCase()} OCCUPATION`);
        post(`Crowds in ${nm(e.c)} are cheering in the streets 🎉 #Free${tag(nm(e.c)).slice(1)}`, 'party');
        react(e.c, `"We thank ${p.short}. But we would like to govern ourselves soon."`);
        break;
      case 'invade_fail':
        news.push(`${p.adj} invasion of ${nm(e.c)} collapses`);
        post(`${p.short} tried to invade ${nm(e.c)} and got sent home. Embarrassing. 💀 #EpicFail`);
        react(e.c, `"Our people defended their homeland. ${p.short} should be ashamed."`);
        break;
      case 'release':
        news.push(`${nm(e.c)} regains independence`);
        post(`Respect to ${p.short} for letting ${nm(e.c)} go. Didn't expect that.`);
        react(e.c, `"A new day for our nation."`);
        break;
      case 'trade_start':
        news.push(`${p.short} and ${nm(e.c)} sign trade deal`);
        if (chance(0.5)) post(`Cheaper ${pick(['sneakers', 'phones', 'bananas', 'cat food', 'TVs'])} incoming thanks to the ${nm(e.c)} trade deal 🙌 #TradeDeal`);
        react(e.c, `"This deal will benefit both of our peoples."`);
        break;
      case 'trade_end':
        news.push(`${p.short} cancels trade agreement with ${nm(e.c)}`);
        react(e.c, `"Disappointing and short-sighted."`);
        break;
      case 'trade_lost':
        news.push(`${nm(e.c)} walks away from trade with ${p.short}`);
        break;
      case 'aid':
        news.push(`${p.short} sends aid package to ${nm(e.c)}`);
        react(e.c, `"We are grateful for ${p.adj} generosity."`);
        break;
      case 'alliance':
        news.push(`${p.short.toUpperCase()} AND ${nm(e.c).toUpperCase()} FORM ALLIANCE`);
        post(`${p.short} + ${nm(e.c)} alliance just dropped. ${r.short} is NOT going to like this. ${tag(p.short)}${tag(nm(e.c)).slice(1)}`, 'handshake');
        react(e.c, `"An unbreakable bond."`);
        react(G.rivalId, `"This alliance is a threat to regional stability."`);
        break;
      case 'alliance_break':
      case 'alliance_lost':
        news.push(`Alliance between ${p.short} and ${nm(e.c)} collapses`);
        react(e.c, `"We will chart our own course."`);
        break;
      case 'build':
        if (['silo', 'subbase'].includes(e.key) || (e.key === 'missile' && e.n >= 5)) {
          news.push(`Satellite photos show new ${p.adj} ${e.key === 'missile' ? 'nuclear warheads' : e.key === 'silo' ? 'missile silos' : 'submarine base'}`);
          post(`Not gonna lie, all these new ${e.key === 'subbase' ? 'subs' : 'missiles'} are making me nervous #ArmsRace`, 'silo');
          react(G.rivalId, `"${p.short} is clearly preparing for war."`);
        } else if (e.key === 'plant' || e.key === 'factory') {
          if (chance(0.5)) post(`New ${e.key === 'plant' ? 'power plant' : 'factory'} opened near my town. Jobs! 💪`);
        } else if (['shelter', 'defense', 'radar'].includes(e.key)) {
          if (chance(0.6)) post(`They're building ${e.key === 'shelter' ? 'fallout shelters' : e.key === 'radar' ? 'radar stations' : 'missile defenses'} near me. Should I be worried?`);
        }
        break;
      case 'research_done':
        news.push(`${p.adj} scientists complete "${e.name}" program`);
        break;
      case 'defcon':
        if (e.to < e.from) {
          news.push(`${p.short.toUpperCase()} RAISES ALERT TO DEFCON ${e.to}`);
          post(e.to <= 2 ? `DEFCON ${e.to}. I'm hugging my cat and not letting go. #DEFCON${e.to}` : `DEFCON ${e.to}?? Is this bad? This feels bad. #DEFCON${e.to}`, null, true);
          post(`Grocery stores are out of canned beans again. Thanks DEFCON ${e.to} 🙄 #PanicBuying`, 'shop');
          react(pick(others).id, `"We call on ${p.short} and ${r.short} to step back from the brink."`);
        } else {
          news.push(`Alert lowered to DEFCON ${e.to} as tensions ease`);
          post(`DEFCON ${e.to}! Okay I can breathe again 😮‍💨 #DEFCON${e.to}`);
        }
        break;
      case 'rival_influence':
        if (e.cancelled) {
          news.push(`${nm(e.c)} cancels trade with ${p.short} under ${r.adj} pressure`);
          react(e.c, `"Our partnership with ${r.short} must come first."`);
        } else if (chance(0.3)) news.push(`${r.adj} envoys visit ${nm(e.c)}`);
        break;
      case 'rival_invade':
        news.push(`${r.adj.toUpperCase()} TROOPS INVADE ${nm(e.c).toUpperCase()}`);
        post(`${r.short} just invaded ${nm(e.c)}. Is anyone going to do anything?? #StandWith${tag(nm(e.c)).slice(1)}`, 'tanks');
        react(someone(allies), `"${r.short} must withdraw from ${nm(e.c)} at once."`);
        break;
      case 'rebellion':
        news.push(`Uprising in ${nm(e.c)} drives out ${p.adj} forces`);
        post(`${nm(e.c)} is free! The people did it.`);
        break;
      case 'player_strike':
        news.push(`☢️ ${p.short.toUpperCase()} LAUNCHES NUCLEAR STRIKE ON ${r.name.toUpperCase()}`);
        post(`This can't be real. This can't be real. #WW3`, 'nuke', true);
        post(`If anyone sees this, I love you all. Stay inside.`);
        others.slice(0, 3).forEach(c => react(c.id, `"Horrified. ${p.short} has crossed a line no nation should ever cross."`));
        break;
      case 'rival_strike':
        news.push(`☢️ ${r.short.toUpperCase()} ${e.retaliation ? 'RETALIATES WITH' : 'LAUNCHES'} NUCLEAR ATTACK: ${e.hits} WARHEADS STRIKE ${p.name.toUpperCase()}`);
        news.push(`Estimated ${e.cas} million casualties. ${e.intercepted} missiles intercepted.`);
        post(`The sky is orange. Where do we go? #WW3`, 'nuke', true);
        post(`Phone lines are down. If you're reading this we're in the basement. 🙏`);
        others.slice(0, 3).forEach(c => react(c.id, `"The world mourns. We beg both sides to stop."`));
        break;
      case 'preparing':
        if (e.seen) news.push(`⚠️ Intelligence: ${r.short} is fueling missiles for launch`);
        break;
      case 'deesc':
        news.push(`${p.short} and ${r.short} agree to cool tensions`);
        post(`Finally, some good news from the hotline. #Diplomacy`);
        react(pick(others).id, `"A welcome step toward peace."`);
        break;
      case 'warn':
        news.push(e.ok ? `${r.short} backs down after stern ${p.adj} warning` : `${r.short} rejects ${p.adj} ultimatum`);
        break;
      case 'treaty':
        news.push(e.ok ? `HISTORIC ARMS TREATY SIGNED` : `Arms treaty talks collapse`);
        if (e.ok) { post(`Fewer nukes in the world. Let's goooo 🕊️ #ArmsTreaty`, 'handshake'); react(pick(others).id, `"A historic day for humanity."`); }
        break;
      case 'cyber':
        if (e.caught) { news.push(`${p.adj} hackers caught sabotaging ${r.adj} missile systems`); react(G.rivalId, `"A cowardly act of war."`); }
        break;
      case 'intel':
        if (e.op === 'coup') {
          news.push(e.ok ? `GOVERNMENT OF ${nm(e.c).toUpperCase()} OVERTHROWN; NEW LEADERS PLEDGE LOYALTY TO ${p.short.toUpperCase()}` : `Failed coup in ${nm(e.c)} linked to ${p.adj} agents`);
          post(e.ok ? `So ${nm(e.c)} just has a new government overnight and it LOVES ${p.short}? Nothing suspicious here 🙃` : `${p.short} tried a coup in ${nm(e.c)}?? In this economy?`, 'spy', true);
          react(e.c, e.ok ? `"A new era of friendship with ${p.short} begins."` : `"We will never bow to foreign meddling."`);
        } else if (e.op === 'resist' && e.ok) {
          news.push(`Resistance fighters drive ${r.adj} troops out of ${nm(e.c)}`);
          post(`${nm(e.c)} is FREE 🎉 #Free${tag(nm(e.c)).slice(1)}`, 'party');
        } else if (e.exposed) {
          news.push(`Leaked documents expose ${p.adj} "${e.name}" operation in ${nm(e.c)}`);
          post(`Breaking: leaked files show ${p.short} running a secret operation in ${nm(e.c)}. Thread 🧵👇 #Leaked`, 'spy', true);
          react(e.c, `"We demand an explanation from ${p.short}."`);
        }
        break;
      case 'appoint':
        news.push(`${e.name} named to lead ${p.adj} ${ROLE_NAMES[e.role]}`);
        break;
      case 'decision':
        if (e.head) news.push(e.head);
        else if (chance(0.6)) news.push(`${e.title.replace(/[.!?]$/, '')}: ${G.leader.title} ${G.leader.name.split(' ').pop()} decides to "${e.choice.replace(/\s*\(\$\d+B\)/, '')}"`);
        break;
      case 'new_leader':
        news.push(`${p.adj.toUpperCase()} ${G.leader.title.toUpperCase()} ${e.old.toUpperCase()} OUT; ${e.name.toUpperCase()} TAKES POWER`);
        post(`wait... we have a new ${G.leader.title.toLowerCase()}?? since when?? #${tag(e.name).slice(1)}`, null, true);
        if (e.path) post(`Everyone acting like this is normal. It is not normal. #${pathNames()[e.path].replace(/[^A-Za-z]/g, '')}`);
        others.slice(0, 2).forEach(c => react(c.id, `"We are following the sudden change of government in ${p.name} with concern."`));
        break;
      case 'defended':
        news.push(`${p.adj} troops repel ${nm(e.a)} from ${nm(e.c)}`);
        post(`${p.short} showed up for ${nm(e.c)} today. Respect. #StandWith${tag(nm(e.c)).slice(1)}`, 'tanks');
        react(e.c, `"We will never forget that ${p.short} stood with us."`);
        react(e.a, `"${p.short} has interfered in a regional matter."`);
        break;
      case 'call':
        news.push(e.text);
        break;
      case 'random':
        news.push(e.text);
        if (e.tag === 'cat') post(`This cat is the only diplomat I trust 🐱 #CatDiplomacy`, 'cat', true);
        if (e.tag === 'peace') post(`Marching today. No more nukes! ✌️ #PeaceNow`, 'peace');
        if (e.tag === 'stocks') post(`My stocks are up! Peace is profitable 📈 #Stocks`, 'stocks');
        if (e.tag === 'alarm') post(`So there was almost a nuclear war because of a glitch?? Cool cool cool.`);
        if (e.tag === 'parade') post(`${r.short}'s parade looked scary ngl`, 'parade');
        break;
      default:
        politicsReport(e, news, post);
        warReport(e, news, post, react);
    }
  }
  // Background chatter so every week has something
  const filler = [
    `Another week, another ${p.adj} press conference. Wake me up when something happens.`,
    `My cat has been staring at the wall all day. Does she know something about the DEFCON level?`,
    `Hot take: we should solve world politics with a giant game of fetch.`,
    `Weather's nice today. Hoping it stays that way, in every sense.`,
    `Me checking the DEFCON level every five minutes like it's a sports score. #DEFCON${G.defcon}`,
    `Gas prices are up again. Classic.`,
    `Watching the news with popcorn and anxiety in equal amounts.`,
  ];
  // World news from nation actions
  const wn = (G.worldNotes || []);
  wn.filter(n => n.head).slice(0, 3).forEach(n => {
    news.push(n.head);
    if (chance(0.5)) post(`${n.head}?? ${pick(['wild week', 'this is getting scary', 'didn\'t have that on my bingo card', 'praying for everyone there'])} ${tag(C(n.c).name)}`);
  });
  while (posts.length < 3) post(pick(filler));
  // News organizations share links
  const orgN = Math.min(2, news.length);
  for (let i = 0; i < orgN; i++) {
    const h = news[i];
    posts.splice(randi(0, posts.length), 0, { who: pick(NEWS_ORGS), text: newsCase(h.replace(/^[☢️⚠️\s]+/u, '')), link: { title: newsCase(h.replace(/^[☢️⚠️\s]+/u, '')), site: 'globaldispatch.news' }, ...postStats(true) });
  }
  // A reply and a quote post
  if (posts.length >= 2) {
    const tgt = pick(posts);
    posts.push({ who: pickPerson(), text: casualize(pick(['this is exactly what I was afraid of', 'source? 🤨', 'ratio', 'touch grass', 'can we go one week without this', 'this aged well', 'genuinely terrifying'])), replyTo: tgt.who.h, ...postStats(false) });
    const q = pick(posts.filter(x => !x.replyTo));
    posts.push({ who: pickPerson(), text: casualize(pick(['not the timeline I wanted', 'screenshotting this for the history books', 'everyone needs to read this', 'yep. we\'re cooked', 'and people said I was overreacting'])), quote: q, ...postStats(false) });
  }
  if (!news.length) news.push(`A quiet week in world affairs.`);
  if (reactions.length < 2) {
    const friendly = others.filter(c => c.relation >= 30), hostile = others.filter(c => c.relation <= -20);
    if (friendly.length) react(pick(friendly).id, `"We value our friendship with ${p.short}."`);
    if (hostile.length) react(pick(hostile).id, `"${p.short} continues to threaten world peace."`);
    if (reactions.length < 2) react(pick(others).id, `"We are watching events closely."`);
  }
  return { turn: G.turn, date: new Date(G.date), defcon: G.defcon, news, articles: makeArticles(news), briefs: wn.slice(0, 12), posts: posts.slice(0, 10), reactions: reactions.slice(0, 8), income, events };
}

const ICONS = {
  reply: '<svg viewBox="0 0 24 24"><path d="M1.75 10c0-4.42 3.58-8 8-8h4.37c4.48 0 8.13 3.64 8.13 8.13 0 2.96-1.6 5.68-4.2 7.11L10 21.47V18H9.75c-4.42 0-8-3.58-8-8z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  repost: '<svg viewBox="0 0 24 24"><path d="M4.5 3.88l4.43 4.14-1.37 1.46L5.5 7.55V16c0 1.1.9 2 2 2H13v2H7.5c-2.21 0-4-1.79-4-4V7.55L1.44 9.48.07 8.02 4.5 3.88zM16.5 6H11V4h5.5c2.21 0 4 1.79 4 4v8.45l2.06-1.93 1.37 1.46-4.43 4.14-4.43-4.14 1.37-1.46 2.06 1.93V8c0-1.1-.9-2-2-2z" fill="currentColor"/></svg>',
  like: '<svg viewBox="0 0 24 24"><path d="M12 21.6s-9.5-5.3-9.5-12A5.2 5.2 0 0 1 12 6.4a5.2 5.2 0 0 1 9.5 3.2c0 6.7-9.5 12-9.5 12z" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  views: '<svg viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 2.6 7.3 7.3l1.3 1.3L11 6.2V16h2V6.2l2.4 2.4 1.3-1.3L12 2.6zM4 14v5c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2v-5h-2v5H6v-5H4z" fill="currentColor"/></svg>',
  verified: '<svg class="tw-check" viewBox="0 0 24 24"><path d="M22.3 12c0-1.4-.8-2.6-2-3.2.4-1.3.1-2.8-.9-3.7-1-1-2.4-1.3-3.7-.9C15.1 3 13.6 2.2 12 2.2S8.9 3 8.3 4.2c-1.3-.4-2.8-.1-3.7.9-1 1-1.3 2.4-.9 3.7C2.5 9.4 1.7 10.6 1.7 12s.8 2.6 2 3.2c-.4 1.3-.1 2.8.9 3.7 1 1 2.4 1.3 3.7.9.6 1.2 1.9 2 3.3 2s2.7-.8 3.3-2c1.3.4 2.8.1 3.7-.9 1-1 1.3-2.4.9-3.7 1.2-.6 2-1.8 2-3.2zm-11.6 4.6L6.8 12.7l1.4-1.4 2.5 2.5 5.2-5.6 1.5 1.3-6.7 7.1z" fill="#1d9bf0"/></svg>',
};
function linkify(t) { return esc(t).replace(/(^|\s)([#@][A-Za-z0-9_]+)/g, '$1<span class="tw-link">$2</span>'); }
function feedAvatar(who) {
  if (who.org) return `<div class="tw-av org" style="background:${who.color}">${esc(who.short)}</div>`;
  return `<div class="tw-av">${avatarSVG(who.h)}</div>`;
}
function renderFeed(rep) {
  const tags = {};
  for (const p of rep.posts) for (const m of p.text.matchAll(/#[A-Za-z0-9]+/g)) tags[m[0]] = (tags[m[0]] || 0) + p.likes;
  const dk = '#DEFCON' + rep.defcon;
  tags[dk] = (tags[dk] || 0) + 5000;
  const trending = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const trend = `<div class="tw-trends"><h4>Trending in ${esc(P().short)}</h4>${trending.map(([t, n], i) =>
    `<div class="tw-trend"><small>${i + 1} · Trending</small><b>${esc(t)}</b><small>${kfmt(Math.round(n * 3.7))} posts</small></div>`).join('')}</div>`;
  const head = p => `<div class="tw-head"><b>${esc(p.who.n)}</b>${p.who.v ? ICONS.verified : ''}<span>@${esc(p.who.h)} · ${p.time}</span><span class="tw-more">···</span></div>`;
  const posts = rep.posts.map(p => {
    const im = p.img && POST_IMAGES[p.img];
    return `<article class="tw">
      ${feedAvatar(p.who)}
      <div class="tw-main">
        ${head(p)}
        ${p.replyTo ? `<div class="tw-reply">Replying to <span class="tw-link">@${esc(p.replyTo)}</span></div>` : ''}
        <div class="tw-text">${linkify(p.text)}</div>
        ${im ? `<div class="tw-img" style="background:${im[1]}"><span class="tw-emoji">${im[0]}</span><span class="tw-cap">${esc(im[2])}</span></div>` : ''}
        ${p.link ? `<div class="tw-linkcard"><div class="tw-linkimg">📰</div><div><small>${esc(p.link.site)}</small><b>${esc(p.link.title)}</b></div></div>` : ''}
        ${p.quote ? `<div class="tw-quote"><div class="tw-qhead">${p.quote.who.org ? '' : `<span class="tw-qav">${avatarSVG(p.quote.who.h)}</span>`}<b>${esc(p.quote.who.n)}</b><span>@${esc(p.quote.who.h)} · ${p.quote.time}</span></div><div>${linkify(p.quote.text)}</div></div>` : ''}
        <div class="tw-actions">
          <span class="a-reply">${ICONS.reply}${kfmt(p.replies)}</span>
          <span class="a-repost">${ICONS.repost}${kfmt(p.reposts)}</span>
          <span class="a-like">${ICONS.like}${kfmt(p.likes)}</span>
          <span class="a-views">${ICONS.views}${kfmt(p.views)}</span>
          <span class="a-share">${ICONS.share}</span>
        </div>
      </div>
    </article>`;
  }).join('');
  return `<div class="tw-wrap"><div class="tw-feed"><div class="tw-tabs"><span class="on">For you</span><span>Following</span></div>${posts}</div>${trend}</div>`;
}

function openReport(rep, tab = 'news', thenDecide = null) {
  if (thenDecide !== null) G.reportThenDecide = thenDecide;
  if (!rep) { toast('No report yet. Play a turn first!'); return; }
  G.lastReport = rep; reportTab = tab;
  const tabs = [['news', '📰 Headlines'], ['social', '📱 Social Media'], ['diplo', '🌐 Diplomatic Reactions'], ['intel', '🗂️ Intel & Economy']]
    .map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-action="report-tab" data-tab="${k}">${l}</button>`).join('');
  let body = '';
  if (tab === 'news') body = renderNews(rep);
  if (tab === 'social') body = renderFeed(rep);
  if (tab === 'diplo') body = rep.reactions.map(r => `<div class="reaction"><b>${esc(r.who)}:</b> ${esc(r.text)}</div>`).join('');
  if (tab === 'intel') {
    const rn = G.b.radar > 0 ? `${G.rival.nukes}` : `~${Math.max(0, G.rival.nukes + randi(-6, 6))}`;
    const ra = G.research.active ? TECHS.find(t => t.key === G.research.active) : null;
    body = `<div class="stat-grid">
      <div class="stat"><small>Income this week</small><b class="${rep.income >= 0 ? 'pos' : 'neg'}">${signed(rep.income)}</b></div>
      <div class="stat"><small>Treasury</small><b>${money(G.money)}</b></div>
      <div class="stat"><small>DEFCON</small><b>${G.defcon}</b></div>
      <div class="stat"><small>Tension</small><b>${Math.round(G.tension)}/100</b></div>
      <div class="stat"><small>${R().short}'s nukes</small><b>${rn}</b></div>
      <div class="stat"><small>${R().short} intact</small><b>${Math.max(0, Math.round(G.rival.integrity))}%</b></div>
      <div class="stat"><small>Research</small><b>${ra ? `${esc(ra.name)} ${Math.floor(G.research.progress)}/${ra.cost}` : 'Idle'}</b></div>
      <div class="stat"><small>Your country intact</small><b>${Math.max(0, Math.round(G.integrity))}%</b></div>
    </div>
    ${rep.events.filter(e => e.type === 'intel').length ? `<h3>Covert operations this week</h3><ul>${rep.events.filter(e => e.type === 'intel').map(e => `<li>${esc(e.msg)}</li>`).join('')}</ul>` : ''}
    ${G.rival.preparing && G.b.radar > 0 ? `<p class="neg"><b>⚠️ RADAR WARNING: ${R().short} is preparing to launch next turn! Use the red phone to de-escalate NOW.</b></p>` : ''}
    ${G.defcon === 1 && G.b.radar === 0 ? `<p class="note">At DEFCON 1 without radar, you won't see a launch coming. Consider researching Early Warning Radar.</p>` : ''}`;
  }
  openModal(`Week ${rep.turn} report · ${shortDate(rep.date)}`, `<div class="tabs">${tabs}</div>${body}
    <div class="actions"><button class="btn primary" data-action="close-modal">Continue</button></div>`,
    { onClose: () => { if (G && G.reportThenDecide) { G.reportThenDecide = false; showNextDecision(); } } });
}
let reportTab = 'news';

function openProgress() {
  const weeksLeft = G.maxTurns - G.turn + 1;
  const col = d => ({ 5: '#60a5fa', 4: '#4ade80', 3: '#fde047', 2: '#f97316', 1: '#ef4444' }[d]);
  const bars = G.history.map(h => `<div style="height:${(6 - h.defcon) * 20}%;background:${col(h.defcon)}" title="DEFCON ${h.defcon}"></div>`).join('');
  openModal('Progress', `
    <p>You started on:<br><span class="big-date">${fmtDate(G.startDate)}</span></p>
    <p>Today is:<br><span class="big-date">${fmtDate(G.date)}</span></p>
    <div class="stat-grid">
      <div class="stat"><small>Week</small><b>${G.turn} / ${G.maxTurns}</b></div>
      <div class="stat"><small>Weeks to survive</small><b>${Math.max(0, weeksLeft)}</b></div>
      <div class="stat"><small>Mode</small><b>${G.mode === 'hard' ? 'Hard' : 'Normal'}</b></div>
      <div class="stat"><small>Country intact</small><b>${Math.max(0, Math.round(G.integrity))}%</b></div>
      <div class="stat"><small>Casualties</small><b>${G.casualties}M</b></div>
      <div class="stat"><small>Nukes</small><b>${G.nukes}</b></div>
    </div>
    <div class="bar" style="margin:.4rem 0 1rem"><div style="width:${((G.turn - 1) / G.maxTurns) * 100}%"></div></div>
    <h3>DEFCON history</h3>
    <div class="history">${bars}</div>
    <h3>Timeline</h3>
    <table class="data"><tbody>${G.timeline.slice(-14).reverse().map(t => `<tr><td style="white-space:nowrap">${shortDate(t.date)}</td><td>${esc(t.text)}</td></tr>`).join('')}</tbody></table>
    <div class="actions">${G.lastReport ? '<button class="btn" data-action="last-report">View last turn report</button>' : ''}</div>
    <p class="note">Goal: survive ${G.maxTurns} weeks without nuclear weapons destroying your country.</p>`);
}

function showGameOver(outcome) {
  G.over = true;
  const titles = {
    lose: ['💀 Your country has been destroyed', `${R().short}'s missiles reached their targets. The cat advisor sits alone among the ruins. There are no winners in nuclear war.`],
    pyrrhic: ['☢️ Pyrrhic victory', `${R().name} has been destroyed... but so has much of the world. Your country is ${Math.round(G.integrity)}% intact and ${G.casualties} million people are gone. History will not be kind.`],
    civil_lose: ['🔥 Your faction has been defeated', G.cwWinner ? `The ${G.cwWinner} has taken control of ${P().short}. Your faction is finished and its leaders have fled abroad.` : `Your last stronghold has fallen and your faction is finished. ${P().short}'s civil war goes on without you.`],
    survive: ['🕊️ You survived!', `${G.maxTurns} weeks have passed and your country is ${Math.round(G.integrity)}% intact. ${G.integrity >= 99 ? 'Not a single nuke hit your soil. The cat is very proud of you.' : 'It was close, but you made it.'}`],
  };
  const [title, text] = titles[outcome];
  const score = Math.round(G.integrity * 10 + G.money + Object.values(G.countries).filter(c => c.ally).length * 50 + (G.mode === 'hard' ? 500 : 0) - G.casualties * 2);
  openModal(title, `
    <div class="cat-art big ${outcome === 'lose' ? 'sleepy' : ''}">${CAT_SVG}</div>
    <p>${text}</p>
    <div class="stat-grid">
      <div class="stat"><small>Weeks played</small><b>${Math.min(G.turn, G.maxTurns)}</b></div>
      <div class="stat"><small>Country intact</small><b>${Math.max(0, Math.round(G.integrity))}%</b></div>
      <div class="stat"><small>Treasury</small><b>${money(G.money)}</b></div>
      <div class="stat"><small>Score</small><b>${Math.max(0, score)}</b></div>
    </div>
    <div class="actions">
      <button class="btn primary" data-action="play-again">Play again</button>
      <button class="btn" data-action="quit">Main menu</button>
    </div>`, { locked: true });
}

// =====================================================================
//  CAT TUTORIAL
// =====================================================================
let tutStep = -1;
function tutorialSteps() {
  return [
    ['#map', 'This is the globe, with every nation on Earth. Drag to spin it, scroll or use + and − to zoom, and use the search box to find small countries. Click any country to trade, send aid, form an alliance or invade it. Click your own country to see your stats.'],
    ['#hud-nukes', `You start with 35 nuclear weapons. Next to them are your money and how intact your country is. Earn money by trading, invading and diplomacy.`],
    ['#defcon', `This is the DEFCON meter. We start at DEFCON 5 (peace). Invasions, new silos and threats raise tension. At DEFCON 1, ${R().short} may launch at us!`],
    ['#phone', `The red phone is the hotline to ${R().capital}. When it rings, answer it! You can also call to de-escalate, warn them, or propose an arms treaty.`],
    ['#cabinet', `The file cabinet holds Research, Diplomacy, Economy and Intelligence. Economy's Build tab has silos, factories, missiles, power plants and more, and every building shows up as a colored dot on the globe. Intelligence lets you run spy operations to influence countries.`],
    ['#btn-research', 'Research is also up here. Some buildings stay locked until you research them, so pick a project early!'],
    ['#btn-progress', 'Progress shows the date you started, today\'s date, and your timeline.'],
    ['#bottombar', 'Down here is your leader, your Army, Navy and Air Force commanders (click a slot to pick a general), your armed forces, and your Power Paths. Decisions will pop up during the game: who you favor decides who holds power. Click your leader to see the state of the nation, from Collapsing to Flourishing. If it collapses, civil war breaks out!'],
    ['#btn-next', 'When you\'re done, press Next Turn. Each turn is one week. Afterwards you\'ll see headlines, social media posts and diplomatic reactions.'],
    [null, `Your goal: survive ${G.maxTurns} weeks without nukes destroying your country. More silos and submarine bases make your strikes stronger, but the best war is the one that never starts. Meow. 🐾`],
  ];
}
function catSay(text, buttons) {
  $('#cat-guide').classList.remove('hidden');
  $('#cat-text').textContent = text;
  $('#cat-buttons').innerHTML = buttons.map(([label, action, cls]) => `<button class="${cls || ''}" data-action="${action}">${label}</button>`).join('');
}
function clearHighlight() { $$('.tut-highlight').forEach(e => e.classList.remove('tut-highlight')); }
function startCatIntro() {
  tutStep = -1;
  catSay(`Meow! I'm Commander Whiskers, your chief advisor. Welcome, ${P().short}! Do you want a tutorial?`,
    [['Yes please!', 'tut-yes'], ['No thanks', 'tut-no', 'secondary']]);
}
function tutNext() {
  clearHighlight();
  tutStep++;
  const steps = tutorialSteps();
  if (tutStep >= steps.length) { $('#cat-guide').classList.add('hidden'); return; }
  const [sel, text] = steps[tutStep];
  if (sel) $(sel).classList.add('tut-highlight');
  const last = tutStep === steps.length - 1;
  catSay(`(${tutStep + 1}/${steps.length}) ${text}`, last ? [['Let\'s go!', 'tut-end']] : [['Next', 'tut-next'], ['Skip', 'tut-end', 'secondary']]);
}

// =====================================================================
//  START / EXIT
// =====================================================================
function startGame(side) {
  newGame(pendingMode, side);
  show('game');
  buildMap();
  log(`Week 1. ${P().name} at DEFCON 5. Good luck, Commander.`);
  refresh();
  setTimeout(startCatIntro, 400);
}
let pendingMode = 'normal';

function exitGame() {
  try { window.close(); } catch (e) { /* ignore */ }
  show('exit');
}

// =====================================================================
//  CLICK HANDLING
// =====================================================================
const actions = {
  play: () => show('mode'),
  settings: () => { settingsReturn = 'menu'; fillSettingsForm(); show('settings'); },
  'settings-back': () => {
    show(settingsReturn === 'game' ? 'game' : 'menu');
  },
  'reset-settings': () => { settings = { ...DEFAULT_SETTINGS }; saveSettings(); applySettings(); fillSettingsForm(); },
  fullscreen: () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen is not available here.'));
  },
  exit: exitGame,
  back: b => show(b.dataset.to),
  mode: b => { pendingMode = b.dataset.mode; show('side'); },
  side: b => startGame(b.dataset.side),

  'close-modal': closeModal,
  'zoom-in': () => zoomGlobe(1.3),
  'zoom-out': () => zoomGlobe(1 / 1.3),
  'globe-home': () => { Globe.zoomTarget = 1; flyTo(geoCenter(G.side)); },
  'globe-rival': () => flyTo(geoCenter(G.rivalId)),
  cabinet: openCabinet,
  research: openResearch,
  recruit: b => recruit(b.dataset.key, Number(b.dataset.n)),
  'pick-general': b => openGeneralPicker(b.dataset.role),
  appoint: b => appoint(b.dataset.role, b.dataset.id),
  power: () => openPower(),
  decide: b => decide(Number(b.dataset.i)),
  intel: b => { modalOnClose = null; selectedCountry = null; updateMap(); openIntel(b.dataset.id); },
  'run-op': b => runOp(b.dataset.key),
  diplomacy: openDiplomacy,
  'open-economy': b => openEconomy(b.dataset.tab),
  build: b => build(b.dataset.key, Number(b.dataset.n)),
  'set-research': b => {
    if (G.research.active && G.research.active !== b.dataset.key && G.research.progress > 0 && !confirm('Switch projects? Current progress will be lost.')) return;
    G.research.active = b.dataset.key; G.research.progress = 0;
    log(`Started research: ${TECHS.find(t => t.key === b.dataset.key).name}.`);
    refresh(); openResearch();
  },
  country: b => openCountry(b.dataset.id),
  trade: b => { countryActions.trade(b.dataset.id); refresh(); openCountry(b.dataset.id); },
  aid: b => { countryActions.aid(b.dataset.id); refresh(); openCountry(b.dataset.id); },
  alliance: b => { countryActions.alliance(b.dataset.id); refresh(); openCountry(b.dataset.id); },
  invade: b => startWar(b.dataset.id),
  release: b => { countryActions.release(b.dataset.id); refresh(); openCountry(b.dataset.id); },
  launch: () => {
    if (confirm('Are you absolutely sure? This will start a nuclear war.')) launchStrike();
  },
  phone: () => { modalOnClose = null; selectedCountry = null; if (G) updateMap(); openPhone(); },
  hotline: b => hotline(b.dataset.key),
  answer: b => answerCall(b.dataset.ok === '1'),
  progress: openProgress,
  'last-report': () => openReport(G.lastReport),
  'report-tab': b => openReport(G.lastReport, b.dataset.tab),
  'next-turn': () => { clearHighlight(); $('#cat-guide').classList.add('hidden'); endTurn(); },
  'game-menu': () => openModal('Menu', `
    <div class="actions" style="flex-direction:column">
      <button class="btn primary" data-action="close-modal">Resume</button>
      <button class="btn" data-action="ingame-settings">Settings</button>
      <button class="btn" data-action="tut-restart">Show tutorial again</button>
      <button class="btn danger" data-action="quit">Quit to main menu</button>
    </div>`),
  'ingame-settings': () => { closeModal(); settingsReturn = 'game'; fillSettingsForm(); show('settings'); },
  'tut-restart': () => { closeModal(); startCatIntro(); },
  quit: () => {
    if (G && !G.over && !confirm('Quit to the main menu? This game will be lost.')) return;
    closeModal(); clearHighlight(); $('#cat-guide').classList.add('hidden'); G = null; show('menu');
  },
  'play-again': () => { closeModal(); $('#cat-guide').classList.add('hidden'); G = null; show('mode'); },

  'tut-yes': tutNext,
  'tut-next': tutNext,
  'tut-no': () => {
    catSay('Okay! Good luck, Commander. Try not to end the world. You can replay the tutorial from the ☰ menu. 🐾', [['Got it', 'tut-end']]);
  },
  'tut-end': () => { clearHighlight(); $('#cat-guide').classList.add('hidden'); },
};

document.addEventListener('click', e => {
  const b = e.target.closest('[data-action]');
  if (!b || b.disabled) return;
  Sound.click();
  const fn = actions[b.dataset.action];
  if (fn) fn(b);
});

applySettings();
