// quinvium.com home page: the film of the mine (a camera flight rendered in Blender, scrubbed by the scroll), the chain of
// the latest blocks, and the scenes that follow it. The helpers, the live data and the menu come from site.js (window.QU).
(() => {
const { $, $$, cl: clamp, sm: ss, mix, calm, T, num, nf, compact, loc } = window.QU;
const fmt = (n) => num(n);
const root = document.documentElement;

/* ---------- the chain of the latest blocks: the newest on the left, the one being mined before it */
const tiles = $('#tiles');
const COUNT = 15;
for (let i = 0; i < COUNT; i++) {
  const a = document.createElement('a'), im = document.createElement('img'), d = document.createElement('div');
  a.className = 'tile num' + (i ? i === 1 ? ' new' : '' : ' dark');
  im.src = '/img/chain.webp'; im.alt = '';
  d.append(document.createElement('b'), document.createElement('span'));
  a.append(im, d);
  tiles.append(a);
}
const TL = [...tiles.children].map((a) => ({ a, b: $('b', a), s: $('span', a) }));
let slideAt = -1e9, topN = -1;
const ago = (t) => { const s = Math.max(0, Date.now() / 1000 - t); return s < 2 ? T('now') : s < 60 ? T('s', { n: Math.round(s) }) : s < 3600 ? T('min', { n: Math.floor(s / 60) }) : T('h', { n: Math.floor(s / 3600) }); };
function paint() {
  const L = window.QU.live.blocks;
  if (!L.length) return;
  const top = L[0];
  TL[0].b.textContent = '#' + fmt(top.n + 1); TL[0].s.textContent = T('mined');
  L.slice(0, COUNT - 1).forEach((b, i) => { const t = TL[i + 1]; t.b.textContent = '#' + fmt(b.n); t.s.textContent = T('tx', { n: b.tx, t: ago(b.t) }); t.a.href = 'https://explorer.quinvium.com/block/' + b.n; });
  $('[data-live="big"]').textContent = '#' + fmt(top.n); $('[data-live="latest"]').textContent = T('latest', { t: ago(top.t) });
}
window.QU.onLive((live) => {
  if (!live.blocks.length) return;
  const n = live.blocks[0].n;
  if (topN >= 0 && n !== topN) { slideAt = performance.now(); wake(); }   // a new block: the chain moves one link
  topN = n;
  paint();
});
setInterval(paint, 1000);

/* ---------- film: 90 rendered frames, scrubbed by the scroll. Between two frames every part of the picture is moved
   along its real 3D path (img/flow.png holds the geometry), so the camera glides at any scroll speed */
const N = 80, DAY = [0, 46], NIGHT = [38, 80], FW = 1440, FH = 760, GX = 107, GY = 62;
const team = $('#team'), reel = $('#reel'), first = $('#first'), gl = reel.getContext('webgl', { alpha: false, antialias: false }), ctx = gl ? null : reel.getContext('2d');
const pics = { d: [], n: [] };
const want = [];
// Coarse first, then finer, so the whole flight works early; with Save-Data on, every fourth frame is enough.
for (const step of navigator.connection?.saveData ? [8, 4] : [8, 4, 2, 1]) for (const [k, [a, b]] of [['d', DAY], ['n', NIGHT]]) for (let f = a; f <= b; f++) if ((f % step === 0 || f === b) && !want.some((w) => w[0] === k && w[1] === f)) want.push([k, f]);
let busy = 0;
function load() {
  while (busy < 6 && want.length) {
    const [k, f] = want.shift(), im = new Image();
    busy++;
    im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { pics[k][f] = im; busy--; dirty = true; wake(); load(); }); };
    im.onerror = () => { busy--; load(); };
    im.src = '/seq/' + k + '_' + String(f).padStart(3, '0') + '.webp';
  }
}
/* Where the camera stops, the frame is replaced by one of twice the size (/hd), on screens large enough to show the difference.
   The neighbours follow, so a slow scroll stays sharp; only the last few are kept, because each takes about 17 MB when decoded */
