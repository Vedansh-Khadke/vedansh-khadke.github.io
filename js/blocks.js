// One set of 111 blocks travels down the page: 75 months (Mar 2020 to May 2026)
// plus 36 for the time spent in each role. Every section gives the blocks a
// shape, and scroll position alone decides where they are, so it all reverses.
import * as THREE from '../assets/vendor/three.module.min.js';
import { RoundedBoxGeometry } from '../assets/vendor/RoundedBoxGeometry.js';

const BASE = 0, ACCENT = 1, SIGNAL = 2, INK = 3;
const DEPTH = 7000;
const clamp01 = v => Math.max(0, Math.min(1, v));
const smooth = t => t * t * (3 - 2 * t);

export function start(page) {
  const canvas = document.getElementById('blocks');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1000, 13000);
  camera.position.z = DEPTH;
  const sky = new THREE.HemisphereLight(0xffffff, 0x8899a5, 1.7);
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-0.45, 0.8, 1);
  scene.add(sky, sun);

  const extra = page.roles.reduce((n, r) => n + r.to - r.from + 1, 0);
  const N = page.months + extra;
  const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, .1), new THREE.MeshStandardMaterial({ roughness: .62 }), N);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const $ = s => document.querySelector(s);
  const at = {};
  document.querySelectorAll('[data-anchor]').forEach(el => { at[el.dataset.anchor] = el; });
  const rnd = i => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  let W = 0, H = 0, vh = 0, keys = [], colours = [];

  /* ---- shape buffers ---- */
  const make = () => ({ p: new Float32Array(N * 3), s: new Float32Array(N * 3), q: new THREE.Quaternion(), c: new Uint8Array(N) });
  const A = make(), B = make(), T = make();
  const perfs = [...document.querySelectorAll('.perf')], look = { x: 0, y: 0 };
  let shape = page.shape, was = null, swap = page.still ? 1 : 0, clock0 = 0;
  const v = new THREE.Vector3(), e = new THREE.Euler();
  function box(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - W / 2, y: H / 2 - (r.top + r.height / 2), w: r.width, h: r.height };
  }
  function turn(o, pitch, yaw) { o.q.setFromEuler(e.set(pitch, yaw, 0, 'XYZ')); }
  function put(o, i, b, x, y, z, sx, sy, sz, c) {
    v.set(x, y, z).applyQuaternion(o.q);
    o.p[i * 3] = b.x + v.x; o.p[i * 3 + 1] = b.y + v.y; o.p[i * 3 + 2] = v.z;
    o.s[i * 3] = sx; o.s[i * 3 + 1] = sy; o.s[i * 3 + 2] = sz;
    o.c[i] = c;
  }

  /* ---- glyphs: strokes cut into cells, using as many blocks as fit ---- */
  // Hero pictures, one row per string.
  const PICTURES = {
    face: ['..##.....##..', '..##.....##..', '..##.....##..', '.............', '.............', '##.........##', '##.........##', '.##.......##.', '..###...###..', '...#######...', '....#####....'],
    ask: ['..#####..', '.#######.', '#########', '###...###', '###...###', '......###', '.....####', '....####.', '...####..', '...###...', '...###...', '.........', '...###...', '...###...', '...###...'],
    three: ['.#######.', '#########', '###...###', '......###', '......###', '...#####.', '...#####.', '......###', '......###', '###...###', '#########', '.#######.'],
    headset: ['....#####....', '..###...###..', '.##.......##.', '##.........##', '##.........##', '####.....####', '####.....####', '####.....####', '####.....####', '..........##.', '.......####..', '......##.....'],
    pin: ['...#####...', '.#########.', '.####.####.', '####...####', '####...####', '.####.####.', '.#########.', '..#######..', '...#####...', '....###....', '....###....', '.....#.....']
  };
  const picture = rows => {
    const w = rows[0].length, h = rows.length;
    return { w, h, cell: 1, cells: rows.flatMap((row, y) => [...row].map((c, x) => c === '#' && [x - (w - 1) / 2, (h - 1) / 2 - y, y, 0]).filter(Boolean)) };
  };
  const GLYPH = {
    tick: { strokes: [[[-.42, 0], [-.12, -.3], [.44, .32]]], weight: .085, w: 1.06, h: .82 },
    prompt: { strokes: [[[-.7, .32], [-.32, 0], [-.7, -.32]], [[-.08, -.34], [.66, -.34]]], weight: .085, w: 1.6, h: .86 }
  };
  for (const k in PICTURES) GLYPH[k] = picture(PICTURES[k]);
  const near = (px, py, a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    const t = l ? clamp01(((px - a[0]) * dx + (py - a[1]) * dy) / l) : 0;
    return [Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy), t];
  };
  for (const g of Object.values(GLYPH)) if (g.strokes) {
    for (let cell = .03; ; cell += .0015) {
      const cells = [];
      const nx = Math.ceil(g.w / cell / 2), ny = Math.ceil(g.h / cell / 2);
      for (let iy = -ny; iy <= ny; iy++) for (let ix = -nx; ix <= nx; ix++) {
        const x = ix * cell, y = iy * cell;
        let best = 9, order = 0, part = 0, run = 0;
        g.strokes.forEach((s, k) => { for (let j = 1; j < s.length; j++) { const [d, t] = near(x, y, s[j - 1], s[j]); if (d < best) { best = d; order = run + j + t; part = k; } } run += s.length; });
        if (best <= g.weight) cells.push([x, y, order, part]);
      }
      if (cells.length <= N) { g.cells = cells.sort((a, b) => a[2] - b[2]); g.cell = cell; break; }
    }
  }
  function glyph(o, el, g, colour, yaw, pitch = 0) {
    const b = box(el), k = Math.min(b.w / g.w, b.h / g.h), cell = g.cell * k, n = g.cells.length, full = Math.max(1, Math.round(N / n - .24));
    turn(o, pitch, yaw);
    for (let i = 0; i < N; i++) {
      // blocks left over after the last full layer sit inside the front one
      const m = i % n, deep = Math.floor(i / n), layer = deep < full ? deep : 0, c = cell * (deep < full ? 1 : .7), [x, y, , part] = g.cells[m];
      put(o, i, b, x * k, y * k, (rnd(m) - .5) * cell * .3 - layer * cell, c * .92, c * .92, c * .92, colour(part));
    }
  }

  /* ---- one shape per section ---- */
  const through = el => { const r = el.getBoundingClientRect(); return clamp01((vh - r.top) / (vh + r.height)) - .5; };
  const FILL = {
    // the picture that goes with the current answer; swaps block by block
    hero(o) {
      const yaw = -.42 + look.x * .7 + scrollY / vh * .7, pitch = .08 + look.y * .35;
      glyph(o, at.hero, GLYPH[shape], () => INK, yaw, pitch);
      if (swap >= 1) return;
      const b = box(at.hero);
      if (was) glyph(T, at.hero, GLYPH[was], () => INK, yaw, pitch);
      for (let n = 0; n < N; n++) {
        const n3 = n * 3, r = rnd(n + 31), k = smooth(clamp01(swap * 1.5 - r * .5)), hump = Math.sin(k * Math.PI);
        for (let c = 0; c < 3; c++) {
          const from = was ? T.p[n3 + c] : [b.x + (r - .5) * b.w * 2.4, b.y + b.h * (.9 + rnd(n + 5)), 0][c];
          o.p[n3 + c] = from + (o.p[n3 + c] - from) * k + (was ? hump * (rnd(n * 3 + c) - .5) * b.w * .55 : 0);
          const size = was ? T.s[n3 + c] : 0;
          o.s[n3 + c] = size + (o.s[n3 + c] - size) * k;
        }
      }
    },
    // the perforation between each ticket and its stub
    cards(o) {
      turn(o, 0, 0);
      const ends = perfs.map(p => [box(p.firstElementChild), box(p.lastElementChild)]), per = Math.ceil(N / ends.length);
      for (let i = 0; i < N; i++) {
        const [a, z] = ends[Math.floor(i / per)], t = (i % per) / (per - 1), s = Math.min(7, Math.hypot(a.x - z.x, a.y - z.y) / per * .8);
        put(o, i, { x: a.x + (z.x - a.x) * t, y: a.y + (z.y - a.y) * t }, 0, 0, 0, s, s, s, ACCENT);
      }
    },
    // the links of the project map
    map(o) {
      const r = at.map.getBoundingClientRect(), b = { x: 0, y: 0 }, E = page.graph.edges, per = Math.ceil(N / E.length);
      turn(o, 0, 0);
      for (let i = 0; i < N; i++) {
        const d = E[i % E.length], t = (Math.floor(i / E.length) + .5) / per;
        const x = d.a.x + (d.b.x - d.a.x) * t, y = d.a.y + (d.b.y - d.a.y) * t, s = d.lit ? 11 : 8;
        put(o, i, b, r.left + x - W / 2, H / 2 - r.top - y, 0, s, s, s, d.lit ? ACCENT : BASE);
      }
    },
    // a frame round the pinned window that fills as you read the projects
    work(o) {
      if (at.workrule.offsetHeight) {
        const b = box(at.workrule), cols = Math.ceil(N / 3), step = b.w / cols, s = step * .74;
        turn(o, 0, 0);
        for (let i = 0; i < N; i++) put(o, i, b, (Math.floor(i / 3) - (cols - 1) / 2) * step, (1 - i % 3) * step, 0, s, s, s, i / N < page.workFill ? SIGNAL : BASE);
        return;
      }
      const b = box(at.work), w = b.w + 34, h = b.h + 34, len = 2 * (w + h);
      turn(o, 0, 0);
      for (let i = 0; i < N; i++) {
        let d = (i + .5) / N * len, x, y;
        if (d < w) { x = d - w / 2; y = h / 2; } else if ((d -= w) < h) { x = w / 2; y = h / 2 - d; } else if ((d -= h) < w) { x = w / 2 - d; y = -h / 2; } else { x = -w / 2; y = d - w - h / 2; }
        put(o, i, b, x, y, 0, 9, 9, 9, i / N < page.workFill ? SIGNAL : BASE);
      }
    },
    // one slab per month; roles stick out of the months they covered
    tower(o) {
      const b = box(at.tower), step = b.h / page.months, small = b.w < 120, core = small ? 24 : Math.min(120, b.w * .27);
      if (small) b.x += 14; else b.x += 24;
      turn(o, .42, small ? -.4 : -.62 + through(document.querySelector('.roles')) * .9);
      const lift = step / Math.cos(.42), thick = lift * (small ? .72 : .78);
      const y = m => (m - (page.months - 1) / 2) * lift;
      for (let m = 0; m < page.months; m++) put(o, m, b, 0, y(m), 0, core, (m + 2) % 12 === 0 ? lift * .98 : thick, core, BASE);
      let i = page.months;
      const side = [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], small ? [1, 0] : [0, 1], [0, 0], [0, 0]];
      page.roles.forEach((r, k) => {
        const on = k === page.activeRole, solid = !side[k][0] && !side[k][1];
        const [sx, sz] = side[k], arm = small ? 15 : core * .62, out = core / 2 + arm / 2 + (on ? core * .16 : 2);
        for (let m = r.from; m <= r.to; m++, i++) {
          const w = solid ? core * (on ? 1.5 : 1.22) : arm, d = solid ? w : small ? 17 : core * .7;
          put(o, i, b, sx * out, y(m), sz * out, sx || solid ? w : d, solid ? lift * 1.5 : thick, sx || solid ? d : w, on ? ACCENT : SIGNAL);
        }
      });
    },
    skills: o => glyph(o, at.skills, GLYPH.prompt, part => part ? SIGNAL : ACCENT, -.32 + through(at.skills) * .7, .08),
    // Pune time: 60 minute marks, then the hands
    clock(o) {
      const b = box(at.clock), R = b.w * .46, [h, m, s] = page.clock, hands = N - 60;
      const nh = Math.floor(hands * .36), nm = Math.floor(hands * .44), ns = hands - nh - nm;
      turn(o, 0, -.12);
      for (let i = 0; i < 60; i++) { const a = i / 60 * Math.PI * 2, z = i % 5 ? 6 : 13; put(o, i, b, Math.sin(a) * R, Math.cos(a) * R, 0, R / 15 * z / 13, R / 15 * z / 13, 8, i % 5 ? BASE : SIGNAL); }
      const hand = (from, n, turnTo, len, size, wide, c) => {
        const a = turnTo * Math.PI * 2, rows = Math.ceil(n / wide);
        for (let k = 0; k < n; k++) { const d = (Math.floor(k / wide) + .5) / rows * len, w = (k % wide - (wide - 1) / 2) * size * 1.1; put(o, from + k, b, Math.sin(a) * d + Math.cos(a) * w, Math.cos(a) * d - Math.sin(a) * w, 10, size, size, size, c); }
      };
      hand(60, nh, (h % 12 + m / 60) / 12, R * .5, R * .055, 2, ACCENT);
      hand(60 + nh, nm, (m + s / 60) / 60, R * .8, R * .05, 2, ACCENT);
      hand(60 + nh + nm, ns, s / 60, R * .88, R * .026, 1, SIGNAL);
    },
    contact: o => glyph(o, at.contact, GLYPH.tick, () => INK, -.3 + through(at.contact) * .8, .08)
  };

  /* ---- when each shape forms and lets go, in scroll pixels ---- */
  const topOf = el => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
  function measure() {
    W = innerWidth; vh = innerHeight; H = canvas.clientHeight || vh;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = 2 * Math.atan(H / 2 / DEPTH) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    const sec = (el, a, b) => { const t = topOf(el), h = el.offsetHeight; return [t - a * vh, t + h - b * vh]; };
    const plain = (el, a = .8, b = .12) => sec(el, a, b);
    const pinned = !at.workrule.offsetHeight;
    keys = [
      ['hero', -1e6, vh * .4],
      ['cards', ...sec(at.cards, .5, .4)],
      ['map', ...sec(at.map, .55, .45)],
      ['work', ...(pinned ? sec($('.pin'), .1, .95) : plain(at.workrule, .8, .1))],
      ['tower', ...sec($('.exp-grid'), .5, .62)],
      ['skills', ...plain(at.skills, .8, .1)],
      ['clock', ...plain(at.clock, .7, .2)],
      ['contact', topOf(at.contact) - .75 * vh, 1e9]
    ].map(([name, a, b]) => ({ name, a, b }));
    const end = document.documentElement.scrollHeight - vh;
    keys.at(-1).a = Math.min(keys.at(-1).a, end - 10);
    for (let i = 1; i < keys.length; i++) {
      const p = keys[i - 1], k = keys[i];
      if (k.a - p.b < vh * .3) { const mid = (k.a + p.b) / 2; p.b = mid - vh * .15; k.a = mid + vh * .15; }
      k.from = i === 1 ? p.b : Math.max(p.b, k.a - vh * .62);
    }
    wake();
  }

  /* ---- keep clear of text: travelling blocks vanish as they near any copy ---- */
  const copy = [...document.querySelectorAll('main .ask, main .lede, main h2, main h3, main p, main dt, main dd, .chip, .map-list span, .pick, .links a, .certs li, .groups li, .contact footer > *')]
    .filter(el => !el.closest('.win, .mail, .ticket, .term, .sr'));
  const live = () => [...document.querySelectorAll('.word')];
  const range = document.createRange();
  function textRects() {
    const rects = [];
    for (const el of [...copy, ...live()]) {
      range.selectNodeContents(el);
      const r = range.getBoundingClientRect();
      if (r.width && r.bottom > -20 && r.top < vh + 20) rects.push([r.left - W / 2, r.right - W / 2, H / 2 - r.bottom, H / 2 - r.top]);
    }
    return rects;
  }
  function clearance(rects, x, y) {
    let d = 1e9;
    for (const r of rects) d = Math.min(d, Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - y, 0, y - r[3])));
    return clamp01((d - 6) / 26);
  }

  /* ---- drawing ---- */
  const cur = new Float32Array(N * 3), sizes = new Float32Array(N * 3);
  let fresh = true, flow = -1, raf = 0;
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), S = new THREE.Vector3(), Q = new THREE.Quaternion(), spin = new THREE.Quaternion(), axis = new THREE.Vector3();
  function readColours() {
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const css = getComputedStyle(document.documentElement);
    colours = ['--b-base', '--b-accent', '--b-signal', '--b-ink'].map(n => {
      c.clearRect(0, 0, 1, 1); c.fillStyle = css.getPropertyValue(n); c.fillRect(0, 0, 1, 1);
      const d = c.getImageData(0, 0, 1, 1).data;
      const k = new THREE.Color().setRGB(d[0] / 255, d[1] / 255, d[2] / 255, THREE.SRGBColorSpace);
      return [k.r, k.g, k.b];
    });
  }
  function draw() {
    raf = 0;
    if (!keys.length) return;
    // Ease the scroll value a little so wheel steps do not show in the travel.
    const y = scrollY;
    if (flow < 0 || page.still || Math.abs(y - flow) > vh * 2.5) flow = y;
    flow += (y - flow) * .22;
    let moving = Math.abs(y - flow) > .4;
    if (!moving) flow = y;

    // Hero extras: the picture swap runs on time, and the picture turns to the pointer.
    const now = performance.now(), dt = Math.min(now - clock0, 40);
    clock0 = now;
    if (page.shape !== shape) { was = swap > .5 || !was ? shape : was; shape = page.shape; swap = page.still ? 1 : 0; }
    if (swap < 1) { swap = Math.min(1, swap + dt / 950); moving = true; }
    if (flow < vh) for (const k of ['x', 'y']) { const d = page.look[k] - look[k]; look[k] += d * .1; if (Math.abs(d) > .003) moving = true; }

    let i = 0;
    while (i < keys.length - 1 && flow > keys[i + 1].from) i++;
    // i is the shape being formed or held; t is how far it has come from i - 1
    let t = i ? clamp01((flow - keys[i].from) / (keys[i].a - keys[i].from)) : 1;
    if (page.still) t = t < .5 ? 0 : 1;
    const to = t > 0 ? FILL[keys[i].name] : null, from = t < 1 ? FILL[keys[i - 1].name] : null;
    if (to) to(B);
    if (from) from(A);
    const rects = from && to ? textRects() : null;
    for (let n = 0; n < N; n++) {
      const n3 = n * 3, r = rnd(n + 7);
      const k = from && to ? smooth(clamp01(t * 1.45 - r * .45)) : to ? 1 : 0;
      const o = k < .5 ? A : B, a = from ? A : B, b = to ? B : A, hump = Math.sin(k * Math.PI);
      // Mid-journey blocks shrink and swing wide, so copy stays readable.
      P.set(a.p[n3] + (b.p[n3] - a.p[n3]) * k, a.p[n3 + 1] + (b.p[n3 + 1] - a.p[n3 + 1]) * k, a.p[n3 + 2] + (b.p[n3 + 2] - a.p[n3 + 2]) * k);
      P.x += hump * (r - .5) * W * .16; P.y += hump * (rnd(n + 90) - .5) * vh * .18;
      Q.copy(a.q).slerp(b.q, k);
      if (hump > .001) { axis.set(rnd(n + 1) - .5, rnd(n + 2) - .5, rnd(n + 3) - .5).normalize(); Q.multiply(spin.setFromAxisAngle(axis, hump * 2.4)); }
      const room = rects && hump > .001 ? 1 - (1 - clearance(rects, P.x, P.y)) * Math.min(1, hump * 5) : 1;
      const soft = fresh || page.still ? 1 : .24;
      for (let c = 0; c < 3; c++) {
        const goal = a.s[n3 + c] + (b.s[n3 + c] - a.s[n3 + c]) * k;
        const shrunk = goal + (Math.min(goal, 7) - goal) * hump;
        sizes[n3 + c] = Math.max(.001, shrunk * room);
        const want = colours[o.c[n]][c], d = want - cur[n3 + c];
        cur[n3 + c] += d * soft;
        if (Math.abs(d) > .004 && soft < 1) moving = true;
      }
      S.set(sizes[n3], sizes[n3 + 1], sizes[n3 + 2]);
      mesh.setMatrixAt(n, M.compose(P, Q, S));
      mesh.setColorAt(n, tint.setRGB(cur[n3], cur[n3 + 1], cur[n3 + 2]));
    }
    fresh = false;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    renderer.render(scene, camera);
    if (moving && !document.hidden) wake();
  }
  const tint = new THREE.Color();
  function wake() { if (!raf) raf = requestAnimationFrame(draw); }

  page.wake = wake;
  page.measure = measure;
  page.recolor = () => { readColours(); fresh = true; draw(); };
  readColours();
  measure();
  document.fonts.ready.then(measure);
  new ResizeObserver(measure).observe(document.body);
  canvas.addEventListener('webglcontextrestored', () => { fresh = true; wake(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
}
