/* Calculus Graph: your whole vault as glowing calculus shapes in 3D space.
   Folders = shapes, sub-folders = color bands, notes = lit dots, links = arcs with light pulses.
   Math and physics formulas drift in deep space, planets follow Kepler orbits.
   Orbit mode (drag rotates, scroll zooms where you point) and Fly mode (W A S D, drag looks). */
const { Plugin, ItemView, MarkdownRenderer } = require('obsidian');
const VIEW_TYPE = 'calculus-graph';
const TAU = Math.PI * 2, NS = 'http://www.w3.org/2000/svg';
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const PALETTE = [0x8f6bff, 0x3fe0cf, 0xff9f5a, 0xff5fa2, 0x6fa8ff, 0xffd166, 0x7ee081, 0xc77dff, 0x4cc9f0, 0xf28482];
const css = c => '#' + c.getHexString();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function mk(parent, tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; parent.appendChild(e); return e; }
function ago(ms) {
  const d = (Date.now() - ms) / 86400000; if (!(d >= 0)) return '—';
  if (d < 1 / 24) return 'now'; if (d < 1) return Math.round(d * 24) + 'h'; if (d < 60) return Math.round(d) + 'd'; return Math.round(d / 30) + 'mo';
}

// Each shape is a parametric surface f(u, v, size) with u, v in [0, 1].
const SHAPES = [
  { name: 'Sphere', eq: 'x² + y² + z² = r²', f: (u, v, s) => { const p = Math.acos(1 - 2 * u), t = TAU * v; return V3(s * Math.sin(p) * Math.cos(t), s * Math.cos(p), s * Math.sin(p) * Math.sin(t)); } },
  { name: 'Torus', eq: 'V = 2π²Rr²', f: (u, v, s) => { const R = s * 0.72, r = s * 0.3, t = TAU * u, p = TAU * v; return V3((R + r * Math.cos(p)) * Math.cos(t), r * Math.sin(p), (R + r * Math.cos(p)) * Math.sin(t)); } },
  { name: 'Helix', eq: 'r(t) = (a cos t, ct, a sin t)', f: (u, v, s) => { const t = u * TAU * 2.5, a = s * 0.62 + (v - 0.5) * s * 0.45; return V3(a * Math.cos(t), -s + 2 * s * u, a * Math.sin(t)); } },
  { name: 'Saddle', eq: 'z = x² − y²', f: (u, v, s) => { const x = (u - 0.5) * 2 * s, z = (v - 0.5) * 2 * s; return V3(x, (x * x - z * z) / (2 * s) * 0.9, z); } },
  { name: 'Cone', eq: 'V = ⅓πr²h', f: (u, v, s) => { const r = s * 0.85 * (1 - u) + 0.001, t = TAU * v; return V3(r * Math.cos(t), -s + 2 * s * u, r * Math.sin(t)); } },
  { name: 'Paraboloid', eq: 'z = x² + y²', f: (u, v, s) => { const r = s * Math.sqrt(u), t = TAU * v; return V3(r * Math.cos(t), -s * 0.6 + 1.3 * r * r / s, r * Math.sin(t)); } },
  { name: 'Wave', eq: 'z = sin x · cos y', f: (u, v, s) => { const x = (u - 0.5) * 2 * s, z = (v - 0.5) * 2 * s; return V3(x, s * 0.28 * Math.sin(3 * x / s) * Math.cos(3 * z / s), z); } },
  { name: "Gabriel's Horn", eq: 'y = 1/x, V = π', f: (u, v, s) => { const X = 1 + 7 * u, r = s * 0.75 / X, t = TAU * v; return V3(-s + 2 * s * u, r * Math.cos(t), r * Math.sin(t)); } },
  { name: 'Möbius strip', eq: 'one side, one edge', f: (u, v, s) => { const t = TAU * u, w = (v - 0.5) * s * 0.8, R = s * 0.85; return V3((R + w * Math.cos(t / 2)) * Math.cos(t), w * Math.sin(t / 2), (R + w * Math.cos(t / 2)) * Math.sin(t)); } },
  { name: 'Hyperboloid', eq: 'x² + z² − y² = a²', f: (u, v, s) => { const y = (u - 0.5) * 2 * s, a = s * 0.45, r = Math.sqrt(a * a + y * y * 0.55), t = TAU * v; return V3(r * Math.cos(t), y, r * Math.sin(t)); } }
];

const FORMULAS = [
  'E = mc^{2}', 'F = ma', 'e^{iπ} + 1 = 0', '∇ · E = ρ / ε_{0}', '∇ × B = μ_{0}J + μ_{0}ε_{0} ∂E/∂t', 'iℏ ∂ψ/∂t = Ĥψ',
  'F = G m_{1}m_{2} / r^{2}', '∫ e^{−x²} dx = √π', 'd/dx e^{x} = e^{x}', 'a^{2} + b^{2} = c^{2}', 'Δx Δp ≥ ℏ/2', 'S = k_{B} ln W',
  'PV = nRT', "f′(x) = lim_{h→0} [f(x+h) − f(x)] / h", '∮ B · dl = μ_{0}I', 'T^{2} ∝ a^{3}', 'ζ(s) = Σ 1/n^{s}', 'e^{x} = Σ x^{n}/n!',
  '∂u/∂t = α∇^{2}u', 'R_{μν} − ½Rg_{μν} = 8πG T_{μν}', 'λ = h/p', 'E = hf', 'sin^{2}θ + cos^{2}θ = 1', '∫ u dv = uv − ∫ v du',
  'Σ 1/n^{2} = π^{2}/6', 'F(ω) = ∫ f(t) e^{−iωt} dt', 'W = ∫ F · ds', 'KE = ½mv^{2}', 'V = ⁴⁄₃πr^{3}', 'φ = (1 + √5) / 2',
  'c = λf', 'L = T − V', 'd/dt (∂L/∂q̇) = ∂L/∂q', '∇f = (∂f/∂x, ∂f/∂y, ∂f/∂z)', '∬ (∇ × F) · dS = ∮ F · dr', 'p = mv'
];
const FCOLORS = ['#b9a5ff', '#7ff0e3', '#ffc18a', '#ff9ccc', '#a9c8ff', '#ffe08a'];
const HOW = {
  'Sphere': 'Disk method: the white slice sweeps pole to pole. Add up every thin disk: V = ∫ π(r² − y²) dy = ⁴⁄₃πr³.',
  'Torus': 'Pappus: a circle swept around a center. Volume = circle area × distance its center travels = 2π²Rr².',
  'Helix': 'The dot climbs while it circles. Its speed |r′(t)| stays steady, so arc length = speed × time.',
  'Saddle': 'At the center both slopes are zero, yet it curves up along x and down along y. That is a saddle point.',
  'Cone': 'Each slice is a circle that shrinks at a steady rate toward the tip, so V = ⅓πr²h.',
  'Paraboloid': 'Shell method: nested rings from the center out. V = ∫ 2πr(h − r²) dr.',
  'Wave': 'Partial derivatives: the slope changes with both x and y. The yellow arrow is the direction right now.',
  "Gabriel's Horn": 'y = 1/x spun around the x-axis. Its volume is exactly π, yet its surface area is infinite.',
  'Möbius strip': 'Follow the dot: it reaches both "sides" without crossing an edge, because there is only one side.',
  'Hyperboloid': 'Curved, yet built from straight lines. Each slice is a circle of radius √(a² + y²).'
};

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

// Crisp glowing formula text with ^{superscripts} and _{subscripts}.
function formulaTexture(str, color) {
  const parts = [], re = /(\^|_)\{([^}]*)\}/g; let last = 0, m;
  while ((m = re.exec(str))) { if (m.index > last) parts.push({ t: str.slice(last, m.index), k: 0 }); parts.push({ t: m[2], k: m[1] === '^' ? 1 : -1 }); last = re.lastIndex; }
  if (last < str.length) parts.push({ t: str.slice(last), k: 0 });
  const F = 84, font = s => `italic ${s}px "Cambria Math", "STIX Two Math", "Times New Roman", serif`;
  const c = document.createElement('canvas'), g = c.getContext('2d'); let w = 0;
  for (const p of parts) { g.font = font(p.k ? F * 0.62 : F); p.w = g.measureText(p.t).width; w += p.w; }
  const pad = 46; c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(F * 1.9);
  const base = c.height * 0.64;
  for (const pass of [0, 1]) {
    let x = pad; g.shadowColor = color; g.shadowBlur = pass ? 0 : 30; g.fillStyle = pass ? 'rgba(255,255,255,0.92)' : color;
    for (const p of parts) { g.font = font(p.k ? F * 0.62 : F); g.fillText(p.t, x, base - (p.k === 1 ? F * 0.42 : p.k === -1 ? -F * 0.2 : 0)); x += p.w; }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, aspect: c.width / c.height };
}