const HD = new Map(), hdName = (k, f) => k + '_' + String(f).padStart(3, '0');
function sharpen(f) {
  if (navigator.connection?.saveData || S * dpr < 1.4 || !f) return;
  for (const g of [f, f + 1, f - 1]) for (const [k, a, b] of [['d', 1, 45], ['n', 39, N]]) {
    if (g < a || g > b || stills.some((e) => e.f === g && e.k === k)) continue;      // those have a sharp picture of their own
    const id = hdName(k, g), e = HD.get(id) || { im: null, img: new Image() };
    const isNew = !HD.has(id);
    HD.delete(id); HD.set(id, e);                        // the newest at the end
    if (!isNew) continue;
    e.img.onload = () => { (e.img.decode ? e.img.decode().catch(() => {}) : Promise.resolve()).then(() => { e.im = e.img; dirty = true; wake(); }); };
    e.img.src = '/hd/' + id + '.webp';
  }
  while (HD.size > 8) {
    const [id, e] = HD.entries().next().value;
    HD.delete(id);
    if (gl && pool.has(e.im)) { gl.deleteTexture(pool.get(e.im)); pool.delete(e.im); }
  }
}
const sharp = (k, f) => HD.get(hdName(k, f))?.im || pics[k][f];
/* the scroll moves the camera, then lets it rest where there is something to read: [scroll, film] */
const PATH = [[0, 0], [.25, 27 / N], [.385, 27 / N], [.575, 46 / N], [.69, 46 / N], [1, 1]];
function cam(u) {                                        // film position, and a slow push-in while the camera rests
  for (let i = 1; i < PATH.length; i++) if (u <= PATH[i][0]) {
    const [a, x] = PATH[i - 1], [b, y] = PATH[i], t = (u - a) / (b - a);
    if (x === y) return [x, t];
    return i === 1 ? [y * (t + t * t - t * t * t), 0] : [mix(x, y, ss(0, 1, t)), 1 - ss(0, 1, t)];
  }
  return [1, 0];
}
/* horizontal focus of the shot where the window crops the frame: portrait, landscape */
const FOCUS = [[[0, .37], [.10, .36], [.33, .42], [.55, .36], [.79, .5], [1, .5]], [[0, .46], [.12, .46], [.28, .25], [.60, .25], [.79, .5], [1, .5]]];
const focus = (p) => { const K = FOCUS[vw < vh ? 0 : 1]; for (let i = 1; i < K.length; i++) if (p <= K[i][0]) { const [a, x] = K[i - 1], [b, y] = K[i]; return mix(x, y, ss(a, b, p)); } return .5; };
let vw = 0, vh = 0, S = 1, dpr = 1, oy = 0, night = 0;
/* the opening shot sits lower, so the flag and the crane start below the buttons; the ground is one flat yellow, so it can simply be drawn lower */
let low = 0;
const drop = (p) => low * (1 - ss(0, .13, p));
function view(p, z) {                                    // where the frame lies in the window
  const w = FW * S, k = 1 + .03 * z, x = w <= vw + 1 ? (vw - w) / 2 : clamp(vw / 2 - focus(p) * w, vw - w, 0), y = oy + drop(p);
  return { x: vw / 2 + (x - vw / 2) * k, y: vh / 2 + (y - vh / 2) * k, k };
}
const near = (k, f) => { const A = pics[k]; let a = Math.floor(f), b = Math.ceil(f); while (a >= 0 && !A[a]) a--; while (b <= N && !A[b]) b++; return A[a < 0 || (b <= N && b - f < f - a) ? b : a]; };
/* sunset: the daylight turns orange and goes out, then the lamps come on */
const SUN = [[0, 1, 1, 1], [.35, 1, .65, .37], [.65, .59, .2, .15], [1, 0, 0, 0]];
const dusk = (t) => { const i = Math.max(1, SUN.findIndex((c) => t <= c[0])), a = SUN[i - 1], b = SUN[i], k = (t - a[0]) / (b[0] - a[0]); return [1, 2, 3].map((c) => mix(a[c], b[c], k)); };
let flow = null, prog3 = null, pair = -1;
const mesh = new Float32Array((GX * GY + 4) * 5), pool = new Map();
function setup() {
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(prog3, x); };
  prog3 = gl.createProgram(); pool.clear(); pair = -1;
  sh(gl.VERTEX_SHADER, 'attribute vec2 a,b;attribute float z;uniform float t;uniform vec3 v;uniform vec2 r;varying vec2 p,ua,ub;void main(){p=mix(a,b,t);ua=a/vec2(1440.,760.);ub=b/vec2(1440.,760.);vec2 c=(v.xy+p*v.z)/r*2.-1.;gl_Position=vec4(c.x,-c.y,z,1.);}');
  sh(gl.FRAGMENT_SHADER, 'precision highp float;varying vec2 p,ua,ub;uniform sampler2D da,db,na,nb;uniform float t,lamp;uniform vec3 sun;float box(vec2 u){vec2 e=smoothstep(vec2(0.),vec2(.008,.015),u)*smoothstep(vec2(0.),vec2(.008,.015),1.-u);return e.x*e.y+.001;}void main(){if(p.x<0.||p.y<0.||p.x>1440.||p.y>760.)discard;float wa=(1.-t)*box(ua),wb=t*box(ub),s=1./(wa+wb);vec3 c=vec3(0.);if(sun.r>0.)c+=sun*(texture2D(da,ua).rgb*wa+texture2D(db,ub).rgb*wb)*s;if(lamp>0.)c+=lamp*(texture2D(na,ua).rgb*wa+texture2D(nb,ub).rgb*wb)*s;gl_FragColor=vec4(c,1.);}');
  gl.linkProgram(prog3); gl.useProgram(prog3);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  ['a', 'b', 'z'].forEach((n, i) => { const l = gl.getAttribLocation(prog3, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, i < 2 ? 2 : 1, gl.FLOAT, false, 20, i * 8); });
  const ix = []; for (let y = 0; y < GY - 1; y++) for (let x = 0; x < GX - 1; x++) { const i = y * GX + x; ix.push(i, i + 1, i + GX, i + 1, i + GX + 1, i + GX); }
  const q = GX * GY; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); setup.n = ix.length;
  [[0, 0], [FW, 0], [0, FH], [FW, FH]].forEach(([x, y], i) => mesh.set([x, y, x, y, .9999], (q + i) * 5));     // plain frame behind everything
  ['da', 'db', 'na', 'nb'].forEach((n, i) => gl.uniform1i(gl.getUniformLocation(prog3, n), i));
  setup.u = {}; ['t', 'v', 'r', 'lamp', 'sun'].forEach((n) => { setup.u[n] = gl.getUniformLocation(prog3, n); });
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.DYNAMIC_DRAW);
}
function tex(unit, im) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  let T = pool.get(im);
  if (T) { pool.delete(im); gl.bindTexture(gl.TEXTURE_2D, T); } else {
    if (pool.size > 13) { const [k, old] = pool.entries().next().value; pool.delete(k); T = old; gl.bindTexture(gl.TEXTURE_2D, T); } else {
      T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T);
      for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
  }
  pool.set(im, T);
}
function bend(f) {                                       // geometry between frame f and f + 1
  if (pair === f) return; pair = f;
  for (let y = 0, o = 0; y < GY; y++) for (let x = 0, i = (f * GY + y) * GX * 8, j = i + GX * 4; x < GX; x++, i += 4, j += 4, o += 5) {
    const X = x * 15 - 75, Y = y * 15 - 75, ax = (flow[i] - 128) / 2, ay = (flow[i + 1] - 128) / 2;
    mesh[o] = X + ax; mesh[o + 1] = Y + ay; mesh[o + 2] = X - ax + (flow[j] - 128) / 4; mesh[o + 3] = Y - ay + (flow[j + 1] - 128) / 4; mesh[o + 4] = flow[i + 2] / 142 - .9;
  }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh);
}
function draw(f, v) {
  const sun = dusk(night), lamp = night >= 1 ? 1 : ss(.25, 1, night), D = night < 1, M = night > 0;
  if (!gl) {
    const put = (k) => { const im = near(k, f); if (im) ctx.drawImage(im, v.x, v.y, FW * S * v.k, FH * S * v.k); };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = D ? '#ffcd02' : '#000'; ctx.fillRect(0, 0, vw, vh);
    if (D) put('d');
    if (D && M) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(' + sun.map((x) => Math.round(x * 255)) + ')'; ctx.fillRect(0, 0, vw, vh); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = lamp; }
    if (M) put('n');
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    return;
  }
  const a = Math.min(Math.floor(f), N - 1), P = pics, full = flow && (!D || (P.d[a] && P.d[a + 1])) && (!M || (P.n[a] && P.n[a + 1])), u = setup.u;
  gl.viewport(0, 0, reel.width, reel.height); gl.clearColor(sun[0], .804 * sun[1], .008 * sun[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const d = D && (full ? [sharp('d', a), sharp('d', a + 1)] : [near('d', f), near('d', f)]), n = M && (full ? [sharp('n', a), sharp('n', a + 1)] : [near('n', f), near('n', f)]);
  if ((D && !d[0]) || (M && !n[0])) return;
  if (D) { tex(0, d[0]); tex(1, d[1]); } if (M) { tex(2, n[0]); tex(3, n[1]); }
  if (full) bend(a);
  gl.uniform1f(u.t, full ? f - a : 0); gl.uniform3f(u.v, v.x, v.y, S * v.k); gl.uniform2f(u.r, vw, vh); gl.uniform1f(u.lamp, M ? lamp : 0); gl.uniform3f(u.sun, sun[0], sun[1], sun[2]);
  if (full) gl.drawElements(gl.TRIANGLES, setup.n, gl.UNSIGNED_SHORT, 0); else gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, (setup.n - 6) * 2);
}
if (gl) {
  setup();
  reel.addEventListener('webglcontextlost', (e) => e.preventDefault());
  reel.addEventListener('webglcontextrestored', () => { setup(); dirty = true; wake(); });
  const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); flow = x.getImageData(0, 0, c.width, c.height).data; dirty = true; wake(); }; im.src = '/img/flow.png';
}
let drawn = -1, dirty = true;
const stills = [[27, 'd'], [46, 'n'], [80, 'n']].map(([f, k]) => { const im = new Image(); im.className = 'still ' + k; im.alt = ''; im.f = f; im.k = k; im.style.opacity = 0; first.after(im); return im; });
function film(p, z) {
  const f = p * N, v = view(p, z), key = f + z * 9;
  night = clamp((f - 38) / 8);
  if (Math.abs(drawn - key) > .003 || dirty) { drawn = key; dirty = false; draw(f, v); }
  first.style.opacity = pics.d[0] ? 1 - ss(.15, .9, f) : 1;
  first.style.transform = 'translate(' + v.x + 'px,' + (v.y + .6497 * FH * S - FW * S / 2.56 / 2) + 'px)';
  for (const e of stills) { const o = e.ok ? clamp(1.04 - Math.abs(f - e.f) / .6) : 0; e.style.opacity = o; e.style.visibility = o ? '' : 'hidden'; if (o) e.style.transform = 'translate(' + v.x + 'px,' + v.y + 'px) scale(' + v.k + ')'; }
}
/* sharp pictures for the places where the camera rests, fetched after the first pass of the film */
setTimeout(() => stills.forEach((e) => { e.onload = () => (e.decode ? e.decode().catch(() => {}) : Promise.resolve()).then(() => { e.ok = true; wake(); }); e.src = '/img/rest_' + e.f + '.webp'; }), 1500);

