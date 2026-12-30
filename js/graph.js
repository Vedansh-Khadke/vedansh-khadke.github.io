// Project map: real buttons joined by lines. Home positions are laid out by
// hand; dragging a node pulls its neighbours through small springs.
const NODES = [
  { id: 'jobs', name: 'Job Portal', proj: true, d: [.76, .20], m: [.66, .15] },
  { id: 'mentor', name: 'Mentor–Student Platform', proj: true, d: [.40, .46], m: [.30, .46] },
  { id: 'chatbot', name: 'Institute Chatbot', proj: true, d: [.72, .80], m: [.66, .84] },
  { id: 'Java', d: [.93, .06], m: [.85, .035] },
  { id: 'Spring MVC', d: [.93, .38], m: [.80, .28] },
  { id: 'Maven', d: [.52, .06], m: [.24, .045] },
  { id: 'Spring Boot', d: [.54, .25], m: [.30, .27] },
  { id: 'Docker', d: [.13, .30], m: [.80, .42] },
  { id: 'PostgreSQL', d: [.20, .68], m: [.21, .63] },
  { id: 'SQL database', d: [.36, .85], m: [.68, .635] },
  { id: 'MySQL', d: [.54, .67], m: [.18, .775] },
  { id: 'OpenAI API', d: [.92, .62], m: [.20, .92] },
  { id: 'JSON', d: [.93, .94], m: [.66, .965] }
];
const EDGES = [
  ['mentor', 'Spring Boot'], ['jobs', 'Spring Boot'], ['mentor', 'PostgreSQL'], ['mentor', 'Docker'],
  ['jobs', 'Java'], ['jobs', 'Spring MVC'], ['jobs', 'Maven'],
  ['chatbot', 'OpenAI API'], ['chatbot', 'MySQL'], ['chatbot', 'JSON'],
  ['PostgreSQL', 'SQL database', true], ['MySQL', 'SQL database', true]
];
const SAY = {
  jobs: 'The job portal is the most Java-heavy of the three. It shares Spring Boot with the mentor platform.',
  mentor: 'The mentor platform shares Spring Boot with the job portal. Like the chatbot, it uses a SQL database.',
  chatbot: 'The chatbot is the only one that uses the OpenAI API. Its MySQL database links it to the mentor platform.',
  'Spring Boot': 'Spring Boot is in both the mentor platform and the job portal.',
  'SQL database': 'PostgreSQL and MySQL are both SQL databases, which links the mentor platform and the chatbot.',
  PostgreSQL: 'PostgreSQL is the database for the mentor platform.',
  MySQL: 'MySQL is the database for the chatbot.',
  Docker: 'I used Docker for the mentor platform.',
  Java: 'I wrote the job portal in Java.',
  'Spring MVC': 'I used Spring MVC in the job portal.',
  Maven: 'I used Maven in the job portal.',
  'OpenAI API': 'I used the OpenAI API in the chatbot.',
  JSON: 'I used JSON in the chatbot.'
};

