/* Thertix entrance — cinematic intro for the portfolio hero.
   Self-contained: injects its own styles + overlay, then reveals the hero.
   Skip rules: prefers-reduced-motion, ?noanim, or a second visit in the same session.
   Force replay: ?intro=1  */
(function () {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false;
  try { seen = sessionStorage.getItem('ie_intro') === '1'; } catch (e) {}
  var force = qs.has('intro');
  if (reduce || qs.has('noanim') || (seen && !force)) { document.documentElement.classList.add('ie-nointro'); return; }
  try { sessionStorage.setItem('ie_intro', '1'); } catch (e) {}

  var CY = '46,230,200', RED = '255,77,94';
  var MONO = (qs.get('mono') || 'IE').toUpperCase().slice(0, 12);
  var T = { globe: 2600, collapse: 3200, text: 4400, hold: 5600, morph: 6200, burn: 7400, end: 8000 };


  /* ---------- overlay ---------- */
  var ov = document.createElement('div');
  ov.id = 'ie-intro';
  ov.innerHTML =
    '<canvas></canvas>' +
    '<div class="ie-hud ie-tl">THERTIX // SECURE ENTRY</div>' +
    '<div class="ie-hud ie-tr">NODE 01 · CAIRO</div>' +
    '<div class="ie-hud ie-bl">establishing link…</div>' +
    '<div class="ie-bar"></div>' +
    '<button id="ie-skip" type="button">Skip</button>';
  document.documentElement.classList.add('ie-intro-lock');
  function mount() { document.body.appendChild(ov); }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount, { once: true });

  var cv = ov.querySelector('canvas'), cx = cv.getContext('2d');
  var W = 0, H = 0, DPR = Math.min(2, devicePixelRatio || 1);
  function resize() {
    W = innerWidth; H = innerHeight;
    cv.width = Math.floor(W * DPR); cv.height = Math.floor(H * DPR);
    cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  resize(); addEventListener('resize', function () { resize(); if (FIX !== null) requestAnimationFrame(loop); });

  var small = Math.min(W, H) < 620;
  var N = small ? 760 : 1100;
  var R = Math.min(W, H) * (small ? 0.30 : 0.27);
  var P = [], arcs = [], sparks = [];
  var start = performance.now(), t = 0, done = false;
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

  var FIX = qs.has('introat') ? parseFloat(qs.get('introat')) : null;
  var T0 = qs.has('introst') ? parseFloat(qs.get('introst')) : 0;
  var bar = ov.querySelector('.ie-bar'), hudBL = ov.querySelector('.ie-bl');

  function finish() {
    if (done) return; done = true;
    ov.style.opacity = '0';
    document.documentElement.classList.remove('ie-intro-lock');
    document.documentElement.classList.add('ie-in');
    setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 700);
  }
  function skip() { finish(); }
  ov.querySelector('#ie-skip').addEventListener('click', function (e) { e.stopPropagation(); skip(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') skip(); });
  addEventListener('wheel', skip, { passive: true, once: true });
  addEventListener('touchstart', skip, { passive: true, once: true });
  addEventListener('mousemove', function (e) {
    tmx = (e.clientX / innerWidth - 0.5) * 2; tmy = (e.clientY / innerHeight - 0.5) * 2;
  }, { passive: true });

  function project(x, y, z, ry, rx, Rr) {
    var r = rot({ x: x, y: y, z: z }, ry, rx);
    var f = 2.1, sc = Rr * (f / (f + r[2]));
    return [W / 2 + r[0] * sc + mx * 10, H / 2 + r[1] * sc + my * 10, r[2], sc / Rr];
  }

  function drawGlobe(tt) {
    var ry = tt * 0.00042, rx = -0.30 + my * 0.10;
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
      cx.strokeStyle = 'rgba(46,230,200,.15)'; cx.stroke();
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
      var al = p.a * (0.03 + Math.pow(depth, 2.1) * 1.0);
      cx.fillStyle = 'rgba(' + CY + ',' + al.toFixed(3) + ')';
      var s = p.s * (0.5 + depth * 1.5);
      cx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
    }

    /* shield ring at the core */
    var pulse = 0.5 + 0.5 * Math.sin(tt / 320);
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.30 + pulse * 0.35).toFixed(2) + ')';
    cx.lineWidth = 1.6; cx.beginPath(); cx.arc(cxp, cyp, R * (0.30 + pulse * 0.02), 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(' + CY + ',.12)'; cx.beginPath(); cx.arc(cxp, cyp, R * 0.46, 0, 7); cx.stroke();
    cx.save(); cx.translate(cxp, cyp); cx.rotate(tt * 0.0006);
    cx.setLineDash([4, 12]); cx.strokeStyle = 'rgba(' + CY + ',.35)'; cx.lineWidth = 2;
    cx.beginPath(); cx.arc(0, 0, R * 1.03, 0, 7); cx.stroke(); cx.restore();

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
      cx.strokeStyle = grd; cx.lineWidth = 2; cx.stroke();
      cx.fillStyle = 'rgba(255,205,205,.95)'; cx.beginPath(); cx.arc(hx, hy, 2.4, 0, 7); cx.fill();
      if (A.p >= 1) {
        for (var s2 = 0; s2 < 8; s2++) {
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
    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      var sw = (1 - e) * 0.6;
      p.px += (cxp - p.px) * (0.10 + e * 0.55);
      p.py += (cyp - p.py) * (0.10 + e * 0.55);
      p.px += Math.sin(t / 90 + i) * sw;
      cx.fillStyle = 'rgba(' + CY + ',' + (p.a * (0.9 - e * 0.55)).toFixed(3) + ')';
      var s2 = p.s * (1 - e * 0.35);
      cx.fillRect(p.px - s2 / 2, p.py - s2 / 2, s2, s2);
    }
    /* shockwave ring + tight core flash */
    cx.strokeStyle = 'rgba(' + CY + ',' + (0.45 * Math.pow(1 - e, 1.6)).toFixed(2) + ')';
    cx.lineWidth = 1.5; cx.beginPath(); cx.arc(cxp, cyp, R * (0.3 + 0.75 * e), 0, 7); cx.stroke();
    var fr = R * (0.10 + 0.26 * e);
    var g = cx.createRadialGradient(cxp, cyp, 0, cxp, cyp, Math.max(1, fr));
    g.addColorStop(0, 'rgba(235,255,252,' + (0.95 * Math.pow(e, 1.5)).toFixed(2) + ')');
    g.addColorStop(0.45, 'rgba(46,230,200,' + (0.45 * e).toFixed(2) + ')');
    g.addColorStop(1, 'rgba(46,230,200,0)');
    cx.fillStyle = g; cx.beginPath(); cx.arc(cxp, cyp, Math.max(1, fr), 0, 7); cx.fill();
  }

  function drawText(u) {
    var cxp = W / 2 + mx * 10, cyp = H / 2 + my * 10;
    if (!glyph) { drawCollapse(1); return; }
    var e = ease(clamp(u / 0.55, 0, 1));
    /* soft glow behind the monogram */
    var g = cx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(glyph.w, glyph.h) * 0.95);
    g.addColorStop(0, 'rgba(46,230,200,' + (0.10 * e).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(46,230,200,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, W, H);

    for (var i = 0; i < P.length; i++) {
      var p = P[i];
      var d = clamp((u - p.d) / 0.5, 0, 1), ee = ease(d);
      p.px = cxp + (p.tx - cxp) * ee;
      p.py = cyp + (p.ty - cyp) * ee;
      var al = p.a * (0.35 + ee * 0.65);
      cx.fillStyle = 'rgba(' + CY + ',' + al.toFixed(3) + ')';
      var s = p.s * (1 + (1 - ee) * 0.6);
      cx.fillRect(p.px - s / 2, p.py - s / 2, s, s);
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
      cx.fillText(MONO, W / 2 + mx * 10, H / 2 + my * 10 + 6 * glyph.scale);
      cx.shadowBlur = 0;
      cx.lineWidth = 1;
      cx.strokeStyle = 'rgba(220,255,250,' + (0.28 * e).toFixed(3) + ')';
      cx.strokeText(MONO, W / 2 + mx * 10, H / 2 + my * 10 + 6 * glyph.scale);
      cx.restore();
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
  function initPortrait() {
    var el = document.querySelector('.hero .portrait img');
    var im = new Image();
    im.onload = function () {
      PIMG = im;
      var h = Math.min(H * 0.56, 520), w = h * (im.naturalWidth / im.naturalHeight);
      PRECT = { x: W / 2 - w / 2, y: H / 2 - h / 2, w: w, h: h };
      MASK = document.createElement('canvas');
      MASK.width = Math.ceil(w); MASK.height = Math.ceil(h);
      MCTX = MASK.getContext('2d');
      for (var yy = 0; yy < h; yy += CELL) for (var xx = 0; xx < w; xx += CELL) {
        cells.push({ x: xx, y: yy, t: rnd(0.02, 1.0), d: rnd(0, 0.18) });
      }
    };
    im.src = el ? el.src : 'ibrahim-essam.jpg';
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
      var narrow = PRECT.w > W * 0.72;
      var fs = Math.min(W * 0.045, 34);
      cx.font = '700 ' + fs + 'px ' + (glyph ? glyph.fam : 'sans-serif');
      cx.fillStyle = 'rgba(232,241,255,' + (0.92 * na).toFixed(3) + ')';
      cx.shadowColor = 'rgba(46,230,200,.45)'; cx.shadowBlur = 18;
      if (narrow) {
        cx.textAlign = 'center';
        cx.fillText('IBRAHIM', W / 2, PRECT.y - fs * 0.9);
        cx.fillText('ESSAM', W / 2, PRECT.y + PRECT.h + fs * 0.9);
      } else {
        cx.textAlign = 'right';
        cx.fillText('IBRAHIM', PRECT.x - 26, H / 2 - fs * 0.15);
        cx.textAlign = 'left';
        cx.fillText('ESSAM', PRECT.x + PRECT.w + 26, H / 2 - fs * 0.15);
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
      p.px = p.px + (bx - p.px) * (0.02 + e * 0.12);
      p.py = p.py + (by - p.py) * (0.02 + e * 0.12);
      cx.fillStyle = 'rgba(' + CY + ',' + (p.a * (0.85 - e * 0.6)).toFixed(3) + ')';
      cx.fillRect(p.px - p.s / 2, p.py - p.s / 2, p.s, p.s);
    }
    metalSlab(e * 0.9);
  }

  function loop(now) {
    if (done) return;
    t = FIX !== null ? FIX : (now - start) + T0;
    cx.clearRect(0, 0, W, H);
    mx += (tmx - mx) * 0.05; my += (tmy - my) * 0.05;
    if (FIX !== null && arcs.length === 0) {
      for (var q0 = 0; q0 < 5; q0++) { spawnArc(); arcs[arcs.length - 1].p = rnd(0.1, 0.9); }
    }
    if (t < T.globe) {
      drawGlobe(t);
      if (Math.random() < 0.05 && arcs.length < (small ? 3 : 5)) spawnArc();
    } else if (t < T.collapse) {
      drawCollapse((t - T.globe) / (T.collapse - T.globe));
    } else if (t < T.hold) {
      drawText((t - T.collapse) / (T.hold - T.collapse));
      if (hudBL.textContent !== 'identity verified · 33/33 blocked') hudBL.textContent = 'identity verified · 33/33 blocked';
    } else if (t < T.morph) {
      drawText(1);
      if (hudBL.textContent !== 'resolving identity…') hudBL.textContent = 'resolving identity…';
    } else if (t < T.burn) {
      drawMorph((t - T.morph) / (T.burn - T.morph));
      if (hudBL.textContent !== 'resolving identity…') hudBL.textContent = 'resolving identity…';
    } else {
      drawBurn(clamp((t - T.burn) / (T.end - T.burn), 0, 1));
      if (hudBL.textContent !== 'identity resolved') hudBL.textContent = 'identity resolved';
    }
    bar.style.width = clamp(t / T.end, 0, 1) * 100 + '%';
    if (FIX !== null) return;
    if (t >= T.end) { finish(); return; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
  addEventListener('pageshow', function (e) { if (e.persisted) finish(); });
})();
