// One set of blocks tells every story: scroll and the city rebuilds into each project's data.
import * as THREE from 'three';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { CITY, LINES, RIVER } from './scene-data.js';

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 760;
const clamp = v => Math.min(1, Math.max(0, v));
const ease = t => t * t * (3 - 2 * t);
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true,
  // without a real graphics chip this would stutter: the constructor throws and the plain page stays
  failIfMajorPerformanceCaveat: !location.search.includes('force3d'),
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
document.documentElement.classList.add('has3d');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, 1, 6, 260);
scene.add(camera, new THREE.HemisphereLight('#ffffff', '#dfe6ee', 2.6));
const sun = new THREE.DirectionalLight('#fff6e8', 1.9);
sun.position.set(-26, 44, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ color: '#4c566a', opacity: 0.22, depthWrite: false }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
floor.renderOrder = -1;          // always over the river, never fighting it for depth
scene.add(floor);

// ---- the arrangements: x, y, z, width, height, colour ----
const WHITE = new THREE.Color('#fbfcfe');
const lineColor = LINES.map(l => new THREE.Color(l.color));
const city = CITY.map(([x, z, price, line]) => {
  const h = price * 0.017;
  return { x, y: h / 2, z, w: 0.5, h, c: line < 0 ? WHITE : lineColor[line].clone().lerp(WHITE, 0.06), line };
}).sort((a, b) => a.x - b.x);

// seen from above in the last view, the same city needs taller blocks
const cityAbove = city.map(b => ({ ...b, h: b.h * 2, y: b.y * 2 }));

const weeks = window.WEEKS, GREEN = '#6fa062', RED = '#c25a62';
const COL = 3.25, BLOCK = 0.66;
const colX = i => (i - (weeks.length - 1) / 2) * COL;
const bars = [];
weeks.forEach((week, i) => {
  const total = Math.max(1, Math.round(week.paid / 100));
  const caught = Math.round(week.caught / 100);
  for (let k = 0; k < total; k++) bars.push({
    x: colX(i) + (k % 4 - 1.5) * BLOCK, y: (Math.floor(k / 4) + 0.5) * BLOCK, z: 0,
    w: BLOCK * 0.92, h: BLOCK * 0.92, c: new THREE.Color(k < caught ? GREEN : caught === 0 && total > 50 ? RED : '#fbfcfe'),
  });
});

// a stack of n boxes, `across` wide, with its left edge at x
const stack = (n, x, across, size, color) => Array.from({ length: n }, (_, k) => ({
  x: x + ((k % across) + 0.5) * size, y: (Math.floor(k / across) + 0.5) * size, z: 0, w: size * 0.92, h: size * 0.92, c: new THREE.Color(color(k)),
}));
// one meaning per colour: green is good, red is bad, blue and white are neither
const BLUE = '#5e81ac', PLAIN = '#fbfcfe';
// how long payment takes: % of items paid in each 4 weeks after ordering (Aalen-Johansen, sql/08_throughput.sql); half are paid by day 85
const WAIT = [5, 16, 27, 22, 17, 4, 9], waitX = i => (i - 3) * 6.6;
let paidSoFar = 0;
const waits = WAIT.flatMap((n, i) => { const start = paidSoFar; paidSoFar += n; return stack(n, waitX(i) - 2.1, 3, 1.4, k => (start + k < 50 ? BLUE : PLAIN)); });
// slow items by supplier, in hundreds: the top five, then the other 1,000 (reports/policy_extras.md)
const VENDORS = [20, 15, 9, 9, 5, 56], vendorX = i => (i < 5 ? -18 + i * 6 : 15.5);
const vendors = VENDORS.flatMap((n, i) => stack(n, vendorX(i) - (i < 5 ? 1.5 : 3.75), i < 5 ? 2 : 5, 1.5, () => (i < 5 ? RED : PLAIN)));
// % of payments by weekday (reports/da.md): Thursday, Friday, the rest
const DAYS = [76, 19, 5], dayX = i => (i - 1) * 14;
const paydays = DAYS.flatMap((n, i) => stack(n, dayX(i) - 5.6, 8, 1.4, () => (i < 2 ? BLUE : PLAIN)));
// % of model warnings that go to suppliers who are usually slow (reports/terms_alarms.md)
const ALARMS = [79, 21], alarmX = i => (i ? 10 : -7);
const alarms = ALARMS.flatMap((n, i) => stack(n, alarmX(i) - (i ? 2.8 : 5.6), i ? 4 : 8, 1.4, () => (i ? PLAIN : RED)));

