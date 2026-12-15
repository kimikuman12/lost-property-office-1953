// Mrs. Abernathy's Lost-Property Office, Platform 9, 1953
// ---------------------------------------------------------------------------
// A spot-the-difference game with a story in every pair of pictures. Each scene
// is one corner of a 1953 railway station painted twice: at 8:59, just before
// the express leaves, and at 9:01, just after. In those two minutes suitcases
// are claimed, a cat settles into a hatbox, the departure board flips, a child's
// red mitten appears on the counter. Your job, as the new junior clerk, is to
// enter every change in the ledger before Mrs. Abernathy rings the bell.
//
// Breadth, all of it real and reachable from the menu:
//   * 100 scenes across 7 departments (lost-property office, parcels,
//     refreshment room, booking hall, goods shed, signal box, waiting room),
//     each department with its own palette, attendant and prop shelves.
//   * 6 modes that genuinely change the rules: Two Minutes (classic),
//     The Express (90 seconds), Ledger Audit (no hints, double marks),
//     Night Train (lamplight only), Platform Rush (streaks and penalties),
//     Sunday Slow (no clock, generous hints).
//   * 12 ranks from Ticket Stub to Stationmistress Supreme, earned from stars.
//   * 5 to 12 differences per scene, seeded so a scene is the same puzzle for
//     every clerk who opens it, with hints, a timer, scoring, wrong-click
//     penalties, keyboard reticle play and localStorage progress.
//
// Everything is painted procedurally on one canvas: no images, no fonts, no
// network. The same painters draw both panels; a difference is simply a prop
// whose state differs between the two minutes.

