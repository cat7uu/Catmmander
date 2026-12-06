'use strict';
// =====================================================================
//  NATIONAL STABILITY, DOMESTIC POLITICS AND CIVIL WAR
// =====================================================================

// ---------- Stability ----------
const STAB_STATES = [
  [0, 'Collapse', '#7f1d1d'], [15, 'Collapsing', '#dc2626'], [30, 'Unrest', '#f97316'], [45, 'Fragile', '#eab308'],
  [60, 'Stable', '#84cc16'], [75, 'Thriving', '#22c55e'], [90, 'Flourishing', '#10b981'],
];
function stabState(v = G.stability) {
  let s = STAB_STATES[0];
  for (const st of STAB_STATES) if (v >= st[0]) s = st;
  return { name: s[1], color: s[2] };
}
function ensurePolitics() {
  if (G.stability === undefined) G.stability = 62;
  G.stabHist = G.stabHist || [G.stability];
  G.stabLast = G.stabLast || [];
  G.stabWeek = G.stabWeek || [];
  G.domesticSeen = G.domesticSeen || [];
}
// Change stability now, remembering why (shown in the leader panel)
function addStab(n, why) {
  ensurePolitics();
  if (!n) return;
  G.stability = clamp(G.stability + n, 0, 100);
  if (G.stability <= 0) G.hitZero = true;
  if (why) G.stabWeek.push([why, n]);
}
// Weekly pressures on the nation, applied at the end of each turn
function weeklyStability(net) {
  ensurePolitics();
  const N = pathNames(), f = [];
  f.push([`DEFCON ${G.defcon}`, { 5: 1, 4: 0, 3: -1, 2: -2.5, 1: -4 }[G.defcon]]);
  if (net >= 40) f.push(['Strong economy', 1]);
  else if (net < 0) f.push(['Budget deficit', -2]);
  if (G.money < 0) f.push(['Government is broke', -4]);
  if (G.integrity < 100) f.push(['War damage at home', -Math.round((100 - G.integrity) / 8)]);
  const occ = Object.values(G.countries).filter(c => c.owner === 'player').length;
  if (occ > 4) f.push([`Too many occupations (${occ})`, -(occ - 4) * 0.5]);
  if (G.leader.path === 'military' || G.leader.path === 'intel') f.push([`Unelected ${N[G.leader.path]} regime`, -1]);
  if (G.leader.path === 'diplo') f.push(['Peace government', 1]);
  if (G.leader.perk === 'unifier') f.push(['A unifying leader', 1]);
  if (G.regime && G.regime !== 'gov') f.push(['Post-war government still fragile', -0.5]);
  if (G.mode === 'hard') f.push(['Hard times', -0.5]);
  if (G.stability > 62) f.push([G.stability > 80 ? 'High expectations' : 'Complacency', -Math.round((G.stability - 62) / 6 * 2) / 2]);
  if (G.stability < 25) f.push(['Spreading unrest', -1]);
  f.push(['Public mood', Math.round(rand(-1.5, 1.5) * 2) / 2]);
  const sum = f.reduce((s, x) => s + x[1], 0);
  G.stability = clamp(G.stability + sum, 0, 100);
  G.stabLast = [...G.stabWeek, ...f.filter(x => x[1])];
  G.stabWeek = [];
  G.stabHist.push(Math.round(G.stability));
}

// ---------- Domestic events (realistic home politics) ----------
// fx: { stab, money, tension, intel, military, diplo, industry, soldiers, leader:'new' }
function applyFx(fx, why) {
  if (!fx) return;
  if (fx.money) G.money += fx.money;
  if (fx.tension) addTension(fx.tension);
  for (const k of ['intel', 'military', 'diplo', 'industry']) if (fx[k]) addPath(k, fx[k]);
  if (fx.soldiers) G.units.soldiers = Math.max(0, G.units.soldiers + fx.soldiers);
  if (fx.stab) addStab(fx.stab, why);
  if (fx.leader === 'new') electLeader();
}
function fxNote(fx) {
  if (!fx) return '';
  const N = pathNames(), out = [];
  if (fx.stab) out.push(`Stability ${fx.stab > 0 ? '+' : ''}${fx.stab}`);
  if (fx.money) out.push(`${fx.money > 0 ? '+' : '−'}$${Math.abs(fx.money)}B`);
  for (const k of ['intel', 'military', 'diplo', 'industry']) if (fx[k]) out.push(`${N[k]} ${fx[k] > 0 ? '+' : ''}${fx[k]}`);
  if (fx.soldiers) out.push(`${fx.soldiers > 0 ? '+' : ''}${fx.soldiers} divisions`);
  if (fx.tension) out.push(`Tension ${fx.tension > 0 ? '+' : ''}${fx.tension}`);
  if (fx.leader) out.push('New leader');
  return out.join(' · ');
}
// Build an option. g = gamble { p, win, lose, winText, loseText, winHead, loseHead }
function opt(label, fx, result, head, g) {
  return { label, fx, result, head, g, note: g ? `Risky: ${Math.round(g.p * 100)}% chance it works` : fxNote(fx) };
}
function electLeader() {
  const old = G.leader.name, name = fakeLeaderName();
  G.leader = { name, title: G.leader.title, path: null, seed: name };
  timeline(`${old} leaves office. ${name} becomes ${G.leader.title}.`);
  G.events.push({ type: 'new_leader', path: null, old, name });
}

