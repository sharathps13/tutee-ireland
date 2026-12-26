/* ==========================================================================
   Tutee Connect — Ireland: living hero photo
   --------------------------------------------------------------------------
   Turns the still Cliffs of Moher sunset photo into a cinemagraph with a
   WebGL shader. Only what moves in real life moves:
     - the sea swells towards the shore in perspective and glitters where the
       sun hits it; foam along the cliff foot breathes
     - the clouds drift and slowly change shape
     - the foreground grass sways in gusts of wind
     - the low sun glows a little brighter and dimmer
   The cliffs, the sea stack and the beach stay rock-still.

   Region masks (sea / sky / grass) are computed at load time from the
   photo's own colours inside hand-placed outlines of each region, so they
   follow the real edges of the cliffs. The original photo is the only
   picture used; nothing is generated.

   Without WebGL (or with only a software renderer, which would draw this on
   the CPU), with reduced motion or with data saver on, nothing here runs and
   the plain photo already in the page stays. main.js (loadHeroFx) adds this
   script only after the page has loaded and the browser is idle.

   Where the browser can hand a canvas to a worker (OffscreenCanvas), this
   same file also runs as that worker and does all the WebGL work there:
   creating the context, compiling the shader (up to a second on some GPUs),
   building the masks and drawing every frame. The page's main thread only
   loads the photo and passes on size and visibility, so scrolling and taps
   never wait for the hero. Other browsers run it on the page as before.
   ========================================================================== */