// Small isometric wireframe icon of a shape, as SVG.
function glyph(shape, color) {
  const pr = p => [p.x * 0.82 - p.z * 0.5, -p.y * 0.95 + p.z * 0.32 + p.x * 0.16], lines = [];
  for (let a = 0; a <= 4; a++) { const l = []; for (let s = 0; s <= 30; s++) l.push(pr(shape.f(a / 4, s / 30, 1))); lines.push([l, 0.95]); }
  for (let b = 0; b < 8; b++) { const l = []; for (let s = 0; s <= 30; s++) l.push(pr(shape.f(s / 30, b / 8, 1))); lines.push([l, 0.45]); }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [l] of lines) for (const [x, y] of l) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const sc = 34 / Math.max(x1 - x0, y1 - y0), ox = 20 - (x0 + x1) / 2 * sc, oy = 20 - (y0 + y1) / 2 * sc;
  const body = lines.map(([l, op]) => `<polyline points="${l.map(([x, y]) => (x * sc + ox).toFixed(1) + ',' + (y * sc + oy).toFixed(1)).join(' ')}" stroke-opacity="${op}"/>`).join('');
  return `<svg viewBox="0 0 40 40" fill="none" stroke="${color}" stroke-width="1.1" stroke-linejoin="round">${body}</svg>`;
}

