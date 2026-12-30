import { Scene } from './scenes.js';
import { makeGraph } from './graph.js';

const doc = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = !doc.classList.contains('motion');
const clamp01 = v => Math.max(0, Math.min(1, v));
const ease = t => t * t * (3 - 2 * t);
const span = (t, a, b) => ease(clamp01((t - a) / (b - a)));
const wide = matchMedia('(min-width: 900px)');
const phone = matchMedia('(max-width: 640px)');

// Shared with blocks.js
const page = { still, activeRole: 0, activeProject: 0, workFill: 0, graph: null, wake() {} };

/* ---------- theme ---------- */
const themeBtn = $('.theme');
function labelTheme() {
  const dark = doc.dataset.theme === 'dark';
  themeBtn.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  $('meta[name="theme-color"]').content = dark ? '#07141a' : '#f0f6f8';
}
labelTheme();
themeBtn.addEventListener('click', () => {
  // Every colour changes in the same frame: transitions are off during the switch.
  doc.classList.add('switching');
  doc.dataset.theme = doc.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', doc.dataset.theme); } catch (e) {}
  labelTheme();
  page.recolor?.();
  requestAnimationFrame(() => requestAnimationFrame(() => doc.classList.remove('switching')));
});

/* ---------- menu ---------- */
const header = $('.top'), menuBtn = $('.menu');
const openMenu = on => {
  header.classList.toggle('open', on);
  menuBtn.setAttribute('aria-expanded', on);
  menuBtn.textContent = on ? 'Close' : 'Menu';
};
menuBtn.addEventListener('click', () => openMenu(!header.classList.contains('open')));
$('#nav').addEventListener('click', e => { if (e.target.closest('a')) openMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('open')) { openMenu(false); menuBtn.focus(); } });
document.addEventListener('click', e => { if (!header.contains(e.target)) openMenu(false); });
const links = new Map($$('#nav a').map(a => [a.hash.slice(1), a]));
const navWatch = new IntersectionObserver(es => es.forEach(e => {
  const a = links.get(e.target.id);
  if (e.isIntersecting) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
}), { rootMargin: '-45% 0px -54% 0px' });
links.forEach((_, id) => navWatch.observe(document.getElementById(id)));

/* ---------- hero: pick a question, get the answer ---------- */
const hero = $('.hero'), askBtns = $$('.ask'), stackLis = $$('.stack li');
const HELLO = 'Hello, I’m Vedansh';
const ANSWERS = {
  hello: { shape: 'face', text: () => HELLO },
  do: { shape: 'ask', text: () => 'I get questions answered' },
  built: { shape: 'three', text: () => 'Three projects that help' },
  role: { shape: 'headset', text: () => 'A technical support role' },
  where: { shape: 'pin', text: () => `Pune, India. It’s\u00a0${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' }).format(new Date())}` }
};
const jig = i => { const x = Math.sin(i * 91.7 + 4.1) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };
const say = document.createElement('div');
say.className = 'say';
say.setAttribute('aria-hidden', 'true');
$('#hero-title').after(say);
$('#hero-title').classList.add('sr');
let letters = [];
page.shape = 'face';
function speak(text) {
  $$('.old', say).forEach(o => o.remove());
  const old = say.firstChild, layer = document.createElement('span');
  layer.className = 'say-layer';
  let n = 0;
  letters = [];
  for (const w of text.split(' ')) {
    const word = document.createElement('span');
    word.className = 'word';
    for (const c of w) {
      const ch = document.createElement('span'), inner = document.createElement('i');
      ch.className = 'ch'; inner.textContent = c; ch.append(inner); word.append(ch);
      letters.push({ ch, inner, n: n++ });
    }
    layer.append(word, ' ');
  }
  say.prepend(layer);
  spread();
  if (still) { old?.remove(); return; }
  const roll = l => $$('.word', l).forEach(w => w.classList.add('roll'));
  roll(layer);
  if (old) {
    old.classList.add('old');
    roll(old);
    Promise.all($$('.ch i', old).map((el, i) => el.animate([{ transform: 'none' }, { transform: `translateY(-115%) rotate(${jig(i) * 14}deg)` }],
      { duration: 260, delay: i * 5, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'both' }).finished)).then(() => old.remove(), () => {});
  }
  Promise.all(letters.map(({ inner, n }) => inner.animate(
    [{ transform: `translateY(118%) rotate(${jig(n) * 24}deg)` }, { transform: 'none' }],
    { duration: 560, delay: (old ? 130 : 60) + 190 * Math.sqrt(n / letters.length) + jig(n + 9) * 25, easing: 'cubic-bezier(0.34, 1.35, 0.5, 1)', fill: 'backwards' }).finished))
    .then(() => $$('.word', layer).forEach(w => w.classList.remove('roll')), () => {});
}
// Scrolling away loosens the letters; scrolling back sets them straight.
function spread() {
  const p = still ? 0 : clamp01((scrollY - innerHeight * .12) / innerHeight);
  for (const { ch, n } of letters) ch.style.transform = p ? `translate(${(jig(n + 3) * p * 90).toFixed(1)}px,${(jig(n + 5) * p * 150).toFixed(1)}px) rotate(${(jig(n + 7) * p * 50).toFixed(1)}deg)` : '';
}
let asked = 'hello';
function answer(id) {
  asked = asked === id ? 'hello' : id;
  const a = ANSWERS[asked], text = a.text(), btn = askBtns.find(b => b.dataset.ask === asked);
  askBtns.forEach(b => b.setAttribute('aria-pressed', b === btn));
  $('#asked').textContent = btn ? btn.textContent : '';
  $('#heard').textContent = text;
  page.shape = a.shape;
  speak(text);
  page.wake();
}
document.fonts.load('700 100px Bricolage').finally(() => speak(HELLO));