// 411 correct calls: six agents of 4x4x4 blocks and a 3x3x3 router. The 19 wrong ones drift loose.
const AGENTS = ['tax', 'expense', 'assets', 'planning', 'advice', 'report'];
const hub = new THREE.Vector3(0, 10, 0);
const spokes = () => AGENTS.map((_, i) => {
  const a = Math.PI / 2 + ((i + 0.5) / 6) * Math.PI * 2;
  return phone() ? new THREE.Vector3(Math.cos(a) * 7.2, 10 + Math.sin(a) * 9.5, 0) : new THREE.Vector3(Math.cos(a) * 15, 10 + Math.sin(a) * 6.6, 0);
});
let nodes = spokes();
const calls = [];
const cube = (n, node, color) => {
  for (let i = 0; i < n ** 3; i++) calls.push({
    node, ox: (i % n - (n - 1) / 2) * 0.8, oy: (Math.floor(i / n) % n - (n - 1) / 2) * 0.8, oz: (Math.floor(i / n / n) - (n - 1) / 2) * 0.8,
    w: 0.74, h: 0.74, c: new THREE.Color(color),
  });
};
['#8fb07c', '#a3be8c', '#8fb07c', '#a3be8c', '#8fb07c', '#a3be8c'].forEach((c, i) => cube(4, i, c));
cube(3, -1, '#3b4252');
for (let i = 0; i < 19; i++) calls.push({
  loose: i, w: 0.74, h: 0.74, c: new THREE.Color(RED),
  x: Math.sin(i * 2.4) * (4 + (i % 5) * 2), y: 10 + Math.cos(i * 2.4) * (2.8 + (i % 4)), z: 3 + (i % 3),
});

const N = Math.max(city.length, bars.length, calls.length);
const RUNS = 4, TEAM = 6, LAST = 7;      // where the weekly runs, the AI team and the last city sit in `forms`
const hidden = { x: 0, y: -1, z: 0, w: 0, h: 0, c: WHITE };
const forms = [city, waits, vendors, paydays, bars, alarms, calls, cityAbove].map(f => Array.from({ length: N }, (_, i) => f[i] ?? hidden));
const blocks = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.07), new THREE.MeshLambertMaterial(), N);
blocks.castShadow = blocks.receiveShadow = true;
blocks.frustumCulled = false;
scene.add(blocks);