/* ---------- sizes */
let T0 = 800, T1 = 300;
const LAY = .6;                                          // tiles are laid out smaller than the close-up, to keep the layer light
function size() {
  const w = root.clientWidth, h = $('#film .pin').clientHeight;
  if (w !== vw || h !== vh) {
    vw = w; vh = h; dpr = vw < 1000 ? Math.min(devicePixelRatio || 1, 1.5) : Math.max(1, Math.min(devicePixelRatio || 1, 2 * FW / vw));
    S = vw < vh ? Math.max(vw / FW, vh * .8 / FH) : Math.max(vw / FW, vh / FH);
    oy = vw < vh ? vh - FH * S : (vh - FH * S) / 2;
    reel.width = Math.round(vw * dpr); reel.height = Math.round(vh * dpr);
    first.style.width = FW * S + 'px'; stills.forEach((e) => { e.style.width = FW * S + 'px'; });
    T0 = .4018 * FW * S; T1 = clamp(vw * .235, 210, 500);
    tiles.style.setProperty('--t0', T0 * LAY + 'px');
    dirty = true;
  }
  const lo = Math.max(vw < vh ? vh * .03 : vh * .10 + Math.max(0, FH * S - vh) / 2, Math.min($('.c0').offsetHeight + 14 - .358 * FH * S - oy, vh * .42));
  if (lo !== low) { low = lo; dirty = true; }
  const tw = team.clientWidth;
  const R = devicePixelRatio || 1, px = (v) => Math.round(v * tw * R) / R;       // cut on whole pixels: no gap and no overlap between the strips
  $$('i', team).forEach((e) => { const x = px(+e.dataset.x); e.style.backgroundSize = tw + 'px auto'; e.style.backgroundPosition = -x + 'px 0'; e.style.left = x + 'px'; e.style.width = px(+e.dataset.x + +e.dataset.w) - x + 'px'; });
  wake();
}