// Question stickers: click to ask, or throw one at the headline.
askBtns.forEach((el, i) => {
  const s = { x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, raf: 0, held: false, moved: false };
  const tilt = [-3, 2, -1.5, 3][i];
  const paint = () => { el.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) rotate(${(tilt + s.r).toFixed(2)}deg)`; };
  let last = 0;
  const tick = now => {
    const dt = Math.min((now - last) / 16.7 || 1, 2);
    last = now;
    if (!s.held) {
      s.vx = (s.vx - s.x * .075 * dt) * .84 ** dt; s.vy = (s.vy - s.y * .075 * dt) * .84 ** dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    const lean = s.held ? Math.max(-16, Math.min(16, s.vx * .8)) : 0;
    s.vr = (s.vr + (lean - s.r) * .12 * dt) * .8 ** dt; s.r += s.vr * dt;
    if (s.held) { s.vx *= .85; s.vy *= .85; }
    const rest = !s.held && Math.abs(s.x) + Math.abs(s.y) + Math.abs(s.vx) + Math.abs(s.vy) + Math.abs(s.r) + Math.abs(s.vr) < .15;
    if (rest) { s.x = s.y = s.r = 0; el.style.zIndex = ''; }
    paint();
    s.raf = rest ? 0 : requestAnimationFrame(tick);
  };
  const wakeUp = () => { if (!s.raf && !still) { last = performance.now(); s.raf = requestAnimationFrame(tick); } };
  paint();
  let px, py, ox, oy;
  el.addEventListener('pointerdown', e => {
    if (e.button || still) return;
    px = e.clientX; py = e.clientY; ox = px - s.x; oy = py - s.y; s.moved = false; s.down = true;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!s.down) return;
    if (!s.held) { if (Math.hypot(e.clientX - px, e.clientY - py) < 6) return; s.held = s.moved = true; el.style.zIndex = 5; wakeUp(); }
    const nx = e.clientX - ox, ny = e.clientY - oy;
    s.vx = s.vx * .5 + (nx - s.x) * .5; s.vy = s.vy * .5 + (ny - s.y) * .5; s.x = nx; s.y = ny;
  });
  const drop = e => {
    s.down = false;
    if (!s.held) return;
    s.held = false; wakeUp();
    const zone = say.getBoundingClientRect();
    if (e.type === 'pointerup' && e.clientY + s.vy * 6 < zone.bottom && asked !== el.dataset.ask) answer(el.dataset.ask);
  };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);
  el.addEventListener('click', () => {
    if (s.moved) { s.moved = false; return; }
    answer(el.dataset.ask);
    s.vy = -9; s.vr = i % 2 ? 2.4 : -2.4; wakeUp();
  });
  if (!still) el.animate([{ opacity: 0, translate: '0 -60px', rotate: `${jig(i) * 20}deg` }, { opacity: 1, translate: '0 0', rotate: '0deg' }],
    { duration: 620, delay: [420, 480, 570, 620][i], easing: 'cubic-bezier(0.34, 1.4, 0.5, 1)', fill: 'backwards' });
});
// The blocks turn a little towards the pointer.
page.look = { x: 0, y: 0 };
if (!still && matchMedia('(hover: hover)').matches) hero.addEventListener('pointermove', e => {
  page.look = { x: e.clientX / innerWidth - .75, y: e.clientY / innerHeight - .4 };
  page.wake();
});

function drawHero() {
  header.classList.toggle('tint', scrollY < hero.offsetHeight - header.offsetHeight / 2);
  if (scrollY < innerHeight * 1.2) spread();
  if (still) return;
  // Tickets slide in from alternate sides as they enter.
  stackLis.forEach((li, i) => {
    const top = li.offsetTop + li.offsetParent.offsetTop + (li.offsetParent.offsetParent?.offsetTop || 0) - scrollY;
    const e = 1 - span(innerHeight - top, 0, innerHeight * .32), side = i % 2 ? 1 : -1;
    li.style.transform = e > 0 ? `translateX(${(side * e * 105).toFixed(2)}%) rotate(${(side * e * 9).toFixed(2)}deg)` : '';
  });
}

/* ---------- map ---------- */
page.graph = makeGraph($('#graph'), still);
page.graph.onchange = () => page.wake();

/* ---------- work ---------- */
const projects = $$('.project').map(el => ({ el, win: $('.win', el), scene: null }));
projects.forEach(p => { if (!still) p.scene = new Scene(p.win); else $('.replay', p.win).hidden = true; });
const pin = $('.pin-in');
let shown = null;
function placeWindows() {
  projects.forEach(p => (wide.matches ? pin : p.el).append(p.win));
  shown = null;
  drawWork();
}
function drawWork() {
  const live = projects.filter(p => !p.el.hidden);
  let best = live[0], dist = Infinity;
  for (const p of live) {
    const r = p.el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2);
    if (d < dist) { dist = d; best = p; }
  }
  const a = live[0].el.getBoundingClientRect().top, b = live.at(-1).el.getBoundingClientRect().bottom;
  page.workFill = clamp01((innerHeight * .5 - a) / (b - a));
  const inView = a < innerHeight * .75 && b > innerHeight * .2;
  if (wide.matches) {
    if (best !== shown) {
      shown = best;
      projects.forEach(p => { p.win.classList.toggle('now', p === best); if (p !== best) p.scene?.pause(); });
      if (best.scene) best.scene.time = best.scene.done ? 0 : best.scene.time, best.scene.step = -1, best.scene.done = false;
    }
    if (inView) best.scene?.play(); else best.scene?.pause();
  } else for (const p of live) {
    const r = p.win.getBoundingClientRect();
    if (r.top < innerHeight * .72 && r.bottom > innerHeight * .15) p.scene?.play(); else p.scene?.pause();
  }
}
// Windows start at their first frame so nothing flashes from finished to empty.
projects.forEach(p => { if (p.scene) { p.win.classList.add('playing'); p.scene.draw(); } });
wide.addEventListener('change', placeWindows);
$$('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
  const kind = btn.dataset.filter;
  $$('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === btn));
  let n = 0;
  projects.forEach(p => { p.el.hidden = kind !== 'all' && p.el.dataset.kind !== kind; if (!p.el.hidden) n++; });
  $('#count').textContent = `Showing ${n} project${n === 1 ? '' : 's'}`;
  measure(); frame();
}));
// A link to a filtered-out project brings it back.
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && projects.some(p => p.el.hidden && '#' + p.el.id === a.hash)) $('[data-filter="all"]').click();
}, true);

/* ---------- experience ---------- */
const roles = $$('.roles li');
const month = s => { const [y, m] = s.split('-').map(Number); return (y - 2020) * 12 + m - 3; }; // Mar 2020 = 0
page.roles = roles.map(li => ({ from: month(li.dataset.from), to: month(li.dataset.to) }));
page.months = month('2026-05') + 1;
const tower = $('.tower');
for (let y = 2021; y <= 2026; y++) {
  const s = document.createElement('span');
  s.textContent = y;
  s.style.top = `${(1 - (month(`${y}-01`) + .5) / page.months) * 100}%`;
  tower.append(s);
}
function drawRoles() {
  let best = 0, dist = Infinity;
  roles.forEach((li, i) => {
    const r = li.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight * .45);
    if (d < dist) { dist = d; best = i; }
  });
  page.activeRole = best;
  if (doc.classList.contains('motion3d')) roles.forEach((li, i) => li.classList.toggle('now', i === best));
}

/* ---------- skills ---------- */
const USES = {
  'Institute chatbot': ['OpenAI API', 'MySQL', 'JSON'],
  'Mentor platform': ['Spring Boot', 'PostgreSQL', 'Docker'],
  'Job portal': ['Java', 'Spring Boot', 'Spring MVC', 'Maven'],
  'Scriptsprite internship': ['Teamwork', 'Documentation'],
  'Seminar volunteer': ['Query handling'],
  'Event marketing': ['Query handling']
};
const PROOF = {
  'Scriptsprite internship': 'Coding, debugging and database tasks in a team, with my daily work written up.',
  'Seminar volunteer': 'Guided attendees, supported speakers and handled questions on the spot.',
  'Event marketing': 'Reached out to students and answered participants’ questions.'
};
const out = $('#term-out');
const toolBtns = new Map(), srcBtns = new Map();
$$('#groups li').forEach(li => {
  const name = li.textContent, b = document.createElement('button');
  b.type = 'button'; b.className = 'tool-btn'; b.textContent = name;
  b.setAttribute('aria-pressed', 'false');
  if (Object.values(USES).some(u => u.includes(name))) b.classList.add('used');
  b.addEventListener('click', () => pickTool(name));
  li.replaceChildren(b);
  toolBtns.set(name, b);
});
[['Projects', 0, 3], ['Roles', 3, 6]].forEach(([label, a, z]) => {
  const row = document.createElement('div'), box = document.createElement('div'), s = document.createElement('span');
  row.className = 'src'; s.textContent = label; row.append(s, box);
  row.setAttribute('role', 'group'); row.setAttribute('aria-label', label);
  Object.keys(USES).slice(a, z).forEach(name => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip hot'; b.textContent = name;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => pickSource(name));
    box.append(b); srcBtns.set(name, b);
  });
  $('#sources').append(row);
});
const print = lines => out.replaceChildren(...lines.map(([text, cls], n) => {
  const p = document.createElement('p');
  p.textContent = text; if (cls) p.className = cls;
  p.style.setProperty('--n', n);
  return p;
}));
const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
function clearPicks() {
  [...toolBtns.values(), ...srcBtns.values()].forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('lit'); });
}
function pickSource(name) {
  clearPicks();
  srcBtns.get(name).setAttribute('aria-pressed', 'true');
  USES[name].forEach(t => toolBtns.get(t).classList.add('lit'));
  print([[`$ skills --in ${slug(name)}`, 'cmd'], [name, 'hd'], ...(PROOF[name] ? [[PROOF[name]]] : []), [PROOF[name] ? 'Skills' : 'Built with', 'hd'], ...USES[name].map(t => ['  ' + t])]);
}
function pickTool(name) {
  clearPicks();
  toolBtns.get(name).setAttribute('aria-pressed', 'true');
  const at = Object.keys(USES).filter(k => USES[k].includes(name));
  at.forEach(k => srcBtns.get(k).classList.add('lit'));
  print([[`$ skills --where ${slug(name)}`, 'cmd'], [name, 'hd'],
    ...(at.length ? at.map(k => [`Used in: ${k}`]) : [['This is on my resume, but not tied to one project or role. Ask me about it.']])]);
}
pickSource('Mentor platform');

/* ---------- about: Pune time ---------- */
const digits = $('#digits');
const pune = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
page.clock = [0, 0, 0];
digits.hidden = false; $('#tz').hidden = false;
let clockSeen = false, clockTimer = 0;
function tickClock() {
  const text = pune.format(new Date());
  page.clock = text.split(':').map(Number);
  digits.textContent = still ? text.slice(0, 5) : text;
  page.wake();
  clearTimeout(clockTimer);
  if (clockSeen && !document.hidden) clockTimer = setTimeout(tickClock, still ? 20000 : 1000 - Date.now() % 1000 + 5);
}
new IntersectionObserver(([e]) => { clockSeen = e.isIntersecting; tickClock(); }).observe($('.about-grid'));
document.addEventListener('visibilitychange', tickClock);

/* ---------- contact ---------- */
const mail = $('#mail');
if (!still) {
  const s = new Scene(mail);
  mail.classList.add('playing'); s.draw();
  new IntersectionObserver(([e]) => e.isIntersecting ? s.play() : s.pause(), { threshold: .3 }).observe(mail);
} else $('.replay', mail).hidden = true;

/* ---------- scroll ---------- */
let queued = false;
function measure() { page.measure?.(); }
function frame() { queued = false; drawHero(); drawWork(); drawRoles(); page.wake(); }
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
addEventListener('scroll', queue, { passive: true });
addEventListener('resize', () => { measure(); queue(); });
placeWindows();
frame();

/* ---------- blocks ---------- */
if (doc.classList.contains('motion3d')) {
  import('./blocks.js').then(m => m.start(page)).catch(err => {
    console.warn('3D blocks are off:', err.message);
    doc.classList.remove('motion3d');
  });
}