// ---- the city's lines, trains and river ----
const town = new THREE.Group();
scene.add(town);
const fades = [];
const flat = (color, extra) => { const m = new THREE.MeshLambertMaterial({ color, transparent: true, ...extra }); fades.push(m); return m; };
const river = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z)));
const bank = [], index = [];
const STEPS = 260;
for (let i = 0; i <= STEPS; i++) {
  const p = river.getPointAt(i / STEPS), t = river.getTangentAt(i / STEPS);
  bank.push(p.x - t.z * 0.42, 0.02, p.z + t.x * 0.42, p.x + t.z * 0.42, 0.02, p.z - t.x * 0.42);
  if (i < STEPS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
}
const water = new THREE.BufferGeometry();
water.setAttribute('position', new THREE.Float32BufferAttribute(bank, 3));
water.setIndex(index);
const riverPaint = new THREE.MeshBasicMaterial({ color: '#9db8d2', transparent: true, depthWrite: false, side: THREE.DoubleSide });
fades.push(riverPaint);
const stream = new THREE.Mesh(water, riverPaint);
stream.renderOrder = -2;
town.add(stream);

const trainShape = new RoundedBoxGeometry(1.05, 0.34, 0.3, 2, 0.1);
const rails = LINES.map((line, n) => {
  const y = 0.14 + n * 0.012;       // lines that share a track sit at slightly different heights
  const paint = flat(line.color);
  const trains = [];
  line.runs.forEach(run => {
    const path = new THREE.CurvePath();
    for (let i = 1; i < run.length; i++) {
      const a = new THREE.Vector3(run[i - 1][0], y, run[i - 1][1]), b = new THREE.Vector3(run[i][0], y, run[i][1]);
      if (a.distanceTo(b) > 0.01) path.add(new THREE.LineCurve3(a, b));
    }
    const length = path.getLength();
    if (!length) return;
    town.add(new THREE.Mesh(new THREE.TubeGeometry(path, Math.ceil(length * 3), 0.1, 6), paint));
    if (length > 5) for (let k = 0; k < Math.ceil(length / 16); k++) {
      const train = new THREE.Mesh(trainShape, flat('#fbfcfe'));
      train.castShadow = true;
      town.add(train);
      trains.push({ train, path, length, at: k * 16 });
    }
  });
  return { id: line.id, paint, trains };
});

// ---- links between the router and its agents ----
const web = new THREE.Group();
scene.add(web);
const linkPaint = new THREE.MeshBasicMaterial({ color: '#3b4252', transparent: true });
const pulsePaint = new THREE.MeshBasicMaterial({ color: '#5e81ac', transparent: true });
const links = AGENTS.map(() => new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 6), linkPaint));
const pulses = AGENTS.map(() => new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), pulsePaint));
web.add(...links, ...pulses);
function placeLinks() {
  nodes = spokes();
  links.forEach((link, i) => {
    const span = nodes[i].clone().sub(hub);
    link.position.copy(hub).addScaledVector(span, 0.5);
    link.scale.y = span.length();
    link.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), span.normalize());
  });
}

// ---- project tiles floating in the opening view ----
function icon(bg, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  draw(g);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
const art = [
  ['#5e81ac', g => { [[58, 90], [104, 60], [150, 120], [196, 30]].forEach(([x, h], i) => { g.fillStyle = i === 3 ? '#ebcb8b' : '#fff'; const t = i === 3 ? 140 : h; g.beginPath(); g.roundRect(x - 16, 196 - t, 32, t, 8); g.fill(); }); }],
  ['#7f9f6b', g => { g.beginPath(); g.roundRect(44, 58, 168, 112, 34); g.fill(); g.beginPath(); g.moveTo(84, 160); g.lineTo(80, 208); g.lineTo(128, 166); g.fill(); g.fillStyle = '#7f9f6b'; [92, 128, 164].forEach(x => { g.beginPath(); g.arc(x, 114, 11, 0, 7); g.fill(); }); }],
  ['#d08770', g => { g.beginPath(); g.roundRect(62, 92, 56, 116, 8); g.roundRect(130, 48, 64, 160, 8); g.fill(); g.fillStyle = '#d08770'; for (let y = 68; y < 190; y += 30) [146, 168].forEach(x => g.fillRect(x, y, 12, 14)); for (let y = 110; y < 190; y += 30) [74, 95].forEach(x => g.fillRect(x, y, 11, 14)); }],
];
const tiles = art.map(([bg, draw]) => {
  const side = new THREE.MeshLambertMaterial({ color: bg });
  const tile = new THREE.Group();
  tile.add(new THREE.Mesh(new RoundedBoxGeometry(1, 1, 0.34, 5, 0.16), side));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.78), new THREE.MeshBasicMaterial({ map: icon(bg, draw) }));
  face.position.z = 0.172;
  tile.add(face);
  camera.add(tile);
  return tile;
});
const tileLinks = [...document.querySelectorAll('.tile')];
// a tile takes the reader to where that project's blocks have landed, not to the start of their flight
tileLinks.forEach(link => link.addEventListener('click', e => {
  e.preventDefault();
  const stage = document.querySelector(link.hash);
  scrollTo({ top: stage.offsetTop + innerHeight * 0.8, behavior: still ? 'instant' : 'smooth' });
}));