function domesticCatalog() {
  const r = R(), L = G.leader, N = pathNames(), s = G.stability;
  const last = L.name.split(' ').pop();
  if (G.side === 'usa') return [
    { id: 'shutdown', icon: '🏛️', where: 'Washington, D.C.', title: 'Government shutdown looms',
      text: 'Congress is deadlocked over the budget. Unless a deal passes by Friday at midnight, federal offices close and 800,000 workers go without pay.',
      options: [
        opt('Strike a bipartisan deal', { money: -20, stab: 4, diplo: 5 }, 'A last-minute deal passes the Senate 68–31. Markets breathe a sigh of relief.', 'Shutdown averted as Congress passes last-minute budget deal'),
        opt('Let the government shut down', { money: 15, stab: -7 }, 'Federal offices go dark. National parks close and airport security lines stretch for hours.', 'Government shuts down as budget talks collapse'),
        opt('Keep it open by executive order', { stab: -4, intel: 5, military: 5 }, 'Legal scholars call the order unconstitutional, but the paychecks go out on time.', `President ${last} bypasses Congress to keep government open`)] },
    { id: 'march', icon: '✊', where: 'National Mall', title: 'Hundreds of thousands march on Washington', when: () => G.defcon <= 4,
      text: `Protesters fill the National Mall from the Capitol to the Lincoln Memorial, demanding an end to the nuclear standoff with ${r.short}.`,
      options: [
        opt('Meet the protest leaders', { stab: 5, tension: -3, military: -5 }, 'The President walks out to the crowd. The meeting is broadcast live and approval ticks up.', `${last} meets anti-war protesters on the Mall`),
        opt('Ignore them', { stab: -4 }, 'The march ends peacefully, but organizers promise bigger crowds next month.', 'White House silent as massive anti-war march fills capital'),
        opt('Deploy the National Guard', null, null, null, { p: 0.5, win: { stab: 1, military: 8 }, lose: { stab: -12, military: 8 },
          winText: 'The crowds disperse without violence.', loseText: 'Clashes leave dozens injured. Footage of tear gas near the Capitol goes viral worldwide.',
          winHead: 'National Guard clears Mall as protest ends quietly', loseHead: 'Tear gas on the Mall: Guard clashes with protesters' })] },
    { id: 'court', icon: '⚖️', where: 'Supreme Court', title: 'Supreme Court strikes down emergency powers', when: () => G.paths.intel >= 25 || !!L.path,
      text: `In a 6–3 ruling, the Court finds that the ${N.intel}'s warrantless surveillance program violates the Fourth Amendment.`,
      options: [
        opt('Accept the ruling', { stab: 5, intel: -10 }, 'The administration complies. Civil liberties groups praise the decision.', 'Administration accepts Supreme Court ruling on surveillance'),
        opt('Defy the Court', { stab: -12, intel: 12 }, 'Constitutional crisis: the program continues and legal experts warn the system is breaking down.', 'Constitutional crisis as White House defies Supreme Court'),
        opt('Ask Congress to rewrite the law', { stab: 1, money: -5, diplo: 3 }, 'A new bill with tighter oversight is introduced with support from both parties.', 'Congress moves to rewrite surveillance law after Court ruling')] },
    { id: 'scandal', icon: '📰', where: 'Pentagon', title: 'Defense Secretary caught in bribery scandal',
      text: 'Reporters reveal that the Secretary of Defense accepted $3 million in "consulting fees" from a missile contractor.',
      options: [
        opt('Fire the Secretary', { stab: 3, industry: -5 }, 'The Secretary resigns within hours. A respected general is nominated as replacement.', 'Defense Secretary out after bribery revelations'),
        opt('Stand by them', { stab: -6, industry: 5 }, 'Polls show 61% of Americans want the Secretary gone. Calls for hearings grow.', `${last} stands by embattled Defense Secretary`),
        opt('Appoint a special counsel', { stab: 2, money: -5, diplo: 3 }, 'A former prosecutor will lead an independent investigation.', 'Special counsel named in Pentagon bribery probe')] },
    { id: 'strike', icon: '🪧', where: 'Port of Los Angeles', title: 'Nationwide strike shuts down ports',
      text: 'Dockworkers and auto workers walk off the job, demanding wages that keep up with rising prices. Container ships pile up offshore.',
      options: [
        opt('Broker a deal and meet demands', { money: -30, stab: 6 }, 'Unions accept a 14% raise over three years. The ports reopen within days.', 'Strike ends as White House brokers union deal'),
        opt('Wait it out', { money: -25, stab: -4 }, 'Shelves empty and prices jump. The strike drags into a third week.', 'Strike drags on as shelves empty across the country'),
        opt('Order workers back (Taft-Hartley)', { stab: -8, industry: 10 }, 'A court orders the strikers back to work. Union leaders call it "a declaration of war on workers."', 'President invokes Taft-Hartley to end strike')] },
    { id: 'inflation', icon: '💸', where: 'Federal Reserve', title: 'Inflation hits 9 percent',
      text: 'Gas and grocery prices surge as defense spending and the crisis rattle markets. Voters say prices are their number one worry.',
      options: [
        opt('Back the Fed\'s interest rate hikes', { money: -15, stab: 3 }, 'Prices begin to cool, though mortgages and car loans get more expensive.', 'Fed hikes rates as White House vows to tame inflation'),
        opt('Send stimulus checks', { money: -40, stab: 6 }, 'Families welcome the checks, but economists warn prices may climb further.', 'Stimulus checks on the way as inflation bites'),
        opt('Do nothing', { stab: -6 }, 'Prices keep rising. A new poll finds 7 in 10 think the country is on the wrong track.', 'Inflation keeps climbing as White House holds steady')] },
    { id: 'governors', icon: '🗺️', where: 'State capitals', title: 'Governors defy federal civil defense orders',
      text: 'Twelve governors refuse to build fallout shelters or hand over National Guard units, calling the program "federal overreach."',
      options: [
        opt('Negotiate with the governors', { money: -15, stab: 3 }, 'A compromise gives states more money and more say over the shelters.', 'Governors and White House reach civil defense compromise'),
        opt('Federalize the National Guard', { stab: -8, military: 8, soldiers: 2 }, 'Guard units are placed under federal command. Two governors file lawsuits.', 'President federalizes National Guard over governors\' objections'),
        opt('Cut their federal funding', { money: 20, stab: -6 }, 'The defiant states lose highway and school money. Protests break out in several capitals.', 'White House cuts funding to defiant states')] },
    { id: 'militia', icon: '🔫', where: 'Eastern Oregon', title: 'Armed militia seizes a federal building',
      text: 'An armed group calling itself the "Mountain Patriots" has occupied a federal wildlife office, demanding the government "stand down."',
      options: [
        opt('Negotiate patiently', { stab: -1, money: -5 }, 'After 19 days, the occupiers surrender peacefully.', 'Militia standoff ends peacefully after 19 days'),
        opt('Send in the FBI', null, null, null, { p: 0.6, win: { stab: 3, intel: 5 }, lose: { stab: -9 },
          winText: 'Agents arrest the group at dawn without a shot fired.', loseText: 'A firefight leaves four dead. Militias across the country vow revenge.',
          winHead: 'FBI ends militia occupation without bloodshed', loseHead: 'Deadly shootout ends militia standoff' }),
        opt('Ignore them', { stab: -5 }, 'Copycat occupations spring up in two more states.', 'Copycat militia occupations spread')] },
    { id: 'midterms', icon: '🗳️', where: 'Nationwide', title: 'Midterm elections', when: () => G.turn >= 6, once: true,
      text: 'Voters head to the polls with the country on edge. Polls show your party trailing in key races.',
      options: [
        opt('Campaign hard ($25B)', null, null, null, { p: 0.55, cost: 25, win: { stab: 6 }, lose: { stab: -4 },
          winText: 'Your party holds both chambers in a surprise result.', loseText: 'Your party loses the House. Gridlock is coming.',
          winHead: 'Ruling party defies polls, holds Congress', loseHead: 'Opposition sweeps House in midterm rebuke' }),
        opt('Reach out to the opposition', { stab: 4, diplo: 5, industry: -3 }, 'A bipartisan "national unity" pledge cools the campaign.', `${last} calls for national unity on eve of midterms`),
        opt('Postpone the elections, citing the crisis', { stab: -18, military: 10, intel: 10 }, 'Millions take to the streets. Allies call the move "deeply alarming."', 'Midterms postponed in unprecedented move')] },
    { id: 'leak', icon: '📁', where: 'Washington, D.C.', title: 'Classified war plans leaked',
      text: `A Pentagon analyst leaks plans for a first strike on ${r.short} to the press.`,
      options: [
        opt('Prosecute the leaker', { intel: 5, stab: -3 }, 'The analyst is charged under the Espionage Act. Supporters call them a hero.', 'Pentagon leaker charged under Espionage Act'),
        opt('Pardon them and promise transparency', { stab: 4, intel: -10, tension: -2 }, 'The surprise pardon wins praise from civil liberties groups.', `${last} pardons Pentagon whistleblower`),
        opt('Deny everything', null, null, null, { p: 0.6, win: { stab: 0 }, lose: { stab: -8 },
          winText: 'The story fades from the headlines.', loseText: 'A second leak proves the plans are real. Trust in the government drops.',
          winHead: 'White House dismisses leaked war plans as "fiction"', loseHead: 'Second leak confirms first-strike plans are real' })] },
    { id: 'impeach', icon: '⚖️', where: 'House of Representatives', title: 'House moves to impeach the President', when: () => s < 45,
      text: 'Opposition leaders say the administration has abused its emergency powers. A vote is scheduled for next week.',
      options: [
        opt('Fight it ($20B)', null, null, null, { p: 0.6, cost: 20, win: { stab: -2 }, lose: { stab: 6, leader: 'new' },
          winText: 'Impeachment fails by nine votes.', loseText: 'The President is removed from office. The Vice President takes the oath.',
          winHead: 'President survives impeachment vote', loseHead: 'President removed from office' }),
        opt('Resign', { stab: 10, leader: 'new' }, 'In a short televised address, the President resigns "for the good of the country."', `President ${last} resigns`),
        opt('Rally supporters in the streets', { stab: -7, military: 5 }, 'Rival rallies fill the streets of a dozen cities. Some turn violent.', 'Rival rallies erupt as impeachment fight escalates')] },
    { id: 'campus', icon: '🎓', where: 'College campuses', title: 'Students occupy universities',
      text: 'Students at dozens of universities set up encampments demanding an end to weapons research on campus.',
      options: [
        opt('Open a dialogue', { stab: 3, diplo: 3 }, 'Most encampments wind down after university leaders agree to talks.', 'Campus protests ease as talks begin'),
        opt('Have police clear the campuses', { stab: -6, intel: 5 }, 'Hundreds are arrested. Videos of the arrests dominate social media.', 'Police clear campus encampments; hundreds arrested'),
        opt('Ignore them', { stab: -2 }, 'The encampments grow over the weekend.', 'Campus encampments spread')] },
    { id: 'draft', icon: '🎖️', where: 'Pentagon', title: 'The Pentagon wants to bring back the draft', when: () => G.defcon <= 3,
      text: 'Generals say the volunteer army is too small for a war with a superpower. They want to reinstate the draft.',
      options: [
        opt('Reinstate the draft', { soldiers: 8, stab: -9, military: 10 }, 'The first lottery is held. Draft protests erupt in big cities.', 'Draft returns for first time since Vietnam'),
        opt('Offer big enlistment bonuses', { soldiers: 4, money: -30, stab: 1 }, 'Recruiting stations report long lines.', 'Record enlistment bonuses boost recruiting'),
        opt('Refuse', { stab: 2, military: -8 }, 'The generals grumble, but the public is relieved.', 'President rejects calls to revive the draft')] },
    { id: 'disinfo', icon: '📱', where: 'Online', title: 'Foreign disinformation floods social media',
      text: `Fake videos of President ${last} spread across social networks. Experts trace them to ${r.short}.`,
      options: [
        opt('Regulate the platforms', { stab: 4, industry: -8 }, 'Tech companies are ordered to label and remove fake videos.', 'New rules force platforms to fight fake videos'),
        opt(`Let the ${N.intel} hit back`, { intel: 8, stab: 1, tension: 2 }, `The ${N.intel} launches its own campaign inside ${r.short}.`, `${N.intel} launches counter-propaganda campaign`),
        opt('Ignore it', { stab: -5 }, 'The fake videos get 400 million views.', 'Fake videos of the President rack up millions of views')] },
    { id: 'texas', icon: '⭐', where: 'Austin, Texas', title: 'Texas schedules a secession referendum', when: () => s < 35,
      text: 'With trust in Washington collapsing, the Texas legislature votes to let citizens decide whether to leave the Union.',
      options: [
        opt('Promise reforms and federal money', { money: -40, stab: 8 }, 'The referendum is called off after a $40B deal.', 'Texas cancels secession vote after federal deal'),
        opt('Declare the vote illegal', { stab: -10, military: 5 }, 'Federal courts block the vote. Thousands protest in Austin.', 'Federal government blocks Texas secession vote'),
        opt('Let the vote happen', null, null, null, { p: 0.55, win: { stab: 10 }, lose: { stab: -15 },
          winText: 'Texans reject secession 56–44.', loseText: 'Secession wins narrowly. The country plunges into a constitutional crisis.',
          winHead: 'Texans vote to stay in the Union', loseHead: 'Texas votes to secede in shock result' })] },
    { id: 'attempt', icon: '🚨', where: 'Columbus, Ohio', title: 'Assassination attempt on the President',
      text: 'A gunman fires at the presidential motorcade. The President is unharmed, but two Secret Service agents are wounded.',
      options: [
        opt('Give a unity speech', { stab: 7 }, 'The speech is watched by 90 million people. Leaders from both parties stand together.', `${last} calls for unity after surviving assassination attempt`),
        opt('Crack down on extremist groups', { stab: 2, intel: 12 }, `The ${N.intel} and FBI get sweeping new powers.`, 'Sweeping crackdown follows attack on President'),
        opt(`Blame ${r.short}`, { stab: 4, tension: 8 }, `${r.short} angrily denies any role.`, `White House points finger at ${r.short} over assassination attempt`)] },
    { id: 'hurricane', icon: '🌀', where: 'Gulf Coast', title: 'Major hurricane slams the Gulf Coast',
      text: 'A Category 4 hurricane floods New Orleans and Houston. Hundreds of thousands are without power.',
      options: [
        opt('Massive federal response ($30B)', { money: -30, stab: 5 }, 'FEMA and the military move in fast. Survivors praise the response.', 'Federal relief pours into hurricane zone'),
        opt('Send the military', { money: -15, stab: 3, military: 5 }, 'Troops deliver food and water within 48 hours.', 'Troops deployed to hurricane-hit cities'),
        opt('Leave it to the states', { stab: -7 }, 'Images of stranded families on rooftops lead every newscast.', 'Anger grows over slow hurricane response')] },
    { id: 'lowpoll', icon: '📉', where: 'White House', title: 'Approval rating hits a record low', when: () => s < 30,
      text: 'Only 24% of Americans approve of the President. Advisers warn the country is "close to boiling over."',
      options: [
        opt('Shake up the cabinet ($10B)', { money: -10, stab: 5 }, 'Five cabinet members are replaced with popular figures.', 'President announces sweeping cabinet shake-up'),
        opt('Declare a national emergency', { stab: -6, intel: 8, military: 8 }, 'New emergency powers take effect. Critics call it a power grab.', 'President declares national emergency'),
        opt('Blame the last administration', { stab: 1 }, 'Few are convinced.', 'President blames predecessors as approval sinks')] },
  ];
  // China
  return [
    { id: 'politburo', icon: '🏛️', where: 'Zhongnanhai, Beijing', title: 'Politburo rivals challenge the Premier',
      text: `A faction in the Politburo Standing Committee says your hard line toward ${r.short} is reckless and is quietly gathering support.`,
      options: [
        opt('Purge them', { stab: -5, intel: 12 }, 'Three members are placed under investigation for "serious violations of discipline."', 'Three Politburo members placed under investigation'),
        opt('Make concessions', { stab: 4, diplo: 5 }, 'A compromise is reached behind closed doors.', 'Party leadership closes ranks after closed-door meeting'),
        opt('Call a Central Committee plenum', null, null, null, { p: 0.6, win: { stab: 5 }, lose: { stab: -8 },
          winText: 'The plenum backs you unanimously.', loseText: 'The plenum exposes deep divisions. Rumors spread online before censors catch up.',
          winHead: 'Central Committee plenum backs leadership', loseHead: 'Rare signs of division at Party plenum' })] },
    { id: 'guangdong', icon: '🪧', where: 'Dongguan, Guangdong', title: 'Factory strike spreads across Guangdong',
      text: 'Workers at electronics factories walk out over unpaid overtime. Videos of the strike spread despite censorship.',
      options: [
        opt('Order higher wages ($25B)', { money: -25, stab: 6 }, 'The factories agree to pay back wages. Workers return.', 'Guangdong strike ends with wage deal'),
        opt('Arrest the organizers', { stab: -6, intel: 6 }, 'Twenty labor activists are detained. The strike collapses, but anger remains.', 'Labor activists detained as strike collapses'),
        opt('Let factory owners handle it', { stab: -3, industry: 5 }, 'The owners hire replacement workers. Small protests continue.', 'Factory owners hire replacements as strike drags on')] },
    { id: 'property', icon: '🏚️', where: 'Zhengzhou, Henan', title: 'Giant property developer collapses',
      text: 'Millions of families paid for apartments that were never built. Angry savers gather outside banks.',
      options: [
        opt('Bail out the homebuyers ($40B)', { money: -40, stab: 7 }, 'The state promises every unfinished apartment will be completed.', 'State steps in to finish stalled apartments'),
        opt('Let it fail', { stab: -8, industry: -5 }, 'House prices fall 20%. Protests spread to three more cities.', 'Developer collapse sends shockwaves through housing market'),
        opt('Order state banks to absorb the debt', { money: -15, stab: 3, industry: 8 }, 'The banks take the hit quietly.', 'State banks absorb developer\'s debts')] },
    { id: 'purge', icon: '🎖️', where: 'Central Military Commission', title: 'Corruption probe reaches the PLA',
      text: 'Investigators find that senior generals sold promotions and skimmed money from the missile force.',
      options: [
        opt('Purge the generals', { stab: 5, military: -12, soldiers: -2 }, 'Nine generals are dismissed. The public cheers, but the army is shaken.', 'Nine generals dismissed in PLA corruption purge'),
        opt('Settle it quietly', { stab: -3, military: 6 }, 'The generals retire with full honors. Rumors spread online.', 'Senior generals quietly retire'),
        opt('Hold public trials', { stab: 3, intel: 8, military: -5 }, 'The televised trials draw huge audiences.', 'Generals face televised corruption trials')] },
    { id: 'students', icon: '🎓', where: 'Beijing and Shanghai', title: 'Students sign letter demanding reform',
      text: 'Thousands of university students sign an open letter calling for free speech and an end to the arms race.',
      options: [
        opt('Open a dialogue', { stab: 4, intel: -5 }, 'Officials meet student representatives in a rare televised session.', 'Officials meet student reformers in rare dialogue'),
        opt('Declare martial law on campuses', { stab: -12, military: 10 }, 'Troops occupy the universities. Foreign governments protest.', 'Troops sent to university campuses'),
        opt('Launch a patriotic education campaign ($10B)', { money: -10, stab: 1, intel: 4 }, 'Students attend mandatory classes on national unity.', 'Patriotic education drive launched at universities')] },
    { id: 'floods', icon: '🌊', where: 'Yangtze River', title: 'Yangtze floods displace millions',
      text: 'Record rains burst levees in Hubei and Hunan. Millions are forced from their homes.',
      options: [
        opt('Send the PLA ($20B)', { money: -20, stab: 6, military: 5 }, 'Soldiers sandbag levees and rescue thousands.', 'PLA soldiers race to hold back Yangtze floods'),
        opt('Leave it to the provinces', { stab: -7 }, 'Local officials are overwhelmed. Survivors post angry videos.', 'Anger grows over slow flood response'),
        opt('Censor the coverage', { stab: -3, intel: 5 }, 'State media reports that "the situation is under control."', 'State media plays down flood damage')] },
    { id: 'youth', icon: '📉', where: 'Nationwide', title: 'Youth unemployment hits a record 22%',
      text: 'Millions of new graduates cannot find work. "Lying flat" becomes the most popular phrase online.',
      options: [
        opt('Massive jobs program ($30B)', { money: -30, stab: 5 }, 'Two million new public jobs are announced.', 'Huge jobs program targets jobless graduates'),
        opt('Send graduates to the countryside', { stab: -4, industry: 5 }, 'Graduates are assigned to rural posts. Many complain online.', 'Graduates sent to work in the countryside'),
        opt('Stop publishing the numbers', { stab: -2, intel: 3 }, 'The statistics bureau suspends the data "for review."', 'Youth jobless data suspended')] },
    { id: 'provinces', icon: '🗺️', where: 'Coastal provinces', title: 'Coastal provinces ignore Beijing',
      text: 'Wealthy provinces quietly refuse to send their share of taxes to fund the military build-up.',
      options: [
        opt('Send discipline inspectors', { intel: 8, stab: -3 }, 'Inspection teams arrive in Guangdong and Zhejiang.', 'Discipline inspectors dispatched to coastal provinces'),
        opt('Grant them more autonomy', { stab: 4, money: -15 }, 'The provinces pay up in exchange for more control over their budgets.', 'Beijing grants provinces more budget control'),
        opt('Replace the governors', { stab: -6, military: 5 }, 'Four governors are removed overnight.', 'Four provincial governors replaced overnight')] },
    { id: 'hongkong', icon: '🌃', where: 'Hong Kong', title: 'Mass protests in Hong Kong',
      text: 'Hundreds of thousands march against new restrictions. Foreign media broadcast every moment.',
      options: [
        opt('Hold talks', { stab: 3, diplo: 5 }, 'The restrictions are delayed. The marches shrink.', 'Hong Kong restrictions delayed after mass protests'),
        opt('Impose a security law', { stab: -6, intel: 10, tension: 3 }, 'Protest leaders are arrested. Western governments impose sanctions.', 'Security law imposed as protest leaders arrested'),
        opt('Wait it out', { stab: -3 }, 'The protests continue every weekend.', 'Weekend protests continue in Hong Kong')] },
    { id: 'leakcn', icon: '📁', where: 'Overseas', title: 'Internal Party documents leak overseas',
      text: 'Thousands of pages of internal speeches are published abroad, showing deep worries about the economy.',
      options: [
        opt('Censor and deny', { intel: 8, stab: -2 }, 'The documents vanish from the Chinese internet within hours.', 'Beijing denies authenticity of leaked documents'),
        opt('Admit mistakes and promise reform', { stab: 4, intel: -6 }, 'A rare admission wins cautious praise from economists.', 'Leadership admits economic mistakes, vows reform'),
        opt('Blame foreign spies', { stab: 2, tension: 5 }, `State media blames the ${R().short === 'America' ? 'CIA' : 'MSS'}.`, `Beijing blames foreign spies for leak`)] },
    { id: 'pork', icon: '🍚', where: 'Nationwide', title: 'Pork and rice prices soar',
      text: 'Food prices jump 30% in a month. Shoppers line up at markets before dawn.',
      options: [
        opt('Release state reserves ($20B)', { money: -20, stab: 5 }, 'Frozen pork and grain from state reserves flood the markets.', 'State releases pork reserves to cool prices'),
        opt('Impose price controls', { stab: 2, industry: -6 }, 'Prices freeze, but some shops run out.', 'Price controls imposed on staple foods'),
        opt('Do nothing', { stab: -6 }, 'Prices keep climbing. Complaints flood social media.', 'Food prices keep rising')] },
    { id: 'veterans', icon: '🎗️', where: 'Beijing', title: 'Army veterans protest unpaid pensions',
      text: 'Thousands of veterans in uniform gather outside the military pension office.',
      options: [
        opt('Pay them ($25B)', { money: -25, stab: 4, military: 5 }, 'Back pensions are paid within a week.', 'Veterans\' pensions paid after protests'),
        opt('Disperse the protest', { stab: -6, military: -5 }, 'Police bus the veterans home. The army is not pleased.', 'Veterans\' protest broken up by police'),
        opt('Promise to pay later', { stab: -1 }, 'The veterans go home, for now.', 'Officials promise veterans their pensions')] },
    { id: 'congress', icon: '🗳️', where: 'Great Hall of the People', title: 'Party Congress opens', when: () => G.turn >= 6, once: true,
      text: 'Delegates gather for the Party Congress, which will decide the country\'s leadership for years to come.',
      options: [
        opt('Consolidate your power', { stab: -4, intel: 12, military: 5 }, 'Your allies fill every top post.', 'Premier tightens grip at Party Congress'),
        opt('Share power with collective leadership', { stab: 5, diplo: 5 }, 'A balanced leadership team is unveiled.', 'Party Congress unveils balanced leadership team'),
        opt('Step aside for a successor', { stab: 8, leader: 'new' }, 'A new leader is unveiled on stage.', 'New leader unveiled at Party Congress')] },
    { id: 'plot', icon: '🚨', where: 'Beijing', title: 'Plot against the Premier uncovered',
      text: 'State Security says it foiled a plot by army officers to seize the leadership compound.',
      options: [
        opt('Purge the plotters', { stab: -2, intel: 12 }, 'Dozens of officers are arrested.', 'Dozens arrested over alleged leadership plot'),
        opt('Make quiet arrests', { stab: 3, intel: 5 }, 'The plotters disappear from public view.', 'Officials confirm "small number" of arrests'),
        opt(`Blame ${r.short}`, { stab: 4, tension: 8 }, `${r.short} rejects the accusation.`, `Beijing accuses ${r.short} of backing plot`)] },
    { id: 'west', icon: '⛰️', where: 'Western provinces', title: 'Unrest spreads in the western regions', when: () => s < 40,
      text: 'Riots break out in several western cities as economic anger and ethnic tensions boil over.',
      options: [
        opt('Investment and dialogue ($30B)', { money: -30, stab: 6 }, 'A major development package is announced.', 'Beijing unveils development plan for western regions'),
        opt('Security crackdown', { stab: -5, intel: 8 }, 'Thousands are detained. Human rights groups protest.', 'Security crackdown in western regions'),
        opt('Ignore it', { stab: -5 }, 'The riots spread to new cities.', 'Riots spread in western cities')] },
    { id: 'oust', icon: '⚖️', where: 'Zhongnanhai, Beijing', title: 'Party elders move to oust the Premier', when: () => s < 45,
      text: 'Retired leaders say the country is drifting toward chaos and call for a change at the top.',
      options: [
        opt('Fight back ($20B)', null, null, null, { p: 0.6, cost: 20, win: { stab: -2 }, lose: { stab: 6, leader: 'new' },
          winText: 'The elders back down.', loseText: 'The Premier is forced out. A new leader is named.',
          winHead: 'Premier survives challenge from Party elders', loseHead: 'Premier forced out by Party elders' }),
        opt('Step down', { stab: 10, leader: 'new' }, 'The Premier retires "for health reasons."', 'Premier steps down "for health reasons"'),
        opt('Turn to the army', { stab: -7, military: 8 }, 'Tanks appear outside the leadership compound.', 'Troops surround leadership compound')] },
    { id: 'online', icon: '📱', where: 'Online', title: 'Online anger boils over', when: () => s < 30,
      text: 'Millions of angry posts overwhelm the censors. Hashtags mocking the leadership trend for hours.',
      options: [
        opt('Reshuffle the government ($10B)', { money: -10, stab: 5 }, 'Unpopular ministers are dismissed.', 'Unpopular ministers dismissed in reshuffle'),
        opt('Shut down the internet', { stab: -6, intel: 8 }, 'Internet service is cut in 11 provinces.', 'Internet blackout in 11 provinces'),
        opt('Blame foreign agitators', { stab: 1, tension: 3 }, 'Few are convinced.', 'State media blames foreign agitators')] },
  ];
}