export function makeGraph(root, still) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  root.append(svg);
  const by = {};
  const nodes = NODES.map(n => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'node ' + (n.proj ? 'proj' : 'tool');
    el.dataset.id = n.id;
    el.textContent = n.name || n.id;
    el.setAttribute('aria-pressed', 'false');
    root.append(el);
    return by[n.id] = { ...n, el, x: 0, y: 0, vx: 0, vy: 0, hx: 0, hy: 0 };
  });
  const edges = EDGES.map(([a, b, kin]) => {
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    if (kin) line.classList.add('kin');
    svg.append(line);
    return { a: by[a], b: by[b], line, lit: false };
  });
  const say = document.getElementById('map-say');
  const picks = [...document.querySelectorAll('.pick')];
  const graph = { edges, moving: false, onchange() {} };
  let picked = null, held = null, raf = 0, W = 0, H = 0;

  function layout() {
    W = root.clientWidth; H = root.clientHeight;
    const key = innerWidth <= 640 ? 'm' : 'd';
    for (const n of nodes) {
      n.w = n.el.offsetWidth / 2; n.h = n.el.offsetHeight / 2;
      n.hx = clamp(n[key][0] * W, n.w, W - n.w);
      n.hy = clamp(n[key][1] * H, n.h, H - n.h);
      n.x = n.hx; n.y = n.hy; n.vx = n.vy = 0;
    }
    draw();
  }
  function draw() {
    for (const n of nodes) n.el.style.transform = `translate(${(n.x - n.w).toFixed(1)}px,${(n.y - n.h).toFixed(1)}px)`;
    for (const e of edges) {
      e.line.setAttribute('x1', e.a.x); e.line.setAttribute('y1', e.a.y);
      e.line.setAttribute('x2', e.b.x); e.line.setAttribute('y2', e.b.y);
    }
    graph.onchange();
  }
  function tick() {
    let energy = 0;
    for (const n of nodes) if (n !== held) {
      let fx = (n.hx - n.x) * .045, fy = (n.hy - n.y) * .045;
      for (const e of edges) {
        const o = e.a === n ? e.b : e.b === n ? e.a : null;
        if (o) { fx += ((o.x - o.hx) - (n.x - n.hx)) * .03; fy += ((o.y - o.hy) - (n.y - n.hy)) * .03; }
      }
      n.vx = (n.vx + fx) * .84; n.vy = (n.vy + fy) * .84;
      energy += Math.abs(n.vx) + Math.abs(n.vy) + Math.abs(fx) + Math.abs(fy);
    }
    for (const n of nodes) if (n !== held) { n.x += n.vx; n.y += n.vy; }
    if (energy < .05 && !held) {
      for (const n of nodes) { n.x = n.hx; n.y = n.hy; }
      raf = 0;
    } else raf = requestAnimationFrame(tick);
    graph.moving = !!raf;
    draw();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(tick); }
  function pick(id) {
    picked = picked === id ? null : id;
    const near = new Set([picked]);
    for (const e of edges) {
      e.lit = !!picked && (e.a.id === picked || e.b.id === picked);
      e.line.classList.toggle('lit', e.lit);
      if (e.lit) { near.add(e.a.id); near.add(e.b.id); }
    }
    for (const n of nodes) {
      n.el.classList.toggle('lit', !!picked && near.has(n.id));
      n.el.classList.toggle('dim', !!picked && !near.has(n.id));
      n.el.setAttribute('aria-pressed', n.id === picked);
    }
    for (const p of picks) p.setAttribute('aria-pressed', p.dataset.node === picked);
    say.textContent = picked ? SAY[picked] : 'Pick a project or tool to see where it leads. You can drag them too.';
    graph.onchange();
  }
  for (const n of nodes) {
    let sx, sy, moved = false;
    n.el.addEventListener('pointerdown', ev => {
      if (ev.button) return;
      held = n; moved = false; sx = ev.clientX - n.x; sy = ev.clientY - n.y;
      n.px = ev.clientX; n.py = ev.clientY;
      n.el.setPointerCapture(ev.pointerId); n.el.style.zIndex = 2;
    });
    n.el.addEventListener('pointermove', ev => {
      if (held !== n) return;
      if (!moved && Math.hypot(ev.clientX - n.px, ev.clientY - n.py) < 5) return;
      moved = true;
      n.x = clamp(ev.clientX - sx, n.w, W - n.w); n.y = clamp(ev.clientY - sy, n.h, H - n.h);
      if (still) draw(); else wake();
    });
    const drop = () => {
      if (held !== n) return;
      held = null; n.el.style.zIndex = '';
      if (still) { n.hx = n.x; n.hy = n.y; } else if (moved) wake();
    };
    n.el.addEventListener('pointerup', drop);
    n.el.addEventListener('pointercancel', drop);
    n.el.addEventListener('click', ev => { if (moved) { moved = false; return; } pick(n.id); });
    n.el.addEventListener('keydown', ev => {
      const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[ev.key];
      if (!step) return;
      ev.preventDefault();
      n.x = n.hx = clamp(n.hx + step[0], n.w, W - n.w); n.y = n.hy = clamp(n.hy + step[1], n.h, H - n.h);
      draw();
    });
  }
  for (const p of picks) { p.setAttribute('aria-pressed', 'false'); p.addEventListener('click', () => pick(p.dataset.node)); }
  new ResizeObserver(layout).observe(root);
  document.fonts.ready.then(layout);
  layout();
  pick(null);
  return graph;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