// ---- camera views: target, box to fit, tilt (degrees), vertical shift of the picture ----
const views = [
  { t: [0, 0, 1], w: 36, h: 25, tilt: 29, turn: -0.3, shift: 0.2, bg: '#c7dbe6' },
  { t: [0, 7.5, 0], w: 52, h: 41, tilt: 8, turn: -0.08, shift: 0.035, bg: '#f0e0bd' },
  { t: [0, 7.5, 0], w: 52, h: 41, tilt: 8, turn: 0.09, shift: 0.035, bg: '#f7dfd0' },
  { t: [0, 7.5, 0], w: 52, h: 41, tilt: 8, turn: -0.08, shift: 0.035, bg: '#dfdcec' },
  { t: [0, 7.5, 0], w: 52, h: 41, tilt: 8, turn: 0.09, shift: 0.035, bg: '#cde4e2' },
  { t: [0, 7, 0], w: 44, h: 41, tilt: 8, turn: -0.08, shift: 0.035, bg: '#f5e8b8' },
  { t: [0, 9.2, 0], w: 44, h: 41, tilt: 6, turn: -0.1, shift: 0.05, bg: '#dbe5d5' },
  { t: [1, 0, 0], w: 46, h: 56, tilt: 52, turn: 0, shift: 0.05, bg: '#c7dbe6' },
];
const narrow = [{ w: 19, h: 34, shift: 0.17 }, { w: 48, h: 40, shift: 0.05 }, { w: 42, h: 40, shift: 0.05 }, { w: 43, h: 40, shift: 0.05 }, { w: 44, h: 40, shift: 0.05 }, { w: 34, h: 42, shift: 0.05 }, { w: 24, h: 54, shift: 0.06 }, { w: 42, h: 70, shift: 0 }];
const viewAt = i => ({ ...views[i], ...(phone() ? narrow[i] : null) });
const colors = views.map(v => new THREE.Color(v.bg));
const mix = (a, b, t) => a + (b - a) * t;

// ---- where the reader is: 0 city, 1 to 5 the payment story, 6 agents, 7 city again ----
const stages = [...document.querySelectorAll('.act')];
const steps = [...document.querySelectorAll('.stepper a')];
steps.forEach(link => link.addEventListener('click', e => {
  e.preventDefault();
  scrollTo({ top: document.querySelector(link.hash).offsetTop + innerHeight * 0.55, behavior: still ? 'instant' : 'smooth' });
}));
const pins = stages.map(el => el.querySelector('.pin .wrap'));
const covers = [...document.querySelectorAll('.reading, .skills')];
function progress() {
  const now = Math.max(0, steps.findLastIndex(s => document.querySelector(s.hash).getBoundingClientRect().top < innerHeight * 0.4));
  steps.forEach((s, i) => { if (i === now) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); });
  return stages.reduce((sum, el, i) => {
    const top = el.getBoundingClientRect().top / innerHeight, start = i ? 0.95 : 0.7;
    pins[i].style.opacity = clamp(1.2 - top * 5);       // words appear once they reach their place
    return sum + clamp((start - top) / (start + 0.5));
  }, 0);
}
const covered = () => covers.some(el => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= innerHeight; });