// Little news items about home politics that happen without a decision
const DOMESTIC_NEWS = {
  usa: [
    ['Jobs report beats expectations: 310,000 jobs added', 2], ['Gas prices top $5 a gallon', -2], ['Poll: President\'s approval slips to 38%', -1],
    ['Stock market closes at a record high', 2], ['Senate confirms new cabinet nominees', 1], ['Wildfires force mass evacuations in California', -2],
    ['Teachers strike in three states', -1], ['Consumer confidence rises for third month', 1], ['Congress passes infrastructure bill', 2],
    ['Protesters clash with police in Portland', -2], ['Run on regional bank sparks panic', -2], ['Unemployment falls to 3.8%', 1],
    ['Senate filibuster stalls defense bill', -1], ['Bipartisan border bill clears the House', 1],
  ],
  china: [
    ['Factory output beats forecasts', 2], ['Youth unemployment rises again', -2], ['New high-speed rail line opens', 2],
    ['Smog chokes northern cities', -1], ['Shanghai stocks slump', -2], ['Record grain harvest announced', 2],
    ['Local officials sacked over land scandal', 1], ['Workers protest unpaid wages', -2], ['Consumer spending rebounds', 1],
    ['Depositors protest frozen bank accounts', -2], ['Space station mission succeeds', 2], ['Pork prices climb again', -1],
  ],
};
function domesticNews() {
  if (!chance(0.65)) return;
  const pool = DOMESTIC_NEWS[G.side];
  const bad = G.stability < 40;
  const list = pool.filter(([, d]) => (bad ? d < 0 || chance(0.3) : d > 0 || chance(0.6)));
  const [text, d] = pick(list.length ? list : pool);
  addStab(d, text);
  G.events.push({ type: 'domestic', text, d });
}