/* ---------- statement, word by word */
const say = $('#say');
const W = window.QU.words(say);       // the words in <b> light up yellow

/* ---------- crew jumps into line */
[0, 132, 218, 303, 391, 492, 604, 704, 792, 876, 944, 1100].forEach((x, i, a) => { if (!i) return; const e = document.createElement('i'); e.dataset.x = a[i - 1] / 1100; e.dataset.w = (x - a[i - 1]) / 1100; team.append(e); });
const crew = $$('i', team), ORDER = [0, 9, 2, 7, 4, 10, 6, 3, 8, 1, 5];

/* ---------- phone */
const phone = $('#phone');
phone.innerHTML = '<i></i>'.repeat(10) + '<div>' + ['home', 'send', 'confirm', 'home2'].map((n, i) => '<img src="/img/w_' + n + '.webp" alt=""' + (i ? '' : ' class="on"') + '>').join('') + '</div>';
$$('i', phone).forEach((e, i) => { e.style.transform = 'translateZ(' + (i - 9) * 1.6 + 'px)'; });      // ten layers make the edge of the phone
const screens = $$('#phone img'), wts = $$('.wt');

/* ---------- supply curve: 4 QU per block, halved every 8,000,000 blocks, 15 s target */
const ERA = 8e6, CAP = 64e6, PY = 365.25 * 86400 / 15, SPAN = 32;
const supply = (n) => { const e = Math.floor(n / ERA); return CAP * (1 - .5 ** e) + (n - e * ERA) * 4 * .5 ** e; };
const X = (y) => y / SPAN * 1240, Y = (s) => 340 - s / CAP * 320, at = (y) => X(y).toFixed(1) + ' ' + Y(supply(y * PY)).toFixed(1);
const H = []; for (let e = 0; e * ERA / PY < SPAN; e++) H.push(e * ERA / PY);
$('#cv').setAttribute('d', 'M' + [...H, SPAN].map(at).join('L'));
$('#hv').setAttribute('d', H.slice(1).map((y) => 'M' + X(y).toFixed(1) + ' 340V' + Y(supply(y * PY)).toFixed(1)).join(''));
let hover = null, yearNow = -1;
function curve(y) {
  y = Math.round(y * 10) / 10;
  if (y === yearNow) return; yearNow = y;
  const s = supply(y * PY), q = s / CAP * 100;
  $('#ar').setAttribute('d', 'M0 340L' + [...H.filter((h) => h < y), y].map(at).join('L') + 'L' + X(y).toFixed(1) + ' 340Z');
  $('#dotp').style.left = y / SPAN * 100 + '%'; $('#dotp').style.top = Y(s) / 340 * 100 + '%';
  $('[data-s="y"]').textContent = y < .05 ? T('day1') : new Intl.NumberFormat(loc, { style: 'unit', unit: 'year', unitDisplay: 'long', maximumFractionDigits: 1 }).format(y);
  $('[data-s="r"]').textContent = nf(4 * .5 ** Math.floor(y * PY / ERA), 3) + ' QU';
  $('[data-s="s"]').textContent = compact(s) + ' QU, ' + (s / CAP).toLocaleString(loc, { style: 'percent', maximumFractionDigits: q > 98.5 ? 1 : 0 });
}
$('#plot').addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); hover = clamp((e.clientX - r.left) / r.width) * SPAN; curve(hover); });