// ---- pointer: the city ripples like water ----
const mouse = { x: 0, y: 0 }, lean = { x: 0, y: 0 };
const ripples = [], poke = { x: 0, y: 0, now: 0, goal: 0 };
const front = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
function ripple(event, power) {
  ray.setFromCamera(new THREE.Vector2((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / innerHeight) * 2), camera);
  if (shown > 0.5 && shown < LAST - 0.5) {            // the stacks stand upright, so waves run over their face
    if (!ray.ray.intersectPlane(front, hit)) return;
    poke.x = hit.x; poke.y = hit.y; poke.goal = 1;
    if (power > 1) ripples.push({ x: hit.x, y: hit.y, at: clock, power, face: true });
  } else if (ray.ray.intersectPlane(ground, hit)) ripples.push({ x: hit.x, z: hit.z, at: clock, power });
  if (ripples.length > 10) ripples.shift();
}
let lastRipple = 0;
if (!still) {
  addEventListener('pointermove', e => {
    mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5;
    if (shown > 0.5 && shown < LAST - 0.5) ripple(e, 0.45);
    else if (clock - lastRipple > 0.16) { lastRipple = clock; ripple(e, 0.45); }
  }, { passive: true });
  addEventListener('pointerdown', e => ripple(e, 1.5), { passive: true });
  for (const end of ['pointerup', 'pointercancel']) addEventListener(end, e => { if (e.pointerType !== 'mouse') poke.goal = 0; }, { passive: true });
  document.addEventListener('pointerleave', () => { poke.goal = 0; });
}

let picked = -1;
document.addEventListener('line', e => { picked = LINES.findIndex(l => l.id === e.detail); });

// ---- labels pinned to points in the scene ----
const at = (selector, stage, point) => [...document.querySelectorAll(selector)].map((el, i) => ({ el, stage, point: () => point(i) }));
const labels = [
  ...at('.wait', 1, i => new THREE.Vector3(waitX(i), -0.9, 0)),
  ...at('.vendor', 2, i => new THREE.Vector3(vendorX(i), -0.9, 0)),
  ...at('.payday', 3, i => new THREE.Vector3(dayX(i), -0.9, 0)),
  ...at('.alarm', 5, i => new THREE.Vector3(alarmX(i), -0.9, 0)),
  ...at('.week', RUNS, i => new THREE.Vector3(colX(i), -0.9, 0)),
  ...at('.miss', RUNS, () => new THREE.Vector3(colX(11) - 2 * BLOCK, document.querySelector('#labels.dense') ? 15.3 : 12, 0)),
  ...at('.agent', TEAM, i => nodes[i].clone().add(new THREE.Vector3(0, -2.7, 0))),
  ...at('.hub', TEAM, () => hub.clone().add(new THREE.Vector3(0, -2.1, 0))),
];

const dummy = new THREE.Object3D(), tint = new THREE.Color(), spot = new THREE.Vector3(), axis = new THREE.Vector3(0, 1, 0);
const pose = { x: 0, y: 0, z: 0 };
const faded = new THREE.Color('#eef2f6');
let shown = progress(), clock = 0, last = performance.now(), width = 0, height = 0, highlight = 0;

function resize() {
  width = canvas.clientWidth; height = canvas.clientHeight;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  fits.length = 0;
  placeLinks();
}