// ---------- Choosing which decisions appear ----------
function rollDecisionV2() {
  ensurePolitics();
  // foreign requests (alliances, allies under attack) are capped so they don't flood you
  G.queue = G.queue.slice(0, 1);
  if (G.civilWar || G.turn < 2) return;
  const domesticChance = G.stability < 35 ? 0.75 : 0.55;
  if (chance(domesticChance)) {
    const seen = G.domesticSeen;
    const pool = domesticCatalog().filter(d => (!d.when || d.when()) && !seen.slice(0, 8).includes(d.id) && !(d.once && seen.includes(d.id)));
    if (pool.length) {
      const urgent = pool.filter(d => d.when && G.stability < 45);
      const d = pick(urgent.length && chance(0.6) ? urgent : pool);
      d.domestic = true;
      G.domesticSeen = [d.id, ...seen].slice(0, 30);
      G.queue.unshift(d);
      return;
    }
  }
  if (chance(0.35)) {
    const recent = G.recentDecisions || [];
    const pool = decisionCatalog().filter(d => !recent.includes(d.id));
    const d = pick(pool);
    G.queue.push(d);
    G.recentDecisions = [d.id, ...recent].slice(0, 5);
  }
  G.queue = G.queue.slice(0, 2);
}

// ---------- Smoother decision popups ----------
function showNextDecisionV2() {
  if (!G || G.over) return;
  // never cover a window that is already open; it will be shown when that one closes
  if (!$('#modal').classList.contains('hidden')) return;
  if (G.civilWarPending) { G.civilWarPending = false; startCivilWar(); return; }
  if (G.pendingPeace) { openPeace(G.pendingPeace); return; }
  const d = G.queue.shift();
  if (!d) return;
  G.currentDecision = d;
  const btns = d.options.map((o, i) => `<button class="decision-opt" style="animation-delay:${0.25 + i * 0.09}s" data-action="decide" data-i="${i}"><b>${esc(o.label)}</b><small>${esc(o.note || '')}</small></button>`).join('');
  const st = stabState();
  const ribbon = d.domestic
    ? `<div class="dec-ribbon dom"><span>🏛️ Domestic politics</span><span>${esc(d.where || P().capital)}</span></div>`
    : `<div class="dec-ribbon"><span>${d.icon} ${G.leader.title}'s desk</span><span>Week ${G.turn}</span></div>`;
  openModal('Decision', `${ribbon}
    <div class="decision"><div class="decision-ico">${d.icon}</div><div><h2>${esc(d.title)}</h2><p>${d.text}</p></div></div>
    <div class="dec-stab">National stability <b style="color:${st.color}">${Math.round(G.stability)}% · ${st.name}</b></div>
    <div class="decision-opts">${btns}</div>`, { locked: true });
  Sound.good();
}
function decideV2(i) {
  const d = G.currentDecision; if (!d) return;
  const o = d.options[i];
  G.currentDecision = null;
  const before = G.stability;
  let text = o.result, head = o.head;
  if (o.g) {
    if (o.g.cost) G.money -= o.g.cost;
    const win = chance(o.g.p);
    applyFx(win ? o.g.win : o.g.lose, d.title);
    text = win ? o.g.winText : o.g.loseText; head = win ? o.g.winHead : o.g.loseHead;
    if (win) Sound.good(); else Sound.bad();
  } else if (o.fx) applyFx(o.fx, d.title);
  else if (o.fn) o.fn();
  G.events.push({ type: 'decision', title: d.title, choice: o.label, head, domestic: !!d.domestic });
  log(`${d.title}: ${o.label}.`);
  syncDefcon();
  refresh();
  if (!text) { closeModal(); setTimeout(showNextDecisionV2, 350); return; }
  // Show what happened, with the stability bar sliding to its new value
  const st = stabState();
  const delta = Math.round(G.stability - before);
  $('#modal-body').innerHTML = `
    <div class="dec-result">
      <div class="dec-ribbon dom"><span>📰 What happened</span><span>${esc(d.where || '')}</span></div>
      <h2>${esc(o.label)}</h2>
      <p>${esc(text)}</p>
      <div class="stab-meter small"><div class="stab-track"><i class="stab-mark" style="left:${before}%"></i></div>
        <div class="stab-ends"><span>Collapsing</span><span>Flourishing</span></div></div>
      <p class="dec-delta">Stability ${delta > 0 ? '<span class="pos">+' + delta + '</span>' : delta < 0 ? '<span class="neg">' + delta + '</span>' : 'unchanged'} → <b style="color:${st.color}">${Math.round(G.stability)}% · ${st.name}</b></p>
      <div class="actions"><button class="btn primary" data-action="decision-continue">Continue</button></div>
    </div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => { const m = $('.dec-result .stab-mark'); if (m) m.style.left = G.stability + '%'; }));
}

// ---------- Leader panel: Collapsing <-> Flourishing ----------
function stabSpark() {
  const h = G.stabHist.slice(-20);
  if (h.length < 2) return '';
  const W = 260, H = 50;
  const pts = h.map((v, i) => `${(i / (h.length - 1) * W).toFixed(1)},${(H - v / 100 * H).toFixed(1)}`).join(' ');
  return `<svg class="stab-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${H - 15 / 100 * H}" y2="${H - 15 / 100 * H}" class="danger-line"/><polyline points="${pts}"/></svg>`;
}
function openLeader() {
  ensurePolitics();
  const L = G.leader, st = stabState(), v = Math.round(G.stability);
  const N = pathNames();
  const factors = G.stabLast.length
    ? G.stabLast.map(([w, n]) => `<li><span>${esc(w)}</span><b class="${n > 0 ? 'pos' : 'neg'}">${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}</b></li>`).join('')
    : '<li><span>No changes yet. End a turn to see what moves the country.</span></li>';
  const warn = v < 15 ? '<p class="stab-warn">⚠️ The nation is on the edge of collapse. If stability reaches 0%, civil war breaks out.</p>'
    : v < 30 ? '<p class="stab-warn soft">Unrest is spreading. Domestic crises will come more often.</p>' : '';
  const regime = G.regimeName ? `${G.regimeName}` : L.path ? `${N[L.path]} regime` : 'Elected government';
  openModal(`${L.title} ${L.name}`, `
    <div class="leader-head">
      <span class="portrait leader-big">${avatarSVG(L.seed, { noBeard: true, shirt: '#1f2937', bg: '#cbd5e1' })}</span>
      <div><h2>${esc(L.name)}</h2><p class="note">${esc(L.title)} of ${esc(P().name)} · ${esc(regime)}</p>
        <p class="note">Week ${G.turn} · ${G.civilWar ? 'Civil war in progress' : `Approval ${clamp(Math.round(v * 0.8 + 10), 5, 95)}%`}</p></div>
    </div>
    <h3 class="stab-title">State of the nation: <span style="color:${st.color}">${st.name} (${v}%)</span></h3>
    <div class="stab-meter"><div class="stab-track"><i class="stab-mark" style="left:${v}%"></i></div>
      <div class="stab-ends"><span>◀ Collapsing</span><span>Flourishing ▶</span></div></div>
    ${warn}
    <div class="leader-cols">
      <div><h4>Last week</h4><ul class="stab-factors">${factors}</ul></div>
      <div><h4>Trend</h4>${stabSpark() || '<p class="note">Not enough history yet.</p>'}
        <p class="note">Stability rises with peace, a strong economy and wise choices in domestic crises. War damage, debt, DEFCON alerts, occupations and harsh crackdowns push it down.</p></div>
    </div>
    <div class="actions"><button class="btn" data-action="power">🏛️ Power Paths</button>${G.civilWar ? '<button class="btn primary" data-action="war-room">⚔️ War Room</button>' : ''}</div>`);
}

// =====================================================================
//  CIVIL WAR
// =====================================================================
const FACTIONS = {
  usa: [
    { key: 'gov', name: 'Federal Government', short: 'Federal', ideo: 'Centrist loyalists', color: '#3b82f6', icon: '🦅',
      desc: 'What is left of the elected government in Washington, backed by most of the regular army. Holds the capital and the nuclear codes.',
      cities: ['Washington, D.C.', 'New York', 'Philadelphia', 'Boston', 'Atlanta', 'Miami', 'Anchorage'], power: 30, support: 30 },
    { key: 'left', name: 'People\'s Revolutionary Front', short: 'Revolutionary Front', ideo: 'Radical left', color: '#dc2626', icon: '✊',
      desc: 'A radical-left movement of unions, students and socialist militias. Promises to nationalize the war industry and end the arms race.',
      cities: ['Chicago', 'Detroit', 'Minneapolis', 'St. Louis', 'Denver'], power: 22, support: 32 },
    { key: 'right', name: 'American Patriot Front', short: 'Patriot Front', ideo: 'Nationalist right', color: '#f59e0b', icon: '🛡️',
      desc: 'A nationalist-right coalition of state governments, militias and defecting army units. Promises order, strong borders and "America first."',
      cities: ['Dallas', 'Houston', 'San Antonio', 'Phoenix', 'Nashville', 'New Orleans', 'Kansas City', 'Omaha', 'Salt Lake City'], power: 26, support: 30 },
    { key: 'region', name: 'Pacific States Union', short: 'Pacific Union', ideo: 'Regional secessionists', color: '#10b981', icon: '🌲',
      desc: 'West Coast states that declared independence when Washington collapsed. Rich, tech-powered and mostly interested in being left alone.',
      cities: ['Los Angeles', 'San Francisco', 'San Diego', 'Seattle', 'Portland', 'Las Vegas', 'Honolulu'], power: 22, support: 38, rich: true },
    { key: 'intel', name: 'National Security Directorate', short: 'Directorate', ideo: 'CIA-led emergency council', color: '#a855f7', icon: '🕵️',
      desc: 'The CIA refuses to take orders from anyone and runs its own shadow government from Langley. Few cities, but it fights with spies, sabotage and coups. The more power you gave the CIA, the stronger it is.',
      cities: [['Langley', -77.15, 38.95, 1], ['Norfolk', -76.29, 36.85, 2], ['Raleigh', -78.64, 35.78, 2]], power: 14, support: 18, covert: true },
  ],
  china: [
    { key: 'gov', name: 'Central Government', short: 'Party Center', ideo: 'Party loyalists', color: '#ef4444', icon: '🏛️',
      desc: 'The Party Center in Beijing and the units still loyal to it. Holds the capital and the nuclear codes.',
      cities: ['Beijing', 'Tianjin', 'Qingdao', 'Lhasa', 'Ürümqi'], power: 30, support: 28 },
    { key: 'left', name: 'Revolutionary Maoist Committee', short: 'Maoist Committee', ideo: 'Radical left', color: '#9f1239', icon: '☭',
      desc: 'Hard-left Party cadres and laid-off workers who say reform betrayed the revolution. Strong in the industrial interior.',
      cities: ['Chongqing', 'Chengdu', 'Wuhan', 'Xi\'an', 'Lanzhou'], power: 24, support: 30 },
    { key: 'right', name: 'National Salvation Front', short: 'Salvation Front', ideo: 'Nationalist right', color: '#f59e0b', icon: '🛡️',
      desc: 'Ultranationalist generals and their supporters in the northeast. Promise a strong army and a "restored" nation.',
      cities: ['Harbin', 'Shenyang', 'Nanjing', 'Kunming'], power: 28, support: 26 },
    { key: 'region', name: 'Southern Provinces Federation', short: 'Southern Federation', ideo: 'Reformist federalists', color: '#10b981', icon: '⛵',
      desc: 'Wealthy coastal provinces that want a federal, market-friendly China and trade with the world.',
      cities: ['Shanghai', 'Guangzhou', 'Shenzhen', 'Hong Kong', 'Hangzhou', 'Xiamen'], power: 22, support: 36, rich: true },
    { key: 'intel', name: 'State Security Council', short: 'Security Council', ideo: 'MSS-led emergency council', color: '#a855f7', icon: '🕵️',
      desc: 'The Ministry of State Security seizes several provincial capitals and rules through informers and secret police. Few cities, but it fights with spies, sabotage and coups. The more power you gave the MSS, the stronger it is.',
      cities: [['Zhengzhou', 113.62, 34.75, 1], ['Jinan', 117.0, 36.65, 2], ['Hefei', 117.23, 31.82, 2]], power: 14, support: 18, covert: true },
  ],
};
const FACTION_LEADERS = {
  usa: { left: 'Dana Reyes', right: 'Gen. Wade Brannock', region: 'Gov. Elena Park', intel: 'Director Alan Voss' },
  china: { left: 'Wei Hongbo', right: 'Gen. Lu Zhenhai', region: 'Gov. Lin Meixiu', intel: 'Minister Kong Deshan' },
};
const CW_CAPITAL = { usa: 'Washington, D.C.', china: 'Beijing' };

function cityInfo(name) {
  if (Array.isArray(name)) return { name: name[0], ll: [name[1], name[2]], w: name[3] === 1 ? 2 : 1 };
  const c = CITIES.find(x => x[0] === name); return c ? { name, ll: [c[1], c[2]], w: c[3] === 1 ? 2 : 1 } : null;
}
function cwFaction(key) { return G.civilWar.factions.find(f => f.key === key); }
function cwWeight(key) { return G.civilWar.cities.filter(c => c.owner === key).reduce((s, c) => s + c.w, 0); }
function cwTotal() { return G.civilWar.cities.reduce((s, c) => s + c.w, 0); }
function cwShare(key) { return cwWeight(key) / cwTotal(); }
function cwAlive() { return G.civilWar.factions.filter(f => cwWeight(f.key) > 0); }

function startCivilWar() {
  const defs = FACTIONS[G.side];
  const cards = defs.map(f => `<div class="card faction-card" style="--fc:${f.color}">
      <h4>${f.icon} ${esc(f.name)}</h4>
      <div class="meta">${esc(f.ideo)}</div>
      <div class="desc">${esc(f.desc)}</div>
      <div class="meta">Leader: ${esc(f.key === 'gov' ? G.leader.name : FACTION_LEADERS[G.side][f.key])} · Cities: ${f.cities.length}</div>
      <div class="btns"><button class="btn primary" data-action="cw-pick" data-key="${f.key}">Fight for this side</button></div>
    </div>`).join('');
  Sound.alarm();
  openModal('🔥 The nation has collapsed', `
    <div class="cw-intro"><p><b>${esc(P().name)} has fallen into civil war.</b> The government lost control as stability hit zero. Five factions now fight over the country's cities.</p>
    <p class="note">Choose your side. Win by holding two thirds of the country, or by being the last faction standing. Lose every city and the game is over.</p></div>
    <div class="cards">${cards}</div>`, { locked: true });
}
function pickFaction(key) {
  const defs = FACTIONS[G.side];
  const cities = [];
  for (const f of defs) for (const n of f.cities) { const c = cityInfo(n); if (c) { c.owner = f.key; cities.push(c); } }
  G.civilWar = {
    side: key, started: G.turn, order: null, log: [],
    factions: defs.map(f => ({ key: f.key, name: f.name, short: f.short, color: f.color, icon: f.icon, ideo: f.ideo,
      leader: f.key === 'gov' ? G.leader.name : FACTION_LEADERS[G.side][f.key],
      power: f.power + (f.key === key ? 6 : 0) + (f.key === 'gov' ? Math.round(landPower() * 0.15) : 0) + (f.covert ? Math.round(G.paths.intel * 0.15) : 0),
      support: f.support + (f.covert ? Math.round(G.paths.intel * 0.1) : 0), rich: !!f.rich, covert: !!f.covert })),
    cities,
  };
  const me = cwFaction(key);
  G.stability = 0;
  timeline(`Civil war! You lead the ${me.name}.`);
  log(`Civil war: you lead the ${me.name}.`);
  G.events.push({ type: 'cw', text: `CIVIL WAR ERUPTS: ${P().short.toUpperCase()} SPLITS INTO FOUR FACTIONS` });
  closeModal();
  Globe.zoomTarget = 2.2; flyTo(geoCenter(G.side), 1200);
  refresh();
  setTimeout(openWarRoom, 900);
}

function openWarRoom() {
  const cw = G.civilWar; if (!cw) return;
  const me = cwFaction(cw.side);
  const rows = cw.factions.map(f => {
    const share = Math.round(cwShare(f.key) * 100);
    return `<div class="cw-row ${f.key === cw.side ? 'me' : ''} ${share ? '' : 'out'}">
      <span class="cw-dot" style="background:${f.color}"></span>
      <span class="cw-name"><b>${f.icon} ${esc(f.short)}</b><small>${esc(f.ideo)} · ${esc(f.leader)}</small></span>
      <span class="cw-bar"><i style="width:${share}%;background:${f.color}"></i></span>
      <span class="cw-num">${share}%</span><span class="cw-num">⚔️ ${Math.round(f.power)}</span><span class="cw-num">❤️ ${Math.round(f.support)}%</span>
    </div>`;
  }).join('');
  const enemyCities = cw.cities.filter(c => c.owner !== cw.side);
  const ord = cw.order;
  const attackBtns = enemyCities.map(c => {
    const f = cwFaction(c.owner);
    const on = ord && ord.type === 'attack' && ord.city === c.name;
    return `<button class="cw-city ${on ? 'on' : ''}" data-action="cw-order" data-type="attack" data-city="${esc(c.name)}" style="--fc:${f.color}">${c.w > 1 ? '★ ' : ''}${esc(c.name)} <small>${esc(f.short)}</small></button>`;
  }).join('');
  const others = cwAlive().filter(f => f.key !== cw.side);
  const negoBtns = others.map(f => `<button class="btn ${ord && ord.type === 'talks' && ord.f === f.key ? 'primary' : ''}" data-action="cw-order" data-type="talks" data-f="${f.key}">🤝 Offer a deal to ${esc(f.short)}</button>`).join('');
  const isOn = t => ord && ord.type === t ? 'primary' : '';
  openModal('⚔️ War Room', `
    <p class="note">You lead the <b style="color:${me.color}">${esc(me.name)}</b>. Pick one order for this week, then press Next Turn. Win with two thirds of the country or by being the last faction left.</p>
    <div class="cw-table">${rows}</div>
    <h4>Your order this week: <span class="pos">${ord ? esc(ord.label) : 'none (hold the line)'}</span></h4>
    <div class="cw-orders">
      <button class="btn ${isOn('recruit')}" data-action="cw-order" data-type="recruit" ${G.money < 20 ? 'disabled' : ''}>🪖 Recruit volunteers ($20B): +8 power</button>
      <button class="btn ${isOn('propaganda')}" data-action="cw-order" data-type="propaganda" ${G.money < 10 ? 'disabled' : ''}>📣 Propaganda ($10B): +10 support</button>
      <button class="btn ${isOn('foreign')}" data-action="cw-order" data-type="foreign">🌍 Ask foreign powers for help</button>
      ${me.covert ? others.map(f => `<button class="btn ${ord && ord.type === 'sabotage' && ord.f === f.key ? 'primary' : ''}" data-action="cw-order" data-type="sabotage" data-f="${f.key}" ${G.money < 10 ? 'disabled' : ''}>💣 Sabotage ${esc(f.short)} ($10B)</button>`).join('') : ''}
      ${negoBtns}
    </div>
    <h4>${me.covert ? 'Or stage a coup in a city ($15B, no battle)' : 'Or attack a city'} <small class="note">(★ = major city, harder to take)</small></h4>
    <div class="cw-cities">${attackBtns || '<p class="note">No enemy cities left.</p>'}</div>
    ${cw.log.length ? `<h4>Recent battles</h4><ul class="cw-log">${cw.log.slice(0, 6).map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}`);
}
function setOrder(b) {
  const cw = G.civilWar, t = b.dataset.type;
  const labels = { recruit: 'Recruit volunteers', propaganda: 'Propaganda campaign', foreign: 'Seek foreign help' };
  const me = cwFaction(cw.side);
  if (t === 'attack' && me.covert) { cw.order = { type: 'coup', city: b.dataset.city, label: `Stage a coup in ${b.dataset.city} ($15B)` }; toast(`Order set: ${cw.order.label}. Press Next Turn.`); openWarRoom(); return; }
  if (t === 'sabotage') { cw.order = { type: t, f: b.dataset.f, label: `Sabotage the ${cwFaction(b.dataset.f).short}` }; toast(`Order set: ${cw.order.label}. Press Next Turn.`); openWarRoom(); return; }
  if (t === 'attack') cw.order = { type: t, city: b.dataset.city, label: `Attack ${b.dataset.city}` };
  else if (t === 'talks') cw.order = { type: t, f: b.dataset.f, label: `Offer a deal to ${cwFaction(b.dataset.f).short}` };
  else cw.order = { type: t, label: labels[t] };
  toast(`Order set: ${cw.order.label}. Press Next Turn.`);
  openWarRoom();
}
function battle(att, city) {
  const def = cwFaction(city.owner);
  const a = att.power * (0.6 + Math.random() * 0.8) * (0.8 + att.support / 200) * (att.key === G.civilWar.side ? 1.15 : 1);
  const d = def.power * (0.45 + Math.random() * 0.6) * (city.w > 1 ? 1.35 : 1) * (0.8 + def.support / 200);
  const win = a > d;
  att.power = Math.max(4, att.power - (win ? randi(2, 4) : randi(4, 7)));
  def.power = Math.max(4, def.power - (win ? randi(4, 7) : randi(1, 3)));
  if (win) city.owner = att.key;
  return win;
}
function cwNote(text, head) {
  G.civilWar.log.unshift(text);
  G.civilWar.log = G.civilWar.log.slice(0, 20);
  G.events.push({ type: 'cw', text: head || text });
}
function civilWarTurn() {
  const cw = G.civilWar; if (!cw) return;
  const me = cwFaction(cw.side);
  const ord = cw.order; cw.order = null;
  // Your order
  if (ord) {
    if (ord.type === 'recruit' && G.money >= 20) { G.money -= 20; me.power += 8; cwNote(`Thousands join the ${me.short}.`); }
    if (ord.type === 'propaganda' && G.money >= 10) { G.money -= 10; me.support = Math.min(90, me.support + 10); cwNote(`${me.short} broadcasts win hearts in contested regions.`); }
    if (ord.type === 'foreign') {
      const friend = Object.values(G.countries).filter(c => c.ally || c.relation > 40);
      if (chance(friend.length ? 0.7 : 0.35)) {
        const who = friend.length ? pick(friend).name : R().name;
        me.power += 7; G.money += 15;
        if (!friend.length) addTension(-5);
        cwNote(`${who} sends weapons and money to the ${me.short}.`, `${who} backs the ${me.short} in ${P().short}'s civil war`);
      } else cwNote(`Foreign capitals refuse to pick a side.`);
    }
    if (ord.type === 'talks') {
      const f = cwFaction(ord.f);
      const ok = f && cwWeight(f.key) > 0 && chance(clamp(0.15 + (me.power - f.power) / 60 + (cwWeight(cw.side) - cwWeight(f.key)) / 25, 0.05, 0.75));
      if (ok) {
        cw.cities.filter(c => c.owner === f.key).forEach(c => (c.owner = cw.side));
        me.power += f.power * 0.5; f.power = 0;
        cwNote(`The ${f.name} agrees to join you!`, `${f.short} lays down arms and joins the ${me.short}`);
      } else if (f) { me.support = Math.max(5, me.support - 3); cwNote(`The ${f.short} rejects your offer.`); }
    }
    if (ord.type === 'sabotage' && G.money >= 10) {
      const f = cwFaction(ord.f); G.money -= 10;
      if (chance(0.75)) { f.power = Math.max(4, f.power - randi(8, 13)); f.support = Math.max(5, f.support - 5); cwNote(`Your agents blow up ${f.short} weapons depots.`, `Mystery explosions rock ${f.short} arsenals`); }
      else { me.support = Math.max(5, me.support - 6); cwNote(`Your saboteurs are caught by the ${f.short}.`); }
    }
    if (ord.type === 'coup' && G.money >= 15) {
      const city = cw.cities.find(c => c.name === ord.city); G.money -= 15;
      if (city && city.owner !== cw.side) {
        const from = cwFaction(city.owner);
        if (chance(clamp(0.35 + me.support / 150 + G.paths.intel / 400 - (city.w > 1 ? 0.15 : 0), 0.15, 0.8))) { city.owner = cw.side; cwNote(`A coup hands ${city.name} to your agents without a shot fired.`, `Coup in ${city.name}: ${me.short} takes control`); }
        else { me.power = Math.max(4, me.power - 3); cwNote(`The coup in ${city.name} fails; your agents are rounded up by the ${from.short}.`); }
      }
    }
    if (ord.type === 'attack') {
      const city = cw.cities.find(c => c.name === ord.city);
      if (city && city.owner !== cw.side) {
        const from = cwFaction(city.owner);
        const win = battle(me, city);
        cwNote(win ? `Your forces capture ${city.name} from the ${from.short}!` : `Your attack on ${city.name} is thrown back by the ${from.short}.`,
          win ? `${me.short} forces seize ${city.name}` : `${me.short} offensive on ${city.name} fails`);
      }
    }
  }
  // AI factions act
  for (const f of cwAlive()) {
    if (f.key === cw.side) continue;
    if (chance(0.35)) { f.power += randi(3, 6); continue; }
    const targets = cw.cities.filter(c => c.owner !== f.key);
    if (f.covert && targets.length && chance(0.45)) {
      const city = pick(targets.filter(c => c.w === 1).concat(targets).slice(0, 10));
      if (chance(0.4)) { const was = cwFaction(city.owner); city.owner = f.key; cwNote(`A ${f.short} coup seizes ${city.name} from the ${was.key === cw.side ? 'you' : was.short}.`, `Coup in ${city.name}: ${f.short} takes over`); }
      continue;
    }
    if (!targets.length) continue;
    // factions tend to gang up on whoever is winning
    const top = cw.factions.filter(x => x.key !== f.key && cwWeight(x.key) > 0).sort((a, b) => cwWeight(b.key) - cwWeight(a.key))[0];
    const vsTop = top ? targets.filter(c => c.owner === top.key) : [];
    const city = chance(0.5) && vsTop.length ? pick(vsTop) : pick(targets);
    const def = cwFaction(city.owner);
    const win = battle(f, city);
    if (win) cwNote(`The ${f.short} captures ${city.name} from the ${def.key === cw.side ? 'you' : def.short}.`, `${f.short} takes ${city.name}`);
    else if (def.key === cw.side) cwNote(`You hold ${city.name} against the ${f.short}.`);
  }
  // Everyone regroups
  for (const f of cw.factions) {
    const w = cwWeight(f.key);
    if (!w) continue;
    f.power = Math.min(25 + w * 2.5, f.power + 1.5 + w * 0.2 + (f.rich ? 1 : 0) + (f.key === cw.side ? 1.5 : 0));
    f.support = clamp(f.support + rand(-2, 2), 5, 90);
  }
  // Small, beaten factions may defect to the strongest side
  const ranked = cwAlive().sort((a, b) => cwWeight(b.key) - cwWeight(a.key));
  for (const f of ranked.slice(1)) {
    if (f.key === cw.side || cwShare(f.key) >= 0.2 || !chance(0.12)) continue;
    const to = ranked[0];
    cw.cities.filter(c => c.owner === f.key).forEach(c => (c.owner = to.key));
    to.power += f.power * 0.4; f.power = 0;
    cwNote(`The ${f.short} gives up and joins the ${to.key === cw.side ? 'your side' : to.short}.`, `${f.short} surrenders to ${to.short}`);
  }
  // Fallen factions
  for (const f of cw.factions) if (f.power > 0 && cwWeight(f.key) === 0) { f.power = 0; cwNote(`The ${f.name} has been destroyed.`, `${f.short} collapses as last stronghold falls`); }
  // Outcome
  if (cwWeight(cw.side) === 0) { G.cwLost = true; return; }
  const winner = cw.factions.find(f => f.key !== cw.side && cwShare(f.key) >= 0.67);
  if (winner) { G.cwLost = true; G.cwWinner = winner.name; return; }
  if (cwShare(cw.side) >= 0.67 || cwAlive().length === 1) { endCivilWar(); return; }
  // Exhaustion: after 16 weeks a ceasefire hands power to whoever holds the most
  if (G.turn - cw.started >= 16) {
    const lead = cwAlive().sort((a, b) => cwWeight(b.key) - cwWeight(a.key))[0];
    if (lead.key === cw.side) { cwNote('Exhausted factions sign a ceasefire. You hold the most territory.'); endCivilWar(); }
    else { G.cwLost = true; G.cwWinner = lead.name; }
    return;
  }
  if (G.turn - cw.started === 12) cwNote('War-weary citizens demand peace. A ceasefire is expected within weeks: whoever holds the most land will rule.', 'Talk of ceasefire grows as civil war drags on');
}
function endCivilWar() {
  const cw = G.civilWar, me = cwFaction(cw.side);
  const L = G.leader;
  G.leader = { name: me.leader, title: L.title, path: null, seed: me.leader + 'cw' };
  G.regime = cw.side; G.regimeName = me.name;
  G.civilWar = null;
  G.stability = 42;
  G.stabHist.push(42);
  for (const k of Object.keys(G.units)) G.units[k] = Math.max(1, Math.round(G.units[k] * 0.7));
  G.integrity = Math.max(1, G.integrity - 8);
  timeline(`The ${me.name} wins the civil war. ${me.leader} takes power.`);
  log(`Victory! The ${me.name} controls the country.`);
  G.events.push({ type: 'cw', text: `${me.short.toUpperCase()} WINS THE CIVIL WAR; ${me.leader.toUpperCase()} TAKES POWER` });
  G.cwWon = me.name;
}

