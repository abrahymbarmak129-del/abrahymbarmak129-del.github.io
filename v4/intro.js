/* Thertix entrance — cinematic intro for the portfolio hero.
   Self-contained: injects its own styles + overlay, then reveals the hero.
   Skip rules: prefers-reduced-motion, ?noanim, or a second visit in the same session.
   Force replay: ?intro=1
   This file is the fallback: intro3d.js (WebGL) owns the entrance when it can,
   and this one runs on ?classic=1, without WebGL, or if the 3D path fails. */
function ieBoot2D() {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false;
  try { seen = sessionStorage.getItem('ie_intro_v4') === '1'; } catch (e) {}
  var force = qs.has('intro');
  if (reduce || qs.has('noanim') || (seen && !force)) { document.documentElement.classList.add('ie-nointro'); return; }
  /* never a second entrance: if the 3D one owns the page, leave it alone */
  if (window.__IE3D_BOOTED) return;
  if (window.__IE_ENTRANCE_MOUNTED) {
    var stale = document.querySelectorAll('#ie-intro');
    for (var si = 0; si < stale.length; si++) if (stale[si].parentNode) stale[si].parentNode.removeChild(stale[si]);
  }
  window.__IE_ENTRANCE_MOUNTED = '2d';
  window.__IE_2D_ACTIVE = true;
  try { sessionStorage.setItem('ie_intro_v4', '1'); } catch (e) {}

  var CY = '46,230,200', RED = '255,77,94';
  var MONO = (qs.get('mono') || 'IE').toUpperCase().slice(0, 12);
  var T = { globe: 2600, collapse: 3200, text: 4400, hold: 5600, morph: 6200, burn: 7400, burnEnd: 9000, rise: 10900, end: 11000 };


  /* ---------- overlay ---------- */
  var ov = document.createElement('div');
  ov.id = 'ie-intro';
  ov.innerHTML =
    '<canvas></canvas>' +
    '<div class="ie-hud ie-tl">THERTIX // ACTIVE DEFENSE</div>' +
    '<div class="ie-hud ie-alert">&#9650; intrusion detected</div>' +
    '<div class="ie-hud ie-tr">NODE 01 · CAIRO</div>' +
    '<div class="ie-hud ie-bl">establishing link…</div>' +
    '<div class="ie-hint"><span>tap to enter</span><b>اضغط للدخول</b></div>' +
    '<button class="ie-mute" type="button" title="sound" aria-label="sound">♪</button>';
  document.documentElement.classList.add('ie-intro-lock');
  function mount() { document.body.appendChild(ov); ov.setAttribute('data-live', '1'); }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount, { once: true });

  var cv = ov.querySelector('canvas'), cx = cv.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(2, devicePixelRatio || 1);
  function resize() {
    W = innerWidth; H = innerHeight;
    cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize(); addEventListener('resize', function () { resize(); layoutPortrait(); if (FIX !== null) requestAnimationFrame(loop); });

  var small = Math.min(W, H) < 620;
  var N = small ? 760 : 1100;
  var R = Math.min(W, H) * (small ? 0.30 : 0.27);
  var P = [], arcs = [], sparks = [];
  var start = null, t = 0, done = false;
  var mx = 0, my = 0, tmx = 0, tmy = 0;
  var glyph = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* sphere points (fibonacci) */
  for (var i = 0; i < N; i++) {
    var k = i + 0.5;
    var phi = Math.acos(1 - 2 * k / N);
    var th = Math.PI * (1 + Math.sqrt(5)) * k;
    P.push({
      x: Math.sin(phi) * Math.cos(th),
      y: Math.cos(phi),
      z: Math.sin(phi) * Math.sin(th),
      tx: 0, ty: 0,            // text target (screen space)
      px: 0, py: 0,            // current screen pos
      vx: 0, vy: 0,
      s: rnd(0.7, 1.9),
      a: rnd(0.25, 0.95),
      d: rnd(0, 0.16)
    });
  }

  /* "IE" monogram targets, sampled from real glyph pixels */
  function buildGlyph() {
    var gw = 520, gh = 300;
    var c = document.createElement('canvas'); c.width = gw; c.height = gh;
    var g = c.getContext('2d');
    var fam = 'Space Grotesk, Archivo Black, Arial Black, sans-serif';
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    var size = 250;
    g.font = '700 ' + size + 'px ' + fam;
    var m = g.measureText(MONO);
    while (m.width > gw * 0.86 && size > 60) { size -= 8; g.font = '700 ' + size + 'px ' + fam; m = g.measureText(MONO); }
    g.fillText(MONO, gw / 2, gh / 2 + 6);
    var img = g.getImageData(0, 0, gw, gh).data, pts = [];
    for (var y = 0; y < gh; y += 3) for (var x = 0; x < gw; x += 3) {
      if (img[(y * gw + x) * 4 + 3] > 140) pts.push([x, y]);
    }
    /* shuffle */
    for (var j = pts.length - 1; j > 0; j--) { var r = Math.floor(Math.random() * (j + 1)); var tmp = pts[j]; pts[j] = pts[r]; pts[r] = tmp; }
    var scale = Math.min(W * (small ? 0.62 : 0.50), small ? 380 : 700) / gw;
    var ox = W / 2 - gw * scale / 2, oy = H / 2 - gh * scale / 2;
    for (var p = 0; p < P.length; p++) {
      var pt = pts[p % pts.length];
      P[p].tx = ox + pt[0] * scale + rnd(-1.2, 1.2);
      P[p].ty = oy + pt[1] * scale + rnd(-1.2, 1.2);
    }
    glyph = { w: gw * scale, h: gh * scale, ox: ox, oy: oy, size: size, fam: fam, scale: scale };
  }
  function glyphReady() { buildGlyph(); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(glyphReady); else glyphReady();
  setTimeout(function () { if (!glyph) glyphReady(); }, 600);

  /* ---------- attack arcs ---------- */
  function spawnArc() {
    var phi = Math.acos(rnd(-0.55, 0.9)), th = rnd(0, Math.PI * 2);
    arcs.push({
      x: Math.sin(phi) * Math.cos(th), y: Math.cos(phi), z: Math.sin(phi) * Math.sin(th),
      p: 0, sp: rnd(0.010, 0.020), bend: rnd(-0.35, 0.35)
    });
  }

  function rot(p, ry, rx) {
    var cy1 = Math.cos(ry), sy1 = Math.sin(ry);
    var x1 = p.x * cy1 - p.z * sy1, z1 = p.x * sy1 + p.z * cy1;
    var cx1 = Math.cos(rx), sx1 = Math.sin(rx);
    var y1 = p.y * cx1 - z1 * sx1, z2 = p.y * sx1 + z1 * cx1;
    return [x1, y1, z2];
  }
  var ease = function (u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ---------- cinematic layer: grain, bloom, aberration, dust, debris ---------- */
  var hasFilter = (function () {
    try { var c = document.createElement('canvas').getContext('2d'); c.filter = 'blur(2px)'; return c.filter === 'blur(2px)'; }
    catch (e) { return false; }
  })();
  var ABER = !small, ABER_S = small ? 0.28 : 0.32, frameNo = 0;
  var noFilm = qs.has('nofilm'), noAber = qs.has('noaber'), noBloom = qs.has('nobloom');
  var grainPat = null, EDGE = null, EDGEc = null;
  var bA = null, bAc = null, bB = null, bBc = null;
  var prx = null, prxc = null, abR = null, abRc = null, abBl = null, abBlc = null;
  var motes = [], debris = [];

  function buildGrain() {
    var n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    var g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = 128 + (Math.random() - 0.5) * 200;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    grainPat = cx.createPattern(c, 'repeat');
  }
  buildGrain();

  function buildEdgeMask(w, h) {
    if (!EDGE) EDGE = document.createElement('canvas');
    EDGE.width = w; EDGE.height = h; EDGEc = EDGE.getContext('2d');
    var g = EDGEc.createRadialGradient(w / 2, h / 2, Math.max(w, h) * 0.36, w / 2, h / 2, 0.5 * Math.sqrt(w * w + h * h));
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    EDGEc.clearRect(0, 0, w, h); EDGEc.fillStyle = g; EDGEc.fillRect(0, 0, w, h);
  }

  (function initMotes() {
    var n = small ? 46 : 88;
    for (var i = 0; i < n; i++) motes.push({
      x: Math.random(), y: Math.random(), z: rnd(0.12, 1),
      vx: rnd(-0.00008, 0.00008), vy: rnd(-0.00012, -0.00002),
      r: rnd(0.45, 1.7), ph: rnd(0, 6.283), tw: rnd(0.0007, 0.0028)
    });
  })();

  /* dust in the air: each mote dimmed by depth, now and then catching the light */
  function drawDust(tt, dim) {
    dim = dim === undefined ? 1 : dim;
    var par = small ? 12 : 24;
    for (var i = 0; i < motes.length; i++) {
      var m = motes[i];
      m.x += m.vx; m.y += m.vy;
      if (m.y < -0.06) { m.y = 1.06; m.x = Math.random(); }
      if (m.x < -0.06) m.x = 1.06; else if (m.x > 1.06) m.x = -0.06;
      var x = m.x * W - mx * par * m.z, y = m.y * H - my * par * m.z * 0.6;
      var s = m.r * (0.6 + m.z * 1.1), a = (0.07 + m.z * 0.22) * dim;
      var tw = Math.sin(tt * m.tw + m.ph);
      if (tw > 0.90) {
        var ga = (tw - 0.90) / 0.10;
        cx.fillStyle = 'rgba(216,255,248,' + (a * (0.6 + ga * 1.4)).toFixed(3) + ')';
        cx.fillRect(x - s * 1.7, y - 0.35, s * 3.4, 0.7);
        cx.fillRect(x - 0.35, y - s * 1.7, 0.7, s * 3.4);
        cx.beginPath(); cx.arc(x, y, s * 0.5, 0, 7); cx.fill();
      } else {
        cx.fillStyle = 'rgba(176,214,232,' + a.toFixed(3) + ')';
        cx.beginPath(); cx.arc(x, y, s * 0.5, 0, 7); cx.fill();
      }
    }
  }

  function spawnDebris(x, y, n, pow) {
    for (var i = 0; i < n; i++) {
      var an = Math.random() * 6.283, sp = rnd(0.45, 1) * pow;
      debris.push({
        x: x, y: y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - pow * 0.4,
        r: rnd(0.8, 2.6), rot: Math.random() * 6.283, vr: rnd(-0.07, 0.07),
        l: 1, lt: rnd(0.005, 0.014)
      });
    }
  }
  /* shards tumbling away, each with one lit edge */
  function drawDebris() {
    for (var i = debris.length - 1; i >= 0; i--) {
      var d = debris[i];
      d.vy += 0.055; d.vx *= 0.985; d.vy *= 0.99;
      d.x += d.vx; d.y += d.vy; d.rot += d.vr; d.l -= d.lt;
      if (d.l <= 0) { debris.splice(i, 1); continue; }
      var lit = clamp(0.4 + Math.sin(d.rot * 3.1) * 0.45, 0.05, 1);
      cx.save(); cx.translate(d.x, d.y); cx.rotate(d.rot);
      cx.fillStyle = 'rgba(46,230,200,' + (d.l * 0.42).toFixed(3) + ')';
      cx.fillRect(-d.r / 2, -d.r / 4, d.r, d.r / 2);
      cx.fillStyle = 'rgba(228,255,250,' + (d.l * lit * 0.85).toFixed(3) + ')';
      cx.fillRect(-d.r / 2, -d.r / 4, d.r, 0.6);
      cx.restore();
    }
  }

  /* edge-only chromatic fringe, taken from a downscaled snapshot of the frame */
  function drawAberration() {
    if (!ABER || noAber) return;
    var w = Math.max(2, Math.round(W * ABER_S)), h = Math.max(2, Math.round(H * ABER_S));
    if (!prx) {
      prx = document.createElement('canvas'); prxc = prx.getContext('2d');
      abR = document.createElement('canvas'); abRc = abR.getContext('2d');
      abBl = document.createElement('canvas'); abBlc = abBl.getContext('2d');
    }
    var cs = [prx, abR, abBl];
    for (var i = 0; i < 3; i++) if (cs[i].width !== w || cs[i].height !== h) { cs[i].width = w; cs[i].height = h; }
    if (!EDGE || EDGE.width !== w || EDGE.height !== h) buildEdgeMask(w, h);
    prxc.clearRect(0, 0, w, h);
    prxc.drawImage(cv, 0, 0, cv.width, cv.height, 0, 0, w, h);
    var pair = [[abRc, '#ff2b3d'], [abBlc, '#1e7bff']], d = 2;
    for (var q = 0; q < 2; q++) {
      var g = pair[q][0];
      g.clearRect(0, 0, w, h);
      g.drawImage(prx, 0, 0);
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = pair[q][1]; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      g.drawImage(EDGE, 0, 0);
      g.globalCompositeOperation = 'source-over';
    }
    cx.save();
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = 0.13;
    cx.drawImage(abR, -d * 1.5, 0, W, H);
    cx.drawImage(abBl, d * 1.5, 0, W, H);
    cx.restore();
  }

  /* film grain and a lens vignette, drawn last */
  function drawFilm(alpha) {
    if (noFilm) return;
    frameNo++;
    if (!grainPat) return;
    if (small ? (frameNo % 3) : (frameNo & 1)) return;
    cx.save();
    var ox = (Math.random() * 128) | 0, oy = (Math.random() * 128) | 0;
    cx.globalAlpha = alpha;
    cx.globalCompositeOperation = 'overlay';
    cx.translate(-ox, -oy);
    cx.fillStyle = grainPat;
    cx.fillRect(0, 0, W + 128, H + 128);
    cx.restore();
    var v = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.78);
    v.addColorStop(0, 'rgba(3,5,9,0)'); v.addColorStop(1, 'rgba(3,5,9,.40)');
    cx.fillStyle = v; cx.fillRect(0, 0, W, H);
  }

  /* bloom + depth of field around the monogram: square the frame so only the hot metal glows */
  function drawBloom() {
    if (!glyph || !glyph.w || noBloom) return;
    var pad2 = Math.max(glyph.w, glyph.h) * 0.12;
    var bx = clamp(Math.round(W / 2 - glyph.w / 2 - pad2), 0, Math.max(0, W - 8));
    var by = clamp(Math.round(H / 2 - glyph.h / 2 - pad2), 0, Math.max(0, H - 8));
    var bw = Math.min(Math.round(glyph.w + pad2 * 2), W - bx), bh = Math.min(Math.round(glyph.h + pad2 * 2), H - by);
    if (bw < 16 || bh < 16) return;
    var sw2 = Math.max(4, Math.round(bw * 0.45)), sh2 = Math.max(4, Math.round(bh * 0.45));
    if (!bA) {
      bA = document.createElement('canvas'); bAc = bA.getContext('2d');
      bB = document.createElement('canvas'); bBc = bB.getContext('2d');
    }
    if (bA.width !== sw2 || bA.height !== sh2) { bA.width = sw2; bA.height = sh2; bB.width = sw2; bB.height = sh2; }
    bAc.clearRect(0, 0, sw2, sh2);
    bAc.drawImage(cv, bx * DPR, by * DPR, bw * DPR, bh * DPR, 0, 0, sw2, sh2);
    bAc.globalCompositeOperation = 'multiply';
    bAc.drawImage(bA, 0, 0);
    bAc.drawImage(bA, 0, 0);          /* twice: only the hot metal blooms, the dark metal stays dark */
    bAc.globalCompositeOperation = 'source-over';
    bBc.clearRect(0, 0, sw2, sh2);
    if (hasFilter) bBc.filter = 'blur(' + (small ? 2.0 : 3.0) + 'px)';
    bBc.drawImage(bA, 0, 0);
    bBc.filter = 'none';
    /* fade the box edges: a bloom must never show its own rectangle */
    var fw = Math.max(4, Math.round(sw2 * 0.18)), fh = Math.max(4, Math.round(sh2 * 0.18));
    bBc.globalCompositeOperation = 'destination-in';
    var fL = bBc.createLinearGradient(0, 0, fw, 0);
    fL.addColorStop(0, 'rgba(0,0,0,0)'); fL.addColorStop(1, 'rgba(0,0,0,1)');
    bBc.fillStyle = fL; bBc.fillRect(0, 0, fw, sh2);
    var fR = bBc.createLinearGradient(sw2 - fw, 0, sw2, 0);
    fR.addColorStop(0, 'rgba(0,0,0,1)'); fR.addColorStop(1, 'rgba(0,0,0,0)');
    bBc.fillStyle = fR; bBc.fillRect(sw2 - fw, 0, fw, sh2);
    var fT = bBc.createLinearGradient(0, 0, 0, fh);
    fT.addColorStop(0, 'rgba(0,0,0,0)'); fT.addColorStop(1, 'rgba(0,0,0,1)');
    bBc.fillStyle = fT; bBc.fillRect(0, 0, sw2, fh);
    var fB = bBc.createLinearGradient(0, sh2 - fh, 0, sh2);
    fB.addColorStop(0, 'rgba(0,0,0,1)'); fB.addColorStop(1, 'rgba(0,0,0,0)');
    bBc.fillStyle = fB; bBc.fillRect(0, sh2 - fh, sw2, fh);
    bBc.globalCompositeOperation = 'source-over';
    cx.save();
    cx.globalCompositeOperation = 'lighter';
    cx.globalAlpha = 0.17;
    cx.drawImage(bB, bx, by, bw, bh);
    if (!small) {
      cx.globalAlpha = 0.07;
      cx.drawImage(bB, bx - bw * 0.05, by - bh * 0.05, bw * 1.1, bh * 1.1);
    }
    cx.restore();
  }

  var FIX = qs.has('introat') ? parseFloat(qs.get('introat')) : null;
  var T0 = qs.has('introst') ? parseFloat(qs.get('introst')) : 0;
  var hudBL = ov.querySelector('.ie-bl'), hudAL = ov.querySelector('.ie-alert');

  function finish() {
    if (done) return; done = true;
    ov.style.opacity = '0';
    document.documentElement.classList.remove('ie-intro-lock');
    document.documentElement.classList.add('ie-in');
    setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 700);
  }
  function skip() { finish(); }
  ov.querySelector('.ie-mute').addEventListener('click', toggleMute);
  addEventListener('keydown', function (e) { if (e.key === 'Escape') skip(); });
  addEventListener('wheel', function () { if (armed) skip(); }, { passive: true });
  addEventListener('mousemove', function (e) {
    tmx = (e.clientX / innerWidth - 0.5) * 2; tmy = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  function project(x, y, z, ry, rx, Rr) {
    var r = rot({ x: x, y: y, z: z }, ry, rx);
    var f = 2.1, sc = Rr * (f / (f + r[2]));
    var par = 10 + r[2] * 4.5;                 /* depth-scaled parallax: nearer points travel further */
    return [W / 2 + r[0] * sc + mx * par, H / 2 + r[1] * sc + my * par, r[2], sc / Rr, r[0], r[1]];
  }

  function drawGlobe(tt, dim) {
    dim = dim === undefined ? 1 : dim;
    var ry = tt * 0.00062, rx = -0.30 + my * 0.10;
    R = (small ? 0.30 : 0.27) * Math.min(W, H) * (0.94 + tt / 9000);
    var cxp = W / 2 + mx * 10, cyp = H / 2 + my * 10;

    /* atmosphere */
    var g0 = cx.createRadialGradient(cxp, cyp, R * 0.2, cxp, cyp, R * 2.0);
    g0.addColorStop(0, 'rgba(46,230,200,.13)'); g0.addColorStop(.5, 'rgba(46,230,200,.04)');
    g0.addColorStop(1, 'rgba(5,7,12,0)');
    cx.fillStyle = g0; cx.beginPath(); cx.arc(cxp, cyp, R * 2.0, 0, 7); cx.fill();

    /* rim light */
    var rim = cx.createRadialGradient(cxp, cyp, R * 0.80, cxp, cyp, R * 1.14);
    rim.addColorStop(0, 'rgba(46,230,200,0)'); rim.addColorStop(.55, 'rgba(46,230,200,.10)');
    rim.addColorStop(1, 'rgba(46,230,200,0)');
    cx.fillStyle = rim; cx.beginPath(); cx.arc(cxp, cyp, R * 1.14, 0, 7); cx.fill();

    /* graticule */
    cx.lineWidth = 1;
    for (var m = 0; m < 7; m++) {
      var lat = -0.75 + m * 0.25, rr = Math.cos(lat), yy = Math.sin(lat);
      cx.beginPath();
      for (var a = 0; a <= 72; a++) {
        var an = a / 72 * Math.PI * 2;
        var pr = project(Math.cos(an) * rr, yy, Math.sin(an) * rr, ry, rx, R);
        a ? cx.lineTo(pr[0], pr[1]) : cx.moveTo(pr[0], pr[1]);
      }
      cx.strokeStyle = 'rgba(46,230,200,' + (0.15 * dim).toFixed(2) + ')'; cx.stroke();
    }
    for (var L = 0; L < 6; L++) {
      var lon = L * Math.PI / 6;
      cx.beginPath();
      for (var b = 0; b <= 48; b++) {
        var la = -Math.PI / 2 + b / 48 * Math.PI;
        var pj = project(Math.cos(la) * Math.cos(lon), Math.sin(la), Math.cos(la) * Math.sin(lon), ry, rx, R);
        b ? cx.lineTo(pj[0], pj[1]) : cx.moveTo(pj[0], pj[1]);
      }
      cx.strokeStyle = 'rgba(46,230,200,.10)'; cx.stroke();
    }

    /* limb */
    cx.strokeStyle = 'rgba(46,230,200,.22)'; cx.lineWidth = 1.2;
    cx.beginPath(); cx.arc(cxp, cyp, R, 0, 7); cx.stroke();

    /* particles: surface of the sphere */
    for (var i = 0; i < P.length; i++) {
      var p = P[i], q = project(p.x, p.y, p.z, ry, rx, R);
      var depth = (1 - q[2]) / 2;                     /* 0 back .. 1 front */
      p.px = q[0]; p.py = q[1];
      /* key light upper left: brightness falls away across the terminator */
      var lit = clamp(0.42 + 0.62 * (-q[4] * 0.42 - q[5] * 0.55 + q[2] * 0.72), 0.10, 1.25);
      var al = p.a * (0.03 + Math.pow(depth, 2.1) * 1.0) * dim * lit;
      cx.fillStyle = 'rgba(' + CY + ',' + al.toFixed(3) + ')';
      var s = p.s * (0.5 + depth * 1.5);
      cx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
      if (lit > 1.0 && depth > 0.7) {                 /* specular glints on the lit shoulder */
        cx.fillStyle = 'rgba(226,255,250,' + ((lit - 1) * 0.5 * dim).toFixed(3) + ')';
        cx.fillRect(q[0] - s * 0.3, q[1] - s * 0.3, s * 0.6, s * 0.6);
      }
    }

    /* shield ring at the core */
    var pulse = 0.5 + 0.5 * Math.sin(tt / 320);
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.30 + pulse * 0.35).toFixed(2) + ')';
    cx.lineWidth = 1.6; cx.beginPath(); cx.arc(cxp, cyp, R * (0.30 + pulse * 0.02), 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(' + CY + ',.12)'; cx.beginPath(); cx.arc(cxp, cyp, R * 0.46, 0, 7); cx.stroke();
    cx.save(); cx.translate(cxp, cyp); cx.rotate(tt * 0.0006);
    cx.setLineDash([4, 12]); cx.strokeStyle = 'rgba(' + CY + ',.35)'; cx.lineWidth = 2;
    cx.beginPath(); cx.arc(0, 0, R * 1.03, 0, 7); cx.stroke(); cx.restore();

    /* radar sweep */
    cx.save(); cx.translate(cxp, cyp); cx.rotate(tt * 0.0011);
    var sw = cx.createLinearGradient(0, 0, R * 1.05, 0);
    sw.addColorStop(0, 'rgba(' + CY + ',0)'); sw.addColorStop(1, 'rgba(' + CY + ',' + (0.20 * dim).toFixed(2) + ')');
    cx.strokeStyle = sw; cx.lineWidth = 1.4;
    cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(R * 1.05, 0); cx.stroke();
    cx.restore();

    /* attack arcs */
    for (var j = arcs.length - 1; j >= 0; j--) {
      var A = arcs[j], src = project(A.x, A.y, A.z, ry, rx, R);
      var ctrlX = (src[0] + cxp) / 2 + (cyp - src[1]) * A.bend, ctrlY = (src[1] + cyp) / 2 - (cxp - src[0]) * A.bend;
      A.p += A.sp;
      var u = clamp(A.p, 0, 1), hx = 0, hy = 0;
      cx.beginPath();
      for (var k = 0; k <= 26; k++) {
        var uu = Math.min(u, k / 26);
        var bx = (1 - uu) * (1 - uu) * src[0] + 2 * (1 - uu) * uu * ctrlX + uu * uu * cxp;
        var by = (1 - uu) * (1 - uu) * src[1] + 2 * (1 - uu) * uu * ctrlY + uu * uu * cyp;
        k === 0 ? cx.moveTo(bx, by) : cx.lineTo(bx, by);
        hx = bx; hy = by;
      }
      var grd = cx.createLinearGradient(src[0], src[1], cxp, cyp);
      grd.addColorStop(0, 'rgba(' + RED + ',0)'); grd.addColorStop(.7, 'rgba(' + RED + ',.55)');
      grd.addColorStop(1, 'rgba(255,190,190,.95)');
      cx.strokeStyle = grd; cx.lineWidth = 2.6; cx.stroke();
      cx.fillStyle = 'rgba(255,205,205,.95)'; cx.beginPath(); cx.arc(hx, hy, 2.4, 0, 7); cx.fill();
      if (A.p >= 1) {
        for (var s2 = 0; s2 < 16; s2++) {
          var ang = Math.random() * 7;
          sparks.push({ x: cxp, y: cyp, vx: Math.cos(ang) * rnd(1.5, 5), vy: Math.sin(ang) * rnd(1.5, 5), l: 1 });
        }
        arcs.splice(j, 1);
      }
    }
    /* sparks */
    for (var z = sparks.length - 1; z >= 0; z--) {
      var S = sparks[z]; S.x += S.vx; S.y += S.vy; S.l -= 0.035;
      cx.fillStyle = 'rgba(' + CY + ',' + Math.max(0, S.l) + ')'; cx.fillRect(S.x - 1.4, S.y - 1.4, 2.8, 2.8);
      if (S.l <= 0) sparks.splice(z, 1);
    }
  }

  function drawCollapse(u) {
    var e = ease(clamp(u, 0, 1));
    var cxp = W / 2 + mx * 10, cyp = H / 2 + my * 10;
    if (u > 0.02 && !fired.collapseDebris) {
      fired.collapseDebris = true;
      spawnDebris(cxp, cyp, small ? 12 : 24, 3.0);
    }
    /* motion blur: the particles smear as they accelerate inward */
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.32 * (1 - e) + 0.05).toFixed(3) + ')';
    cx.lineWidth = 1.15; cx.lineCap = 'round'; cx.beginPath();
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      var sw = (1 - e) * 0.6;
      var nx = p.px + (cxp - p.px) * (0.10 + e * 0.55) + Math.sin(t / 90 + i) * sw;
      var ny = p.py + (cyp - p.py) * (0.10 + e * 0.55);
      var dx = nx - p.px, dy = ny - p.py;
      if (dx * dx + dy * dy > 7) { cx.moveTo(p.px, p.py); cx.lineTo(nx, ny); }
      p.px = nx; p.py = ny;
    }
    cx.stroke();
    for (var i2 = 0; i2 < P.length; i2++) {
      var p2 = P[i2];
      cx.fillStyle = 'rgba(' + CY + ',' + (p2.a * (0.9 - e * 0.55)).toFixed(3) + ')';
      var s2 = p2.s * (1 - e * 0.35);
      cx.fillRect(p2.px - s2 / 2, p2.py - s2 / 2, s2, s2);
    }
    drawDebris();
    /* shockwave ring + tight core flash */
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.75 * Math.pow(1 - e, 1.4)).toFixed(2) + ')';
    cx.lineWidth = 2.4; cx.beginPath(); cx.arc(cxp, cyp, R * (0.3 + 1.15 * e), 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(' + RED + ',' + (0.55 * Math.pow(1 - e, 2.2)).toFixed(2) + ')';
    cx.lineWidth = 1.4; cx.beginPath(); cx.arc(cxp, cyp, R * (0.2 + 1.9 * e), 0, 7); cx.stroke();
    var fr = R * (0.10 + 0.26 * e);
    var g = cx.createRadialGradient(cxp, cyp, 0, cxp, cyp, Math.max(1, fr));
    g.addColorStop(0, 'rgba(245,255,253,' + Math.pow(e, 1.2).toFixed(2) + ')');
    g.addColorStop(0.45, 'rgba(46,230,200,' + (0.45 * e).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(46,230,200,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(cxp, cyp, Math.max(1, fr), 0, 7); cx.fill();
  }

  function drawText(u) {
    var cxp = W / 2 + mx * 10, cyp = H / 2 + my * 10;
    if (!glyph) { drawCollapse(1); return; }
    var gl = clamp(1 - (t - T.text) / 480, 0, 1);
    var e = ease(clamp(u / 0.55, 0, 1));
    /* soft glow behind the monogram */
    var g = cx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(glyph.w, glyph.h) * 0.95);
    g.addColorStop(0, 'rgba(46,230,200,' + (0.10 * e).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(46,230,200,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);

    cx.strokeStyle = 'rgba(' + CY + ',.20)'; cx.lineWidth = 1; cx.lineCap = 'round'; cx.beginPath();
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      var d = clamp((u - p.d) / 0.5, 0, 1), ee = ease(d);
      var nx = cxp + (p.tx - cxp) * ee, ny = cyp + (p.ty - cyp) * ee;
      var dx = nx - p.px, dy = ny - p.py;
      if (ee > 0.02 && ee < 0.97 && dx * dx + dy * dy > 10) { cx.moveTo(p.px, p.py); cx.lineTo(nx, ny); }
      p.px = nx; p.py = ny;
    }
    cx.stroke();
    for (var i2 = 0; i2 < P.length; i2++) {
      var p2 = P[i2];
      var d2 = clamp((u - p2.d) / 0.5, 0, 1), ee2 = ease(d2);
      var al = p2.a * (0.35 + ee2 * 0.65);
      cx.fillStyle = 'rgba(' + CY + ',' + al.toFixed(3) + ')';
      var s = p2.s * (1 + (1 - ee2) * 0.6);
      cx.fillRect(p2.px - s / 2, p2.py - s / 2, s, s);
    }
    /* solid metallic monogram under the particles */
    if (glyph.size) {
      cx.save();
      cx.font = '700 ' + (glyph.size * glyph.scale) + 'px ' + glyph.fam;
      cx.textAlign = 'center'; cx.textBaseline = 'middle';
      var lg2 = cx.createLinearGradient(0, glyph.oy, 0, glyph.oy + glyph.h);
      lg2.addColorStop(0.00, 'rgba(238,255,252,' + (0.92 * e).toFixed(3) + ')');
      lg2.addColorStop(0.20, 'rgba(120,220,205,' + (0.50 * e).toFixed(3) + ')');
      lg2.addColorStop(0.46, 'rgba(10,38,34,' + (0.72 * e).toFixed(3) + ')');
      lg2.addColorStop(0.53, 'rgba(210,255,248,' + (0.88 * e).toFixed(3) + ')');
      lg2.addColorStop(0.72, 'rgba(46,230,200,' + (0.46 * e).toFixed(3) + ')');
      lg2.addColorStop(1.00, 'rgba(8,28,26,' + (0.75 * e).toFixed(3) + ')');
      cx.fillStyle = lg2;
      cx.shadowColor = 'rgba(46,230,200,' + (0.55 * e).toFixed(3) + ')';
      cx.shadowBlur = 26;
      if (gl > 0) {
        cx.shadowBlur = 0;
        cx.globalAlpha = 0.55 * gl;
        cx.fillStyle = 'rgba(' + RED + ',1)';
        cx.fillText(MONO, W / 2 + mx * 10 - 7 * gl, H / 2 + my * 10 + 6 * glyph.scale);
        cx.fillStyle = 'rgba(46,230,200,1)';
        cx.fillText(MONO, W / 2 + mx * 10 + 7 * gl, H / 2 + my * 10 + 6 * glyph.scale);
        cx.globalAlpha = 1;
      }
      cx.fillStyle = lg2;
      cx.shadowColor = 'rgba(46,230,200,' + (0.55 * e).toFixed(3) + ')';
      cx.shadowBlur = 26;
      cx.fillText(MONO, W / 2 + mx * 10, H / 2 + my * 10 + 6 * glyph.scale);
      cx.shadowBlur = 0;
      cx.lineWidth = 1;
      cx.strokeStyle = 'rgba(220,255,250,' + (0.28 * e).toFixed(3) + ')';
      cx.strokeText(MONO, W / 2 + mx * 10, H / 2 + my * 10 + 6 * glyph.scale);
      /* specular highlight travelling across the metal */
      var hs = clamp((u - 0.12) / 1.05, 0, 1);
      var hx = glyph.ox - glyph.w * 0.3 + hs * glyph.w * 1.6;
      var bw2 = glyph.w * 0.075;
      var band = cx.createLinearGradient(hx - bw2, glyph.oy, hx + bw2, glyph.oy + glyph.h * 0.5);
      band.addColorStop(0.00, 'rgba(255,255,255,0)');
      band.addColorStop(0.34, 'rgba(214,255,247,' + (0.05 * e).toFixed(3) + ')');
      band.addColorStop(0.47, 'rgba(226,255,250,' + (0.18 * e).toFixed(3) + ')');
      band.addColorStop(0.52, 'rgba(255,255,255,' + (0.30 * e).toFixed(3) + ')');
      band.addColorStop(0.58, 'rgba(226,255,250,' + (0.20 * e).toFixed(3) + ')');
      band.addColorStop(0.72, 'rgba(214,255,247,' + (0.04 * e).toFixed(3) + ')');
      band.addColorStop(1.00, 'rgba(190,255,244,0)');
      cx.globalCompositeOperation = 'lighter';
      cx.fillStyle = band;
      cx.fillText(MONO, W / 2 + mx * 10, H / 2 + my * 10 + 6 * glyph.scale);
      cx.globalCompositeOperation = 'source-over';
      cx.restore();
    }
    /* film bloom, then a falloff so the monogram sits in the light rather than on the screen */
    drawBloom();
    if (e > 0.05) {
      var fall = cx.createRadialGradient(W / 2, H / 2, Math.min(glyph.w, glyph.h) * 0.34,
        W / 2, H / 2, Math.max(glyph.w, glyph.h) * 0.94);
      fall.addColorStop(0, 'rgba(3,6,10,0)');
      fall.addColorStop(1, 'rgba(3,6,10,' + (0.34 * e).toFixed(3) + ')');
      cx.fillStyle = fall; cx.fillRect(0, 0, W, H);
    }
    /* a thin scan line crossing the monogram */
    if (u > 0.35) {
      var sy = glyph.oy - 40 + ((u - 0.35) / 0.65) * (glyph.h + 80);
      var lg = cx.createLinearGradient(glyph.ox, 0, glyph.ox + glyph.w, 0);
      lg.addColorStop(0, 'rgba(46,230,200,0)'); lg.addColorStop(.5, 'rgba(220,255,250,.55)'); lg.addColorStop(1, 'rgba(46,230,200,0)');
      cx.fillStyle = lg; cx.fillRect(glyph.ox, sy, glyph.w, 1.4);
    }
  }

  /* ---------- portrait reveal: the metal form burns away into his photo ---------- */
  var PIMG = null, PRECT = null, MASK = null, MCTX = null, CELL = 14, cells = [], morphSet = false;
  function layoutPortrait() {
    if (!PIMG) return;
    var ar = PIMG.naturalWidth / PIMG.naturalHeight;
    var h = Math.min(H * 0.56, 520), w = h * ar;
    if (w > W * 0.86) { w = W * 0.86; h = w / ar; }
    if (PRECT && Math.abs(PRECT.w - w) < 1 && Math.abs(PRECT.h - h) < 1) {
      PRECT.x = W / 2 - w / 2; PRECT.y = H / 2 - h / 2;
      return;
    }
    PRECT = { x: W / 2 - w / 2, y: H / 2 - h / 2, w: w, h: h };
    MASK = document.createElement('canvas');
    MASK.width = Math.ceil(w); MASK.height = Math.ceil(h);
    MCTX = MASK.getContext('2d');
    cells = [];
    for (var yy = 0; yy < h; yy += CELL) for (var xx = 0; xx < w; xx += CELL) {
      cells.push({ x: xx, y: yy, t: rnd(0.02, 1.0), d: rnd(0, 0.18) });
    }
  }
  function initPortrait() {
    var el = document.querySelector('.hero .portrait img');
    var im = new Image();
    im.onload = function () {
      PIMG = im;
      layoutPortrait();
    };
    im.src = el ? el.src : '/ibrahim-essam.jpg';
  }
  initPortrait();

  function metalSlab(a) {
    if (!PRECT) return;
    var g = cx.createLinearGradient(PRECT.x, PRECT.y, PRECT.x + PRECT.w, PRECT.y + PRECT.h);
    g.addColorStop(0, 'rgba(180,245,235,' + (0.30 * a).toFixed(3) + ')');
    g.addColorStop(.38, 'rgba(22,70,64,' + (0.80 * a).toFixed(3) + ')');
    g.addColorStop(.52, 'rgba(205,255,250,' + (0.42 * a).toFixed(3) + ')');
    g.addColorStop(.60, 'rgba(14,48,44,' + (0.85 * a).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(6,22,20,' + (0.90 * a).toFixed(3) + ')');
    cx.fillStyle = g;
    cx.fillRect(PRECT.x, PRECT.y, PRECT.w, PRECT.h);
    cx.strokeStyle = 'rgba(46,230,200,' + (0.35 * a).toFixed(3) + ')';
    cx.lineWidth = 1; cx.strokeRect(PRECT.x + .5, PRECT.y + .5, PRECT.w - 1, PRECT.h - 1);
  }

  function drawBurn(prog) {
    if (!PIMG || !PRECT || !MCTX) { metalSlab(1); return; }
    var w = PRECT.w, h = PRECT.h;
    MCTX.clearRect(0, 0, w, h);
    MCTX.fillStyle = '#fff';
    var edge = [];
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i], v = clamp((prog - c.d) / 0.85, 0, 1);
      if (c.t < v) {
        MCTX.fillRect(c.x, c.y, CELL, CELL);
        if (c.t > v - 0.10) edge.push(c);
      }
    }
    MCTX.globalCompositeOperation = 'source-in';
    MCTX.drawImage(PIMG, 0, 0, w, h);
    MCTX.globalCompositeOperation = 'source-over';
    metalSlab(1 - clamp(prog * 4, 0, 1));
    cx.save();
    cx.globalAlpha = clamp(prog * 3, 0, 1);
    cx.drawImage(MASK, PRECT.x, PRECT.y);
    cx.restore();
    for (var e = 0; e < edge.length; e++) {
      var c2 = edge[e];
      cx.fillStyle = 'rgba(220,255,250,' + rnd(0.25, 0.75).toFixed(2) + ')';
      cx.fillRect(PRECT.x + c2.x + rnd(-1, CELL), PRECT.y + c2.y + rnd(-1, CELL), 2, 2);
    }
    if (edge.length && Math.random() < 0.6) {
      var c3 = edge[(Math.random() * edge.length) | 0];
      sparks.push({ x: PRECT.x + c3.x, y: PRECT.y + c3.y, vx: rnd(-0.5, 0.5), vy: rnd(-2.4, -0.6), l: 1 });
    }
    if (edge.length && Math.random() < 0.30) {
      var c4 = edge[(Math.random() * edge.length) | 0];
      spawnDebris(PRECT.x + c4.x, PRECT.y + c4.y, small ? 1 : 2, 1.1);
    }
    drawDebris();
    for (var z = sparks.length - 1; z >= 0; z--) {
      var S = sparks[z]; S.x += S.vx; S.y += S.vy; S.l -= 0.012;
      cx.fillStyle = 'rgba(46,230,200,' + Math.max(0, S.l * 0.9) + ')';
      cx.fillRect(S.x - 1.2, S.y - 1.2, 2.4, 2.4);
      if (S.l <= 0) sparks.splice(z, 1);
    }
    var na = clamp((prog - 0.42) / 0.35, 0, 1);
    if (na > 0) {
      cx.save();
      cx.textBaseline = 'middle';
      var fam = glyph ? glyph.fam : 'sans-serif';
      var pad = 26;
      var fs = Math.min(W * 0.045, 34);
      cx.font = '700 ' + fs + 'px ' + fam;
      var wIB = cx.measureText('IBRAHIM').width;
      var wES = cx.measureText('ESSAM').width;
      var availL = PRECT.x - pad, availR = W - (PRECT.x + PRECT.w) - pad;
      var sideFits = wIB + 4 <= availL && wES + 4 <= availR;
      if (!sideFits) {
        fs = Math.min(W * 0.065, 30);
        cx.font = '700 ' + fs + 'px ' + fam;
        var widest = Math.max(cx.measureText('IBRAHIM').width, cx.measureText('ESSAM').width);
        if (widest > W * 0.86) {
          fs = fs * (W * 0.86) / widest;
          cx.font = '700 ' + fs + 'px ' + fam;
        }
      }
      cx.fillStyle = 'rgba(232,241,255,' + (0.92 * na).toFixed(3) + ')';
      cx.shadowColor = 'rgba(46,230,200,.45)'; cx.shadowBlur = 18;
      if (!sideFits) {
        var yTop = Math.max(PRECT.y - fs * 0.95, fs * 0.85);
        var yBot = Math.min(PRECT.y + PRECT.h + fs * 0.95, H - fs * 0.85);
        cx.textAlign = 'center';
        cx.fillText('IBRAHIM', W / 2, yTop);
        cx.fillText('ESSAM', W / 2, yBot);
      } else {
        cx.textAlign = 'right';
        cx.fillText('IBRAHIM', PRECT.x - pad, H / 2 - fs * 0.15);
        cx.textAlign = 'left';
        cx.fillText('ESSAM', PRECT.x + PRECT.w + pad, H / 2 - fs * 0.15);
      }
      cx.restore();
    }
  }

  function drawMorph(u) {
    var cxp = W / 2 + mx * 10, cyp = H / 2 + my * 10;
    if (PRECT && !morphSet) {
      morphSet = true;
      for (var i = 0; i < P.length; i++) {
        P[i].mx = PRECT.x + rnd(0, PRECT.w);
        P[i].my = PRECT.y + rnd(0, PRECT.h);
      }
    }
    var e = ease(clamp(u, 0, 1));
    for (var j = 0; j < P.length; j++) {
      var p = P[j];
      var bx = p.mx === undefined ? cxp : p.mx, by = p.my === undefined ? cyp : p.my;
      var opx = p.px, opy = p.py;
      p.px = p.px + (bx - p.px) * (0.02 + e * 0.12);
      p.py = p.py + (by - p.py) * (0.02 + e * 0.12);
      var dx = p.px - opx, dy = p.py - opy;
      if (dx * dx + dy * dy > 8) {
        cx.strokeStyle = 'rgba(' + CY + ',.18)'; cx.lineWidth = 1; cx.lineCap = 'round';
        cx.beginPath(); cx.moveTo(opx, opy); cx.lineTo(p.px, p.py); cx.stroke();
      }
      cx.fillStyle = 'rgba(' + CY + ',' + (p.a * (0.85 - e * 0.6)).toFixed(3) + ')';
      cx.fillRect(p.px - p.s / 2, p.py - p.s / 2, p.s, p.s);
    }
    metalSlab(e * 0.9);
  }

  /* ---------- audio: synthesized, no files ---------- */
  var AC = null, master = null, audioOn = true, fired = {};
  function audioInit() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try { AC = new C(); } catch (e) { AC = null; return; }
    master = AC.createGain();
    master.gain.value = audioOn ? 1 : 0;
    master.connect(AC.destination);
    if (AC.state === 'suspended') AC.resume();
  }
  function noiseBuf(dur) {
    var n = Math.floor(AC.sampleRate * dur), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    return b;
  }
  function whoosh(dur, g0) {
    var s = AC.createBufferSource(); s.buffer = noiseBuf(dur);
    var f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.7;
    var g = AC.createGain(); g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(g0, AC.currentTime + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function impact() {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(42, AC.currentTime + 0.7);
    g.gain.setValueAtTime(0.52, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.9);
    o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 0.95);
    var s = AC.createBufferSource(); s.buffer = noiseBuf(0.25);
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 220; f.Q.value = 0.9;
    var g2 = AC.createGain(); g2.gain.setValueAtTime(0.20, AC.currentTime);
    g2.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.3);
    s.connect(f); f.connect(g2); g2.connect(master); s.start();
  }
  function sub() {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(72, AC.currentTime);
    o.frequency.exponentialRampToValueAtTime(28, AC.currentTime + 1.1);
    g.gain.setValueAtTime(0.34, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.2);
    o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 1.25);
  }
  function shimmer() {
    [1760, 2640, 3520].forEach(function (hz, i) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = hz * (1 + i * 0.002);
      g.gain.setValueAtTime(0.0001, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.075 / (i + 1), AC.currentTime + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 0.55 + i * 0.1);
      o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 0.8);
    });
  }
  function riser() {
    var s = AC.createBufferSource(); s.buffer = noiseBuf(1.5);
    var f = AC.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(380, AC.currentTime);
    f.frequency.exponentialRampToValueAtTime(2800, AC.currentTime + 1.4);
    var g = AC.createGain(); g.gain.setValueAtTime(0.0001, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.11, AC.currentTime + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.5);
    s.connect(f); f.connect(g); g.connect(master); s.start();
  }
  function settle() {
    [110, 165].forEach(function (hz, i) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine'; o.frequency.value = hz;
      g.gain.setValueAtTime(0.0001, AC.currentTime);
      g.gain.exponentialRampToValueAtTime(0.11 / (i + 1), AC.currentTime + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + 1.6);
      o.connect(g); g.connect(master); o.start(); o.stop(AC.currentTime + 1.7);
    });
  }
  function sfx(name) {
    if (!AC || !audioOn) return;
    try {
      if (name === 'whoosh') whoosh(2.6, 0.10);
      else if (name === 'impact') { impact(); sub(); }
      else if (name === 'shimmer') shimmer();
      else if (name === 'riser') riser();
      else if (name === 'settle') settle();
    } catch (e) {}
  }
  function boom(name, at, amp) {
    if (!fired['b' + name] && t >= at) { fired['b' + name] = true; shake = Math.max(shake, amp); }
  }
  function cue(name, at) {
    if (!fired[name] && t >= at) { fired[name] = true; sfx(name); }
  }

  /* ---------- held state: wait for the first touch ---------- */
  var armed = false, heldClock = 0, shake = 0;
  function drawHeld(now) {
    var tt = (now - heldStart) * 0.22;
    drawGlobe(tt, 0.62);
    var pr = 0.5 + 0.5 * Math.sin(now / 620);
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.10 + pr * 0.22).toFixed(3) + ')';
    cx.lineWidth = 1.2;
    cx.beginPath(); cx.arc(W / 2, H / 2, R * (1.16 + pr * 0.06), 0, 7); cx.stroke();
  }
  var heldStart = performance.now();

  if (FIX !== null) {
    var h0 = ov.querySelector('.ie-hint'), m0 = ov.querySelector('.ie-mute');
    if (h0) h0.classList.add('gone');
    if (m0) m0.classList.add('on');
  }
  function startRun() {
    if (armed || done) return;
    armed = true;
    audioInit();
    if (ov.querySelector('.ie-hint')) ov.querySelector('.ie-hint').classList.add('gone');
    if (ov.querySelector('.ie-mute')) ov.querySelector('.ie-mute').classList.add('on');
    start = null;
    fired = {};
    sfx('whoosh');
  }
  function toggleMute(e) {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    audioOn = !audioOn;
    if (master) master.gain.value = audioOn ? 1 : 0;
    var b = ov.querySelector('.ie-mute');
    if (b) { b.textContent = audioOn ? '♪' : '✕'; b.title = audioOn ? 'sound on' : 'muted'; }
  }
  ov.addEventListener('pointerdown', function (e) {
    if (e.target && e.target.closest && e.target.closest('.ie-mute')) return;
    startRun();
  });
  addEventListener('keydown', function (e) {
    if (!armed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); startRun(); }
  });

  var lastNow = 0, seeded = false;
  if (qs.has('autoplay')) setTimeout(function () { startRun(); }, 60);
  function loop(now) {
    if (done) return;
    var dtf = lastNow ? clamp((now - lastNow) / 16.667, 0.25, 3) : 1;
    lastNow = now;
    cx.clearRect(0, 0, W, H);
    /* frame-rate independent damping, so the parallax eases the same on every screen */
    var kk = 1 - Math.pow(1 - 0.06, dtf);
    mx += (tmx - mx) * kk; my += (tmy - my) * kk;
    if (FIX === null && !armed) {
      drawDust(now * 0.22, 0.7);
      drawHeld(now);
      drawFilm(0.05);
      requestAnimationFrame(loop); return;
    }
    if (FIX === null && start === null) start = now;
    t = FIX !== null ? FIX : (now - start) + T0;
    if (FIX === null) { cue('impact', T.globe); cue('shimmer', T.text - 120); cue('riser', T.morph); cue('settle', T.burnEnd - 200); }
    boom('impact', T.globe, 13); boom('lock', T.text - 60, 9); boom('morph', T.morph, 7); boom('end', T.burnEnd, 4);
    cx.save();
    /* a slow handheld drift, then the impact as a decaying oscillation rather than jitter */
    var driftX = Math.sin(t * 0.00043) * 2.4 + Math.sin(t * 0.00017) * 1.5;
    var driftY = Math.cos(t * 0.00037) * 1.8 + Math.sin(t * 0.00011) * 1.1;
    if (shake > 0.35) {
      driftX += Math.sin(t * 0.052) * shake + Math.sin(t * 0.019) * shake * 0.45;
      driftY += Math.cos(t * 0.044) * shake * 0.85 + Math.cos(t * 0.013) * shake * 0.35;
    }
    cx.translate(driftX, driftY);
    shake *= Math.pow(0.86, dtf);
    drawDust(t * 0.9, 1);
    if (FIX !== null && arcs.length === 0) {
      for (var q0 = 0; q0 < 5; q0++) { spawnArc(); arcs[arcs.length - 1].p = rnd(0.1, 0.9); }
    }
    if (FIX !== null && !seeded && t >= T.collapse) {
      seeded = true;
      var sxp = W / 2 + mx * 10, syp = H / 2 + my * 10;
      for (var s3 = 0; s3 < P.length; s3++) { P[s3].px = sxp + rnd(-3, 3); P[s3].py = syp + rnd(-3, 3); }
    }
    if (t < T.globe) {
      drawGlobe(t);
      if (Math.random() < 0.05 && arcs.length < (small ? 3 : 5)) spawnArc();
    } else if (t < T.collapse) {
      drawCollapse((t - T.globe) / (T.collapse - T.globe));
    } else if (t < T.hold) {
      drawText((t - T.collapse) / (T.hold - T.collapse));
      if (hudBL.textContent !== 'intrusion blocked · 33/33') hudBL.textContent = 'intrusion blocked · 33/33';
      if (hudAL.textContent !== '▲ intrusion detected · 412 pkts') hudAL.textContent = '▲ intrusion detected · 412 pkts';
    } else if (t < T.morph) {
      drawText(1);
      if (hudBL.textContent !== 'firewall engaged') hudBL.textContent = 'firewall engaged';
      if (hudAL.textContent !== '◈ threat neutralised') hudAL.textContent = '◈ threat neutralised';
    } else if (t < T.burn) {
      drawMorph((t - T.morph) / (T.burn - T.morph));
      if (hudBL.textContent !== 'resolving identity…') hudBL.textContent = 'resolving identity…';
    } else {
      var bp = clamp((t - T.burn) / (T.burnEnd - T.burn), 0, 1);
      var rise = clamp((t - T.burnEnd) / (T.rise - T.burnEnd), 0, 1);
      cx.save();
      cx.translate(0, -rise * 46);
      var sc = 1 + rise * 0.05;
      cx.translate(W / 2, H / 2); cx.scale(sc, sc); cx.translate(-W / 2, -H / 2);
      drawBurn(bp);
      cx.restore();
      if (hudBL.textContent !== 'identity resolved · 0 active threats') hudBL.textContent = 'identity resolved · 0 active threats';
      if (hudAL.textContent !== '') hudAL.textContent = '';
    }
    var fl = Math.max(
      t >= T.globe - 30 ? Math.max(0, 1 - (t - T.globe + 30) / 320) : 0,
      t >= T.text - 20 ? Math.max(0, 1 - (t - T.text + 20) / 260) * 0.55 : 0
    );
    if (fl > 0.002) { cx.fillStyle = 'rgba(240,255,252,' + Math.min(0.72, fl).toFixed(3) + ')'; cx.fillRect(0, 0, W, H); }
    var vg = t >= T.globe && t < T.burnEnd ? 1 : 0;
    if (vg) {
      var vgg = cx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.30, W / 2, H / 2, Math.max(W, H) * 0.72);
      vgg.addColorStop(0, 'rgba(255,40,40,0)');
      vgg.addColorStop(1, 'rgba(255,40,40,' + (0.16 + 0.05 * Math.sin(t / 160)).toFixed(3) + ')');
      cx.fillStyle = vgg; cx.fillRect(0, 0, W, H);
    }
    cx.restore();
    if (!(frameNo & 1)) drawAberration();
    drawFilm(0.05);
    if (FIX !== null) return;
    if (t >= T.end) { finish(); return; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  addEventListener('pageshow', function (e) { if (e.persisted) finish(); });
}

/* hand off to the 3D entrance when it is available; this file is the safety net */
(function () {
  var wants3d = window.__IE_MODE === '3d' && !new URLSearchParams(location.search).has('classic');
  if (!wants3d) { ieBoot2D(); return; }
  var iv = setInterval(function () {
    if (window.__IE3D_BOOTED) { clearInterval(iv); }
    else if (window.__IE3D_ABORT) { clearInterval(iv); ieBoot2D(); }
  }, 120);
  setTimeout(function () {
    clearInterval(iv);
    if (!window.__IE3D_BOOTED && !window.__IE_2D_ACTIVE) ieBoot2D();
  }, 3500);
})();