// ---- keep the stacks between the words above and below them, whatever the screen, language or font ----
const lens = new THREE.PerspectiveCamera(), fits = [];
const reach = v => { const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); return Math.max(v.h / 2 / half, v.w / 2 / (half * camera.aspect)); };
function outline(i, v, dist) {          // the picture's edges in pixels, before any shift
  const tilt = THREE.MathUtils.degToRad(v.tilt), box = { top: Infinity, bottom: -Infinity, left: Infinity, right: -Infinity };
  const add = (x, y, up, down, side) => { box.top = Math.min(box.top, y - up); box.bottom = Math.max(box.bottom, y + down); box.left = Math.min(box.left, x - side); box.right = Math.max(box.right, x + side); };
  lens.fov = camera.fov; lens.aspect = camera.aspect; lens.updateProjectionMatrix();
  lens.position.set(v.t[0] + Math.sin(v.turn) * Math.cos(tilt) * dist, v.t[1] + Math.sin(tilt) * dist, v.t[2] + Math.cos(v.turn) * Math.cos(tilt) * dist);
  lens.lookAt(v.t[0], v.t[1], v.t[2]); lens.updateMatrixWorld();
  const flat = p => { p.project(lens); return [(p.x / 2 + 0.5) * width, (0.5 - p.y / 2) * height]; };
  const size = (height / 2) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist);      // pixels in one unit
  for (const b of forms[i]) {
    if (b.w < 0.1 || b.loose !== undefined) continue;
    locate(b);
    const [x, y] = flat(new THREE.Vector3(pose.x, pose.y, pose.z)), r = (b.h / 2) * size;
    add(x, y, r, r, (b.w / 2) * size);
  }
  for (const l of labels) if (l.stage === i && l.el.offsetWidth) {
    const [x, y] = flat(l.point()), miss = l.el.classList.contains('miss');
    add(x, y, miss ? 18 : 0, miss ? 0 : l.el.offsetHeight, miss ? 0 : l.el.offsetWidth / 2);
  }
  return box;
}
function fitted(i) {
  const v = viewAt(i);
  if (i === 0 || i === LAST) return { ...v, dist: reach(v) };
  if (fits[i]) return fits[i];
  const pin = stages[i - 1].querySelector('.pin'), top0 = pin.getBoundingClientRect().top;
  const top = pin.querySelector('header').getBoundingClientRect().bottom - top0 + 10, bottom = pin.querySelector('.facts').getBoundingClientRect().top - top0 - 10;
  const holder = document.querySelector('#labels');
  if (i === RUNS) holder.classList.remove('dense');
  let dist = reach(v), box = outline(i, v, dist);
  for (let n = 0; n < 8; n++) {
    if (i === RUNS && !holder.classList.contains('dense')) {      // no room for every date: show every other one
      const gap = (colX(1) - colX(0)) * (height / 2) / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * dist);
      const widest = Math.max(...labels.filter(l => l.stage === RUNS && l.el.classList.contains('week')).map(l => l.el.offsetWidth));
      if (gap < widest + 6) { holder.classList.add('dense'); box = outline(i, v, dist); }
    }
    const k = Math.min(1, Math.max(0.3, (bottom - top) / (box.bottom - box.top)), (width - 8) / (box.right - box.left));
    if (k > 0.995) break;
    dist /= k; box = outline(i, v, dist);
  }
  let move = v.shift * height;
  move = Math.max(top - box.top, Math.min(bottom - box.bottom, move));
  (window.sceneBox ??= [])[i] = { top: box.top + move, bottom: box.bottom + move, from: top, to: bottom };      // read by the tests
  return (fits[i] = { ...v, dist, shift: move / height });
}
const refit = new ResizeObserver(() => { fits.length = 0; });
stages.forEach(el => el.querySelectorAll('header, .facts').forEach(part => refit.observe(part)));

function locate(b) {
  if (b.node === undefined) {
    pose.x = b.x; pose.y = b.y; pose.z = b.z;
    if (b.loose !== undefined) { pose.y += Math.sin(clock * 0.8 + b.loose) * 0.5; if (phone()) pose.x *= 0.6; }
    return;
  }
  const c = b.node < 0 ? hub : nodes[b.node];
  spot.set(b.ox, b.oy, b.oz).applyAxisAngle(axis, 0.6 + Math.sin(clock * 0.4 + b.node) * 0.35);
  pose.x = c.x + spot.x; pose.y = c.y + spot.y; pose.z = c.z + spot.z;
}