// ---------- Report items ----------
function politicsReport(e, news, post) {
  const p = P();
  if (e.type === 'domestic') {
    news.push(e.text);
    if (chance(0.5)) post(e.d > 0 ? `${e.text}. Finally some good news 🙏` : `${e.text}. ${pick(['great. just great.', 'how is this real', 'and they wonder why nobody trusts them', 'feeling this one in my wallet 😩'])}`);
  }
  if (e.type === 'cw') {
    news.push(e.text);
    if (chance(0.6)) post(pick([`Never thought I'd see a civil war in ${p.short}. Stay safe everyone. #CivilWar`, `They're fighting over my city right now. Power's out. Posting from my phone. #CivilWar`, `Which side are you on? Honestly I just want it to end. #${p.short}CivilWar`]), chance(0.4) ? 'tanks' : null, true);
  }
}

// ---------- Hooks into the main game ----------
// Called from endTurn (before the report is built)
function politicsTurn(net) {
  ensurePolitics();
  if (G.civilWar) { civilWarTurn(); G.stabHist.push(0); return; }
  domesticNews();
  weeklyStability(net);
  if (G.stability < 15 && G.stability > 0) log('⚠️ The country is on the brink of collapse!');
  if (G.stability <= 0 || G.hitZero) {
    G.hitZero = false; G.stability = 0;
    G.civilWarPending = true;
    G.queue = [];
    G.events.push({ type: 'cw', text: `${p_short()} DESCENDS INTO CHAOS AS GOVERNMENT COLLAPSES` });
  }
}
function p_short() { return P().short.toUpperCase(); }
function civilWarIncomeFactor() { return G && G.civilWar ? 0.35 + cwShare(G.civilWar.side) * 0.5 : 1; }
function holdsCapital() { return !G.civilWar || G.civilWar.cities.some(c => c.name === CW_CAPITAL[G.side] && c.owner === G.civilWar.side); }