/* ---------- contracts */
const B = $$('#list button'), D = $$('.det .dd');
B.forEach((b, i) => { b.onclick = b.onpointerenter = () => pick(i, true); });

let picked = -1, held = -1;
function pick(i, hand) {
  if (hand) held = scrollY;
  if (i === picked) return; picked = i;
  B.forEach((b, k) => b.classList.toggle('on', k === i));
  const a = '0xae0000000000000000000000000000000000' + (i + 1).toString(16).padStart(4, '0');
  D.forEach((p, k) => { p.hidden = k !== i; }); $('#da').textContent = a.slice(0, 6) + '…' + a.slice(-4); $('#da').href = 'https://explorer.quinvium.com/address/' + a;
}

/* ---------- the one loop that drives every scene */
const prog = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / (r.height - vh)); };
const F = $('#film'), Wd = $('#word'), J = $$('.job'), Wl = $('#wallet'), Sp = $('#supply'), Tl = $('#tools'), Cr = $('#team'), nav = $('#nav'), blk = $('#blk');
const c = ['.c0', '.c1', '.c2', '.c3'].map((s) => $(s)), links = $('#links'), stats = $('#stats');
const show = (el, o, y = 0) => { el.style.opacity = o; el.style.transform = y ? 'translateY(' + y + 'px)' : ''; el.style.visibility = o > .01 ? '' : 'hidden'; };
const inout = (p, a, b, d, e) => ss(a, b, p) * (1 - ss(d, e, p));
let cur = -1, raf = 0, idle = 0, scrolled = 0, nudge = 0, rest = 0;
function wake() { idle = 0; if (!raf) raf = requestAnimationFrame(loop); }
window.QU.wake = wake;
function loop(now) {
  raf = 0;
  if (window.QU_PAGE && window.QU_PAGE !== 'home') { cur = -1; dirty = true; return; }
  const all = prog(F) * 1.52, goal = all;               // 0..1 the film, 1..1.52 the chain
  if (cur < 0 || calm) cur = goal;
  cur += (goal - cur) * .14;
  if (Math.abs(goal - cur) < .0004) cur = goal;
  const filmOn = F.getBoundingClientRect().bottom > -50;
  if (filmOn) {
    const u = cur, q = clamp((u - 1) / .52), [p, z0] = cam(clamp(u));
    rest = now - scrolled > 150 ? Math.round(p * N) - p * N : 0;       // when the scroll stops, the camera drifts onto the nearest rendered frame
    nudge = calm || Math.abs(rest - nudge) < .004 ? rest : nudge + (rest - nudge) * .1;
    if (now - scrolled > 150) sharpen(Math.round(cam(clamp(goal))[0] * N));
    film(clamp(p + nudge / N), z0);
    show(c[0], 1 - ss(.008, .05, u), -ss(0, .06, u) * vh * .09);
    show(c[1], inout(u, .205, .255, .375, .415), (1 - ss(.205, .265, u)) * 70 - ss(.37, .42, u) * 70);
    show(c[2], inout(u, .53, .58, .68, .72), (1 - ss(.53, .59, u)) * 70 - ss(.675, .725, u) * 70);
    show(c[3], ss(.93, .98, u) * (1 - ss(.20, .34, q)), (1 - ss(.93, .985, u)) * 70 - ss(.18, .36, q) * 60);
    links.style.opacity = ss(.0, .12, q); links.style.visibility = q > 0 ? '' : 'hidden';
    if (q > 0) {
      const z = ss(.10, .46, q), s = mix(1, T1 / T0, z), hop = 1 - Math.pow(1 - clamp((now - slideAt) / 900), 3);
      if (hop < 1) idle = 0;
      const x = vw / 2 - ss(.44, 1.06, q) * T1 * Math.min(6, 14 - vw / T1) - (1 - hop) * T0 * s;
      const y = mix(oy + .537 * FH * S, vh * .585, z);
      tiles.style.transform = 'translate(' + (x - 1.5 * T0 * s) + 'px,' + (y - .4654 * T0 * s) + 'px) scale(' + s / LAY + ')';
      tiles.style.setProperty('--lab', ss(.36, .50, q));
    }
    stats.style.opacity = ss(.40, .54, q); stats.style.visibility = q > .4 ? '' : 'hidden';
  }
  const w = prog(Wd) * 1.25; W.forEach((e, i) => e.classList.toggle('on', w > .04 + i / W.length * .92));
  J.forEach((j, i) => {
    const n = J[i + 1], im = $('[data-par]', j), r = j.getBoundingClientRect();
    if (n && !calm) { const k = clamp(1 - (n.getBoundingClientRect().top - r.top) / r.height * 1.0); j.style.transform = 'scale(' + (1 - k * .07) + ')'; j.style.filter = k > .02 ? 'brightness(' + (1 - k * .45) + ')' : ''; }
    if (im) im.style.transform = 'translateY(' + clamp((r.top - 60) / vh, 0, 1) * im.dataset.par * 2 + 'px)';
  });
  const a = prog(Wl), small = vw <= 900;
  wts.forEach((e) => { const A = +e.dataset.a, D = +e.dataset.b, o = (A < 0 ? 1 : ss(A - .035, A + .045, a)) * (D > 1 ? 1 : 1 - ss(D - .045, D + .02, a)); show(e, o, (1 - (A < 0 ? 1 : ss(A - .035, A + .06, a))) * 70 - (D > 1 ? 0 : ss(D - .05, D + .02, a)) * 70); });
  const enter = clamp(1 - Wl.getBoundingClientRect().top / vh), st = ss(.19, .29, a) - ss(.45, .55, a) + ss(.71, .81, a);
  phone.style.transform = small ? 'translate(-50%,-50%) translateY(' + (1 - enter) * 24 + 'vh) rotateY(' + (mix(26, -22, st)) + 'deg) rotateX(4deg)' : 'translate(-50%,-50%) translateX(' + mix(15, -15, st) + 'vw) translateY(' + (1 - enter) * 30 + 'vh) rotateY(' + (mix(-27, 27, st) + (1 - enter) * -30) + 'deg) rotateX(5deg) rotateZ(' + mix(2.5, -2.5, st) + 'deg)';
  const sc = a < .25 ? 0 : a < .5 ? 1 : a < .76 ? 2 : 3; screens.forEach((e, i) => e.classList.toggle('on', i === sc));
  const b = blk.getBoundingClientRect(); blk.style.transform = small ? '' : 'translateY(' + clamp((b.top + b.height / 2 - vh / 2) / vh, -1, 1) * 70 + 'px) scale(' + (1 - clamp((b.top - vh * .35) / vh, 0, 1) * .35) + ')';
  const sp = Sp.getBoundingClientRect(); if (sp.top < vh && sp.bottom > 0) { const g = ss(0, .92, prog(Sp)) * SPAN; if (hover === null || Math.abs(scrollY - held) > 4) { hover = null; held = scrollY; curve(calm ? 10 : g); } }
  const tl = Tl.getBoundingClientRect(); if (tl.top < vh && tl.bottom > 0 && Math.abs(scrollY - held) > 4) pick(clamp(Math.floor(prog(Tl) * 12.4), 0, 11));
  const ct = Cr.getBoundingClientRect(), cp = clamp((vh - ct.top) / (ct.height * .9 + 60)); crew.forEach((e, i) => { const k = clamp((cp * 1.75 - ORDER[i] * .085) / .6), o = calm ? 1 : k >= 1 ? 1 : 1 - Math.pow(1 - k, 3) * Math.cos(k * 5.2); e.style.transform = 'translateY(' + (1 - o) * 104 + '%)'; });
  team.classList.toggle('set', calm || cp * 1.75 - .85 >= .6);         // everybody has landed: show the picture in one piece
  const fr = F.getBoundingClientRect(), inFilm = fr.bottom > 60, jobs = $('#jobs').getBoundingClientRect(), dm = $('#demo').getBoundingClientRect();
  const dark = (inFilm && night > .5) || (!inFilm && jobs.bottom > 60) || (dm.top < 54 && dm.bottom > 54);
  nav.classList.toggle('sun', inFilm && cur > .05 && night < .02); nav.classList.toggle('lite', dark && !window.QU.menu); nav.classList.toggle('veil', dark && fr.bottom < vh - 2); nav.classList.toggle('solid', !dark && !inFilm);
  idle++;
  if (cur !== goal || idle < 20 || (filmOn && nudge !== rest)) raf = requestAnimationFrame(loop);
}
addEventListener('scroll', () => { scrolled = performance.now(); wake(); }, { passive: true });
addEventListener('visibilitychange', () => { dirty = true; wake(); });
addEventListener('resize', size);