function moveBlocks(from, to, t) {
  const cityness = from === 0 ? 1 - t : to === LAST ? t : 0;
  for (let i = 0; i < N; i++) {
    const a = forms[from][i], b = forms[to][i];
    const k = ease(clamp(t * 1.5 - (i / N) * 0.5));       // blocks leave one after another
    locate(a); const ax = pose.x, ay = pose.y, az = pose.z;
    locate(b);
    let y = mix(ay, pose.y, k) + Math.sin(k * Math.PI) * (3 + (i % 7));
    let w = mix(a.w, b.w, k);
    let h = mix(a.h, b.h, k);
    const x = mix(ax, pose.x, k); let z = mix(az, pose.z, k) + Math.sin(k * Math.PI) * ((i % 5) - 2);
    tint.copy(a.c).lerp(b.c, k);
    if (cityness > 0.5) {
      for (const r of ripples) {
        if (r.face) continue;
        const d = Math.hypot(x - r.x, z - r.z), front = (clock - r.at) * 9 - d;
        if (front > 0 && front < 9) y += Math.sin(front * 1.4) * Math.exp(-front * 0.45 - d * 0.13) * r.power;
      }
      const line = (from === 0 ? a : b).line;
      if (highlight > 0.01 && line !== picked) { tint.lerp(faded, highlight * 0.85); h *= 1 - highlight * 0.75; y -= (b.h * highlight * 0.75) / 2; }
    }
    let lift = 0;
    if (cityness < 0.1 && w > 0.1) {
      const gap = (x - poke.x) ** 2 + (y - poke.y) ** 2;
      lift = Math.exp(-gap / 7) * poke.now;
      for (const r of ripples) {
        if (!r.face) continue;
        const d = Math.hypot(x - r.x, y - r.y), run = (clock - r.at) * 16 - d;
        if (run > 0 && run < 9) lift += Math.sin(run * 0.9) * Math.exp(-run * 0.4 - d * 0.06) * r.power;
      }
      z += lift * 2.6; w *= 1 + lift * 0.1; h *= 1 + lift * 0.1;
    }
    dummy.position.set(x, y, z);
    dummy.rotation.set(Math.sin(k * Math.PI) * (i % 3) - lift * 0.25, Math.sin(k * Math.PI) * 2 + lift * 0.35, 0);
    dummy.scale.set(w || 1e-4, h || 1e-4, w || 1e-4);
    dummy.updateMatrix();
    blocks.setMatrixAt(i, dummy.matrix);
    blocks.setColorAt(i, tint);
  }
  blocks.instanceMatrix.needsUpdate = blocks.instanceColor.needsUpdate = true;
  return cityness;
}

// slow device: first draw fewer pixels, then stop redrawing shadows
let slow = 0, step = 0;
function pace(dt) {
  slow = dt > 0.034 ? slow + 1 : Math.max(0, slow - 1);
  if (slow < 45 || step > 1) return;
  slow = 0;
  if (step++ === 0) { renderer.setPixelRatio(1); width = 0; } else { renderer.shadowMap.enabled = false; floor.visible = false; blocks.material.needsUpdate = true; }
}