// Civil war cities drawn on the globe
function civilWarMarkers() {
  if (!G || !G.civilWar) return '';
  let out = '';
  for (const c of G.civilWar.cities) {
    if (!visible(c.ll)) continue;
    const q = Globe.proj(c.ll), f = cwFaction(c.owner);
    const r = c.w > 1 ? 7 : 5;
    out += `<g class="cw-mark" transform="translate(${q[0].toFixed(1)},${q[1].toFixed(1)})"><circle r="${r}" fill="${f.color}"/>${c.w > 1 ? `<circle r="${r + 3}" class="cw-ring" stroke="${f.color}"/>` : ''}${Globe.zoom >= 1.6 ? `<text x="${r + 3}" y="4">${esc(c.name)}</text>` : ''}</g>`;
  }
  return out;
}

Object.assign(actions, {
  leader: () => openLeader(),
  'decision-continue': () => { closeModal(); setTimeout(showNextDecisionV2, 380); },
  'cw-pick': b => pickFaction(b.dataset.key),
  'war-room': () => openWarRoom(),
  'cw-order': b => setOrder(b),
});
// Replace the older decision functions with the smoother versions
rollDecision = rollDecisionV2;
showNextDecision = showNextDecisionV2;
decide = decideV2;

// Faction color key on the map during a civil war
const _updateHUD = updateHUD;
updateHUD = function () {
  _updateHUD();
  if (!G || !G.civilWar) return;
  const rows = G.civilWar.factions.filter(f => cwWeight(f.key) > 0)
    .map(f => `<li><i style="background:${f.color}"></i>${esc(f.short)} <b>${Math.round(cwShare(f.key) * 100)}%</b></li>`).join('');
  $('#site-legend').innerHTML = `<h4>Civil war</h4><ul>${rows}</ul>` + $('#site-legend').innerHTML;
};