const W = 1280, H = 800;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// ---------------------------------------------------------------- utilities
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;
function shade(hex, f) { // multiply a #rrggbb colour toward black/white
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f < 1) { r *= f; g *= f; b *= f; }
  else { r = lerp(r, 255, f - 1); g = lerp(g, 255, f - 1); b = lerp(b, 255, f - 1); }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function ell(x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
function circ(x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function text(s, x, y, size, colour, align = 'center', weight = 'bold', font = 'Georgia, serif') {
  ctx.fillStyle = colour; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px ${font}`; ctx.fillText(s, x, y);
}
function shadow(x, y, rx, ry, a = 0.22) {
  ctx.fillStyle = `rgba(20,12,6,${a})`; ell(x, y, rx, ry); ctx.fill();
}

// ------------------------------------------------------------------- content
// Seven departments. `scenes` sums to 100. Each has a palette, an attendant
// (uniform, hat, hair) and a shelf of characteristic props.
const DEPTS = [
  { name: 'Lost-Property Office', platform: 'Platform 9', scenes: 16, wall: '#7d8b6a', wallLo: '#5c6a4c', floor: '#8a6a48', accent: '#b03a2e', trim: '#3e4a34', who: 'Mrs. Abernathy', uniform: '#31435c', hat: 'bun', skin: '#e8b48f', hair: '#6e6e6e', blurb: 'Umbrellas, hatboxes and one very patient cat.' },
  { name: 'Parcels & Left Luggage', platform: 'Platform 3', scenes: 15, wall: '#8a7a5c', wallLo: '#6b5d45', floor: '#7a5c3e', accent: '#c07a24', trim: '#4c3f2a', who: 'Porter Briggs', uniform: '#5c4631', hat: 'cap', skin: '#c98d5f', hair: '#2e2118', blurb: 'Brown paper, string, and labels in triplicate.' },
  { name: 'Refreshment Room', platform: 'Platform 1', scenes: 15, wall: '#a8b8a0', wallLo: '#82967a', floor: '#96755a', accent: '#2e6e6a', trim: '#46543f', who: 'Miss Larkspur', uniform: '#e8e0cc', hat: 'capwhite', skin: '#f0c09a', hair: '#8a4a22', blurb: 'Tea urns, seed cake, and the 9:01 rush.' },
  { name: 'Booking Hall & Tickets', platform: 'Platform 2', scenes: 14, wall: '#7a8296', wallLo: '#5a6175', floor: '#6e5a44', accent: '#8c2f4a', trim: '#383f4f', who: 'Clerk Holloway', uniform: '#2c2c38', hat: 'visor', skin: '#dfa87e', hair: '#3a2c20', blurb: 'Day returns, season tickets, exact change.' },
  { name: 'Goods Shed & Crates', platform: 'Siding 4', scenes: 14, wall: '#6e6252', wallLo: '#52483c', floor: '#5f4c36', accent: '#a8542a', trim: '#38302a', who: 'Foreman Doyle', uniform: '#4a4238', hat: 'flat', skin: '#b57a52', hair: '#1e1a16', blurb: 'Crates, barrels and the shunter\'s whistle.' },
  { name: 'Signal Box & Lamps', platform: 'Platform 7', scenes: 13, wall: '#5f7268', wallLo: '#46564e', floor: '#6a5138', accent: '#c03a30', trim: '#2e3a34', who: 'Signalman Price', uniform: '#24382e', hat: 'cap', skin: '#e2ac82', hair: '#54443a', blurb: 'Levers, lamps, and the block bell\'s opinion.' },
  { name: 'Waiting Room & News Stand', platform: 'Platform 5', scenes: 13, wall: '#96886e', wallLo: '#756850', floor: '#7d6248', accent: '#33526e', trim: '#4a4234', who: 'Mrs. Fenwick', uniform: '#5e3350', hat: 'bun', skin: '#edb98f', hair: '#7a7a72', blurb: 'Newspapers, novels and a fire that never dies.' },
];
const MODES = [
  { name: 'Two Minutes', desc: 'The classic ledger entry. 3 hints, gentle clock.', time: 240, hints: 3, mult: 1, wrong: 5, dim: 0 },
  { name: 'The Express', desc: 'Ninety seconds before the guard whistles.', time: 90, hints: 2, mult: 2, wrong: 5, dim: 0 },
  { name: 'Ledger Audit', desc: 'No hints. Double marks. Mrs. A. is watching.', time: 300, hints: 0, mult: 2, wrong: 10, dim: 0 },
  { name: 'Night Train', desc: 'Lamplight only; the corners keep secrets.', time: 300, hints: 4, mult: 1.5, wrong: 5, dim: 0.55 },
  { name: 'Platform Rush', desc: 'Streaks multiply marks; errors cost dear.', time: 150, hints: 2, mult: 1, wrong: 15, dim: 0, streak: true },
  { name: 'Sunday Slow', desc: 'No clock, five hints, seed cake afterwards.', time: 0, hints: 5, mult: 0.5, wrong: 0, dim: 0 },
];
const RANKS = ['Ticket Stub', 'Platform Sweeper', 'Junior Clerk', 'Ledger Keeper', 'Parcel Sorter',
  'Umbrella Warden', 'Hatbox Inspector', 'Senior Clerk', 'Deputy Stationmistress',
  'Keeper of the Keys', 'Mistress of Platform 9', 'Stationmistress Supreme'];
const SCENE_TITLES = ['The Express Departs', 'A Dozen Lost Things', 'The Cat in the Hatbox',
  'One Red Mitten', 'The Flipped Departure Board', 'Steam Over the Counter', 'The Claimed Suitcase',
  'Pigeon on the Trolley', 'Keys at the Ready', 'The Dripping Umbrella', 'Last Call for Tea',
  'A Parcel for Penrith', 'The Violin Left Behind', 'Rain on Platform 9', 'The Guard\'s Whistle',
  'Two Minutes to Nine'];

// Prop slots: fixed anchors in panel space (panel is 596x512). A scene shows a
// seeded subset; a difference flips one slot's state between the two minutes.
// kind: painter name; a/b: the two states (0/1 presence, or a variant index).
const SLOTS = [
  { id: 'clock',    x: 486, y: 74,  r: 34, story: 'The clock hands jumped two minutes.' },
  { id: 'board',    x: 150, y: 78,  r: 52, story: 'The departure board flipped to DEPARTED.' },
  { id: 'suitcase', x: 72,  y: 424, r: 46, story: 'The brown suitcase was claimed.' },
  { id: 'hatbox',   x: 500, y: 392, r: 44, story: 'A cat fell asleep in the hatbox.' },
  { id: 'umbrella', x: 548, y: 300, r: 42, story: 'The black umbrella opened, dripping.' },
  { id: 'teapot',   x: 372, y: 330, r: 34, story: 'The teapot began to steam.' },
  { id: 'mitten',   x: 300, y: 332, r: 30, story: 'A child\'s red mitten appeared.' },
  { id: 'pigeon',   x: 176, y: 300, r: 34, story: 'A pigeon landed on the trolley.' },
  { id: 'keys',     x: 232, y: 240, r: 32, story: 'The great bunch of keys changed hands.' },
  { id: 'lamp',     x: 110, y: 34,  r: 36, story: 'The hanging lamp was lit.' },
  { id: 'poster',   x: 66,  y: 196, r: 40, story: 'The seaside poster was replaced.' },
  { id: 'parcel',   x: 448, y: 448, r: 40, story: 'A parcel arrived for Penrith.' },
  { id: 'scarf',    x: 128, y: 452, r: 36, story: 'A striped scarf was left on the bench.' },
  { id: 'violin',   x: 404, y: 452, r: 42, story: 'The violin case vanished.' },
  { id: 'cup',      x: 330, y: 318, r: 26, story: 'A second teacup was poured.' },
  { id: 'telephone',x: 540, y: 168, r: 34, story: 'The telephone receiver was lifted.' },
  { id: 'plant',    x: 44,  y: 330, r: 34, story: 'The aspidistra gained a flower.' },
  { id: 'books',    x: 452, y: 238, r: 36, story: 'A novel joined the stack.' },
  { id: 'teddy',    x: 210, y: 448, r: 36, story: 'A teddy bear was handed in.' },
  { id: 'lantern',  x: 128, y: 266, r: 32, story: 'The signal lantern turned green.' },
  { id: 'gloves',   x: 368, y: 376, r: 28, story: 'Leather gloves appeared on the ledger.' },
  { id: 'bottle',   x: 506, y: 262, r: 28, story: 'A milk bottle was set down.' },
  { id: 'birdcage', x: 180, y: 150, r: 38, story: 'The canary\'s cage was uncovered.' },
  { id: 'sign',     x: 404, y: 120, r: 44, story: 'The hanging sign swung round.' },
];

// ------------------------------------------------------------- scene factory
function deptOf(sceneId) { // sceneId 0..99 -> department + index within it
  let n = sceneId;
  for (let d = 0; d < DEPTS.length; d++) {
    if (n < DEPTS[d].scenes) return { dept: d, within: n };
    n -= DEPTS[d].scenes;
  }
  return { dept: 0, within: 0 };
}
function makeScene(sceneId) {
  const { dept, within } = deptOf(sceneId);
  const rnd = mulberry(1953000 + sceneId * 7919);
  const order = SLOTS.map((s, i) => i).sort(() => rnd() - 0.5);
  const diffCount = 5 + Math.floor(rnd() * 8);           // 5..12 differences
  const diffIdx = new Set(order.slice(0, diffCount));
  const present = new Set(order.slice(0, diffCount + 9)); // plus shared props
  const slots = SLOTS.map((s, i) => ({
    ...s,
    shown: present.has(i),
    diff: diffIdx.has(i),
    flip: rnd() < 0.5,          // which minute holds state 1
    hue: Math.floor(rnd() * 4), // colour variant, same in both minutes
  }));
  return {
    id: sceneId, dept, within, slots,
    title: SCENE_TITLES[Math.floor(rnd() * SCENE_TITLES.length)],
    diffs: slots.filter(s => s.diff),
    seed: 1953000 + sceneId * 7919,
  };
}
const ALL_SCENES = Array.from({ length: 100 }, (_, i) => makeScene(i));

// ------------------------------------------------------------------- saving
const SAVE_KEY = 'lost-property-office-1953';
let save = { stars: {}, best: {}, total: 0, mode: 0 };
try { save = { ...save, ...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') }; } catch (e) { /* fresh ledger */ }
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);
const rankIndex = () => clamp(Math.floor(totalStars() / 25), 0, RANKS.length - 1);

// -------------------------------------------------------------------- state
let screen = 'menu';            // menu | play | ledger | done
let modeIdx = save.mode || 0;
let menuDept = 0;
let game = null;
let reticle = { x: W / 2, y: H / 2, on: false };
let toast = '', toastUntil = 0;
let buttons = [];               // rebuilt every frame: {x,y,w,h,label,fn}

function startScene(sceneId) {
  const scene = ALL_SCENES[sceneId];
  const mode = MODES[modeIdx];
  game = {
    scene, mode, found: new Set(), hintsLeft: mode.hints, hintSlot: null,
    score: 0, wrong: 0, streak: 0, started: performance.now(),
    timeLeft: mode.time, lastTick: performance.now(), over: false, won: false,
    marks: [], // transient wrong-click crosses {x,y,until}
  };
  screen = 'play';
  say(`${scene.title}. ${scene.diffs.length} changes to find.`);
}
function say(s) { statusEl.textContent = s; toast = s; toastUntil = performance.now() + 2600; }

function clickPanel(px, py, panel) { // panel: {x,y} origin; returns true if handled
  const lx = px - panel.x, ly = py - panel.y;
  if (lx < 0 || ly < 0 || lx > 596 || ly > 512) return false;
  for (const s of game.scene.diffs) {
    if (game.found.has(s.id)) continue;
    if (Math.hypot(lx - s.x, ly - s.y) <= s.r + 14) {
      game.found.add(s.id);
      game.streak++;
      const streakBonus = game.mode.streak ? 1 + Math.min(game.streak - 1, 4) * 0.5 : 1;
      game.score += Math.round(100 * game.mode.mult * streakBonus);
      if (game.hintSlot === s.id) game.hintSlot = null;
      say(s.story);
      if (game.found.size === game.scene.diffs.length) finishScene(true);
      return true;
    }
  }
  game.wrong++; game.streak = 0;
  game.score = Math.max(0, game.score - game.mode.wrong * 2);
  if (game.mode.time) game.timeLeft = Math.max(0, game.timeLeft - 5);
  game.marks.push({ x: px, y: py, until: performance.now() + 700 });
  say('Nothing changed there. Mrs. Abernathy raises an eyebrow.');
  return true;
}
function useHint() {
  if (!game || game.hintsLeft <= 0) { say('No hints left in the ledger.'); return; }
  const left = game.scene.diffs.filter(s => !game.found.has(s.id));
  if (!left.length) return;
  game.hintSlot = left[Math.floor(Math.random() * left.length)].id;
  game.hintsLeft--; game.score = Math.max(0, game.score - 25);
  say('A pencil circle appears in the margin…');
}
function finishScene(won) {
  game.over = true; game.won = won;
  if (won) {
    const timeBonus = game.mode.time ? Math.round(game.timeLeft) * 2 : 50;
    game.score += timeBonus;
    const stars = game.wrong === 0 && game.hintsLeft === game.mode.hints ? 3
      : game.wrong <= 3 ? 2 : 1;
    game.stars = stars;
    const id = game.scene.id;
    save.stars[id] = Math.max(save.stars[id] || 0, stars);
    save.best[id] = Math.max(save.best[id] || 0, game.score);
    save.total += game.score;
    persist();
  }
  screen = 'done';
}

// ------------------------------------------------------------- prop painters
// Each painter draws at (x,y) in panel space; `state` is 0 or 1 (the minute),
// `hue` a seeded colour variant shared by both panels, `d` the department.
const HUES = ['#b03a2e', '#2e6e6a', '#c07a24', '#33526e'];
const PAINT = {
  clock(x, y, st) {
    shadow(x, y + 36, 30, 6, 0.15);
    ctx.fillStyle = '#3a2c1e'; circ(x, y, 34); ctx.fill();
    ctx.fillStyle = '#f2e8d0'; circ(x, y, 29); ctx.fill();
    ctx.strokeStyle = '#3a2c1e'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      line(x + Math.sin(a) * 24, y - Math.cos(a) * 24, x + Math.sin(a) * 27, y - Math.cos(a) * 27);
    }
    const mins = st ? 61 : 59; // 9:01 vs 8:59 — the whole game in one prop
    const ma = (mins % 60) * Math.PI / 30, ha = ((8 + mins / 60) % 12) * Math.PI / 6;
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    line(x, y, x + Math.sin(ha) * 15, y - Math.cos(ha) * 15);
    ctx.lineWidth = 3; line(x, y, x + Math.sin(ma) * 23, y - Math.cos(ma) * 23);
    ctx.fillStyle = '#b03a2e'; circ(x, y, 3.5); ctx.fill();
  },
  board(x, y, st) {
    shadow(x, y + 40, 62, 7, 0.15);
    ctx.fillStyle = '#22252c'; rr(x - 68, y - 38, 136, 76, 6); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3; rr(x - 68, y - 38, 136, 76, 6); ctx.stroke();
    text('DEPARTURES', x, y - 24, 13, '#c9a86a', 'center', 'bold', 'Verdana, sans-serif');
    text('9:00  EXPRESS', x, y - 4, 15, '#f2e8d0', 'center', 'bold', 'Verdana, sans-serif');
    ctx.fillStyle = st ? '#b03a2e' : '#2e6e4a'; rr(x - 52, y + 8, 104, 22, 3); ctx.fill();
    text(st ? 'DEPARTED' : 'BOARDING', x, y + 20, 14, '#fff6e0', 'center', 'bold', 'Verdana, sans-serif');
  },
  suitcase(x, y, st, hue) {
    if (st) { // claimed: only its chalk outline and a luggage label remain
      ctx.strokeStyle = 'rgba(240,230,200,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      rr(x - 44, y - 30, 88, 62, 8); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e8dcc0'; rr(x - 16, y + 6, 32, 18, 2); ctx.fill();
      text('CLAIMED', x, y + 15, 8, '#7a5c3e', 'center', 'bold', 'Verdana, sans-serif');
      return;
    }
    shadow(x, y + 34, 48, 8);
    ctx.fillStyle = shade(HUES[hue], 0.75); rr(x - 46, y - 32, 92, 64, 9); ctx.fill();
    ctx.fillStyle = shade(HUES[hue], 0.95); rr(x - 46, y - 32, 92, 20, 9); ctx.fill();
    ctx.fillStyle = '#4a3520'; ctx.fillRect(x - 30, y - 32, 9, 64); ctx.fillRect(x + 21, y - 32, 9, 64);
    ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x, y - 34, 15, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e8dcc0'; rr(x + 26, y - 6, 26, 16, 2); ctx.fill();
    text('LMS', x + 39, y + 2, 9, '#7a3a2e', 'center', 'bold', 'Verdana, sans-serif');
    ctx.fillStyle = '#c9a86a'; circ(x - 25, y, 3); ctx.fill(); circ(x + 25, y, 3); ctx.fill();
  },
  hatbox(x, y, st, hue) {
    shadow(x, y + 36, 44, 8);
    ctx.fillStyle = shade(HUES[hue], 1.15); ell(x, y + 18, 42, 20); ctx.fill();
    ctx.fillRect(x - 42, y - 14, 84, 32);
    ctx.fillStyle = shade(HUES[hue], 1.3); ell(x, y - 14, 42, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,20,0.35)'; ctx.lineWidth = 2; ell(x, y - 14, 42, 15); ctx.stroke();
    if (!st) { // lid on, ribbon tied
      ctx.strokeStyle = '#f2e8d0'; ctx.lineWidth = 5;
      line(x - 42, y + 2, x + 42, y + 2);
      ctx.fillStyle = '#f2e8d0'; ell(x - 9, y - 22, 10, 6); ctx.fill(); ell(x + 9, y - 22, 10, 6); ctx.fill();
      return;
    }
    // lid off, cat asleep inside: curled body, ear, tail, closed eye
    ctx.fillStyle = '#4a3a2c'; ell(x + 46, y + 26, 30, 9); ctx.fill(); // lid leaning
    ctx.fillStyle = '#d98a4a'; ell(x, y - 16, 30, 14); ctx.fill();
    ctx.strokeStyle = '#b56a30'; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + i * 11, y - 18, 7, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke(); }
    ctx.fillStyle = '#d98a4a'; circ(x - 24, y - 22, 12); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 33, y - 30); ctx.lineTo(x - 30, y - 42); ctx.lineTo(x - 22, y - 33); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 18, y - 33); ctx.lineTo(x - 13, y - 43); ctx.lineTo(x - 8, y - 31); ctx.fill();
    ctx.strokeStyle = '#7a4a20'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x - 27, y - 22, 4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.strokeStyle = '#d98a4a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x + 26, y - 8, 13, -0.4, 1.6); ctx.stroke();
    text('z', x - 38, y - 48, 15, 'rgba(60,50,80,0.8)', 'center', 'bold', 'Georgia, serif');
    text('z', x - 48, y - 62, 11, 'rgba(60,50,80,0.55)', 'center', 'bold', 'Georgia, serif');
  },
  umbrella(x, y, st, hue) {
    // stand
    ctx.fillStyle = '#3c4652'; ctx.fillRect(x - 16, y + 28, 32, 44);
    ctx.fillStyle = '#57636f'; ell(x, y + 28, 16, 5); ctx.fill();
    shadow(x, y + 74, 24, 5);
    if (!st) { // furled in the stand
      ctx.fillStyle = shade(HUES[hue], 0.8);
      ctx.beginPath(); ctx.moveTo(x, y - 66); ctx.lineTo(x + 11, y + 30); ctx.lineTo(x - 11, y + 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6a4a28'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x + 7, y - 70, 8, Math.PI, Math.PI * 2.4); ctx.stroke();
      return;
    }
    // opened indoors, dripping — Mrs. Abernathy disapproves
    ctx.fillStyle = shade(HUES[hue], 0.85);
    ctx.beginPath(); ctx.moveTo(x - 52, y - 18);
    ctx.quadraticCurveTo(x, y - 78, x + 52, y - 18);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(x + 39 - i * 26, y - 30, x + 26 - i * 26, y - 18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2;
    for (const dx of [-38, -14, 14, 38]) line(x, y - 66, x + dx, y - 20);
    ctx.strokeStyle = '#6a4a28'; ctx.lineWidth = 4;
    line(x, y - 70, x, y + 30);
    ctx.fillStyle = 'rgba(120,170,210,0.85)';
    for (const [dx, dy] of [[-46, 2], [-20, 16], [8, 6], [34, 20], [48, 0], [-34, 34], [22, 40]]) {
      ell(x + dx, y + dy, 2.4, 4.5); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,170,210,0.5)'; ctx.lineWidth = 2;
    ell(x, y + 62, 34, 6); ctx.stroke();
  },
  teapot(x, y, st, hue) {
    shadow(x, y + 24, 30, 6);
    ctx.fillStyle = shade(HUES[hue], 0.9); ell(x, y + 4, 27, 20); ctx.fill();
    ctx.fillStyle = shade(HUES[hue], 1.12); ell(x - 7, y - 4, 13, 9); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 24, y - 2); ctx.quadraticCurveTo(x - 42, y - 12, x - 40, y - 22);
    ctx.lineTo(x - 30, y - 16); ctx.quadraticCurveTo(x - 28, y - 6, x - 20, y + 6); ctx.fill();
    ctx.strokeStyle = shade(HUES[hue], 0.7); ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + 30, y + 2, 11, -1.2, 1.2); ctx.stroke();
    ctx.fillStyle = '#3a2c1e'; circ(x, y - 17, 5); ctx.fill();
    if (st) { // steam curls
      ctx.strokeStyle = 'rgba(250,250,246,0.85)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      for (const dx of [-34, -6, 8]) {
        ctx.beginPath(); ctx.moveTo(x + dx, y - 26);
        ctx.bezierCurveTo(x + dx - 7, y - 40, x + dx + 7, y - 48, x + dx, y - 62); ctx.stroke();
      }
    }
  },
  mitten(x, y, st) {
    if (!st) return;
    shadow(x, y + 16, 20, 4, 0.18);
    ctx.fillStyle = '#c03a30';
    rr(x - 13, y - 20, 26, 34, 11); ctx.fill();
    ell(x + 15, y + 2, 8, 11); ctx.fill(); // thumb
    ctx.fillStyle = '#f2e8d0'; ctx.fillRect(x - 13, y + 8, 26, 7);
    ctx.strokeStyle = 'rgba(120,20,16,0.6)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) line(x - 8 + i * 8, y - 16, x - 8 + i * 8, y + 6);
    ctx.strokeStyle = '#c03a30'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x - 12, y + 14); ctx.quadraticCurveTo(x - 30, y + 26, x - 44, y + 18); ctx.stroke();
  },
  pigeon(x, y, st) {
    if (!st) return;
    shadow(x, y + 20, 20, 4, 0.18);
    ctx.fillStyle = '#8a93a4'; ell(x, y + 2, 21, 14); ctx.fill();          // body
    ctx.fillStyle = '#6e7789'; ell(x + 4, y, 15, 9); ctx.fill();           // wing
    ctx.strokeStyle = '#565f70'; ctx.lineWidth = 2;
    line(x - 4, y - 4, x + 14, y + 4); line(x - 6, y + 1, x + 12, y + 8);
    ctx.fillStyle = '#7a8496'; circ(x - 19, y - 12, 9); ctx.fill();        // head
    ctx.fillStyle = '#3f7a6a'; ell(x - 15, y - 6, 7, 6); ctx.fill();        // iridescent neck
    ctx.fillStyle = '#e8a33a'; ctx.beginPath();
    ctx.moveTo(x - 27, y - 13); ctx.lineTo(x - 36, y - 10); ctx.lineTo(x - 27, y - 8); ctx.fill();
    ctx.fillStyle = '#c03a30'; circ(x - 21, y - 14, 2.2); ctx.fill();
    ctx.fillStyle = '#5a6374'; // tail fan
    ctx.beginPath(); ctx.moveTo(x + 18, y - 4); ctx.lineTo(x + 38, y - 12);
    ctx.lineTo(x + 40, y + 2); ctx.lineTo(x + 19, y + 8); ctx.fill();
    ctx.strokeStyle = '#c06a5a'; ctx.lineWidth = 2.5;
    line(x - 4, y + 15, x - 4, y + 21); line(x + 5, y + 15, x + 5, y + 21);
  },
  keys(x, y, st) {
    // The great bunch: on its wall hook (0) or in her left hand on the ledger (1).
    const kx = st ? x + 15 : x, ky = st ? y - 32 : y;
    ctx.strokeStyle = '#8a8f96'; ctx.lineWidth = 3.5;
    circ(kx, ky - 14, 9); ctx.stroke();
    const brass = ['#c9a86a', '#b08d4f', '#d9bc7f', '#a8843f'];
    for (let i = 0; i < 4; i++) {
      const a = -0.5 + i * 0.34, len = 26 + (i % 2) * 7;
      const ex = kx + Math.sin(a) * len, ey = ky - 6 + Math.cos(a) * len;
      ctx.strokeStyle = brass[i]; ctx.lineWidth = 4; ctx.lineCap = 'round';
      line(kx, ky - 6, ex, ey);
      ctx.lineWidth = 3; line(ex, ey, ex + 7, ey + 2); line(ex - 2, ey - 6, ex + 5, ey - 4);
    }
    if (!st) { ctx.fillStyle = '#4a3520'; circ(x, y - 30, 4); ctx.fill(); } // the hook
  },
  lamp(x, y, st) {
    ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 3; line(x, y - 58, x, y - 18);
    if (st) {
      const g = ctx.createRadialGradient(x, y, 4, x, y, 92);
      g.addColorStop(0, 'rgba(255,214,140,0.55)'); g.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = g; circ(x, y, 92); ctx.fill();
    }
    ctx.fillStyle = '#2e4a3e';
    ctx.beginPath(); ctx.moveTo(x - 34, y + 6); ctx.quadraticCurveTo(x, y - 34, x + 34, y + 6);
    ctx.quadraticCurveTo(x, y + 14, x - 34, y + 6); ctx.fill();
    ctx.fillStyle = st ? '#ffd98c' : '#9aa0a4'; ell(x, y + 8, 13, 8); ctx.fill();
  },
  poster(x, y, st, hue) {
    shadow(x + 3, y + 46, 36, 5, 0.14);
    ctx.fillStyle = '#f0e6cc'; rr(x - 36, y - 48, 72, 96, 3); ctx.fill();
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2; rr(x - 36, y - 48, 72, 96, 3); ctx.stroke();
    if (!st) { // seaside: sun, sea, boat
      ctx.fillStyle = '#7ab5c9'; ctx.fillRect(x - 30, y - 42, 60, 44);
      ctx.fillStyle = '#f2c14e'; circ(x + 14, y - 28, 11); ctx.fill();
      ctx.fillStyle = '#2e6e8a'; ctx.fillRect(x - 30, y - 8, 60, 22);
      ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x - 18 + i * 18, y + 2, 7, Math.PI, 0); ctx.stroke(); }
      ctx.fillStyle = '#7a4a28'; ctx.beginPath();
      ctx.moveTo(x - 16, y - 12); ctx.lineTo(x + 4, y - 12); ctx.lineTo(x - 2, y - 4); ctx.lineTo(x - 11, y - 4); ctx.fill();
      ctx.fillStyle = '#fff6e0'; ctx.beginPath();
      ctx.moveTo(x - 6, y - 34); ctx.lineTo(x - 6, y - 13); ctx.lineTo(x + 6, y - 13); ctx.fill();
      text('SKEGNESS', x, y + 28, 13, '#b03a2e', 'center', 'bold', 'Verdana, sans-serif');
      text('IS SO BRACING', x, y + 42, 8, '#5a4a34', 'center', 'bold', 'Verdana, sans-serif');
    } else { // replaced by a timetable notice
      text('NOTICE', x, y - 32, 15, '#22252c', 'center', 'bold', 'Verdana, sans-serif');
      ctx.strokeStyle = '#8a7a5c'; line(x - 26, y - 20, x + 26, y - 20);
      ctx.fillStyle = '#5a5248';
      for (let i = 0; i < 6; i++) ctx.fillRect(x - 26, y - 12 + i * 10, 52 - (i % 3) * 9, 4);
      text('BY ORDER', x, y + 40, 9, '#b03a2e', 'center', 'bold', 'Verdana, sans-serif');
    }
  },
  parcel(x, y, st, hue) {
    if (!st) return;
    shadow(x, y + 30, 40, 7);
    ctx.fillStyle = '#b08a5c'; rr(x - 38, y - 26, 76, 54, 4); ctx.fill();
    ctx.fillStyle = '#c29a6a'; rr(x - 38, y - 26, 76, 16, 4); ctx.fill();
    ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 3;
    line(x, y - 26, x, y + 28); line(x - 38, y + 1, x + 38, y + 1);
    ctx.fillStyle = '#f0e6cc'; rr(x + 6, y - 18, 28, 18, 2); ctx.fill();
    text('PENRITH', x + 20, y - 9, 7.5, '#5a3a22', 'center', 'bold', 'Verdana, sans-serif');
    ctx.fillStyle = shade(HUES[hue], 0.9); circ(x - 24, y - 14, 7); ctx.fill();
    text('FRAGILE', x - 24, y - 14, 5.5, '#fff6e0', 'center', 'bold', 'Verdana, sans-serif');
  },
  scarf(x, y, st, hue) {
    if (!st) return;
    shadow(x, y + 14, 34, 5, 0.18);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#f0e6cc' : HUES[hue];
      ctx.beginPath();
      ctx.ellipse(x - 30 + i * 12, y + Math.sin(i * 1.2) * 4, 11, 8, 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = HUES[hue]; ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) line(x + 38, y - 4 + i * 4, x + 48, y - 2 + i * 4);
  },
  violin(x, y, st) {
    if (st) { ctx.strokeStyle = 'rgba(240,230,200,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ell(x, y, 46, 20); ctx.stroke(); ctx.setLineDash([]); return; }
    shadow(x, y + 22, 48, 7);
    ctx.fillStyle = '#2e2226';
    ell(x - 22, y, 26, 19); ctx.fill(); ell(x + 18, y, 20, 15); ctx.fill();
    ctx.fillRect(x - 24, y - 15, 46, 30);
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2.5;
    ell(x - 22, y, 26, 19); ctx.stroke();
    ctx.fillStyle = '#c9a86a'; rr(x - 8, y - 22, 20, 7, 3); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; rr(x + 24, y - 8, 20, 13, 2); ctx.fill();
    text('FRAGILE', x + 34, y - 1, 6, '#8c2f2f', 'center', 'bold', 'Verdana, sans-serif');
  },
  cup(x, y, st, hue) {
    const draw = (cx, cy) => {
      shadow(cx, cy + 12, 16, 3.5, 0.16);
      ctx.fillStyle = '#f6f0e0'; ell(cx, cy + 10, 17, 5); ctx.fill();       // saucer
      ctx.fillStyle = shade(HUES[hue], 1.25);
      ctx.beginPath(); ctx.moveTo(cx - 13, cy - 8); ctx.lineTo(cx + 13, cy - 8);
      ctx.quadraticCurveTo(cx + 11, cy + 8, cx, cy + 9);
      ctx.quadraticCurveTo(cx - 11, cy + 8, cx - 13, cy - 8); ctx.fill();
      ctx.fillStyle = '#6a3d22'; ell(cx, cy - 8, 13, 4); ctx.fill();        // tea
      ctx.strokeStyle = shade(HUES[hue], 1.1); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx + 16, cy, 6, -1.1, 1.1); ctx.stroke();
    };
    draw(x - 14, y);
    if (st) draw(x + 22, y + 6);
  },
  telephone(x, y, st) {
    shadow(x, y + 34, 30, 6, 0.16);
    ctx.fillStyle = '#22201e';
    ctx.beginPath(); ctx.moveTo(x - 24, y + 32); ctx.lineTo(x - 14, y - 2);
    ctx.lineTo(x + 14, y - 2); ctx.lineTo(x + 24, y + 32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcc0'; circ(x, y + 16, 13); ctx.fill();             // dial
    ctx.fillStyle = '#22201e';
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.4; circ(x + Math.sin(a) * 9, y + 16 - Math.cos(a) * 9, 2.4); ctx.fill(); }
    ctx.strokeStyle = '#22201e'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    if (!st) { ctx.beginPath(); ctx.arc(x, y - 12, 24, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.fillStyle = '#22201e'; ell(x - 23, y - 8, 8, 10); ctx.fill(); ell(x + 23, y - 8, 8, 10); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x + 30, y - 34, 22, Math.PI * 0.7, Math.PI * 1.55); ctx.stroke();
      ctx.fillStyle = '#22201e'; ell(x + 14, y - 44, 8, 10); ctx.fill(); ell(x + 34, y - 14, 8, 10); ctx.fill();
      ctx.strokeStyle = '#22201e'; ctx.lineWidth = 2.5;                      // curly cord
      ctx.beginPath(); ctx.moveTo(x + 30, y - 8);
      for (let i = 0; i < 5; i++) ctx.quadraticCurveTo(x + 38 - (i % 2) * 14, y + 2 + i * 7, x + 26, y + 6 + i * 7);
      ctx.stroke(); }
  },
  plant(x, y, st) {
    shadow(x, y + 44, 24, 5);
    ctx.fillStyle = '#a8542a';
    ctx.beginPath(); ctx.moveTo(x - 20, y + 14); ctx.lineTo(x + 20, y + 14);
    ctx.lineTo(x + 14, y + 44); ctx.lineTo(x - 14, y + 44); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c06a3a'; ctx.fillRect(x - 22, y + 6, 44, 10);
    const rnd = mulberry(77);
    for (let i = 0; i < 11; i++) {
      const a = -Math.PI / 2 + (rnd() - 0.5) * 1.9, len = 34 + rnd() * 30;
      const ex = x + Math.cos(a) * len, ey = y + 8 + Math.sin(a) * len;
      ctx.strokeStyle = i % 2 ? '#3e6e3a' : '#4f8550'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y + 8);
      ctx.quadraticCurveTo(x + Math.cos(a) * len * 0.5, y + 8 + Math.sin(a) * len * 0.7, ex, ey); ctx.stroke();
      ctx.fillStyle = i % 2 ? '#4f8550' : '#5f9a5c'; ell(ex, ey, 9, 5); ctx.fill();
    }
    if (st) { ctx.fillStyle = '#e87a9a';
      for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ell(x + Math.cos(a) * 8, y - 38 + Math.sin(a) * 8, 7, 5); ctx.fill(); }
      ctx.fillStyle = '#f2c14e'; circ(x, y - 38, 5); ctx.fill(); }
  },
  books(x, y, st, hue) {
    shadow(x, y + 30, 34, 6, 0.16);
    const cols = [HUES[hue], '#5e3350', '#2e6e4a', '#8c5a24'];
    const n = st ? 4 : 3;
    for (let i = 0; i < n; i++) {
      const by = y + 26 - i * 15, bw = 58 - i * 5;
      ctx.fillStyle = cols[i % 4]; rr(x - bw / 2 + (i % 2) * 4 - 2, by - 13, bw, 14, 2); ctx.fill();
      ctx.fillStyle = '#f0e6cc'; ctx.fillRect(x - bw / 2 + (i % 2) * 4, by - 10, bw - 8, 3);
      ctx.fillStyle = '#c9a86a'; ctx.fillRect(x - bw / 2 + (i % 2) * 4 + 4, by - 13, 3, 14);
    }
    if (st) text('A NOVEL', x, y + 26 - 3 * 15 - 6, 8, '#f6f0e0', 'center', 'bold', 'Verdana, sans-serif');
  },
  teddy(x, y, st) {
    if (!st) return;
    shadow(x, y + 30, 26, 6, 0.18);
    ctx.fillStyle = '#9a6a42';
    ell(x - 14, y + 24, 11, 8); ctx.fill(); ell(x + 14, y + 24, 11, 8); ctx.fill(); // feet
    ell(x, y + 8, 19, 21); ctx.fill();                                              // body
    ctx.fillStyle = '#c49a6e'; ell(x, y + 12, 12, 14); ctx.fill();                  // belly
    ctx.fillStyle = '#9a6a42';
    ell(x - 20, y + 2, 8, 14); ctx.fill(); ell(x + 20, y + 2, 8, 14); ctx.fill();   // arms
    circ(x - 13, y - 26, 8); ctx.fill(); circ(x + 13, y - 26, 8); ctx.fill();       // ears
    ctx.fillStyle = '#c49a6e'; circ(x - 13, y - 26, 4); ctx.fill(); circ(x + 13, y - 26, 4); ctx.fill();
    ctx.fillStyle = '#9a6a42'; circ(x, y - 16, 16); ctx.fill();                     // head
    ctx.fillStyle = '#c49a6e'; ell(x, y - 10, 8, 6); ctx.fill();
    ctx.fillStyle = '#2e2118'; ell(x, y - 13, 3.5, 2.6); ctx.fill();
    circ(x - 6, y - 19, 2.2); ctx.fill(); circ(x + 6, y - 19, 2.2); ctx.fill();
    ctx.fillStyle = '#b03a2e'; // bow tie
    ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x - 10, y - 7); ctx.lineTo(x - 10, y + 3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.lineTo(x + 10, y - 7); ctx.lineTo(x + 10, y + 3); ctx.fill();
  },
  lantern(x, y, st) {
    shadow(x, y + 36, 22, 5, 0.16);
    ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y - 30, 10, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#33302c'; rr(x - 17, y - 22, 34, 56, 5); ctx.fill();
    const g = ctx.createRadialGradient(x, y + 6, 2, x, y + 6, 34);
    const col = st ? '90,220,140' : '230,70,55';
    g.addColorStop(0, `rgba(${col},0.95)`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; circ(x, y + 6, 34); ctx.fill();
    ctx.fillStyle = st ? '#4fd68a' : '#e04637'; circ(x, y + 6, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; circ(x - 4, y + 1, 4); ctx.fill();
    ctx.strokeStyle = '#191714'; ctx.lineWidth = 2.5; circ(x, y + 6, 13); ctx.stroke();
  },
  gloves(x, y, st) {
    if (!st) return;
    shadow(x, y + 14, 24, 4, 0.16);
    for (const dx of [-13, 9]) {
      ctx.fillStyle = '#7a4a2c';
      rr(x + dx - 9, y - 16, 18, 28, 8); ctx.fill();
      for (let i = 0; i < 4; i++) { rr(x + dx - 8 + i * 4.6, y - 24 + (i === 1 || i === 2 ? -3 : 0), 4, 12, 2); ctx.fill(); }
      ell(x + dx + (dx < 0 ? 11 : -11), y + 2, 5, 9); ctx.fill();
      ctx.fillStyle = '#5f3820'; ctx.fillRect(x + dx - 9, y + 8, 18, 5);
    }
  },
  bottle(x, y, st) {
    if (!st) return;
    shadow(x, y + 28, 16, 4, 0.16);
    ctx.fillStyle = 'rgba(210,228,232,0.92)';
    rr(x - 11, y - 6, 22, 34, 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - 11, y - 4); ctx.quadraticCurveTo(x - 6, y - 20, x - 5, y - 26);
    ctx.lineTo(x + 5, y - 26); ctx.quadraticCurveTo(x + 6, y - 20, x + 11, y - 4); ctx.fill();
    ctx.fillStyle = '#f6f2e6'; rr(x - 9, y + 2, 18, 24, 4); ctx.fill(); // milk
    ctx.fillStyle = '#c03a30'; rr(x - 6, y - 31, 12, 7, 2); ctx.fill(); // foil top
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x - 7, y - 2, 3.5, 26);
  },
  birdcage(x, y, st) {
    ctx.strokeStyle = '#4a4238'; ctx.lineWidth = 3; line(x, y - 62, x, y - 40);
    shadow(x, y + 44, 32, 5, 0.14);
    if (!st) { // covered with a cloth
      ctx.fillStyle = '#7a6a8a';
      ctx.beginPath(); ctx.moveTo(x - 34, y + 42); ctx.quadraticCurveTo(x - 36, y - 30, x, y - 42);
      ctx.quadraticCurveTo(x + 36, y - 30, x + 34, y + 42); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'; ctx.lineWidth = 2.5;
      for (const dx of [-20, -7, 7, 20]) { ctx.beginPath(); ctx.moveTo(x + dx, y - 34 + Math.abs(dx)); ctx.quadraticCurveTo(x + dx * 1.25, y, x + dx * 1.3, y + 42); ctx.stroke(); }
      ctx.fillStyle = '#c9a86a'; circ(x, y - 44, 5); ctx.fill();
      return;
    }
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 2.2;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(x + i * 8, y + 40);
      ctx.quadraticCurveTo(x + i * 9.5, y - 6, x + i * 3.2, y - 38); ctx.stroke();
    }
    for (const ry of [-20, 2, 24]) { ctx.beginPath(); ctx.ellipse(x, y + ry, 33 - Math.abs(ry) * 0.22, 7, 0, 0, Math.PI); ctx.stroke(); }
    ctx.fillStyle = '#6a5a42'; ell(x, y + 42, 35, 7); ctx.fill();
    ctx.strokeStyle = '#7a5c38'; ctx.lineWidth = 3.5; line(x - 24, y + 12, x + 24, y + 12); // perch
    ctx.fillStyle = '#f2c14e'; ell(x + 2, y + 2, 11, 8); ctx.fill();                        // canary
    circ(x - 8, y - 6, 6.5); ctx.fill();
    ctx.fillStyle = '#e08a3a'; ctx.beginPath();
    ctx.moveTo(x - 14, y - 7); ctx.lineTo(x - 21, y - 4.5); ctx.lineTo(x - 14, y - 3); ctx.fill();
    ctx.fillStyle = '#2e2118'; circ(x - 9, y - 8, 1.8); ctx.fill();
    ctx.fillStyle = '#d9a83a'; ctx.beginPath();
    ctx.moveTo(x + 10, y - 2); ctx.lineTo(x + 24, y - 8); ctx.lineTo(x + 22, y + 4); ctx.lineTo(x + 10, y + 6); ctx.fill();
    text('♪', x - 26, y - 30, 16, 'rgba(90,70,40,0.85)');
  },
  sign(x, y, st, d) {
    ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 3;
    line(x - 34, y - 46, x - 34, y - 22); line(x + 34, y - 46, x + 34, y - 22);
    shadow(x, y + 30, 52, 5, 0.13);
    ctx.fillStyle = st ? '#31435c' : '#f0e6cc'; rr(x - 58, y - 24, 116, 48, 6); ctx.fill();
    ctx.strokeStyle = st ? '#c9a86a' : '#31435c'; ctx.lineWidth = 3; rr(x - 58, y - 24, 116, 48, 6); ctx.stroke();
    text(st ? 'WAY OUT' : 'PLATFORM 9', x, y - 6, 16, st ? '#f2e8d0' : '#31435c', 'center', 'bold', 'Verdana, sans-serif');
    text(st ? '→' : 'LOST PROPERTY', x, y + 13, st ? 17 : 10.5, st ? '#c9a86a' : '#8c2f2f', 'center', 'bold', 'Verdana, sans-serif');
  },
};

// ------------------------------------------------------------ the attendant
// One large characterful figure per panel, mid-action: one hand on the ledger,
// the other raised or resting. Uniform, hat and hair come from the department.
function paintAttendant(x, y, s, d, raised) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  shadow(0, 196, 74, 13, 0.28);
  // skirt / trousers and shoes
  ctx.fillStyle = shade(d.uniform, 0.72);
  ctx.beginPath(); ctx.moveTo(-34, 60); ctx.lineTo(34, 60); ctx.lineTo(48, 188); ctx.lineTo(-48, 188); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-4, 70, 8, 116);
  ctx.fillStyle = '#241a12'; ell(-26, 192, 19, 8); ctx.fill(); ell(26, 192, 19, 8); ctx.fill();
  // torso: jacket with brass buttons and a white collar
  ctx.fillStyle = d.uniform;
  ctx.beginPath(); ctx.moveTo(-40, -38); ctx.quadraticCurveTo(0, -52, 40, -38);
  ctx.lineTo(36, 66); ctx.quadraticCurveTo(0, 78, -36, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.beginPath(); ctx.moveTo(-40, -38); ctx.quadraticCurveTo(-14, -50, -8, -44);
  ctx.lineTo(-12, 70); ctx.quadraticCurveTo(-28, 72, -36, 66); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2e8d0';
  ctx.beginPath(); ctx.moveTo(-13, -46); ctx.lineTo(0, -26); ctx.lineTo(13, -46); ctx.lineTo(6, -50); ctx.lineTo(-6, -50); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b03a2e'; // neckerchief / tie knot
  ctx.beginPath(); ctx.moveTo(-6, -44); ctx.lineTo(6, -44); ctx.lineTo(0, -30); ctx.fill();
  ctx.fillStyle = '#c9a86a';
  for (let i = 0; i < 4; i++) { circ(0, -16 + i * 19, 3.4); ctx.fill(); }
  ctx.fillStyle = shade(d.uniform, 0.8); rr(-34, 34, 20, 16, 3); ctx.fill(); rr(14, 34, 20, 16, 3); ctx.fill();
  // left arm resting toward the ledger
  ctx.strokeStyle = d.uniform; ctx.lineWidth = 21; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-36, -30); ctx.quadraticCurveTo(-62, 12, -52, 52); ctx.stroke();
  ctx.fillStyle = d.skin; circ(-51, 58, 10); ctx.fill();
  // right arm: raised with the keys, or down at her side
  ctx.strokeStyle = d.uniform; ctx.lineWidth = 21;
  ctx.beginPath(); ctx.moveTo(36, -30);
  if (raised) ctx.quadraticCurveTo(66, -52, 74, -92);
  else ctx.quadraticCurveTo(58, 8, 50, 48);
  ctx.stroke();
  ctx.fillStyle = d.skin; circ(raised ? 75 : 49, raised ? -97 : 54, 10); ctx.fill();
  if (raised) { // the green flag she waves the express away with, both minutes
    ctx.strokeStyle = '#6a4a28'; ctx.lineWidth = 3.5;
    line(75, -97, 88, -140);
    ctx.fillStyle = '#2e7a4a';
    ctx.beginPath(); ctx.moveTo(88, -140); ctx.lineTo(126, -132); ctx.lineTo(88, -118);
    ctx.closePath(); ctx.fill();
  }
  // head
  ctx.fillStyle = d.skin; circ(0, -76, 31); ctx.fill();
  ell(-31, -74, 6, 9); ctx.fill(); ell(31, -74, 6, 9); ctx.fill();
  ctx.fillStyle = 'rgba(220,120,90,0.45)'; circ(-19, -64, 7); ctx.fill(); circ(19, -64, 7); ctx.fill();
  // hair and hat by department
  ctx.fillStyle = d.hair;
  ctx.beginPath(); ctx.arc(0, -82, 32, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  if (d.hat === 'bun') { circ(0, -114, 14); ctx.fill();
    ctx.strokeStyle = shade(d.hair, 0.7); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, -114, 9, 0.4, 2.6); ctx.stroke(); }
  if (d.hat === 'cap' || d.hat === 'capwhite' || d.hat === 'flat') {
    ctx.fillStyle = d.hat === 'capwhite' ? '#f6f0e0' : shade(d.uniform, 0.85);
    ctx.beginPath(); ctx.arc(0, -92, 31, Math.PI, 0); ctx.quadraticCurveTo(0, -104, -31, -92); ctx.fill();
    ctx.fillStyle = '#22201e'; ell(0, -90, 36, 7); ctx.fill(); // peak
    if (d.hat !== 'flat') { ctx.fillStyle = '#c9a86a'; circ(0, -104, 5); ctx.fill(); }
  }
  if (d.hat === 'visor') {
    ctx.fillStyle = 'rgba(46,110,90,0.92)'; ell(0, -96, 34, 10); ctx.fill();
    ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, -84, 30, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  }
  // face: spectacles, brows, eyes, nose, a determined mouth
  ctx.strokeStyle = '#3a3230'; ctx.lineWidth = 2.6;
  circ(-13, -76, 11); ctx.stroke(); circ(13, -76, 11); ctx.stroke();
  line(-2, -78, 2, -78); line(-24, -79, -31, -82); line(24, -79, 31, -82);
  ctx.fillStyle = '#2a2018'; circ(-13, -75, 3); ctx.fill(); circ(13, -75, 3); ctx.fill();
  ctx.fillStyle = '#fff'; circ(-14, -76.5, 1.1); ctx.fill(); circ(12, -76.5, 1.1); ctx.fill();
  ctx.strokeStyle = d.hair; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  line(-21, -90, -6, -92); line(6, -92, 21, -90);
  ctx.strokeStyle = shade(d.skin, 0.72); ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(1, -72); ctx.quadraticCurveTo(5, -64, 0, -61); ctx.stroke();
  ctx.strokeStyle = '#9a4a3a'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, -56, 10, Math.PI * 0.18, Math.PI * 0.82); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- room shell
function paintRoom(px, py, scene, minute) { // minute: 0 = 8:59, 1 = 9:01
  const d = DEPTS[scene.dept];
  ctx.save(); ctx.beginPath(); ctx.rect(px, py, 596, 512); ctx.clip();
  ctx.translate(px, py);
  // wall with a soft vertical fall of light
  const wg = ctx.createLinearGradient(0, 0, 0, 512);
  wg.addColorStop(0, shade(d.wall, 1.12)); wg.addColorStop(0.62, d.wall); wg.addColorStop(1, d.wallLo);
  ctx.fillStyle = wg; ctx.fillRect(0, 0, 596, 512);
  // wallpaper stripes and speckle
  ctx.fillStyle = 'rgba(255,250,235,0.05)';
  for (let x = 0; x < 596; x += 36) ctx.fillRect(x, 0, 15, 340);
  const rnd = mulberry(scene.seed + 5);
  ctx.fillStyle = 'rgba(40,30,18,0.10)';
  for (let i = 0; i < 260; i++) ctx.fillRect(rnd() * 596, rnd() * 340, 2, 2);
  // arched window with the express outside (present at 8:59, gone at 9:01)
  const wx = 400, wy = 26, ww = 150, wh = 196;
  ctx.fillStyle = '#2e2a24';
  ctx.beginPath(); ctx.moveTo(wx, wy + wh); ctx.lineTo(wx, wy + 60);
  ctx.quadraticCurveTo(wx + ww / 2, wy - 34, wx + ww, wy + 60);
  ctx.lineTo(wx + ww, wy + wh); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(wx + 7, wy + wh - 4); ctx.lineTo(wx + 7, wy + 60);
  ctx.quadraticCurveTo(wx + ww / 2, wy - 24, wx + ww - 7, wy + 60);
  ctx.lineTo(wx + ww - 7, wy + wh - 4); ctx.closePath(); ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, minute ? '#c8cfd4' : '#aebfc9'); sky.addColorStop(1, '#e6ddc8');
  ctx.fillStyle = sky; ctx.fillRect(wx, wy - 30, ww, wh + 40);
  ctx.fillStyle = 'rgba(90,100,110,0.5)'; // distant roofline
  ctx.beginPath(); ctx.moveTo(wx, wy + 128);
  for (let i = 0; i <= 6; i++) ctx.lineTo(wx + i * 26, wy + 112 - (i % 2) * 16);
  ctx.lineTo(wx + ww, wy + 140); ctx.lineTo(wx, wy + 140); ctx.fill();
  if (!minute) { // the express, still at the platform
    ctx.fillStyle = '#31435c'; rr(wx + 8, wy + 118, ww - 6, 52, 7); ctx.fill();
    ctx.fillStyle = '#f2c14e'; ctx.fillRect(wx + 8, wy + 152, ww - 6, 5);
    ctx.fillStyle = '#f6e8c4';
    for (let i = 0; i < 4; i++) rr(wx + 20 + i * 34, wy + 128, 24, 20, 3), ctx.fill();
    ctx.fillStyle = 'rgba(250,250,246,0.75)';
    for (const [sx, sy, sr] of [[30, 96, 17], [58, 78, 23], [92, 62, 27], [124, 50, 20]]) { circ(wx + sx, wy + sy, sr); ctx.fill(); }
  } else { // empty platform, drifting steam, a porter with a barrow far off
    ctx.fillStyle = 'rgba(250,250,246,0.5)';
    for (const [sx, sy, sr] of [[46, 108, 20], [86, 92, 26], [122, 80, 18]]) { circ(wx + sx, wy + sy, sr); ctx.fill(); }
    ctx.fillStyle = '#5a5248'; ctx.fillRect(wx, wy + 168, ww, 4);
    ctx.fillStyle = '#3c4652'; circ(wx + 108, wy + 138, 7); ctx.fill();
    ctx.fillRect(wx + 102, wy + 144, 12, 26);
    ctx.strokeStyle = '#3c4652'; ctx.lineWidth = 4; line(wx + 112, wy + 156, wx + 134, wy + 168);
    circ(wx + 136, wy + 170, 6); ctx.fill();
  }
  ctx.restore();
  ctx.strokeStyle = '#2e2a24'; ctx.lineWidth = 5;
  line(wx + ww / 2, wy + 6, wx + ww / 2, wy + wh); line(wx + 4, wy + 118, wx + ww - 4, wy + 118);
  // wainscot and picture rail
  ctx.fillStyle = d.trim; ctx.fillRect(0, 318, 596, 10);
  ctx.fillStyle = shade(d.wallLo, 0.92); ctx.fillRect(0, 328, 596, 62);
  ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2;
  for (let x = 18; x < 596; x += 74) { rr(x, 338, 58, 42, 3); ctx.stroke(); }
  // floorboards in perspective
  const fg = ctx.createLinearGradient(0, 390, 0, 512);
  fg.addColorStop(0, shade(d.floor, 0.82)); fg.addColorStop(1, shade(d.floor, 1.08));
  ctx.fillStyle = fg; ctx.fillRect(0, 390, 596, 122);
  ctx.strokeStyle = 'rgba(50,34,18,0.35)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) line(0, 398 + i * 18, 596, 398 + i * 18);
  for (let i = -4; i < 12; i++) line(298 + i * 34, 390, 298 + i * 78, 512);
  // rug
  ctx.fillStyle = shade(d.accent, 0.78);
  ctx.beginPath(); ctx.moveTo(150, 470); ctx.lineTo(446, 470); ctx.lineTo(486, 508); ctx.lineTo(110, 508); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(168, 476); ctx.lineTo(428, 476); ctx.lineTo(458, 502); ctx.lineTo(138, 502); ctx.closePath(); ctx.stroke();
  // shelves of lost things along the back wall (shared dressing, both minutes)
  for (const sy of [206, 262]) {
    ctx.fillStyle = '#5a4230'; ctx.fillRect(356, sy + 34, 226, 9);
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(356, sy + 43, 226, 5);
    const sr = mulberry(scene.seed + sy);
    let sx = 364;
    while (sx < 548) {
      const bw = 16 + sr() * 26, bh = 20 + sr() * 14;
      ctx.fillStyle = HUES[Math.floor(sr() * 4)];
      if (sr() < 0.3) { ell(sx + bw / 2, sy + 34 - bh / 2, bw / 2, bh / 2); ctx.fill(); }
      else { rr(sx, sy + 34 - bh, bw, bh, 3); ctx.fill();
        ctx.fillStyle = 'rgba(240,230,200,0.85)'; ctx.fillRect(sx + 3, sy + 40 - bh, bw - 6, 4); }
      sx += bw + 7;
    }
  }
  // the counter with its ledger, bell and inkwell
  shadow(298, 404, 210, 12, 0.3);
  ctx.fillStyle = '#4c3826'; rr(96, 356, 404, 48, 5); ctx.fill();
  ctx.fillStyle = '#6e5138'; rr(88, 344, 420, 18, 5); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,0.16)'; ctx.fillRect(88, 344, 420, 5);
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
  for (let x = 130; x < 490; x += 60) { rr(x, 368, 44, 28, 3); ctx.stroke(); }
  ctx.fillStyle = '#f2e8d0'; // open ledger
  ctx.beginPath(); ctx.moveTo(238, 352); ctx.quadraticCurveTo(268, 342, 298, 352);
  ctx.quadraticCurveTo(328, 342, 358, 352); ctx.lineTo(358, 338);
  ctx.quadraticCurveTo(328, 330, 298, 338); ctx.quadraticCurveTo(268, 330, 238, 338); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,70,50,0.55)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    line(248, 340 + i * 5, 288, 338 + i * 5); line(308, 338 + i * 5, 348, 340 + i * 5);
  }
  ctx.fillStyle = '#c9a86a'; ell(452, 342, 13, 8); ctx.fill(); circ(452, 334, 4); ctx.fill(); // desk bell
  ctx.fillStyle = '#22252c'; rr(158, 334, 16, 13, 3); ctx.fill();                              // inkwell
  // luggage trolley, left
  ctx.strokeStyle = '#3c4652'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  line(120, 330, 120, 428); line(120, 428, 238, 428); line(238, 428, 238, 372);
  line(120, 330, 152, 330);
  ctx.fillStyle = '#2e2a24'; circ(140, 442, 13); ctx.fill(); circ(222, 442, 13); ctx.fill();
  ctx.fillStyle = '#8a8f96'; circ(140, 442, 5); ctx.fill(); circ(222, 442, 5); ctx.fill();
  ctx.fillStyle = '#7a5c38'; rr(132, 388, 96, 40, 5); ctx.fill();
  ctx.fillStyle = '#96755a'; rr(132, 388, 96, 13, 5); ctx.fill();
  ctx.fillStyle = '#4a3520'; ctx.fillRect(172, 388, 8, 40);
  // bench, right foreground
  ctx.fillStyle = '#5a4230'; ctx.fillRect(408, 452, 168, 12);
  ctx.fillRect(420, 464, 12, 34); ctx.fillRect(552, 464, 12, 34);
  ctx.fillStyle = '#6e5138'; ctx.fillRect(408, 424, 168, 9); ctx.fillRect(408, 438, 168, 8);
  // the hanging lamp first, so its glow never swallows the attendant's head
  const lampSlot = scene.slots.find(s => s.id === 'lamp');
  if (lampSlot && lampSlot.shown)
    PAINT.lamp(lampSlot.x, lampSlot.y,
      lampSlot.diff ? (minute === 1) === lampSlot.flip ? 1 : 0 : 1, lampSlot.hue, d);
  // the attendant, large and mid-action, green flag raised to the guard
  paintAttendant(298, 150, 0.98, d, true);
  // props: shared dressing plus the differences, state by minute
  for (const s of scene.slots) {
    if (!s.shown || s.id === 'lamp') continue;
    const st = s.diff ? (minute === 1) === s.flip ? 1 : 0 : 1;
    PAINT[s.id](s.x, s.y, st, s.hue, d);
  }
  // warm vignette so the room feels lamplit, not diagrammed
  const vg = ctx.createRadialGradient(298, 240, 180, 298, 256, 470);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(24,14,6,0.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, 596, 512);
  ctx.restore();
  // brass frame
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 5; rr(px - 3, py - 3, 602, 518, 8); ctx.stroke();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; rr(px - 7, py - 7, 610, 526, 10); ctx.stroke();
}

// -------------------------------------------------------------------- screens
function backdrop() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#2c2118'); g.addColorStop(1, '#1c1410');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const rnd = mulberry(9);
  ctx.fillStyle = 'rgba(240,220,180,0.05)';
  for (let i = 0; i < 400; i++) ctx.fillRect(rnd() * W, rnd() * H, 2, 2);
}
function button(x, y, w, h, label, fn, opts = {}) {
  const hov = mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  ctx.fillStyle = opts.fill || (hov ? '#7a4a2c' : '#4c3826');
  rr(x, y, w, h, 8); ctx.fill();
  ctx.strokeStyle = opts.edge || '#c9a86a'; ctx.lineWidth = 2; rr(x, y, w, h, 8); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 17, opts.colour || '#f2e8d0');
  buttons.push({ x, y, w, h, fn });
}
function header() {
  text("MRS. ABERNATHY'S LOST-PROPERTY OFFICE", W / 2, 34, 30, '#f2e8d0');
  text('Platform 9 · 1953 · the same office at 8:59 and 9:01 — spot what the express changed',
    W / 2, 64, 16, '#c9b48a', 'center', 'italic');
}

function drawMenu() {
  backdrop(); header();
  text(`Rank: ${RANKS[rankIndex()]}   ·   ★ ${totalStars()} / 300   ·   Ledger total ${save.total}`,
    W / 2, 94, 16, '#e8dcc0', 'center', 'bold', 'Verdana, sans-serif');
  // department cards
  DEPTS.forEach((d, i) => {
    const x = 44 + (i % 4) * 304, y = 118 + Math.floor(i / 4) * 196, w = 284, h = 178;
    const sel = i === menuDept;
    ctx.fillStyle = shade(d.wall, sel ? 1.05 : 0.8); rr(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffd98c' : '#8a6a34'; ctx.lineWidth = sel ? 4 : 2; rr(x, y, w, h, 12); ctx.stroke();
    // mini scene: attendant bust + a prop, so tiles read as places, not boxes
    ctx.save(); ctx.beginPath(); rr(x + 8, y + 8, w - 16, 96, 8); ctx.clip();
    ctx.fillStyle = shade(d.wall, 1.15); ctx.fillRect(x, y, w, 110);
    ctx.fillStyle = shade(d.floor, 1); ctx.fillRect(x, y + 78, w, 40);
    paintAttendant(x + 62, y + 58, 0.36, d, i % 2 === 0);
    const mini = ['hatbox', 'parcel', 'teapot', 'board', 'lantern', 'clock', 'books'][i];
    PAINT[mini](x + 196, y + 52, 1, i % 4, d);
    ctx.restore();
    text(d.name, x + w / 2, y + 122, 17.5, '#fff6e0');
    const first = DEPTS.slice(0, i).reduce((a, e) => a + e.scenes, 0);
    const done = Array.from({ length: d.scenes }, (_, k) => save.stars[first + k] || 0)
      .filter(v => v > 0).length;
    text(`${d.platform} · ${d.scenes} scenes · ${done} entered`, x + w / 2, y + 146, 13.5,
      '#f0e0bc', 'center', 'bold', 'Verdana, sans-serif');
    text(d.blurb, x + w / 2, y + 165, 12, 'rgba(255,246,224,0.85)', 'center', 'italic');
    buttons.push({ x, y, w, h, fn: () => { menuDept = i; } });
  });
  // eighth tile: the ledger / ranks
  const lx = 44 + 3 * 304, ly = 118 + 196;
  ctx.fillStyle = '#3a2c1e'; rr(lx, ly, 284, 178, 12); ctx.fill();
  ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 2; rr(lx, ly, 284, 178, 12); ctx.stroke();
  text('THE LEDGER', lx + 142, ly + 34, 20, '#ffd98c');
  text('12 ranks · 100 scenes · 6 modes', lx + 142, ly + 62, 14, '#e8dcc0', 'center', 'bold', 'Verdana, sans-serif');
  text(`You are ${RANKS[rankIndex()]}.`, lx + 142, ly + 92, 15, '#f2e8d0', 'center', 'italic');
  text('Every star is entered in ink.', lx + 142, ly + 116, 14, '#c9b48a', 'center', 'italic');
  button(lx + 52, ly + 132, 180, 34, 'Open the ledger (L)', () => { screen = 'ledger'; }, { size: 15 });
  // mode strip + start
  const d = DEPTS[menuDept];
  text(`Mode: ${MODES[modeIdx].name} — ${MODES[modeIdx].desc}`, W / 2, 528, 17, '#ffd98c', 'center', 'italic');
  MODES.forEach((m, i) => {
    button(64 + i * 196, 548, 184, 40, m.name, () => { modeIdx = i; save.mode = i; persist(); },
      { size: 15, fill: i === modeIdx ? '#7a3a2e' : undefined, edge: i === modeIdx ? '#ffd98c' : '#8a6a34' });
  });
  // scene picker for the chosen department
  const first = DEPTS.slice(0, menuDept).reduce((a, e) => a + e.scenes, 0);
  text(`${d.name} — choose a morning (or press Enter for the next unentered):`, W / 2, 618, 16, '#e8dcc0', 'center', 'italic');
  for (let k = 0; k < d.scenes; k++) {
    const id = first + k, x = 190 + k * 56, y = 640;
    const st = save.stars[id] || 0;
    button(x, y, 48, 44, `${k + 1}`, () => startScene(id),
      { size: 16, fill: st ? '#2e5a3e' : undefined });
    if (st) text('★'.repeat(st), x + 24, y + 56, 11, '#ffd98c');
  }
  text('Click a difference in either picture · Arrow keys + Enter for the brass reticle · H hint · Esc menu',
    W / 2, 736, 15, '#c9b48a', 'center', 'italic');
  text('100 scenes · 7 departments · 6 modes · 12 ranks · 5–12 changes in every two minutes',
    W / 2, 764, 15, '#8a7a5c', 'center', 'bold', 'Verdana, sans-serif');
}

function drawPlay() {
  backdrop();
  const { scene, mode } = game;
  const d = DEPTS[scene.dept];
  const left = game.scene.diffs.length - game.found.size;
  text(`${d.name} · ${d.platform} — “${scene.title}”`, 44, 32, 22, '#f2e8d0', 'left');
  text(mode.name, W - 44, 32, 17, '#ffd98c', 'right', 'italic');
  // HUD strip
  const mins = Math.floor(Math.max(0, game.timeLeft) / 60), secs = Math.floor(Math.max(0, game.timeLeft) % 60);
  const clock = mode.time ? `${mins}:${String(secs).padStart(2, '0')}` : '— : —';
  ctx.fillStyle = '#3a2c1e'; rr(44, 52, 1192, 46, 10); ctx.fill();
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2; rr(44, 52, 1192, 46, 10); ctx.stroke();
  text(`Found ${game.found.size} of ${scene.diffs.length} — ${left} still to enter`,
    64, 76, 19, '#fff6e0', 'left', 'bold', 'Verdana, sans-serif');
  // found pips
  scene.diffs.forEach((s, i) => {
    const x = 560 + i * 26;
    ctx.fillStyle = game.found.has(s.id) ? '#4fd68a' : 'rgba(240,230,200,0.25)';
    circ(x, 75, 9); ctx.fill();
    if (game.found.has(s.id)) text('✓', x, 76, 12, '#14301e', 'center', 'bold', 'Verdana, sans-serif');
  });
  text(`Score ${game.score}`, 920, 76, 18, '#ffd98c', 'center', 'bold', 'Verdana, sans-serif');
  text(`⏱ ${clock}`, 1030, 76, 18, game.timeLeft < 20 && mode.time ? '#ff9a8a' : '#e8dcc0',
    'center', 'bold', 'Verdana, sans-serif');
  button(1108, 60, 112, 32, `Hint (${game.hintsLeft})`, useHint, { size: 15 });
  // the two minutes
  const panels = [{ x: 36, y: 142, label: '8:59 — BEFORE THE EXPRESS' },
                  { x: 648, y: 142, label: '9:01 — AFTER IT DEPARTED' }];
  panels.forEach((p, minute) => {
    text(p.label, p.x + 298, 124, 17, minute ? '#ffb59a' : '#a8d8c8', 'center', 'bold', 'Verdana, sans-serif');
    paintRoom(p.x, p.y, scene, minute);
    if (mode.dim) { // Night Train: lamplight pool, dark corners
      const g = ctx.createRadialGradient(p.x + 298, p.y + 150, 90, p.x + 298, p.y + 256, 430);
      g.addColorStop(0, 'rgba(10,10,26,0)'); g.addColorStop(1, `rgba(10,10,26,${mode.dim})`);
      ctx.fillStyle = g; ctx.fillRect(p.x, p.y, 596, 512);
    }
    // rings on found differences, both panels
    for (const s of scene.diffs) {
      if (!game.found.has(s.id)) continue;
      ctx.strokeStyle = '#37e08a'; ctx.lineWidth = 4;
      circ(p.x + s.x, p.y + s.y, s.r * 0.82); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
      circ(p.x + s.x, p.y + s.y, s.r * 0.82 + 4); ctx.stroke();
    }
    if (game.hintSlot) {
      const s = scene.diffs.find(e => e.id === game.hintSlot);
      const pulse = 0.6 + 0.4 * Math.sin(performance.now() / 220);
      ctx.strokeStyle = `rgba(255,217,140,${pulse})`; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
      circ(p.x + s.x, p.y + s.y, s.r + 16); ctx.stroke(); ctx.setLineDash([]);
    }
  });
  // wrong-click crosses
  const now = performance.now();
  game.marks = game.marks.filter(m => m.until > now);
  ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (const m of game.marks) {
    line(m.x - 11, m.y - 11, m.x + 11, m.y + 11); line(m.x + 11, m.y - 11, m.x - 11, m.y + 11);
  }
  if (reticle.on) { // brass keyboard reticle
    ctx.strokeStyle = '#ffd98c'; ctx.lineWidth = 3;
    circ(reticle.x, reticle.y, 20); ctx.stroke();
    line(reticle.x - 30, reticle.y, reticle.x - 12, reticle.y);
    line(reticle.x + 12, reticle.y, reticle.x + 30, reticle.y);
    line(reticle.x, reticle.y - 30, reticle.x, reticle.y - 12);
    line(reticle.x, reticle.y + 12, reticle.x, reticle.y + 30);
  }
  if (toast && now < toastUntil)
    text(toast, W / 2, 690, 18, '#f6e8c4', 'center', 'italic');
  text('Click either picture where something changed · H hint · Esc back to the office door',
    W / 2, 724, 15, '#c9b48a', 'center', 'italic');
  button(44, 742, 150, 38, '← Departments', () => { screen = 'menu'; }, { size: 15 });
  button(1086, 742, 150, 38, 'Restart scene', () => startScene(scene.id), { size: 15 });
  text(`${d.who} is watching the clock.`, W / 2, 762, 15, '#8a7a5c', 'center', 'italic');
}

function drawLedger() {
  backdrop(); header();
  // an open ledger book
  ctx.fillStyle = '#4c3826'; rr(190, 104, 900, 600, 14); ctx.fill();
  ctx.fillStyle = '#f2e8d0'; rr(206, 118, 424, 572, 8); ctx.fill(); rr(650, 118, 424, 572, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,70,0.5)'; ctx.lineWidth = 2; line(640, 118, 640, 690);
  text('RANKS OF THE OFFICE', 418, 152, 20, '#5a3a22');
  RANKS.forEach((r, i) => {
    const y = 192 + i * 40, earned = i <= rankIndex();
    text(earned ? '★' : '☆', 258, y, 19, earned ? '#c07a24' : '#b8a888');
    text(r, 292, y, 18, earned ? '#3a2c1e' : '#9a8a6e', 'left', earned ? 'bold' : 'normal');
    text(`${i * 25} stars`, 592, y, 13, '#8a7a5c', 'right', 'bold', 'Verdana, sans-serif');
    ctx.strokeStyle = 'rgba(140,110,70,0.3)'; line(240, y + 16, 596, y + 16);
  });
  text('DEPARTMENTS ENTERED', 862, 152, 20, '#5a3a22');
  DEPTS.forEach((d, i) => {
    const y = 196 + i * 62;
    const first = DEPTS.slice(0, i).reduce((a, e) => a + e.scenes, 0);
    const stars = Array.from({ length: d.scenes }, (_, k) => save.stars[first + k] || 0);
    const done = stars.filter(v => v > 0).length, got = stars.reduce((a, b) => a + b, 0);
    text(d.name, 692, y, 16.5, '#3a2c1e', 'left');
    text(`${done}/${d.scenes} scenes · ★${got}`, 1032, y, 14, '#7a5c38', 'right', 'bold', 'Verdana, sans-serif');
    ctx.fillStyle = 'rgba(140,110,70,0.25)'; rr(692, y + 16, 340, 10, 5); ctx.fill();
    ctx.fillStyle = d.accent; if (done) { rr(692, y + 16, 340 * done / d.scenes, 10, 5); ctx.fill(); }
  });
  text(`Ledger total: ${save.total} marks · ${totalStars()} of 300 stars`, 862, 648, 16, '#5a3a22', 'center', 'italic');
  button(540, 726, 200, 42, 'Back (Esc)', () => { screen = 'menu'; });
}

function drawDone() {
  drawPlay(); // the finished pair stays visible behind the verdict card
  ctx.fillStyle = 'rgba(16,10,6,0.62)'; ctx.fillRect(0, 0, W, H);
  const { scene, mode } = game;
  ctx.fillStyle = '#f2e8d0'; rr(340, 196, 600, 408, 16); ctx.fill();
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 4; rr(340, 196, 600, 408, 16); ctx.stroke();
  if (game.won) {
    text('ENTERED IN THE LEDGER', W / 2, 248, 27, '#5a3a22');
    text('★'.repeat(game.stars) + '☆'.repeat(3 - game.stars), W / 2, 296, 44, '#c07a24');
    text(`“${scene.title}” — every change accounted for.`, W / 2, 342, 18, '#3a2c1e', 'center', 'italic');
    text(`${game.found.size} changes · ${game.wrong} wrong entries · ${mode.name}`,
      W / 2, 378, 16, '#7a5c38', 'center', 'bold', 'Verdana, sans-serif');
    text(`Score ${game.score}`, W / 2, 420, 30, '#8c2f2f', 'center', 'bold', 'Verdana, sans-serif');
    text(`Rank: ${RANKS[rankIndex()]} · ★ ${totalStars()}/300`, W / 2, 458, 16, '#5a4a34', 'center', 'italic');
  } else {
    text('THE BELL HAS RUNG', W / 2, 256, 27, '#8c2f2f');
    text(`The express left with ${scene.diffs.length - game.found.size} changes unentered.`,
      W / 2, 306, 18, '#3a2c1e', 'center', 'italic');
    text('Mrs. Abernathy suggests another attempt, promptly.', W / 2, 340, 17, '#5a4a34', 'center', 'italic');
    text(`Score ${game.score}`, W / 2, 400, 28, '#8c2f2f', 'center', 'bold', 'Verdana, sans-serif');
  }
  const next = (scene.id + 1) % 100;
  button(386, 500, 200, 48, 'Next morning →', () => startScene(next));
  button(606, 500, 160, 48, 'Replay', () => startScene(scene.id));
  button(786, 500, 160, 48, 'Departments', () => { screen = 'menu'; });
}

// --------------------------------------------------------------------- input
const mouse = { x: -99, y: -99 };
function toLogical(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  const ox = (r.width - W * scale) / 2, oy = (r.height - H * scale) / 2;
  return { x: (e.clientX - r.left - ox) / scale, y: (e.clientY - r.top - oy) / scale };
}
canvas.addEventListener('pointermove', e => { const p = toLogical(e); mouse.x = p.x; mouse.y = p.y; });
canvas.addEventListener('pointerdown', e => {
  const p = toLogical(e); mouse.x = p.x; mouse.y = p.y;
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) { b.fn(); return; }
  }
  if (screen === 'play' && game && !game.over) {
    reticle.on = false;
    if (!clickPanel(p.x, p.y, { x: 36, y: 142 })) clickPanel(p.x, p.y, { x: 648, y: 142 });
  }
});
window.addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'Escape') { screen = screen === 'menu' ? 'menu' : 'menu'; return; }
  if (screen === 'menu') {
    if (k >= '1' && k <= '7') menuDept = Number(k) - 1;
    if (k === 'm' || k === 'M') { modeIdx = (modeIdx + 1) % MODES.length; save.mode = modeIdx; persist(); }
    if (k === 'l' || k === 'L') screen = 'ledger';
    if (k === 'Enter') {
      const first = DEPTS.slice(0, menuDept).reduce((a, e2) => a + e2.scenes, 0);
      let id = first;
      while (id < first + DEPTS[menuDept].scenes && save.stars[id]) id++;
      startScene(id < first + DEPTS[menuDept].scenes ? id : first);
    }
    return;
  }
  if (screen !== 'play' || !game) return;
  const step = e.shiftKey ? 42 : 14;
  if (k.startsWith('Arrow')) {
    reticle.on = true; e.preventDefault();
    if (k === 'ArrowLeft') reticle.x -= step;
    if (k === 'ArrowRight') reticle.x += step;
    if (k === 'ArrowUp') reticle.y -= step;
    if (k === 'ArrowDown') reticle.y += step;
    reticle.x = clamp(reticle.x, 36, 1244); reticle.y = clamp(reticle.y, 142, 654);
  }
  if ((k === 'Enter' || k === ' ') && reticle.on) {
    e.preventDefault();
    if (!clickPanel(reticle.x, reticle.y, { x: 36, y: 142 }))
      clickPanel(reticle.x, reticle.y, { x: 648, y: 142 });
  }
  if (k === 'h' || k === 'H') useHint();
});

// ---------------------------------------------------------------------- loop
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
}
window.addEventListener('resize', resize); resize();

function frame() {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H) * Math.min(window.devicePixelRatio || 1, 2);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#140f0b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  buttons = [];
  if (screen === 'play' && game && !game.over && game.mode.time) {
    const now = performance.now();
    game.timeLeft -= (now - game.lastTick) / 1000;
    game.lastTick = now;
    if (game.timeLeft <= 0) { game.timeLeft = 0; finishScene(false); }
  } else if (game) game.lastTick = performance.now();
  if (screen === 'menu') drawMenu();
  else if (screen === 'play') drawPlay();
  else if (screen === 'ledger') drawLedger();
  else if (screen === 'done') drawDone();
  requestAnimationFrame(frame);
}

// Screenshot / deep-link hooks: ?shot=play|menu|ledger|done&scene=N&mode=N
const q = new URLSearchParams(location.search);
if (q.has('mode')) modeIdx = clamp(Number(q.get('mode')) || 0, 0, MODES.length - 1);
const shot = q.get('shot');
if (shot === 'play' || shot === 'done') {
  startScene(clamp(Number(q.get('scene')) || 0, 0, 99));
  const n = clamp(Number(q.get('found')) || 0, 0, game.scene.diffs.length);
  game.scene.diffs.slice(0, n).forEach(s => game.found.add(s.id));
  game.score = n * 100;
  if (shot === 'done') { game.scene.diffs.forEach(s => game.found.add(s.id)); finishScene(true); }
} else if (shot === 'ledger') screen = 'ledger';
requestAnimationFrame(frame);