class CalculusGraphView extends ItemView {
  constructor(leaf) {
    super(leaf); this.raf = 0; this.nodes = []; this.groups = []; this.edges = []; this.edgeData = []; this.sel = -1; this.hover = -1;
    this.offX = 0; this.offY = 0; this.goalOffX = 0; this.goalOffY = 0; this.pointerIn = false; this.mode = 'orbit';
    this.vel = { th: 0, ph: 0 }; this.vel3 = V3();
  }
  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Calculus Graph'; }
  getIcon() { return 'sigma'; }
  async onOpen() { this.setup(); this.build(); this.loop(); }
  async onClose() { cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); this.clearGraph(); if (this.renderer) this.renderer.dispose(); this.contentEl.innerHTML = ''; }

  // ---------------------------------------------------------------- setup
  setup() {
    const root = this.contentEl; root.innerHTML = ''; root.classList.add('cg-root'); root.tabIndex = 0;
    const R = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.prMax = Math.min(2.5, Math.max(1.5, (window.devicePixelRatio || 1) * 1.25)); this.pr = this.prMax;
    R.setPixelRatio(this.pr); root.appendChild(R.domElement);
    const S = this.scene = new THREE.Scene(); S.background = new THREE.Color(0x05040a); S.fog = new THREE.Fog(0x05040a, 220, 1200);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 6000);
    S.add(new THREE.HemisphereLight(0xffffff, 0x2a2350, 1.15));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 2, 1.4); S.add(sun);

    { // nebula sky
      const g = new THREE.SphereGeometry(2600, 64, 32), pa = g.attributes.position, col = [];
      const top = new THREE.Color(0x24154f), mid = new THREE.Color(0x05040a), bot = new THREE.Color(0x05222a), c = new THREE.Color();
      for (let i = 0; i < pa.count; i++) {
        const x = pa.getX(i) / 2600, y = pa.getY(i) / 2600, z = pa.getZ(i) / 2600;
        if (y > 0) c.copy(mid).lerp(top, Math.pow(y, 0.6)); else c.copy(mid).lerp(bot, Math.pow(-y, 0.8));
        const band = Math.exp(-Math.pow((y - 0.15 * Math.sin(x * 3)) * 6, 2)) * (0.5 + 0.5 * Math.sin(z * 4 + x * 2)); // milky band
        c.r += band * 0.10; c.g += band * 0.05; c.b += band * 0.16; col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      S.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
    }
    for (const [count, size, rad] of [[3000, 4, 1500], [500, 10, 1700]]) { // stars
      const p = []; for (let i = 0; i < count; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(rad + Math.random() * 600); p.push(v.x, v.y, v.z); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      S.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe2dcff, size, fog: false, transparent: true, opacity: 0.8, map: size > 5 ? glowTexture() : null, depthWrite: false })));
    }

    // overlays
    this.labelsEl = mk(root, 'div', 'cg-labels');
    this.nlEl = mk(root, 'div', 'cg-labels');
    this.nlPool = Array.from({ length: 40 }, () => mk(this.nlEl, 'div', 'cg-nlabel'));
    this.lead = document.createElementNS(NS, 'svg'); this.lead.setAttribute('class', 'cg-lead'); root.appendChild(this.lead);
    this.leadPath = document.createElementNS(NS, 'path'); this.leadPath.setAttribute('pathLength', '1'); this.lead.appendChild(this.leadPath);
    this.leadDot = document.createElementNS(NS, 'circle'); this.leadDot.setAttribute('r', '3.5'); this.lead.appendChild(this.leadDot);
    this.tip = mk(root, 'div', 'cg-tip');
    this.hud = mk(root, 'div', 'cg-hud');
    const tl = mk(root, 'div', 'cg-tl');
    const sb = mk(tl, 'label', 'cg-search');
    sb.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5"/></svg>';
    this.search = mk(sb, 'input'); this.search.type = 'search'; this.search.placeholder = 'Search notes';
    this.modeEl = mk(tl, 'button', 'cg-mode', '◎ Orbit'); this.modeEl.title = 'F: switch between Orbit and Fly'; this.modeEl.onclick = () => this.setMode(this.mode === 'fly' ? 'orbit' : 'fly');
    const ov = mk(tl, 'button', 'cg-mode', '✦ Overview'); ov.onclick = () => this.overview();
    const rf = mk(tl, 'button', 'cg-mode', '↻'); rf.title = 'Rebuild from vault'; rf.onclick = () => this.build();
    this.dock = mk(mk(root, 'div', 'cg-dock'), 'div', 'cg-dock-inner');
    this.radar = mk(root, 'canvas', 'cg-radar'); this.radar.title = 'Map: click a shape to fly there';
    this.scope = mk(root, 'div', 'cg-scope');
    this.scope.innerHTML = '<div class="cg-scope-head"><i></i><div><b></b><span></span></div><em></em></div><canvas></canvas>'
      + '<div class="cg-scope-legend"><span class="a">height of the dot, y(t)</span><span class="b">size of the slice</span></div><div class="cg-scope-vals"></div><div class="cg-scope-note"></div>';
    this.scopeCanvas = this.scope.querySelector('canvas'); this.scopeVals = this.scope.querySelector('.cg-scope-vals');
    mk(root, 'div', 'cg-hint', 'Hover a dot to lock on · click for its panel · double-click opens it · drag rotates · scroll zooms where you point · W A S D flies · O overview');

    this.tgt = V3(); this.goalTgt = V3();
    this.sph = { r: 1100, th: 0.6, ph: 1.05 }; this.goal = { r: 200, th: 0.6, ph: 1.0 };
    this.keys = {}; this.idle = 0; this.ft = []; this.mouse = null;

    const cv = R.domElement;
    this.registerDomEvent(cv, 'pointerdown', e => { this.down = { lx: e.clientX, ly: e.clientY, moved: 0, pan: e.button === 2 || e.shiftKey }; this.vel.th = this.vel.ph = 0; root.focus({ preventScroll: true }); this.idle = 0; });
    this.registerDomEvent(cv, 'pointerenter', () => { this.pointerIn = true; });
    this.registerDomEvent(cv, 'pointerleave', () => { this.pointerIn = false; if (!this.down) this.setHover(-1); });
    this.registerDomEvent(window, 'pointermove', e => this.onMove(e));
    this.registerDomEvent(window, 'pointerup', e => this.onUp(e));
    this.registerDomEvent(cv, 'dblclick', () => { const i = this.hover >= 0 ? this.hover : this.sel; if (i >= 0) this.openNote(this.nodes[i].file); });
    this.registerDomEvent(cv, 'wheel', e => { e.preventDefault(); this.onWheel(e); }, { passive: false });
    this.registerDomEvent(cv, 'contextmenu', e => e.preventDefault());
    this.registerDomEvent(this.radar, 'click', e => this.onRadar(e));
    this.registerDomEvent(root, 'keydown', e => {
      if (e.target === this.search) { if (e.key === 'Enter') this.find(this.search.value); if (e.key === 'Escape') this.search.blur(); return; }
      const k = e.key.toLowerCase();
      if ((k.length === 1 && 'wasdqe'.includes(k)) || k === 'shift') { this.keys[k] = true; e.preventDefault(); }
      else if (k === 'escape') this.deselect();
      else if (k === 'o') this.overview();
      else if (k === 'f') this.setMode(this.mode === 'fly' ? 'orbit' : 'fly');
      else if (k === '/') { e.preventDefault(); this.search.focus(); }
    });
    this.registerDomEvent(root, 'keyup', e => { this.keys[e.key.toLowerCase()] = false; });
    this.registerDomEvent(root, 'blur', () => { this.keys = {}; });
    this.registerDomEvent(this.search, 'input', () => this.highlightSearch());
    if (this.app.metadataCache && this.app.metadataCache.on)
      this.registerEvent(this.app.metadataCache.on('resolved', () => { if (!this.edges || this.edges.length === 0) this.build(); }));
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(root); this.resize();
    setTimeout(() => root.focus({ preventScroll: true }), 50);
  }

  resize() {
    const r = this.contentEl.getBoundingClientRect(); this.w = r.width; this.h = r.height;
    if (!this.w || !this.h) return;
    this.renderer.setSize(this.w, this.h); this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
    this.layoutHud();
  }

  clearGraph() {
    if (this.graph) {
      this.scene.remove(this.graph);
      this.graph.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
    }
    this.graph = null; this.inst = null; this.formulas = []; this.planets = []; this.demo = null; this.demoObj = null;
    if (this.scope) this.scope.classList.remove('on');
    if (this.labelsEl) this.labelsEl.innerHTML = '';
    if (this.dock) this.dock.innerHTML = '';
  }

  surfaceGeo(f, nu, nv) {
    const pos = [], idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = f(i / nu, j / nv); pos.push(p.x, p.y, p.z); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
  }

  wire(f, U, Vn, S) {
    const pts = [], seg = (p, q) => pts.push(p.x, p.y, p.z, q.x, q.y, q.z);
    for (let a = 0; a <= U; a++) for (let s = 0; s < S; s++) seg(f(a / U, s / S), f(a / U, (s + 1) / S));
    for (let b = 0; b <= Vn; b++) for (let s = 0; s < S; s++) seg(f(s / S, b / Vn), f((s + 1) / S, b / Vn));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g;
  }

  // ---------------------------------------------------------------- build the world
  build() {
    this.clearGraph(); this.deselect(true); this.hover = -1;
    const G = this.graph = new THREE.Group(); this.scene.add(G);
    const files = this.app.vault.getMarkdownFiles();
    const byFolder = new Map();
    for (const f of files) { const k = f.path.includes('/') ? f.path.split('/')[0] : 'Home'; if (!byFolder.has(k)) byFolder.set(k, []); byFolder.get(k).push(f); }
    const subOf = f => { const p = f.path.split('/'); return p.length > 2 ? p[1] : ''; };
    const groups = [...byFolder.entries()].sort((a, b) => b[1].length - a[1].length).map(([name, fs], gi) => {
      const sorted = fs.slice().sort((a, b) => subOf(a).localeCompare(subOf(b)) || a.path.localeCompare(b.path));
      return { name, files: sorted, subs: [...new Set(sorted.map(subOf))], s: 5 + Math.sqrt(fs.length) * 1.2, shape: SHAPES[gi % SHAPES.length], color: new THREE.Color(PALETTE[gi % PALETTE.length]) };
    });
    const ringR = this.R = Math.max(30, groups.reduce((a, g) => a + 2 * g.s + 16, 0) / TAU);
    const nodes = [], index = new Map(), now = Date.now();

    // floor grid + center knot
    const polar = new THREE.PolarGridHelper(ringR * 1.6, Math.max(4, groups.length), 12, 128, 0x3a2f6b, 0x1a1630);
    polar.position.y = -ringR * 0.55; polar.material.transparent = true; polar.material.opacity = 0.35; polar.material.depthWrite = false; G.add(polar);
    this.knot = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.TorusKnotGeometry(5, 1.25, 220, 12, 2, 3)),
      new THREE.LineBasicMaterial({ color: 0x9d7dff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    G.add(this.knot);
    const core = mk(this.labelsEl, 'div', 'cg-label cg-core');
    const vname = this.app.vault.getName ? this.app.vault.getName() : 'Vault';
    core.innerHTML = `<div><b>${esc(vname)}</b><span>∭ your vault dV</span></div>`; core.onclick = () => this.overview();
    this.coreLabel = { el: core, pos: V3(0, 11, 0) };

    groups.forEach((g, gi) => {
      const th = gi / groups.length * TAU;
      g.center = V3(Math.sin(th) * ringR, Math.sin(gi * 1.9) * 5, -Math.cos(th) * ringR);
      const f = (u, v) => g.shape.f(u, v, g.s);
      const skin = new THREE.Mesh(this.surfaceGeo(f, 64, 64), new THREE.MeshBasicMaterial({ color: g.color, transparent: true, opacity: 0.06, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      g.minor = new THREE.LineSegments(this.wire(f, 30, 36, 96), new THREE.LineBasicMaterial({ color: g.color, transparent: true, opacity: 0.12, depthWrite: false }));
      const major = new THREE.LineSegments(this.wire(f, 6, 8, 128), new THREE.LineBasicMaterial({ color: g.color.clone().offsetHSL(0, 0, 0.1), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
      for (const o of [skin, g.minor, major]) { o.position.copy(g.center); G.add(o); }
      const spoke = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V3(0, 0, 0), g.center]), new THREE.LineDashedMaterial({ color: g.color, dashSize: 1.4, gapSize: 1.6, transparent: true, opacity: 0.35, depthWrite: false }));
      spoke.computeLineDistances(); G.add(spoke);

      const n = g.files.length, k = g.subs.length, GAP = 1.6, total = n + GAP * (k - 1);
      let slot = 0, prev = null, si = 0; g.subPts = {};
      g.files.forEach((file, i) => {
        const sb = subOf(file); if (prev !== null && sb !== prev) slot += GAP; prev = sb; si = g.subs.indexOf(sb);
        const u = (slot + 0.5) / total, v = (i * 0.6180339887 + 0.13) % 1; slot += 1;
        const col = g.color.clone(); if (k > 1) col.offsetHSL(((si % 5) - 2) * 0.03, 0, ((si % 3) - 1) * 0.1);
        const st = file.stat || {}, pos = f(u, v).add(g.center);
        const node = { i: nodes.length, file, pos, group: gi, groupName: g.name, sub: sb, shape: g.shape, color: col, deg: 0, out: 0, inn: 0, nbrs: [], bytes: st.size || 0, mtime: st.mtime || 0 };
        node.recent = node.mtime && now - node.mtime < 3 * 86400000;
        index.set(file.path, node.i); nodes.push(node);
        if (sb) (g.subPts[sb] = g.subPts[sb] || []).push(pos);
      });

      const gl = glyph(g.shape, css(g.color));
      const el = mk(this.labelsEl, 'div', 'cg-label');
      el.innerHTML = `${gl}<div><b style="color:${css(g.color)}">${esc(g.name)}</b><span>${esc(g.shape.name)} · ${esc(g.shape.eq)}</span><em>${n} notes${k > 1 ? ' · ' + (k - (g.subs.includes('') ? 1 : 0)) + ' sub-folders' : ''}</em></div>`;
      el.onclick = () => this.flyToGroup(gi); g.el = el; g.labelPos = g.center.clone().add(V3(0, g.s + 4.5, 0));
      g.subLabels = [];
      if (k > 1) for (const sbn in g.subPts) {
        const pts = g.subPts[sbn], m = pts.reduce((a, p) => a.add(p), V3()).multiplyScalar(1 / pts.length), dir = m.clone().sub(g.center);
        if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
        const se = mk(this.labelsEl, 'div', 'cg-slabel', sbn); se.style.color = css(g.color.clone().offsetHSL(0, 0, 0.12));
        g.subLabels.push({ el: se, pos: g.center.clone().add(dir.normalize().multiplyScalar(g.s * 1.18)) });
      }
      const tile = mk(this.dock, 'button', 'cg-tile'); tile.style.setProperty('--c', css(g.color));
      tile.innerHTML = `${gl}<b>${esc(g.name)}</b><em>${n}</em>`; tile.title = `${g.name}: ${g.shape.name} (${n} notes)`;
      tile.onclick = () => this.flyToGroup(gi); g.tile = tile;
    });

    // links
    const rl = (this.app.metadataCache && this.app.metadataCache.resolvedLinks) || {};
    const seen = new Set(), edges = [];
    for (const src in rl) {
      const a = index.get(src); if (a === undefined) continue;
      for (const dst in rl[src]) {
        const b = index.get(dst); if (b === undefined || b === a) continue;
        nodes[a].out++; nodes[b].inn++;
        const key = a < b ? a + ',' + b : b + ',' + a; if (seen.has(key)) continue; seen.add(key);
        edges.push([a, b]); nodes[a].deg++; nodes[b].deg++; nodes[a].nbrs.push(b); nodes[b].nbrs.push(a);
      }
    }
    this.nodes = nodes; this.edges = edges; this.groups = groups;
    core.innerHTML += `<em>${nodes.length} notes · ${edges.length} links</em>`;

    // dots: lit spheres
    this.inst = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.15, emissive: 0x1c1830 }), Math.max(1, nodes.length));
    this.inst.count = nodes.length;
    for (const n of nodes) n.size = 0.36 + 0.15 * Math.sqrt(n.deg) + 0.08 * Math.log10(Math.max(1, n.bytes / 300));
    G.add(this.inst);

    const halo = (list, size, opacity, white) => {
      const hp = new Float32Array(list.length * 3), hc = new Float32Array(list.length * 3);
      list.forEach((n, i) => { hp.set([n.pos.x, n.pos.y, n.pos.z], i * 3); const c = white ? new THREE.Color(1, 1, 1) : n.color; hc.set([c.r, c.g, c.b], i * 3); });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(hp, 3)); g.setAttribute('color', new THREE.BufferAttribute(hc, 3));
      const m = new THREE.PointsMaterial({ size, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });
      G.add(new THREE.Points(g, m)); return m;
    };
    this.haloMat = halo(nodes, 3.4, 0.75, false);
    this.recentMat = halo(nodes.filter(n => n.recent), 6, 0.5, true);

    // link arcs + traveling pulses
    this.edgeData = edges.map(([a, b]) => {
      const A = nodes[a].pos, B = nodes[b].pos, M = A.clone().add(B).multiplyScalar(0.5); M.y += A.distanceTo(B) * 0.22;
      return { a, b, A, B, M, speed: 0.12 + Math.random() * 0.18, off: Math.random() };
    });
    const { pos: ep, col: ec } = this.arcs(this.edgeData, 1);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('color', new THREE.BufferAttribute(ec, 3));
    this.edgeMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });
    G.add(new THREE.LineSegments(eg, this.edgeMat));
    const PN = this.edgeData.length * 2, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3);
    this.edgeData.forEach((e, i) => { const c = nodes[e.a].color.clone().lerp(nodes[e.b].color, 0.5).offsetHSL(0, 0, 0.15); pc.set([c.r, c.g, c.b], i * 6); pc.set([c.r, c.g, c.b], i * 6 + 3); });
    this.pulseGeo = new THREE.BufferGeometry(); this.pulseGeo.setAttribute('position', new THREE.BufferAttribute(pp, 3)); this.pulseGeo.setAttribute('color', new THREE.BufferAttribute(pc, 3));
    this.pulseMat = new THREE.PointsMaterial({ size: 1.7, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 });
    G.add(new THREE.Points(this.pulseGeo, this.pulseMat));

    // deep space: drifting formulas
    this.formulas = FORMULAS.map((str, i) => {
      const color = FCOLORS[i % FCOLORS.length], { tex, aspect } = formulaTexture(str, color);
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, fog: false }));
      const h = 5 + Math.random() * 5; sp.scale.set(h * aspect, h, 1);
      const dir = new THREE.Vector3().randomDirection(); dir.y *= 0.55;
      const base = dir.normalize().multiplyScalar(ringR * (1.9 + Math.random() * 2.1)); sp.position.copy(base);
      G.add(sp); return { sp, base, ph: Math.random() * TAU };
    });

    // laws of physics: planets on Kepler orbits around the vault
    this.planets = [[1.75, 0.22, 0.28, 0x3fe0cf], [2.35, 0.34, -0.38, 0xff9f5a], [3.0, 0.42, 0.16, 0xff5fa2]].map(([aF, e, inc, colr], i) => {
      const a = ringR * aF, grp = new THREE.Group(); grp.rotation.set(inc, i * 1.7, 0); G.add(grp);
      const pts = []; for (let s = 0; s <= 256; s++) { const E = s / 256 * TAU; pts.push(V3(a * (Math.cos(E) - e), 0, a * Math.sqrt(1 - e * e) * Math.sin(E))); }
      grp.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: colr, transparent: true, opacity: 0.28, depthWrite: false })));
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.6 + i * 0.5, 32, 20), new THREE.MeshStandardMaterial({ color: colr, emissive: colr, emissiveIntensity: 0.35, roughness: 0.4 }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: colr, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
      glow.scale.setScalar(9 + i * 3); body.add(glow); grp.add(body);
      return { a, e, n: 0.9 * Math.pow(ringR * 1.75 / a, 1.5), body, M0: Math.random() * TAU };
    });
    { const { tex, aspect } = formulaTexture('Kepler: T^{2} ∝ a^{3}', '#7ff0e3');
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9, fog: false }));
      sp.scale.set(7 * aspect, 7, 1); sp.position.set(0, ringR * 0.95, -ringR * 1.75); G.add(sp); }

    // highlight layers
    const hlMat = () => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
    this.selLines = new THREE.LineSegments(new THREE.BufferGeometry(), hlMat()); this.hovLines = new THREE.LineSegments(new THREE.BufferGeometry(), hlMat());
    G.add(this.selLines, this.hovLines);
    const ring = (r1, r2, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r1, r2, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; G.add(m); return m; };
    this.selRing = ring(1.35, 1.5, 0.95); this.selRing2 = ring(1.9, 1.96, 0.5); this.hovRing = ring(1.45, 1.62, 0.9);

    // live function demo: sweeping slice, moving dot with trail, derivative arrow
    const dm = this.demoObj = { trailN: 200, hist: [] };
    dm.slice = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(97 * 3), 3)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    dm.trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    dm.trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dm.trailN * 3), 3));
    dm.trail.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(dm.trailN * 3), 3));
    dm.tracer = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const tgl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); tgl.scale.setScalar(5); dm.tracer.add(tgl);
    dm.arrow = new THREE.ArrowHelper(V3(1, 0, 0), V3(), 4, 0xffd166, 1, 0.55);
    dm.slicePts = new THREE.Points(dm.slice.geometry, new THREE.PointsMaterial({ size: 1.5, map: glowTexture(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    for (const o of [dm.slice, dm.slicePts, dm.trail]) o.frustumCulled = false;
    dm.group = new THREE.Group(); dm.group.add(dm.slice, dm.slicePts, dm.trail, dm.tracer, dm.arrow); dm.group.visible = false; G.add(dm.group);

    nodes.forEach((n, i) => this.paintNode(i));
    this.highlightSearch();
    this.overview();
  }

  arcs(list, boost) {
    const SEG = 16, pos = new Float32Array(list.length * SEG * 6), col = new Float32Array(list.length * SEG * 6);
    const P = V3(), Q = V3(), ca = new THREE.Color(), cb = new THREE.Color(); let k = 0;
    const bez = (e, t, o) => o.set(0, 0, 0).addScaledVector(e.A, (1 - t) * (1 - t)).addScaledVector(e.M, 2 * t * (1 - t)).addScaledVector(e.B, t * t);
    for (const e of list) {
      ca.copy(this.nodes[e.a].color).multiplyScalar(boost); cb.copy(this.nodes[e.b].color).multiplyScalar(boost);
      for (let s = 0; s < SEG; s++) {
        const t0 = s / SEG, t1 = (s + 1) / SEG; bez(e, t0, P); bez(e, t1, Q);
        pos.set([P.x, P.y, P.z, Q.x, Q.y, Q.z], k);
        col.set([ca.r + (cb.r - ca.r) * t0, ca.g + (cb.g - ca.g) * t0, ca.b + (cb.b - ca.b) * t0, ca.r + (cb.r - ca.r) * t1, ca.g + (cb.g - ca.g) * t1, ca.b + (cb.b - ca.b) * t1], k);
        k += 6;
      }
    }
    return { pos, col };
  }

  linesFor(i, boost) {
    const { pos, col } = this.arcs(this.edgeData.filter(e => e.a === i || e.b === i), boost), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
  }

  paintNode(i) {
    const n = this.nodes[i]; if (!n || !this.inst) return;
    const M = this._m || (this._m = new THREE.Matrix4()), c = this._c || (this._c = new THREE.Color());
    const s = n.size * (i === this.hover ? 1.75 : i === this.sel ? 1.45 : 1);
    M.makeScale(s, s, s); M.setPosition(n.pos); this.inst.setMatrixAt(i, M);
    this.inst.setColorAt(i, (i === this.hover || i === this.sel || n.match) ? c.setRGB(1, 1, 1) : c.copy(n.color).multiplyScalar(1.25));
    this.inst.instanceMatrix.needsUpdate = true; if (this.inst.instanceColor) this.inst.instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- camera helpers
  off(o) { return V3(o.r * Math.sin(o.ph) * Math.sin(o.th), o.r * Math.cos(o.ph), o.r * Math.sin(o.ph) * Math.cos(o.th)); }
  setMode(m) {
    if (m === this.mode) return; this.mode = m;
    this.modeEl.textContent = m === 'fly' ? '✈ Fly' : '◎ Orbit'; this.modeEl.classList.toggle('fly', m === 'fly');
    if (m === 'fly') { // keep the camera where it is, pivot around it
      const C = this.camera.position.clone();
      this.goal.th = this.sph.th; this.goal.ph = this.sph.ph; this.goal.r = this.sph.r = 10;
      this.goalTgt.copy(C).sub(this.off(this.goal)); this.tgt.copy(this.goalTgt);
    } else this.vel3.set(0, 0, 0);
  }
  look(dth, dph) {
    if (this.mode === 'fly') {
      const C = this.goalTgt.clone().add(this.off(this.goal));
      this.goal.th += dth; this.goal.ph = clamp(this.goal.ph + dph, 0.05, 3.09);
      this.goalTgt.copy(C).sub(this.off(this.goal));
    } else { this.goal.th += dth; this.goal.ph = clamp(this.goal.ph + dph, 0.05, 3.09); }
  }
  onWheel(e) {
    this.idle = 0;
    if (this.mode === 'fly') { const f = V3(); this.camera.getWorldDirection(f); this.vel3.addScaledVector(f, -e.deltaY * 0.12); return; }
    const maxR = (this.R || 40) * 4.2, nr = clamp(this.goal.r * Math.exp(e.deltaY * 0.0013), 2, maxR), ratio = nr / this.goal.r;
    if (ratio < 1 && this.mouse && this.sel < 0) { // zoom toward the point under the cursor
      const rc = this._ray || (this._ray = new THREE.Raycaster());
      rc.setFromCamera(new THREE.Vector2(this.mouse.x / this.w * 2 - 1, -(this.mouse.y / this.h) * 2 + 1), this.camera);
      const P = rc.ray.at(this.camera.position.distanceTo(this.goalTgt), V3());
      this.goalTgt.lerp(P, 1 - ratio);
    }
    this.goal.r = nr;
  }

  // ---------------------------------------------------------------- pointer
  screenOf(pos, out) {
    const p = (this._sp || (this._sp = V3())).copy(pos).project(this.camera);
    if (p.z > 1 || p.z < -1) return null;
    out.x = (p.x + 1) / 2 * this.w; out.y = (1 - p.y) / 2 * this.h;
    out.r = 1 / (this.camera.position.distanceTo(pos) * Math.tan(this.camera.fov * Math.PI / 360)) * this.h / 2;
    return out;
  }

  pick(mx, my) {
    const o = {}; let best = -1, bs = 1e9;
    for (let i = 0; i < this.nodes.length; i++) {
      const n = this.nodes[i]; if (!this.screenOf(n.pos, o)) continue;
      const rp = n.size * o.r, d = Math.hypot(o.x - mx, o.y - my), sticky = i === this.hover ? 14 : 0;
      if (d > Math.max(18, rp + 12) + sticky) continue;
      const score = d - rp - sticky - o.r * 0.5;
      if (score < bs) { bs = score; best = i; }
    }
    return best;
  }

  onMove(e) {
    const cv = this.renderer.domElement, r = cv.getBoundingClientRect();
    if (e.target === cv || this.down) this.mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (this.down) {
      const dx = e.clientX - this.down.lx, dy = e.clientY - this.down.ly;
      this.down.lx = e.clientX; this.down.ly = e.clientY; this.down.moved += Math.abs(dx) + Math.abs(dy); this.idle = 0;
      if (this.down.moved < 6) return;
      this.setHover(-1);
      if (this.down.pan) {
        const k = this.goal.r * 0.0016, right = V3().setFromMatrixColumn(this.camera.matrix, 0), up = V3().setFromMatrixColumn(this.camera.matrix, 1);
        this.goalTgt.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
      } else {
        const s = this.mode === 'fly' ? 0.0035 : 0.005;
        this.vel.th = -dx * s; this.vel.ph = -dy * s; this.look(this.vel.th, this.vel.ph);
      }
      return;
    }
    if (e.target !== cv) return;
    this.setHover(this.pick(this.mouse.x, this.mouse.y));
  }

  onUp(e) {
    const cv = this.renderer.domElement;
    if (this.down && this.down.moved < 6 && e.target === cv) {
      const r = cv.getBoundingClientRect(), i = this.hover >= 0 ? this.hover : this.pick(e.clientX - r.left, e.clientY - r.top);
      if (i >= 0) this.select(i); else this.deselect();
      this.vel.th = this.vel.ph = 0;
    }
    this.down = null;
  }

  onRadar(e) {
    const rect = this.radar.getBoundingClientRect(), S = rect.width, C = S / 2, sc = (S / 2 - 8) / ((this.R || 40) * 2.2);
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let best = -1, bd = 14;
    this.groups.forEach((g, gi) => { const d = Math.hypot(C + g.center.x * sc - mx, C + g.center.z * sc - my); if (d < bd) { bd = d; best = gi; } });
    if (best >= 0) return this.flyToGroup(best);
    this.setMode('orbit'); this.deselect(); this.goalTgt.set((mx - C) / sc, 0, (my - C) / sc);
  }

  setHover(i) {
    if (i === this.hover) return;
    const prev = this.hover; this.hover = i;
    if (prev >= 0) this.paintNode(prev); if (i >= 0) this.paintNode(i);
    this.renderer.domElement.style.cursor = i >= 0 ? 'pointer' : (this.mode === 'fly' ? 'crosshair' : 'grab');
    if (this.hovLines) { this.hovLines.geometry.dispose(); this.hovLines.geometry = i >= 0 && i !== this.sel ? this.linesFor(i, 1.7) : new THREE.BufferGeometry(); }
    if (i >= 0) {
      const n = this.nodes[i];
      this.tip.innerHTML = `<i style="background:${css(n.color)}"></i><b>${esc(n.file.basename)}</b><span>${esc(n.groupName)}${n.sub ? ' / ' + esc(n.sub) : ''} · ${n.deg} links</span>`;
      this.tip.classList.remove('on'); void this.tip.offsetWidth; this.tip.classList.add('on');
    } else this.tip.classList.remove('on');
  }

  // ---------------------------------------------------------------- selection + holo panel
  select(i) {
    const n = this.nodes[i]; if (!n) return;
    this.setMode('orbit'); this.startDemo(n.group); this.markTile(n.group);
    const prev = this.sel; this.sel = i; this.idle = 0; this.vel.th = this.vel.ph = 0;
    if (prev >= 0) this.paintNode(prev); this.paintNode(i);
    this.goalTgt.copy(n.pos); this.goal.r = clamp(this.goal.r, 26, 40);
    this.selLines.geometry.dispose(); this.selLines.geometry = this.linesFor(i, 2.4);
    if (this.hovLines) { this.hovLines.geometry.dispose(); this.hovLines.geometry = new THREE.BufferGeometry(); }
    for (const r of [this.selRing, this.selRing2]) { r.visible = true; r.position.copy(n.pos); }
    this.layoutHud(); this.showHud(n);
  }

  deselect() {
    const prev = this.sel; this.sel = -1;
    if (prev >= 0) this.paintNode(prev);
    if (this.hud) this.hud.classList.remove('in');
    if (this.lead) this.lead.classList.remove('in');
    if (this.selRing) { this.selRing.visible = false; this.selRing2.visible = false; }
    if (this.selLines) { this.selLines.geometry.dispose(); this.selLines.geometry = new THREE.BufferGeometry(); }
    this.goalOffX = 0; this.goalOffY = 0;
    if (this.root) this.root.classList.remove('cg-sheet');
    this.contentEl.classList.remove('cg-sheet');
  }

  layoutHud() {
    const h = this.hud; if (!h || !this.w) return;
    this.wide = this.w >= 720;
    if (this.wide) {
      const pw = Math.min(380, this.w * 0.38);
      Object.assign(h.style, { width: pw + 'px', left: Math.round(this.w * 0.53) + 'px', right: 'auto', top: '58px', bottom: 'auto', maxHeight: Math.max(220, this.h - 58 - 104) + 'px' });
      this.goalOffX = this.sel >= 0 ? this.w * 0.2 : 0; this.goalOffY = 0;
    } else {
      Object.assign(h.style, { width: 'auto', left: '8px', right: '8px', top: 'auto', bottom: '8px', maxHeight: (this.h * 0.55) + 'px' });
      this.goalOffX = 0; this.goalOffY = this.sel >= 0 ? this.h * 0.22 : 0;
      this.contentEl.classList.toggle('cg-sheet', this.sel >= 0);
    }
  }

  async showHud(n) {
    const h = this.hud, color = css(n.color);
    h.style.setProperty('--c', color); this.lead.style.setProperty('--c', color);
    h.classList.remove('in'); this.lead.classList.remove('in'); void h.offsetWidth;
    h.innerHTML = '';
    let idx = 0;
    const add = (tag, cls, text) => { const e = mk(h, tag, (cls ? cls + ' ' : '') + 'cg-in', text); e.style.setProperty('--i', idx++); return e; };
    const head = add('div', 'cg-hud-head');
    head.innerHTML = `<span class="cg-kicker"><i></i>${esc(n.groupName)}${n.sub ? ' / ' + esc(n.sub) : ''} · ${esc(n.shape.name)}</span>`;
    const x = mk(head, 'button', 'cg-x', '✕'); x.onclick = () => this.deselect();
    add('h3', 'cg-title', n.file.basename);
    const stats = add('div', 'cg-stats');
    stats.innerHTML = `<div><b>${n.out}</b><span>links out</span></div><div><b>${n.inn}</b><span>links in</span></div><div><b class="cg-words">…</b><span>words</span></div><div><b>${n.mtime ? ago(n.mtime) : '—'}</b><span>edited</span></div>`;
    const tags = add('div', 'cg-tags');
    const act = add('div', 'cg-actions');
    const open = mk(act, 'button', 'cg-primary', 'Open note ↗'); open.onclick = () => this.openNote(n.file);
    const fold = mk(act, 'button', 'cg-ghost', 'Show folder'); fold.onclick = () => this.flyToGroup(n.group);
    const prev = add('div', 'cg-preview markdown-rendered');
    if (n.nbrs.length) {
      add('div', 'cg-sub', `Connected · ${n.nbrs.length}`);
      const wrap = add('div', 'cg-nbrs');
      n.nbrs.slice(0, 24).forEach(j => { const m = this.nodes[j], b = mk(wrap, 'button', 'cg-chip', m.file.basename); b.style.setProperty('--c', css(m.color)); b.onclick = () => this.select(j); });
    }
    requestAnimationFrame(() => { h.classList.add('in'); this.lead.classList.add('in'); });
    try {
      let text = await this.app.vault.cachedRead(n.file);
      if (this.sel !== n.i) return;
      text = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
      const words = text.split(/\s+/).filter(Boolean).length;
      const w = h.querySelector('.cg-words'); if (w) w.textContent = words >= 1000 ? (words / 1000).toFixed(1) + 'k' : words;
      const cache = this.app.metadataCache.getFileCache ? this.app.metadataCache.getFileCache(n.file) : null;
      const tg = new Set(((cache && cache.tags) || []).map(t => t.tag));
      const fm = cache && cache.frontmatter && cache.frontmatter.tags; if (fm) [].concat(fm).forEach(t => tg.add('#' + String(t).replace(/^#/, '')));
      [...tg].slice(0, 10).forEach(t => mk(tags, 'span', 'cg-tag', t));
      if (text.length > 4000) text = text.slice(0, 4000) + '\n\n…';
      await MarkdownRenderer.render(this.app, text, prev, n.file.path, this);
    } catch (err) { prev.textContent = '(Could not load a preview of this note.)'; }
  }

  updateLead() {
    if (this.sel < 0 || !this.hud.classList.contains('in')) return;
    const o = this.screenOf(this.nodes[this.sel].pos, {}); if (!o) return;
    const hx = this.hud.offsetLeft, hy = this.hud.offsetTop, hw = this.hud.offsetWidth;
    let d;
    if (this.wide) { const ay = hy + 30, mx = o.x + Math.max(14, (hx - o.x) * 0.35); d = `M${o.x},${o.y} L${mx},${ay} L${hx},${ay}`; }
    else { const ax = hx + hw / 2, my = (o.y + hy) / 2; d = `M${o.x},${o.y} L${o.x},${my} L${ax},${my} L${ax},${hy}`; }
    this.leadPath.setAttribute('d', d); this.leadDot.setAttribute('cx', o.x); this.leadDot.setAttribute('cy', o.y);
  }

  openNote(file) { this.app.workspace.getLeaf('tab').openFile(file); }
  overview() { this.setMode('orbit'); this.deselect(); this.stopDemo(); this.goalTgt.set(0, 0, 0); this.goal.r = (this.R || 40) * 2.5; this.goal.ph = 1.0; this.markTile(-1); }
  flyToGroup(gi) { const g = this.groups[gi]; if (!g) return; this.setMode('orbit'); this.deselect(); this.goalTgt.copy(g.center); this.goal.r = g.s * 3.4; this.idle = 0; this.markTile(gi); this.startDemo(gi); }

  // ---------------------------------------------------------------- live function demo
  startDemo(gi) {
    const g = this.groups[gi]; if (!g || !this.demoObj) return;
    if (this.demo && this.demo.gi === gi) return;
    this.demo = { gi, t0: performance.now(), hist: [], hs: [] }; this.demoObj.hist = []; this.demoObj.group.visible = true;
    const sc = this.scope; sc.style.setProperty('--c', css(g.color));
    sc.querySelector('.cg-scope-head b').textContent = g.shape.name;
    sc.querySelector('.cg-scope-head span').textContent = g.shape.eq;
    sc.querySelector('.cg-scope-head em').textContent = g.name;
    sc.querySelector('.cg-scope-note').textContent = HOW[g.shape.name] || '';
    sc.classList.remove('on'); void sc.offsetWidth;
  }
  stopDemo() { this.demo = null; if (this.demoObj) this.demoObj.group.visible = false; if (this.scope) this.scope.classList.remove('on'); }
  updateDemo() {
    if (!this.demo || !this.demoObj) return;
    const g = this.groups[this.demo.gi]; if (!g) return;
    const dm = this.demoObj, s = g.s, f = (u, v) => g.shape.f(u, v, s).add(g.center), tt = (performance.now() - this.demo.t0) / 1000;
    const tri = x => 1 - Math.abs(2 * (x - Math.floor(x)) - 1);
    const us = tri(tt * 0.09), sa = dm.slice.geometry.attributes.position; let L = 0, pv = null;
    for (let k = 0; k <= 96; k++) { const p = f(us, k / 96); sa.setXYZ(k, p.x, p.y, p.z); if (pv) L += p.distanceTo(pv); pv = p; }
    sa.needsUpdate = true; dm.slice.material.color.setRGB(1, 1, 1); dm.slicePts.material.color.copy(g.color).offsetHSL(0, 0, 0.35);
    const tau = tt * 0.05, U = x => tri(x), W = x => tri(x * 2.7 + 0.25);
    const p = f(U(tau), W(tau)), h = 0.001, d = f(U(tau + h), W(tau + h)).sub(p), speed = d.length() / (h / 0.05);
    dm.tracer.position.copy(p);
    if (d.lengthSq() > 1e-12) { dm.arrow.position.copy(p); dm.arrow.setDirection(d.normalize()); dm.arrow.setLength(Math.max(2.5, s * 0.35), 1, 0.55); }
    dm.hist.push(p); if (dm.hist.length > dm.trailN) dm.hist.shift();
    const ta = dm.trail.geometry.attributes.position, tc = dm.trail.geometry.attributes.color, n = dm.hist.length, c = this._dc || (this._dc = new THREE.Color());
    for (let k = 0; k < dm.trailN; k++) {
      const q = dm.hist[Math.max(0, n - dm.trailN + k)]; ta.setXYZ(k, q.x, q.y, q.z);
      const a = k / (dm.trailN - 1); c.copy(g.color).offsetHSL(0, 0, 0.2).multiplyScalar(a * a * 1.6); tc.setXYZ(k, c.r, c.g, c.b);
    }
    ta.needsUpdate = true; tc.needsUpdate = true;
    const D = this.demo; D.hist.push((p.y - g.center.y) / s); D.hs.push(L / (TAU * s)); if (D.hist.length > 240) { D.hist.shift(); D.hs.shift(); }
    const on = this.sel < 0; this.scope.classList.toggle('on', on);
    if (on) this.drawScope(g, { tt, u: U(tau), v: W(tau), p: p.clone().sub(g.center), speed });
  }
  drawScope(g, o) {
    const cv = this.scopeCanvas, dpr = window.devicePixelRatio || 1, Wd = cv.clientWidth || 260, H = cv.clientHeight || 90;
    if (cv.width !== Math.round(Wd * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(Wd * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, Wd, H);
    x.strokeStyle = 'rgba(255,255,255,.07)'; x.lineWidth = 1;
    for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(0, H * i / 4); x.lineTo(Wd, H * i / 4); x.stroke(); }
    for (let i = 1; i < 10; i++) { x.beginPath(); x.moveTo(Wd * i / 10, 0); x.lineTo(Wd * i / 10, H); x.stroke(); }
    const plot = (arr, color, lo, hi, lw) => {
      x.strokeStyle = color; x.lineWidth = lw; x.shadowColor = color; x.shadowBlur = 10; x.beginPath();
      arr.forEach((v, i) => { const px = Wd - (arr.length - 1 - i) * (Wd / 239), py = H - 6 - clamp((v - lo) / (hi - lo), 0, 1) * (H - 12); if (i) x.lineTo(px, py); else x.moveTo(px, py); });
      x.stroke(); x.shadowBlur = 0;
      const lv = arr[arr.length - 1]; if (lv != null) { x.fillStyle = color; x.beginPath(); x.arc(Wd - 1, H - 6 - clamp((lv - lo) / (hi - lo), 0, 1) * (H - 12), 3, 0, TAU); x.fill(); }
    };
    plot(this.demo.hs, 'rgba(255,255,255,.6)', 0, Math.max(0.4, ...this.demo.hs) * 1.1, 1.3);
    plot(this.demo.hist, css(g.color.clone().offsetHSL(0, 0, 0.15)), -1.1, 1.1, 2.2);
    if ((this._sf = (this._sf || 0) + 1) % 4 === 0)
      this.scopeVals.innerHTML = `<span>t <b>${o.tt.toFixed(1)}s</b></span><span>x <b>${o.p.x.toFixed(1)}</b></span><span>y <b>${o.p.y.toFixed(1)}</b></span><span>z <b>${o.p.z.toFixed(1)}</b></span><span>speed <b>${o.speed.toFixed(1)}</b></span>`;
  }
  markTile(gi) { this.groups.forEach((g, i) => g.tile && g.tile.classList.toggle('on', i === gi)); }
  find(q) {
    q = (q || '').trim().toLowerCase(); if (!q) return;
    const i = this.nodes.findIndex(n => n.file.basename.toLowerCase().includes(q)); if (i >= 0) this.select(i);
  }
  highlightSearch() {
    const q = ((this.search && this.search.value) || '').trim().toLowerCase();
    this.nodes.forEach((n, i) => { const m = !!q && n.file.basename.toLowerCase().includes(q); if (m !== !!n.match) { n.match = m; this.paintNode(i); } });
  }

  // ---------------------------------------------------------------- overlays per frame
  place(el, pos, fade) {
    const o = this.screenOf(pos, this._lo || (this._lo = {}));
    if (!o) { el.style.display = 'none'; return; }
    el.style.display = ''; el.style.transform = `translate(${o.x}px, ${o.y}px) translate(-50%, -100%)`;
    if (fade != null) el.style.opacity = fade;
  }

  updateOverlays() {
    const cam = this.camera.position;
    if (this.coreLabel) this.place(this.coreLabel.el, this.coreLabel.pos);
    for (const g of this.groups) {
      const d = cam.distanceTo(g.center), near = d < g.s * 5.5;
      this.place(g.el, g.labelPos, near ? 0.3 : 1);
      g.minor.visible = d < g.s * 14;
      for (const s of g.subLabels) { if (near) this.place(s.el, s.pos, Math.min(1, (g.s * 5.5 - d) / (g.s * 1.5))); else s.el.style.display = 'none'; }
    }
    const cand = [];
    for (const n of this.nodes) { if (n.i === this.hover || n.i === this.sel) continue; const d = cam.distanceTo(n.pos); if (d < 75) cand.push([d, n]); }
    cand.sort((a, b) => a[0] - b[0]);
    const o = this._no || (this._no = {});
    this.nlPool.forEach((el, k) => {
      const it = cand[k]; if (!it || !this.screenOf(it[1].pos, o)) { el.style.opacity = 0; return; }
      const n = it[1]; if (el._i !== n.i) { el.textContent = n.file.basename; el._i = n.i; }
      el.style.transform = `translate(${o.x}px, ${o.y + n.size * o.r + 4}px) translate(-50%, 0)`;
      el.style.opacity = Math.min(1, (75 - it[0]) / 25);
    });
    if (this.hover >= 0) {
      const n = this.nodes[this.hover], so = this.screenOf(n.pos, {});
      if (so) this.tip.style.transform = `translate(${so.x}px, ${so.y - n.size * 1.75 * so.r - 10}px) translate(-50%, -100%)`;
    }
    this.updateLead();
  }

  drawRadar(t) {
    const cv = this.radar; if (!cv || !this.w || this.w < 720) return;
    const dpr = window.devicePixelRatio || 1, S = cv.clientWidth || 124;
    if (cv.width !== Math.round(S * dpr)) { cv.width = cv.height = Math.round(S * dpr); }
    const g = cv.getContext('2d'), C = S / 2, RR = S / 2 - 8, sc = RR / ((this.R || 40) * 2.2);
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S, S);
    g.save(); g.beginPath(); g.arc(C, C, S / 2, 0, TAU); g.clip();
    const bg = g.createRadialGradient(C, C, 0, C, C, S / 2); bg.addColorStop(0, 'rgba(30,22,60,.92)'); bg.addColorStop(1, 'rgba(8,7,14,.92)');
    g.fillStyle = bg; g.fillRect(0, 0, S, S);
    const sw = g.createConicGradient(t * 1.4, C, C); sw.addColorStop(0, 'rgba(63,224,207,.35)'); sw.addColorStop(0.1, 'rgba(63,224,207,0)'); sw.addColorStop(1, 'rgba(63,224,207,0)');
    g.fillStyle = sw; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(160,140,255,.2)'; g.lineWidth = 1;
    for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(C, C, RR * k, 0, TAU); g.stroke(); }
    g.beginPath(); g.moveTo(C - RR, C); g.lineTo(C + RR, C); g.moveTo(C, C - RR); g.lineTo(C, C + RR); g.stroke();
    for (const p of this.planets || []) { const w = p.body.getWorldPosition(this._pw || (this._pw = V3())); g.fillStyle = '#' + p.body.material.color.getHexString(); g.beginPath(); g.arc(C + w.x * sc, C + w.z * sc, 1.6, 0, TAU); g.fill(); }
    g.fillStyle = '#b9a5ff'; g.beginPath(); g.arc(C, C, 2.2, 0, TAU); g.fill();
    for (const gr of this.groups) {
      const x = C + gr.center.x * sc, y = C + gr.center.z * sc, r = 2.5 + Math.sqrt(gr.files.length) * 0.5;
      g.shadowColor = css(gr.color); g.shadowBlur = 8; g.fillStyle = css(gr.color); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.shadowBlur = 0;
    }
    const cp = this.camera.position, f = this._rf || (this._rf = V3()); this.camera.getWorldDirection(f);
    let x = C + cp.x * sc, y = C + cp.z * sc; const dd = Math.hypot(x - C, y - C); if (dd > RR) { x = C + (x - C) / dd * RR; y = C + (y - C) / dd * RR; }
    const a = Math.atan2(f.z, f.x);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 26, a - 0.45, a + 0.45); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill();
    g.restore();
  }

  // ---------------------------------------------------------------- main loop
  loop() {
    const clock = new THREE.Clock(), fwd = V3(), right = V3(), acc = V3(), P = V3();
    let frames = 0, ftSum = 0, lastAdj = 0;
    const tick = () => {
      this.raf = requestAnimationFrame(tick);
      const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
      if (!this.w || !this.h || !this.graph) return;

      // adaptive sharpness: drop resolution if frames get slow, raise it back when there is room
      frames++; ftSum += dt;
      if (frames >= 45) {
        const avg = ftSum / frames; frames = 0; ftSum = 0;
        if (t - lastAdj > 2) {
          if (avg > 0.024 && this.pr > 1) { this.pr = Math.max(1, this.pr - 0.25); this.renderer.setPixelRatio(this.pr); this.renderer.setSize(this.w, this.h); lastAdj = t; }
          else if (avg < 0.012 && this.pr < this.prMax) { this.pr = Math.min(this.prMax, this.pr + 0.25); this.renderer.setPixelRatio(this.pr); this.renderer.setSize(this.w, this.h); lastAdj = t; }
        }
      }

      // flying with momentum
      const K = this.keys; acc.set(0, 0, 0);
      if (K.w || K.a || K.s || K.d || K.q || K.e) {
        this.setMode('fly');
        this.camera.getWorldDirection(fwd); right.crossVectors(fwd, this.camera.up).normalize();
        if (K.w) acc.add(fwd); if (K.s) acc.sub(fwd); if (K.d) acc.add(right); if (K.a) acc.sub(right); if (K.e) acc.y += 1; if (K.q) acc.y -= 1;
        acc.normalize().multiplyScalar(110 * (K.shift ? 3 : 1)); this.idle = 0;
      }
      this.vel3.addScaledVector(acc, dt);
      const maxS = 38 * (K.shift ? 3 : 1); if (this.vel3.length() > maxS) this.vel3.setLength(maxS);
      this.vel3.multiplyScalar(Math.exp(-dt * (acc.lengthSq() ? 1.0 : 3.2)));
      if (this.vel3.lengthSq() > 1e-4) {
        this.goalTgt.addScaledVector(this.vel3, dt); this.tgt.addScaledVector(this.vel3, dt);
        const lim = (this.R || 40) * 5, C = this.goalTgt.length(); if (C > lim) { this.goalTgt.setLength(lim); this.tgt.setLength(lim); this.vel3.multiplyScalar(0.5); }
      }
      // drag momentum
      if (!this.down && (Math.abs(this.vel.th) > 1e-5 || Math.abs(this.vel.ph) > 1e-5)) {
        this.look(this.vel.th, this.vel.ph); const dmp = Math.exp(-dt * 4); this.vel.th *= dmp; this.vel.ph *= dmp;
      }
      this.idle += dt; if (this.idle > 8 && this.sel < 0 && !this.pointerIn && this.mode === 'orbit') this.goal.th += dt * 0.04;

      const k = 1 - Math.exp(-dt * (this.mode === 'fly' ? 14 : 5));
      this.tgt.lerp(this.goalTgt, k); for (const key of ['r', 'th', 'ph']) this.sph[key] += (this.goal[key] - this.sph[key]) * k;
      this.offX += (this.goalOffX - this.offX) * k; this.offY += (this.goalOffY - this.offY) * k;
      if (Math.abs(this.offX) < 0.5 && Math.abs(this.offY) < 0.5 && !this.goalOffX && !this.goalOffY) { if (this.camera.view && this.camera.view.enabled) this.camera.clearViewOffset(); }
      else this.camera.setViewOffset(this.w, this.h, this.offX, this.offY, this.w, this.h);
      this.camera.position.copy(this.tgt).add(this.off(this.sph));
      this.camera.lookAt(this.tgt);

      // living details
      const cp = this.camera.position, camD = cp.length(), R = this.R || 40;
      if (this.knot) { this.knot.rotation.y += dt * 0.15; this.knot.rotation.x = Math.sin(t * 0.2) * 0.3; }
      if (this.haloMat) this.haloMat.size = 3.4 * (1 + 0.07 * Math.sin(t * 2));
      if (this.recentMat) { this.recentMat.size = 6 * (1 + 0.35 * Math.sin(t * 3)); this.recentMat.opacity = 0.35 + 0.25 * Math.sin(t * 3); }
      const focus = this.sel >= 0;
      this.edgeMat.opacity += ((focus ? 0.07 : 0.32) - this.edgeMat.opacity) * k;
      this.pulseMat.opacity += ((focus ? 0.15 : 0.9) - this.pulseMat.opacity) * k;
      if (this.edgeData.length) {
        const arr = this.pulseGeo.attributes.position.array;
        this.edgeData.forEach((e, i) => {
          for (let s = 0; s < 2; s++) {
            const u = (t * e.speed + e.off + s * 0.5) % 1;
            P.set(0, 0, 0).addScaledVector(e.A, (1 - u) * (1 - u)).addScaledVector(e.M, 2 * u * (1 - u)).addScaledVector(e.B, u * u);
            arr[(i * 2 + s) * 3] = P.x; arr[(i * 2 + s) * 3 + 1] = P.y; arr[(i * 2 + s) * 3 + 2] = P.z;
          }
        });
        this.pulseGeo.attributes.position.needsUpdate = true;
      }
      const zoomFade = clamp((camD - R * 1.0) / (R * 0.9), 0, 1);
      for (const f of this.formulas) {
        f.sp.position.set(f.base.x, f.base.y + Math.sin(t * 0.25 + f.ph) * 1.6, f.base.z);
        const near = clamp((cp.distanceTo(f.sp.position) - 30) / 40, 0, 1);
        f.sp.material.opacity = 0.9 * Math.max(zoomFade, 0.18) * near;
      }
      for (const p of this.planets) { // Kepler: solve M = E − e sin E
        const M = p.M0 + p.n * t * 0.12; let E = M; for (let it = 0; it < 6; it++) E = E - (E - p.e * Math.sin(E) - M) / (1 - p.e * Math.cos(E));
        p.body.position.set(p.a * (Math.cos(E) - p.e), 0, p.a * Math.sqrt(1 - p.e * p.e) * Math.sin(E));
      }
      if (this.sel >= 0) {
        const s = this.nodes[this.sel].size;
        this.selRing.lookAt(cp); this.selRing.scale.setScalar(s * (1.5 + 0.12 * Math.sin(t * 4)));
        this.selRing2.lookAt(cp); this.selRing2.scale.setScalar(s * (1.6 + 0.5 * ((t * 0.8) % 1))); this.selRing2.material.opacity = 0.6 * (1 - ((t * 0.8) % 1));
      }
      if (this.hover >= 0 && this.hover !== this.sel) {
        const n = this.nodes[this.hover]; this.hovRing.visible = true; this.hovRing.position.copy(n.pos); this.hovRing.lookAt(cp); this.hovRing.scale.setScalar(n.size * 1.75);
      } else this.hovRing.visible = false;

      this.updateDemo();
      this.updateOverlays();
      this.drawRadar(t);
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
}

class CalculusGraphPlugin extends Plugin {
  async onload() {
    this.registerView(VIEW_TYPE, leaf => new CalculusGraphView(leaf));
    this.addRibbonIcon('sigma', 'Open Calculus Graph', () => this.open());
    this.addCommand({ id: 'open', name: 'Open Calculus Graph', callback: () => this.open() });
    // pop up as soon as Obsidian starts (again a moment later, in case another tab grabs focus while restoring)
    this.app.workspace.onLayoutReady(() => { this.open(); setTimeout(() => this.open(), 1200); });
  }
  async open() {
    const ws = this.app.workspace; let leaf = ws.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) { leaf = ws.getLeaf('tab'); await leaf.setViewState({ type: VIEW_TYPE, active: true }); }
    await ws.revealLeaf(leaf); ws.setActiveLeaf(leaf, { focus: true });
  }
}
CalculusGraphPlugin.View = CalculusGraphView;
module.exports = CalculusGraphPlugin;
