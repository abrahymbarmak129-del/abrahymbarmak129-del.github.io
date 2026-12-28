/* Entrance v2 — browser-frame night Earth, then a soft light title card.
   Self-contained. Gate before anything plays, mute toggle, reduced-motion path,
   and a single-mount guard. Force replay with ?intro=1, freeze with ?t=<sec>. */
(function () {
  'use strict';
  try {
  var qs = new URLSearchParams(location.search);
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = false;
  try { seen = sessionStorage.getItem('ie2') === '1'; } catch (e) {}
  var force = qs.has('intro');
  if (reduce || qs.has('noanim')) { document.documentElement.classList.remove('ie2-lock'); document.documentElement.classList.add('ie2-in'); return; }
  if (window.__ie2 || document.getElementById('ie2')) return;   /* exactly one entrance */
  window.__ie2 = 1;
  try { sessionStorage.setItem('ie2', '1'); } catch (e) {}

  var T = { earth: 3600, wipe: 4400, light: 7600, out: 8500 };
  var STILL = qs.has('still');
  var FIX = qs.has('t') ? parseFloat(qs.get('t')) * 1000 : null;

  var ov = document.createElement('div');
  ov.id = 'ie2';
  ov.setAttribute('aria-hidden', 'false');
  ov.innerHTML = [
    '<div class="ie2-win">',
      '<div class="ie2-tabs">',
        '<div class="ie2-lights"><i></i><i></i><i></i></div>',
        '<div class="ie2-tab"><span class="ie2-fav">IE</span><span>Ibrahim Essam — Portfolio</span></div>',
        '<div class="ie2-plus">+</div>',
      '</div>',
      '<div class="ie2-bar">',
        '<div class="ie2-nav"><span>&#8249;</span><span>&#8250;</span><span>&#8635;</span></div>',
        '<div class="ie2-addr"><span class="ie2-lock"></span>abrahymbarmak129-del.github.io/intro2</div>',
        '<div class="ie2-tools"><span>&#8679;</span><span>&#9734;</span><span>&#9707;</span><span class="ie2-dot"></span></div>',
      '</div>',
      '<div class="ie2-view">',
        '<div class="ie2-earth"><canvas></canvas></div>',
        '<div class="ie2-sky">',
          '<div class="ie2-tiles">',
            '<div class="ie2-tile t1"><b>IE</b><span>portfolio</span></div>',
            '<div class="ie2-tile t2"><b>&#8599;</b><span>2027</span></div>',
          '</div>',
          '<div class="ie2-pill"><i></i>Ibrahim Essam &middot; Cairo, Egypt</div>',
        '</div>',
        '<div class="ie2-stats">',
          '<div class="ie2-stat"><b data-n="33">0</b><span>attacks stopped</span></div>',
          '<div class="ie2-stat"><b data-n="99.84" data-dec="2">0</b><span>model accuracy %</span></div>',
          '<div class="ie2-stat"><b data-n="0">0</b><span>false bans</span></div>',
        '</div>',
        '<div class="ie2-credit">night lights &middot; nasa black marble</div>',
        '<div class="ie2-light">',
          '<svg class="ie2-relief" preserveAspectRatio="none" viewBox="0 0 100 100"><filter id="ie2r" x="-10%" y="-10%" width="120%" height="120%">',
            '<feTurbulence type="fractalNoise" baseFrequency="0.0032 0.0048" numOctaves="3" seed="9" result="n"/>',
            '<feDiffuseLighting in="n" lighting-color="#ffffff" surfaceScale="13" result="l"><feDistantLight azimuth="232" elevation="58"/></feDiffuseLighting>',
            '<feGaussianBlur in="l" stdDeviation="1.2"/>',
          '</filter><rect width="100" height="100" filter="url(#ie2r)"/></svg>',
          '<div class="ie2-vig"></div>',
          '<div class="ie2-grain"></div>',
          '<div class="ie2-top"><div class="ie2-brand"><b>IE</b><span>Ibrahim Essam</span></div><div>Portfolio &middot; 2027</div></div>',
          '<div class="ie2-name"><span>IBRAHIM</span><span>ESSAM</span></div>',
          '<div class="ie2-portrait">',
            '<img class="ie2-pbase" src="assets/portrait.jpg?v=1" alt="Ibrahim Essam">',
            '<div class="ie2-psplit"><img src="assets/portrait.jpg?v=1" alt=""></div>',
            '<div class="ie2-pdots"></div>',
            '<div class="ie2-pduo"></div>',
            '<div class="ie2-scan"></div>',
            '<div class="ie2-seam"></div>',
          '</div>',
          '<div class="ie2-sub">Cybersecurity &middot; AI &middot; Cairo</div>',
          '<div class="ie2-note">Student. Builder of Thertix, a defense platform that runs in production.</div>',
          '<button class="ie2-enter" type="button">Enter site <i>&#8594;</i></button>',
        '</div>',
        '<div class="ie2-flash"></div>',
        '<div class="ie2-hint">tap for sound</div>',
        '<button class="ie2-mute" type="button" aria-label="sound">&#9834; on</button>',
        '<div class="ie2-skip">tap or press esc to skip</div>',
      '</div>',
    '</div>'
  ].join('');
  function mount() {
    document.body.appendChild(ov);
    if (STILL) { var st = document.createElement('style'); st.textContent = '*{transition:none!important;animation:none!important}'; document.head.appendChild(st); }
  }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount, { once: true });

  var view = ov.querySelector('.ie2-view'), earth = ov.querySelector('.ie2-earth'),
      light = ov.querySelector('.ie2-light'), hint = ov.querySelector('.ie2-hint'),
      flash = ov.querySelector('.ie2-flash'), mute = ov.querySelector('.ie2-mute'),
      sky = ov.querySelector('.ie2-sky'), stats = ov.querySelector('.ie2-stats'),
      skip = ov.querySelector('.ie2-skip'), enter = ov.querySelector('.ie2-enter');

  /* ---------- audio (only after the gate tap) ---------- */
  var AC = null, master = null, padGain = null;
  var muted = false;
  try { muted = localStorage.getItem('ie2_mute') === '1'; } catch (e) {}
  function paintMute() { mute.innerHTML = muted ? '&#9834; off' : '&#9834; on'; mute.classList.toggle('muted', muted); }
  paintMute();
  function audioStart() {
    if (muted) return;
    var Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
    try { AC = new Ctx(); } catch (e) { return; }
    if (AC.state === 'suspended' && AC.resume) { try { AC.resume(); } catch (e3) {} }
    master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination);
    padGain = AC.createGain(); padGain.gain.value = 0; padGain.connect(master);
    var lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420; lp.connect(padGain);
    [55, 82.5, 110.3].forEach(function (f, i) {
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = i === 2 ? 'triangle' : 'sine'; o.frequency.value = f;
      g.gain.value = i === 2 ? 0.16 : 0.5; o.connect(g); g.connect(lp); o.start();
    });
    padGain.gain.linearRampToValueAtTime(0.16, AC.currentTime + 2.4);
  }
  function blip(type, dur, from, to, level, when) {
    if (!AC || muted) return;
    var t0 = AC.currentTime + (when || 0), b = AC.createBuffer(1, Math.ceil(AC.sampleRate * dur), AC.sampleRate),
        d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.2);
    var s = AC.createBufferSource(); s.buffer = b;
    var f = AC.createBiquadFilter(); f.type = type; f.Q.value = 1.1;
    f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    var g = AC.createGain(); g.gain.value = level; s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  function chime() {
    if (!AC || muted) return;
    [880, 1320, 1760].forEach(function (f, i) {
      var o = AC.createOscillator(), g = AC.createGain(), t0 = AC.currentTime + i * 0.05;
      o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.05 / (i + 1), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.6);
      o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + 1.7);
    });
  }
  mute.addEventListener('click', function (e) {
    e.stopPropagation(); muted = !muted;
    try { localStorage.setItem('ie2_mute', muted ? '1' : '0'); } catch (er) {}
    paintMute();
    if (muted) { if (master) master.gain.value = 0; }
    else { if (!AC) audioStart(); if (master) master.gain.value = 0.9; }
  });

  /* ---------- stage 1: night-side Earth (WebGL, 2D-canvas fallback) ---------- */
  var cv = ov.querySelector('.ie2-earth canvas');
  var gl = null, prog = null, U = {}, tex = null, glOk = false;
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 uRes;uniform float uT;uniform float uZoom;uniform sampler2D uTex;uniform sampler2D uCloud;',
    'float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));',
    ' return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p*=2.03;a*=.5;}return v;}',
    'void main(){',
    ' float asp=uRes.x/uRes.y;',
    ' vec2 s=vec2((gl_FragCoord.x/uRes.x-.5)*asp,gl_FragCoord.y/uRes.y-.5);',
    ' float r=1.283*uZoom; vec2 c=vec2(0.,-1.003);',
    ' float d=length(s-c)/r;',
    ' vec3 col=vec3(0.);',
    ' if(d<1.0){',
    '  float z=sqrt(max(0.,1.-d*d));',
    '  vec3 n0=vec3((s-c)/r,z);',
    '  float tilt=1.45;',
    '  vec3 n1=vec3(n0.x,n0.y*cos(tilt)-n0.z*sin(tilt),n0.y*sin(tilt)+n0.z*cos(tilt));',
    '  float ry=uT*0.030;',
    '  vec3 n2=vec3(n1.x*cos(ry)+n1.z*sin(ry),n1.y,-n1.x*sin(ry)+n1.z*cos(ry));',
    '  float lat=asin(clamp(n2.y,-1.,1.));float lon=atan(n2.x,n2.z);',
    '  vec2 tuv=vec2(0.59+lon/6.2831853,0.5-lat/3.14159265);',
    '  vec3 tx=texture2D(uTex,tuv).rgb;',
    '  vec3 bl=(texture2D(uTex,tuv+vec2(0.0015,0.)).rgb+texture2D(uTex,tuv-vec2(0.0015,0.)).rgb+texture2D(uTex,tuv+vec2(0.,0.0015)).rgb+texture2D(uTex,tuv-vec2(0.,0.0015)).rgb)*0.25;float lb=max(max(bl.r,bl.g),bl.b);float lum=max(max(tx.r,tx.g),tx.b);lum=lum+max(0.,lum-lb*0.72)*1.7;',
    '  vec3 base=mix(vec3(0.007,0.010,0.021),vec3(0.019,0.029,0.055),smoothstep(-0.2,0.9,n2.y));',
    '  float l2=max(0.0,lum-0.085);float li=smoothstep(0.035,0.52,l2);',
    '  vec3 city=mix(vec3(1.0,0.66,0.28),vec3(1.0,0.93,0.80),pow(li,0.6));',
    '  col=base+city*pow(li,1.55)*1.15;',
    '  float cl=fbm(vec2(tuv.x*9.0+uT*0.006,tuv.y*5.0));',
    '  cl=smoothstep(0.44,0.86,cl);',
    '  col+=vec3(0.26,0.34,0.52)*cl*0.07;col+=vec3(0.11,0.14,0.21)*smoothstep(0.50,0.86,cl)*0.40;',
    '  float fres=pow(1.0-clamp(z,0.,1.),5.0);',
    '  col+=vec3(0.20,0.40,0.95)*fres*0.55;',
    '  col+=vec3(0.62,0.80,1.0)*pow(smoothstep(0.93,1.0,d),3.5)*0.75;',
    '  col*=0.94+0.06*smoothstep(0.0,0.5,d);',
    ' }else{',
    '  float e=(d-1.0)*r;',
    '  float glow=exp(-e*115.0);',
    '  col=vec3(0.26,0.48,1.0)*glow*0.75+vec3(0.70,0.85,1.0)*exp(-e*420.0)*0.85;',
    '  vec2 g=floor(gl_FragCoord.xy*0.72);',
    '  float st=hash(g);',
    '  float star=step(0.9985,st)*pow(hash(g+7.3),3.0)*(0.30+0.70*hash(g+3.1));',
    '  col+=vec3(0.82,0.88,1.0)*star*1.7*(1.0-glow*0.9);',
    '  col+=vec3(0.02,0.03,0.06)*smoothstep(0.0,0.5,d-1.0);',
    ' }',
    ' vec2 vv=gl_FragCoord.xy/uRes-0.5;',
    ' col*=1.0-0.55*pow(length(vv*vec2(1.15,1.0))*1.35,2.2);',
    ' col+=(hash(gl_FragCoord.xy+uT)-0.5)*0.016;',
    ' gl_FragColor=vec4(max(col,0.0),1.0);',
    '}'
  ].join('\n');

  function initGL() {
    try { gl = cv.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false }); } catch (e) { gl = null; }
    if (!gl) return false;
    function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { return null; } return s; }
    var vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (!vs || !fs) return false;
    prog = gl.createProgram(); gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    var buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    U.res = gl.getUniformLocation(prog, 'uRes'); U.t = gl.getUniformLocation(prog, 'uT'); U.z = gl.getUniformLocation(prog, 'uZoom');
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 8, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    var img = new Image();
    img.onload = function () {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      glOk = true;
      sizeGL();
      (function gateFrame() {
        if (running) return;
        drawEarth(0.7 + performance.now() * 0.00002, 1.03);
        requestAnimationFrame(gateFrame);
      })();
    };
    img.src = 'assets/earth_lights.webp?v=2';
    var tex2 = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex2);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(prog, 'uCloud'), 1);
    var im2 = new Image();
    im2.onload = function () {
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im2);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.activeTexture(gl.TEXTURE0);
    };
    im2.src = 'assets/clouds.webp?v=1';
    return true;
  }
  var hasGL = initGL();
  var DPR = Math.min(1.6, window.devicePixelRatio || 1);
  function sizeGL() {
    if (!gl) return;
    var w = Math.max(2, Math.round(view.clientWidth * DPR)), h = Math.max(2, Math.round(view.clientHeight * DPR));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
  }
  function drawEarth(t, zoom) {
    if (!gl || !glOk) return;
    gl.uniform2f(U.res, cv.width, cv.height);
    gl.uniform1f(U.t, t);
    gl.uniform1f(U.z, zoom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  if (!hasGL) { cv.style.display = 'none'; earth.style.background = 'radial-gradient(120% 90% at 50% 96%,#0b1526 0,#05070d 55%,#03050a 100%)'; }

  /* ---------- layout ---------- */
  function layout() {
    var w = view.clientWidth || 1, h = view.clientHeight || 1, mob = w < 640;
    var ph = mob ? h * 0.50 : Math.min(h * 0.88, w * 0.62);
    var pw = ph * 0.513;
    var fs = mob ? Math.min(w * 0.225, h * 0.085) : Math.min(((w - pw) / 2 - 30) / 4.05, h * 0.26);
    light.style.setProperty('--pw', Math.round(pw) + 'px');
    light.style.setProperty('--ph', Math.round(ph) + 'px');
    light.style.setProperty('--fs', Math.round(fs) + 'px');
    var pr = ov.querySelector('.ie2-portrait'); pr.style.width = Math.round(pw) + 'px'; pr.style.height = Math.round(ph) + 'px';
    var nm = ov.querySelector('.ie2-name'); nm.style.fontSize = Math.round(fs) + 'px';
    if (mob) nm.style.top = Math.round(h * 0.22) + 'px';
    sizeGL();
  }
  layout();
  addEventListener('resize', function () { layout(); });

  /* ---------- counters ---------- */
  var nums = [].slice.call(ov.querySelectorAll('.ie2-stat b'));
  function countUp(t) {
    var u = Math.min(1, t / (T.earth * 0.85)), e = 1 - Math.pow(1 - u, 3);
    nums.forEach(function (b) {
      var n = parseFloat(b.getAttribute('data-n')), dec = +(b.getAttribute('data-dec') || 0);
      b.textContent = (n * e).toFixed(dec);
    });
  }

  /* ---------- timeline ---------- */
  var t0 = 0, running = false, stage = 'earth', finished = false, raf = 0;
  function toWipe() {
    stage = 'wipe';
    earth.classList.add('fade');
    sky.classList.remove('on'); stats.classList.remove('on');
    flash.style.transition = 'opacity .7s ease';
    flash.style.opacity = '1';
    blip('bandpass', 1.1, 260, 3400, 0.16, 0);
  }
  function toLight() {
    stage = 'light';
    light.classList.add('on');
    earth.style.opacity = '0';
    flash.style.transition = 'opacity 1.2s ease';
    flash.style.opacity = '0';
    chime();
    ov.querySelector('.ie2-skip').classList.add('on');
  }
  function handover() {
    if (finished) return; finished = true;
    stage = 'out';
    ov.setAttribute('data-out', '1');
    document.documentElement.classList.remove('ie2-lock');
    document.documentElement.classList.add('ie2-in');
    if (master) { master.gain.value = 0; }
    setTimeout(function () { if (ov.parentNode) ov.parentNode.removeChild(ov); }, 1000);
  }
  function tick(ts) {
    if (!running) return;
    var t = FIX !== null ? FIX : (ts - t0);
    drawEarth(t / 1000, 1 + Math.min(t, T.earth) / T.earth * 0.055);
    countUp(t);
    if (t >= T.earth && stage === 'earth') toWipe();
    if (t >= T.wipe && stage === 'wipe') toLight();
    if (t >= T.light && stage === 'light') { handover(); return; }
    raf = requestAnimationFrame(tick);
  }
  function start() {
    if (running) return;
    running = true;
    ov.querySelector('.ie2-sky').classList.add('on');
    ov.querySelector('.ie2-stats').classList.add('on');
    mute.classList.add('on');
    if (hint && !muted) hint.classList.add('on');
    t0 = performance.now() - (FIX !== null ? FIX : 0);
    if (FIX !== null) { if (FIX >= T.earth) toWipe(); if (FIX >= T.wipe) toLight(); if (STILL) flash.style.opacity = '0'; }
    raf = requestAnimationFrame(tick);
  }
  /* audio can only start inside a user gesture: unlock on the first touch
     anywhere on the page. The entrance itself never waits for it. */
  var unlocked = false;
  function unlockAudio() {
    if (unlocked) return;
    unlocked = true;
    if (hint) hint.classList.add('off');
    if (muted) return;
    audioStart();
    blip('lowpass', 1.4, 900, 160, 0.1, 0);
  }
  addEventListener('pointerdown', unlockAudio, { capture: true, passive: true });
  addEventListener('touchstart', unlockAudio, { capture: true, passive: true });
  addEventListener('keydown', unlockAudio, { capture: true });
  addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') handover();
    if (e.key === 'Escape') handover();
  });
  enter.addEventListener('click', function (e) { e.stopPropagation(); handover(); });
  addEventListener('wheel', function () { if (stage !== 'gate') handover(); }, { passive: true });
  addEventListener('touchmove', function () { if (stage !== 'gate' && performance.now() - t0 > 1800) handover(); }, { passive: true });
  addEventListener('click', function (e) { if (stage === 'light' && e.target.closest && !e.target.closest('.ie2-mute') && !e.target.closest('.ie2-enter')) handover(); });
  document.documentElement.classList.add('ie2-lock');
  start();
  } catch (err) {
    /* never leave a dead screen: drop the overlay and show the site */
    try {
      var o = document.getElementById('ie2');
      if (o && o.parentNode) o.parentNode.removeChild(o);
      document.documentElement.classList.remove('ie2-lock');
      document.documentElement.classList.add('ie2-in');
    } catch (e2) {}
  }
})();