/* ---------- mining demo: real SHA-256, four leading zeros */
const K = []; for (let n = 2; K.length < 64; n++) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) p = false; if (p) K.push((Math.pow(n, 1 / 3) * 4294967296) | 0); }
function sha(m) {
  const w = new Int32Array(64), l = m.length, s = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  for (let i = 0; i < l; i++) w[i >> 2] |= m.charCodeAt(i) << (24 - (i & 3) * 8);
  w[l >> 2] |= 0x80 << (24 - (l & 3) * 8); w[15] = l * 8;
  for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + w[i - 7] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0; }
  let [a, b, c, d, e, f, g, h] = s;
  for (let i = 0; i < 64; i++) { const t = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, u = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c))) | 0; h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0; }
  return [a, b, c, d, e, f, g, h].map((v, i) => (v + s[i]) >>> 0);
}
const hex = (h) => h.map((v) => v.toString(16).padStart(8, '0')).join('');
const go = $('#go'), out = $('#say2'), demo = $('#demo'), hs = (h) => { $('#hash b').textContent = h.slice(0, 4); $('#hash span').textContent = h.slice(4); };
let last = hex(sha('Quinvium')), mined = 0, on = false;
hs(last);
go.onclick = () => {
  if (on) return; on = true;
  demo.classList.remove('won'); go.textContent = T('mining'); out.setAttribute('aria-live', 'off');
  const seed = (mined ? last.slice(0, 16) : 'quinvium') + ':' + (mined + 1) + ':' + Math.random().toString(36).slice(2, 8) + ':';
  let n = 0;
  const step = () => {
    let h;
    for (let i = 0; i < 800; i++) {
      h = sha(seed + n++);
      if (h[0] >>> 16 === 0) {
        on = false; mined++; last = hex(h); hs(last); demo.classList.add('won'); go.textContent = T('again'); out.setAttribute('aria-live', 'polite'); out.textContent = T('found', { n: fmt(n) });
        if (mined <= 8) { const im = new Image(); im.src = '/logo.svg'; im.alt = ''; $('#mine6').append(im); }
        return;
      }
    }
    hs(hex(h)); out.textContent = T('guess', { n: fmt(n) });
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

size(); load(); pick(0); curve(0);
addEventListener('load', size);
if (document.fonts) document.fonts.ready.then(size);
})();