(function () {
  'use strict';

  var IN_WORKER = typeof document === 'undefined' && typeof self !== 'undefined' && typeof self.postMessage === 'function';
  var SELF_URL = !IN_WORKER && document.currentScript ? document.currentScript.src : '';

  if (!IN_WORKER) {
    var host = document.querySelector('[data-hero-fx]');
    if (!host) return;
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var conn = navigator.connection || {};
    if (reduce || conn.saveData) return;
  }

  // Same URLs as the fallback <img>'s srcset, so the browser reuses its download (except on
  // upright phones: their fallback is only a slice of the photo, and this needs all of it).
  var PHOTO = 'https://images.unsplash.com/photo-1591387091135-1bd5a83d27ab?auto=format&fit=crop&q=80&w=';
  var WIDTHS = [1280, 1920, 2560, 3400];
  var ASPECT = 6219 / 4147;
  var POS = [0.62, 0.5];      // matches the CSS object-position of the fallback
  var FOCUS = [0.74, 0.36];   // the slow camera push drifts towards the sun

  /* ------------------------------------------------------------------ *
   * Region masks
   * ------------------------------------------------------------------ */
  // Outlines in image coordinates (0..1, origin top-left). Deliberately
  // generous: the colour tests decide the real edges.
  var SEA = [[0.50, 0.352], [1.0, 0.345], [1.0, 0.600], [0.80, 0.690], [0.64, 0.800], [0.46, 0.900],
             [0.30, 0.975], [0.22, 1.0], [0.085, 1.0], [0.06, 0.82], [0.065, 0.67], [0.11, 0.59],
             [0.20, 0.535], [0.31, 0.505], [0.42, 0.493], [0.50, 0.493]];
  var GRASS = [[1.0, 0.555], [1.0, 1.0], [0.16, 1.0], [0.34, 0.935], [0.52, 0.845], [0.68, 0.745],
               [0.82, 0.665], [0.92, 0.605]];
  var GRASS_EDGE = [[0.16, 1.0], [0.34, 0.935], [0.52, 0.845], [0.68, 0.745], [0.82, 0.665], [0.92, 0.605], [1.0, 0.555]];
  var STACK = [0.555, 0.375, 0.625, 0.505];
  var TOWER = [0.392, 0.195, 0.430, 0.262]; // O'Brien's Tower on the cliff top

  function inPoly(x, y, poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function edgeY(x, pts) {
    if (x <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (x <= pts[i][0]) {
        var t = (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]);
        return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
      }
    }
    return pts[pts.length - 1][1];
  }
  function sstep(a, b, v) { var t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }
  function horizon(x) { return 0.345 + (1 - x) * 0.012; }

  // Hand control back to the browser between heavy steps, so scrolling and
  // taps stay responsive while the masks are built.
  function yieldNow() {
    return new Promise(function (r) {
      if (typeof scheduler !== 'undefined' && scheduler.yield) scheduler.yield().then(r);
      else setTimeout(r, 0);
    });
  }

  // Built in slices of rows, yielding between slices and between filter
  // passes: one long block here used to freeze the page for over a second.
  function buildMask(rgba, w, h) {
    var n = w * h, s = w / 600;                 // filter radii were tuned at 600px wide
    var R = function (r) { return Math.max(1, Math.round(r * s)); };
    var sea = new Float32Array(n), sky = new Float32Array(n), grass = new Float32Array(n);
    var row = 0, ROWS = 24;
    function rows() {
      var end = Math.min(h, row + ROWS);
      for (; row < end; row++) classifyRow(row);
      return row < h ? yieldNow().then(rows) : null;
    }
    function classifyRow(py) {
      var y = (py + 0.5) / h;
      for (var px = 0; px < w; px++) {
        var x = (px + 0.5) / w, k = py * w + px, i = k * 4;
        var r = rgba[i] / 255, g = rgba[i + 1] / 255, b = rgba[i + 2] / 255;
        var lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        var hz = horizon(x);
        if (y < hz) {
          // sky is everything above the horizon that is not dark rock
          sky[k] = sstep(0.16, 0.30, lum) * (1 - sstep(hz - 0.03, hz, y) * (x < 0.82 ? 1 : 0.6));
          if (x > TOWER[0] && x < TOWER[2] && y > TOWER[1] && y < TOWER[3]) sky[k] = 0;
        }
        if (inPoly(x, y, SEA) && y > hz + 0.006) {
          // water is blue-violet, or bright (foam, sun glitter); rock is dark green/brown
          var s = Math.max(sstep(-0.04, 0.05, b - g), sstep(0.45, 0.65, lum));
          if (x > STACK[0] && x < STACK[2] && y > STACK[1] && y < STACK[3]) s *= sstep(0.20, 0.30, lum);
          sea[k] = s;
        }
        if (inPoly(x, y, GRASS)) {
          // grass is greener than it is blue; well inside the bank it is all grass
          var gr = Math.max(sstep(-0.02, 0.06, g - b), sstep(0.03, 0.08, y - edgeY(x, GRASS_EDGE)));
          grass[k] = gr;
          sea[k] *= 1 - gr;
        }
      }
    }
    // Each remaining step is one short task; the browser gets a turn between them.
    var steps = [
      // Close small holes (shadows in the grass, dark troughs in the water),
      // then soften every edge.
      function () { close(sea, w, h, R(3)); },
      function () { close(grass, w, h, R(3)); },
      // Pull the moving sky back from the cliff tops so the sunlit rim of rock
      // never shimmers.
      function () { sky.set(pass(pass(sky, w, h, R(5), true, 'min'), w, h, R(5), false, 'min')); },
      function () { boxBlur(sea, w, h, R(2)); boxBlur(sea, w, h, R(2)); },
      function () { boxBlur(sky, w, h, R(2)); boxBlur(sky, w, h, R(2)); },
      function () { boxBlur(grass, w, h, R(2)); boxBlur(grass, w, h, R(2)); }
    ];
    function next() {
      if (steps.length) { steps.shift()(); return yieldNow().then(next); }
      var out = new Uint8Array(n * 4);
      for (var j = 0; j < n; j++) {
        out[j * 4] = Math.round(sea[j] * 255);
        out[j * 4 + 1] = Math.round(sky[j] * 255);
        out[j * 4 + 2] = Math.round(grass[j] * 255);
        out[j * 4 + 3] = 255;
      }
      return out;
    }
    return Promise.resolve().then(rows).then(next);
  }

  function pass(src, w, h, rad, horiz, pick) {
    var dst = new Float32Array(src.length);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = pick === 'max' ? 0 : 1;
      for (var k = -rad; k <= rad; k++) {
        var xx = horiz ? x + k : x, yy = horiz ? y : y + k;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        var s = src[yy * w + xx];
        v = pick === 'max' ? Math.max(v, s) : Math.min(v, s);
      }
      dst[y * w + x] = v;
    }
    return dst;
  }
  function close(c, w, h, rad) {
    var t = pass(pass(c, w, h, rad, true, 'max'), w, h, rad, false, 'max');
    t = pass(pass(t, w, h, rad, true, 'min'), w, h, rad, false, 'min');
    c.set(t);
  }
  function boxBlur(c, w, h, rad) {
    var tmp = new Float32Array(c.length), x, y, k, s, n;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0;
      for (k = -rad; k <= rad; k++) { var xx = x + k; if (xx >= 0 && xx < w) { s += c[y * w + xx]; n++; } }
      tmp[y * w + x] = s / n;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      s = 0; n = 0;
      for (k = -rad; k <= rad; k++) { var yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; } }
      c[y * w + x] = s / n;
    }
  }

  /* ------------------------------------------------------------------ *
   * Shader
   * ------------------------------------------------------------------ */
  var VS = 'attribute vec2 aPos; varying vec2 vUv;' +
    'void main(){ vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }';

  var FS = [
    'precision highp float;',
    'uniform sampler2D uImg; uniform sampler2D uMask;',
    'uniform vec2 uRes; uniform float uTime; uniform float uAspect; uniform vec2 uPos; uniform vec2 uFocus; uniform float uZoom;',
    'varying vec2 vUv;',
    // 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT)
    'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
    'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
    'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
    'float snoise(vec3 v){',
    ' const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);',
    ' vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);',
    ' vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);',
    ' vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;',
    ' i=mod289(i);',
    ' vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
    ' float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;',
    ' vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);',
    ' vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);',
    ' vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);',
    ' vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));',
    ' vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
    ' vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);',
    ' vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));',
    ' p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;',
    ' vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;',
    ' return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));',
    '}',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'vec2 coverUv(vec2 uv){',
    ' float ca = uRes.x / uRes.y;',
    ' vec2 s = ca > uAspect ? vec2(1.0, uAspect / ca) : vec2(ca / uAspect, 1.0);',
    ' vec2 p = uv * s + (1.0 - s) * uPos;',
    ' return (p - uFocus) / uZoom + uFocus;',
    '}',
    'void main(){',
    ' vec2 uv = coverUv(vUv);',
    ' vec4 m = texture2D(uMask, uv);',
    ' float t = uTime;',
    ' vec3 col = texture2D(uImg, uv).rgb;',
    ' float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));',

    // ---- Sea: a gentle swell on a perspective ground plane, rolling shorewards.
    // Seen from a cliff top, waves read as slow; detail shrinks towards the horizon.
    ' if (m.r > 0.002) {',
    '  float dy = max(uv.y - 0.345, 0.0035);',
    '  vec2 w = vec2((uv.x - 0.62) / dy, 1.0 / dy);',
    '  float n1 = snoise(vec3(w.x * 0.35, w.y * 1.15 + t * 0.20, t * 0.10));',
    '  float n2 = snoise(vec3(w.x * 0.9 + 3.7, w.y * 2.6 + t * 0.34, t * 0.16));',
    '  float n3 = snoise(vec3(w.x * 2.2 - 1.3, w.y * 5.5 + t * 0.52, t * 0.24));',
    '  vec2 seaOff = vec2(n1 * 0.55 + n2 * 0.30 + n3 * 0.15, (n1 * 0.6 - n2 * 0.25 + n3 * 0.15) * 0.65);',
    '  seaOff *= 0.0055 * dy * smoothstep(0.0, 0.03, dy);',
    // never pull rock into the water: scale by the mask where we would sample from
    '  seaOff *= texture2D(uMask, uv + seaOff).r * m.r;',
    '  col = texture2D(uImg, uv + seaOff).rgb;',
    // crests catch a touch more light than troughs
    '  col *= 1.0 + n2 * 0.035 * m.r * smoothstep(0.0, 0.08, dy);',
    // sun glitter: sharp sparkles only where the water is already lit
    '  float sp = snoise(vec3(w.x * 4.5, w.y * 9.0, t * 1.4));',
    '  sp = smoothstep(0.58, 0.93, sp) * smoothstep(0.42, 0.78, lum) * smoothstep(0.012, 0.06, dy);',
    '  col += sp * m.r * vec3(1.0, 0.86, 0.62) * 0.5;',
    // foam along the cliff foot swells and fades with the sets of waves
    '  float foam = m.r * smoothstep(0.55, 0.8, lum) * (1.0 - smoothstep(0.30, 0.45, uv.x));',
    '  col += foam * 0.06 * (0.5 + 0.5 * sin(t * 0.8 + w.y * 0.9 + n1 * 2.0));',
    ' }',

    // ---- Sky: clouds drift right and slowly reshape. Two-phase flow so the
    // drift never jumps; distant clouds near the horizon barely move.
    ' if (m.g > 0.002) {',
    '  float far = smoothstep(0.30, 0.13, uv.y);',
    '  float ph = fract(t / 34.0); float phB = fract(ph + 0.5);',
    '  float wA = 1.0 - abs(1.0 - 2.0 * ph);',
    '  vec2 morph = vec2(snoise(vec3(uv * vec2(2.4, 3.2), t * 0.025)), snoise(vec3(uv * vec2(2.4, 3.2) + 9.0, t * 0.025))) * 0.0032;',
    '  vec2 cdir = vec2(1.0, 0.06) * 0.010;',
    '  vec2 skyA = uv + (-cdir * ph + morph) * far;',
    '  vec2 skyB = uv + (-cdir * phB + morph) * far;',
    '  float kA = texture2D(uMask, skyA).g; float kB = texture2D(uMask, skyB).g;',
    '  vec3 skyCol = mix(texture2D(uImg, skyB).rgb, texture2D(uImg, skyA).rgb, wA);',
    // only use displaced sky where the source is sky too, so cliffs never smear upward
    '  float ok = min(kA, kB);',
    '  col = mix(col, skyCol, smoothstep(0.35, 1.0, m.g) * ok * ok);',
    ' }',

    // ---- Grass: gusts roll across the bank, blades flutter within them
    ' if (m.b > 0.002) {',
    '  float gust = 0.5 + 0.5 * snoise(vec3(uv.x * 1.6 - t * 0.32, uv.y * 1.6, t * 0.08));',
    '  float sway = sin(t * 1.9 + uv.x * 11.0 + uv.y * 5.0 + snoise(vec3(uv * 7.0, t * 0.35)) * 2.2);',
    '  float flutter = snoise(vec3(uv * vec2(60.0, 40.0), t * 1.6));',
    '  vec2 gOff = vec2(sway * (0.0011 + 0.0016 * gust) + flutter * 0.00035, abs(sway) * 0.00025);',
    '  gOff *= texture2D(uMask, uv + gOff).b * m.b;',
    '  col = mix(col, texture2D(uImg, uv + gOff).rgb, step(0.002, m.b));',
    ' }',

    // the low sun breathes, very slightly
    ' vec2 sd = (uv - vec2(0.965, 0.29)) * vec2(1.0, 1.6);',
    ' float sun = exp(-dot(sd, sd) * 28.0);',
    ' col += vec3(1.0, 0.70, 0.40) * sun * (0.04 + 0.025 * sin(t * 0.55)) * (m.g + 0.5 * m.r);',
    // fine film grain hides any banding from the displacement
    ' col += (hash(gl_FragCoord.xy + fract(t) * 91.0) - 0.5) * 0.016;',
    ' gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');


  /* ------------------------------------------------------------------ *
   * Sizing (shared by the page and the worker)
   * ------------------------------------------------------------------ */
  // Touch devices get a smaller drawing buffer: the photo sits under a shade and
  // moves slowly, so the softer canvas is invisible but the GPU saving is not.
  function bufferSize(hostW, hostH, devicePixels, coarse) {
    var dpr = Math.min(devicePixels || 1, coarse ? 1 : 1.5);
    var budget = coarse ? 900000 : 2400000;
    var w = Math.max(1, Math.round(hostW * dpr));
    var h = Math.max(1, Math.round(hostH * dpr));
    // keep the pixel budget sane on very large screens
    var scale = Math.min(1, Math.sqrt(budget / (w * h)));
    return { w: Math.round(w * scale), h: Math.round(h * scale) };
  }

  // Pick a photo width that keeps the visible crop sharp.
  function photoWidth(dims) {
    var ca = dims.w / dims.h;
    var visibleFrac = ca > ASPECT ? 1 : ca / ASPECT;
    var need = dims.w / visibleFrac * 1.1;
    for (var i = 0; i < WIDTHS.length; i++) { if (WIDTHS[i] >= need) return WIDTHS[i]; }
    return WIDTHS[WIDTHS.length - 1];
  }

  /* ------------------------------------------------------------------ *
   * Renderer: everything that touches WebGL. `canvas` is the page's canvas
   * or, in the worker, the OffscreenCanvas handed over by the page. `env`:
   *   box()        the hero's size in CSS pixels, { w, h }
   *   dpr, coarse  device pixel ratio and whether the pointer is a finger
   *   raf, caf     the frame clock of whichever thread draws
   *   poll(f)      calls f again soon (while the shader compiles)
   *   canvas2d(w, h)  a scratch 2D canvas for reading the photo's pixels
   *   firstFrame() called once the first frame is on the canvas
   *   lost()       called if the GPU drops the context
   * Returns null without a hardware-accelerated WebGL context.
   * ------------------------------------------------------------------ */
  function createRenderer(canvas, env) {
    // A software renderer would draw this full-screen shader on the CPU, at
    // the cost of every other frame on the page: keep the still photo then.
    var attrs = { alpha: false, antialias: false, premultipliedAlpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true };
    var gl = canvas.getContext('webgl', attrs) || (!IN_WORKER && canvas.getContext('experimental-webgl', attrs));
    if (!gl) return null;

    // Compile and link are only queued here. Asking for COMPILE_STATUS or
    // LINK_STATUS straight away makes the page wait for the GPU driver to finish
    // compiling this large shader, which froze it for about a second. With
    // KHR_parallel_shader_compile we poll once a frame until the driver is done.
    function shader(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s);
      return s;
    }
    var vs = shader(gl.VERTEX_SHADER, VS), fs = shader(gl.FRAGMENT_SHADER, FS);
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    var parallel = gl.getExtension('KHR_parallel_shader_compile');

    function whenLinked() {
      return new Promise(function (resolve) {
        (function check() {
          if (parallel && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) { env.poll(check); return; }
          var ok = gl.getProgramParameter(prog, gl.LINK_STATUS);
          if (!ok && typeof console !== 'undefined') console.warn(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(prog));
          resolve(ok);
        })();
      });
    }

    var U = {};
    function setupProgram() {
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      var aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      ['uImg', 'uMask', 'uRes', 'uTime', 'uAspect', 'uPos', 'uFocus', 'uZoom'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
      gl.uniform1i(U.uImg, 0); gl.uniform1i(U.uMask, 1);
      gl.uniform1f(U.uAspect, ASPECT);
      gl.uniform2f(U.uPos, POS[0], POS[1]);
      gl.uniform2f(U.uFocus, FOCUS[0], FOCUS[1]);
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
    }

    function texture(unit) {
      var tx = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tx);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return tx;
    }

    function size() {
      var b = env.box();
      var d = bufferSize(b.w, b.h, env.dpr, env.coarse);
      if (canvas.width !== d.w || canvas.height !== d.h) {
        canvas.width = d.w; canvas.height = d.h;
        gl.viewport(0, 0, d.w, d.h);
        if (U.uRes) gl.uniform2f(U.uRes, d.w, d.h);
      }
      return d;
    }
    size();

    // `photo`: the decoded photo (or a promise of it). Upload it, then build
    // the masks from a small copy: they are blurred anyway, so 360px is plenty.
    function prepare(photo) {
      var MW = 360, MH = Math.round(MW / ASPECT);
      return whenLinked().then(function (ok) {
        if (!ok) throw new Error('shader');
        setupProgram();
        return photo;
      }).then(function (src) {
        texture(0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
        var cx = env.canvas2d(MW, MH).getContext('2d', { willReadFrequently: true });
        cx.drawImage(src, 0, 0, MW, MH);
        var data = cx.getImageData(0, 0, MW, MH).data;
        // the GPU has its own copy now; free the decoded photo early
        if (src && typeof src.close === 'function') src.close();
        return yieldNow().then(function () { return buildMask(data, MW, MH); });
      }).then(function (mask) {
        texture(1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, MW, MH, 0, gl.RGBA, gl.UNSIGNED_BYTE, mask);
      });
    }

    var running = false, raf = 0, shown = false, t0 = performance.now();
    function draw(t) {
      // slow 70s push in and out, like a locked-off camera on a long lens
      var zoom = 1.025 + 0.045 * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI / 70));
      gl.uniform1f(U.uZoom, zoom);
      gl.uniform1f(U.uTime, t);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }
    var last = 0;
    function frame(now) {
      raf = 0;
      if (!running) return;
      // 30 fps is plenty for slow natural motion and halves the GPU work
      if (now - last < 32) { raf = env.raf(frame); return; }
      last = now;
      size();
      draw((now - t0) / 1000);
      if (!shown) { shown = true; env.firstFrame(); }
      raf = env.raf(frame);
    }
    function play() { if (running) return; running = true; raf = env.raf(frame); }
    function pause() { running = false; if (raf) env.caf(raf); raf = 0; }
    // Inspection hook: render a given moment and read it back (used to verify
    // that only sea, sky and grass move). Costs nothing unless called.
    function snapshot(t) {
      var d = size();
      draw(t);
      var px = new Uint8Array(d.w * d.h * 4);
      gl.readPixels(0, 0, d.w, d.h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { w: d.w, h: d.h, data: px };
    }
    function onLost(e) { e.preventDefault(); pause(); env.lost(); }
    canvas.addEventListener('webglcontextlost', onLost);
    return { prepare: prepare, play: play, pause: pause, snapshot: snapshot };
  }

  /* ------------------------------------------------------------------ *
   * Worker side: draws on the OffscreenCanvas the page handed over
   * ------------------------------------------------------------------ */
  if (IN_WORKER) {
    var hasRaf = typeof self.requestAnimationFrame === 'function';
    var wr = null, wbox = { w: 1, h: 1 };
    var wenv = {
      box: function () { return wbox; },
      dpr: 1, coarse: false,
      raf: hasRaf ? function (f) { return self.requestAnimationFrame(f); } : function (f) { return setTimeout(function () { f(performance.now()); }, 16); },
      caf: hasRaf ? function (id) { self.cancelAnimationFrame(id); } : function (id) { clearTimeout(id); },
      // the canvas is not on the page yet while the shader compiles, so poll on a timer
      poll: function (f) { setTimeout(f, 16); },
      canvas2d: function (w, h) { return new OffscreenCanvas(w, h); },
      firstFrame: function () { self.postMessage({ type: 'on' }); },
      lost: function () { self.postMessage({ type: 'lost' }); }
    };
    // Can this browser draw WebGL on an OffscreenCanvas at all? If it can, but
    // gave no accelerated context above, the page keeps the still photo; if it
    // cannot, the page draws the hero itself instead.
    var workerWebGL = function () {
      try { return !!new OffscreenCanvas(1, 1).getContext('webgl'); } catch (err) { return false; }
    };
    self.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'init') {
        wbox = { w: m.w, h: m.h };
        wenv.dpr = m.dpr; wenv.coarse = m.coarse;
        try { wr = createRenderer(m.canvas, wenv); } catch (err) { wr = null; }
        if (!wr) { self.postMessage({ type: 'fail', here: !workerWebGL() }); self.close(); }
        else self.postMessage({ type: 'gpu' });
        return;
      }
      if (!wr) return;
      if (m.type === 'size') wbox = { w: m.w, h: m.h };
      else if (m.type === 'photo') {
        wr.prepare(m.photo).then(function () { self.postMessage({ type: 'ready' }); },
          function () { self.postMessage({ type: 'fail', here: false }); });
      }
      else if (m.type === 'play') wr.play();
      else if (m.type === 'pause') wr.pause();
      else if (m.type === 'snapshot') {
        var s = wr.snapshot(m.t);
        self.postMessage({ type: 'snapshot', id: m.id, w: s.w, h: s.h, data: s.data }, [s.data.buffer]);
      }
    };
    return;
  }

  /* ------------------------------------------------------------------ *
   * Page side
   * ------------------------------------------------------------------ */
  var coarse = window.matchMedia('(pointer: coarse)').matches;
  var dpr = window.devicePixelRatio || 1;
  // The host's size is cached and refreshed by a ResizeObserver: reading
  // clientWidth inside the 30 fps draw loop forced a layout on every frame.
  var hostW = host.clientWidth, hostH = host.clientHeight, onHostSize = null;
  if ('ResizeObserver' in window) {
    new ResizeObserver(function (en) {
      var r = en[0].contentRect; hostW = r.width; hostH = r.height;
      if (onHostSize) onHostSize();
    }).observe(host);
  }
  function box() {
    if (!('ResizeObserver' in window)) { hostW = host.clientWidth; hostH = host.clientHeight; }
    return { w: hostW, h: hostH };
  }
  var width = photoWidth(bufferSize(hostW, hostH, dpr, coarse));

  // Nothing here is needed for the first paint (the still photo is already on
  // screen), so it waits until the page has loaded and the browser is idle.
  function whenIdle(fn) {
    var go = function () { ('requestIdleCallback' in window) ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 300); };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once: true });
  }

  // The photo is fetched only once there is a GPU to draw it with: without one
  // it was up to 500 KB downloaded and decoded for a canvas that never appears.
  var img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  // createImageBitmap decodes the photo itself. Calling img.decode() first only
  // decoded it twice (measured at 2560px: 91 ms in all instead of 49).
  function decoded() {
    return new Promise(function (resolve) {
      img.onload = function () { whenIdle(function () { resolve(img); }); };
      whenIdle(function () { img.src = PHOTO + width; });
    }).then(function (im) { return window.createImageBitmap ? createImageBitmap(im) : im; });
  }

  function newCanvas() {
    var c = document.createElement('canvas');
    c.className = 'hero__fx';
    c.setAttribute('aria-hidden', 'true');
    return c;
  }

  // Runs the hero once its first frame can be drawn: shows the canvas and plays
  // it only while the hero is on screen and the tab is visible.
  var visible = true;
  function start(canvas, ctl) {
    function sync() { (visible && !document.hidden) ? ctl.play() : ctl.pause(); }
    host.appendChild(canvas);
    sync();
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; sync(); }).observe(host);
    }
    document.addEventListener('visibilitychange', sync);
  }

  // On the page's own thread: browsers that cannot draw WebGL in a worker.
  function runHere() {
    var canvas = newCanvas();
    var r = createRenderer(canvas, {
      box: box, dpr: dpr, coarse: coarse,
      raf: function (f) { return requestAnimationFrame(f); },
      caf: function (id) { cancelAnimationFrame(id); },
      poll: function (f) { requestAnimationFrame(f); },
      canvas2d: function (w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
      firstFrame: function () { canvas.classList.add('is-on'); },
      lost: function () { canvas.remove(); }
    });
    if (!r) return;
    window.TC_heroFx = { snapshot: function (t) { return r.snapshot(t); } };
    r.prepare(decoded().catch(function () { return img; }))
      .then(function () { start(canvas, r); })
      .catch(function () { /* cross-origin or GPU trouble: keep the still photo */ });
  }

  // In a worker: the page only forwards the photo, the hero's size and whether
  // it is visible. Returns false if the canvas cannot be handed over.
  function runInWorker() {
    var canvas = newCanvas(), worker, off;
    if (!SELF_URL || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
        typeof canvas.transferControlToOffscreen !== 'function') return false;
    try {
      off = canvas.transferControlToOffscreen();
      worker = new Worker(SELF_URL);
    } catch (err) { return false; }
    var done = false, snaps = {}, snapId = 0;
    function end(here) {
      if (done) return;
      done = true;
      worker.terminate();
      canvas.remove();
      if (here) runHere();
    }
    worker.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'gpu') sendPhoto();
      else if (m.type === 'ready') {
        start(canvas, {
          play: function () { worker.postMessage({ type: 'play' }); },
          pause: function () { worker.postMessage({ type: 'pause' }); }
        });
      }
      else if (m.type === 'on') canvas.classList.add('is-on');
      else if (m.type === 'lost') end(false);
      else if (m.type === 'fail') end(m.here);
      else if (m.type === 'snapshot' && snaps[m.id]) { snaps[m.id]({ w: m.w, h: m.h, data: m.data }); delete snaps[m.id]; }
    };
    // the worker script could not start (blocked or failed): draw on the page
    worker.onerror = function () { end(true); };
    worker.postMessage({ type: 'init', canvas: off, w: hostW, h: hostH, dpr: dpr, coarse: coarse }, [off]);
    onHostSize = function () { if (!done) worker.postMessage({ type: 'size', w: hostW, h: hostH }); };
    function sendPhoto() {
      decoded().then(function (bmp) {
        if (done) { if (bmp.close) bmp.close(); return; }
        worker.postMessage({ type: 'photo', photo: bmp }, bmp.close ? [bmp] : []);
      }).catch(function () { end(false); });
    }
    // Inspection hook; in the worker the frame comes back as a promise.
    window.TC_heroFx = {
      snapshot: function (t) {
        return new Promise(function (resolve) {
          var id = ++snapId; snaps[id] = resolve;
          worker.postMessage({ type: 'snapshot', id: id, t: t });
        });
      }
    };
    return true;
  }

  if (!runInWorker()) runHere();
})();