function frame(now) {
  requestAnimationFrame(frame);
  const goal = progress();
  if (document.hidden || covered()) { last = now; shown = goal; return; }     // nothing to see: rest
  if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
  last = now;
  pace(dt);
  if (!still) clock += dt;
  shown = still ? Math.round(goal) : mix(shown, goal, 1 - Math.exp(-dt * 7));
  const from = Math.min(LAST - 1, Math.floor(shown)), t = shown - from, e = ease(t);
  poke.now = mix(poke.now, poke.goal, 1 - Math.exp(-dt * 8));
  highlight = mix(highlight, picked >= 0 && shown > LAST - 0.4 ? 1 : 0, still ? 1 : 1 - Math.exp(-dt * 6));

  const cityness = moveBlocks(from, from + 1, t);
  const townShow = clamp(cityness * 2 - 1);
  town.visible = townShow > 0.01;
  fades.forEach(m => { m.opacity = townShow; });
  rails.forEach((r, i) => {
    if (i !== picked) r.paint.opacity = townShow * (1 - highlight * 0.8);
    r.trains.forEach(({ train, path, length, at }) => {
      const loop = (clock * 1.6 + at) % (length * 2), u = clamp((loop < length ? loop : 2 * length - loop) / length);
      path.getPointAt(u, train.position);
      path.getTangentAt(u, spot);
      train.position.y = 0.36;
      train.rotation.y = -Math.atan2(spot.z, spot.x);
    });
  });
  const webShow = clamp(1 - Math.abs(shown - TEAM) * 4);
  web.visible = webShow > 0.01;
  linkPaint.opacity = webShow * 0.55; pulsePaint.opacity = webShow;
  pulses.forEach((p, i) => p.position.lerpVectors(hub, nodes[i], (clock * 0.45 + i * 0.37) % 1));

  const a = fitted(from), b = fitted(from + 1);
  lean.x = mix(lean.x, mouse.x, 0.05); lean.y = mix(lean.y, mouse.y, 0.05);
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const dist = mix(a.dist, b.dist, e), tilt = THREE.MathUtils.degToRad(mix(a.tilt, b.tilt, e) + lean.y * 5);
  const turn = mix(a.turn, b.turn, e) + lean.x * 0.25 + (cityness ? Math.sin(clock * 0.12) * 0.08 * cityness : 0);
  spot.set(mix(a.t[0], b.t[0], e), mix(a.t[1], b.t[1], e), mix(a.t[2], b.t[2], e));
  camera.position.set(spot.x + Math.sin(turn) * Math.cos(tilt) * dist, spot.y + Math.sin(tilt) * dist, spot.z + Math.cos(turn) * Math.cos(tilt) * dist);
  camera.lookAt(spot);
  camera.setViewOffset(width, height, 0, -mix(a.shift, b.shift, e) * height, width, height);
  tint.copy(colors[from]).lerp(colors[from + 1], e);
  tint.lerp(WHITE, Math.sin(e * Math.PI) * 0.35);          // pass through light, not mud
  renderer.setClearColor(tint);

  // tiles sit at fixed places on the screen, in front of the city
  const gone = clamp(scrollY / (innerHeight * 0.6));
  document.querySelector('.intro').classList.toggle('away', gone > 0.7);
  const depth = 12, tall = half * depth * 2, wide = tall * camera.aspect, small = phone();
  tiles.forEach((tile, i) => {
    tile.visible = gone < 0.9;
    if (!tile.visible) return;
    const size = small ? wide * 0.19 : tall * 0.14;
    const x = small ? (i - 1) * 0.31 : (i - 1) * 0.17, y = small ? -0.33 : -0.3;
    const hover = tileLinks[i].matches(':hover, :focus-visible') ? 1 : 0;
    tile.userData.up = mix(tile.userData.up ?? 0, hover, 0.15);
    const up = tile.userData.up;
    tile.position.set(x * wide, (y + mix(a.shift, b.shift, e)) * tall + Math.sin(clock * 1.3 + i * 1.7) * size * 0.07 + up * size * 0.12, -depth);
    tile.rotation.set(0.12 + lean.y * 0.5 + Math.sin(clock + i) * 0.06, lean.x * 0.9 + Math.sin(clock * 0.8 + i * 2) * 0.2 * (1 - up), Math.sin(clock * 0.7 + i) * 0.05);
    tile.scale.setScalar(size * (1 + up * 0.12) * (1 - ease(gone)) || 1e-4);
    const link = tileLinks[i];
    link.style.width = link.style.height = `${(size / tall) * height * 1.25}px`;
    link.style.left = `${(0.5 + x) * width}px`;
    link.style.top = `${(0.5 - y) * height}px`;
  });

  renderer.render(scene, camera);
  window.sceneAt = +shown.toFixed(2);          // read by the tests
  labels.forEach(({ el, stage, point }) => {
    const show = clamp(1 - Math.abs(shown - stage) * 6);
    el.style.opacity = show;
    if (!show) return;
    spot.copy(point()).project(camera);
    el.style.transform = `translate(${(spot.x / 2 + 0.5) * width}px, ${(0.5 - spot.y / 2) * height}px) translateX(${el.classList.contains('miss') ? -100 : -50}%)`;
  });
}
resize();
requestAnimationFrame(frame);