// ---------- When the CIA / MSS takes over, you pick the new leader ----------
const LEADER_TYPES = [
  { perk: 'spy', usa: 'Director', china: 'Minister', label: 'The Spymaster', fx: '+1 intelligence operation every week. Rarely caught.', bio: { usa: 'Thirty years at the CIA, most of them in places that officially do not exist.', china: 'Ran the MSS foreign bureau for a decade. Nobody knows what they really think.' } },
  { perk: 'tech', usa: '', china: '', label: 'The Technocrat', fx: '+20% income.', bio: { usa: 'A former tech executive the agency trusts to keep the economy humming.', china: 'An economist who built three special economic zones.' } },
  { perk: 'hawk', usa: 'General', china: 'General', label: 'The Hawk', fx: '+20% military strength, but tension rises every week.', bio: { usa: 'A hard-line general who has worked with the CIA on covert wars.', china: 'A PLA general close to State Security, famous for tough speeches.' } },
  { perk: 'unifier', usa: 'Senator', china: 'Secretary', label: 'The Unifier', fx: 'Stability +12 now and +1 every week.', bio: { usa: 'A respected senator from the other party. The agency hopes this choice can calm the country.', china: 'A popular provincial Party secretary with a reputation for honesty.' } },
];
function leaderPickDecision() {
  const N = pathNames(), title = G.leader.title;
  const cands = LEADER_TYPES.map(t => {
    const nm = fakeLeaderName();
    return { ...t, name: (t[G.side] ? t[G.side] + ' ' : '') + nm, seed: nm + t.perk };
  });
  const cards = cands.map(c => `<div class="cand"><span class="portrait">${avatarSVG(c.seed, { noBeard: true, shirt: '#1f2937', bg: '#ddd6fe' })}</span>
    <b>${esc(c.name)}</b><small>${esc(c.label)}</small><em>${esc(c.bio[G.side])}</em></div>`).join('');
  return {
    title: `Choose the new ${title}`, icon: '🕵️', where: `${N.intel} headquarters`, domestic: true,
    text: `The ${N.intel} has quietly removed the ${title}. The director slides four files across the desk: "Pick one. We'll handle the rest."<div class="cands">${cards}</div>`,
    options: cands.map(c => ({ label: `Install ${c.name}`, note: `${c.label}: ${c.fx}`, fn: () => installLeader(c) })),
  };
}
function installLeader(c) {
  const old = G.leader.name;
  G.leader = { name: c.name, title: G.leader.title, path: 'intel', seed: c.seed, perk: c.perk };
  if (c.perk === 'unifier') addStab(12, 'A unifying new leader');
  worldRel(-5); addTension(5);
  timeline(`${old} removed by the ${pathNames().intel}. ${c.name} becomes ${G.leader.title}.`);
  G.events.push({ type: 'new_leader', path: 'intel', old, name: c.name });
  syncDefcon();
}
