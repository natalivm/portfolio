/**
 * Motifs pressed into a page's coloured ground, as on the Sort Journey and River Race case studies.
 *
 * JavaScript places the motifs (four sizes, each on its own offset grid; a smaller one gives way to any larger one it
 * would touch) and hands the few on screen to a fragment shader, which draws each as a signed-distance shape: the ground
 * pressed in a shade darker, with a light edge underneath. They scroll with the page and sway very slightly. Without
 * WebGL nothing is drawn and the page's CSS pattern stays; with reduced motion the motifs hold still. Once it is
 * drawing, <html> gets [data-shader] so the CSS pattern can step aside.
 */
export type PressedOptions = {
  /**
   * GLSL defining `float motif(vec2 p, float t)`: the signed distance to a motif at about 45px radius, scale 1, with y
   * pointing down; `t` (0 to 1) picks which motif. `rot`, `sdEll` (ellipse) and `sdSeg` (segment) are there to use.
   */
  motifs: string;
  /** The pressed-in shade, as 0 to 1 RGB, laid over the ground at `fillAlpha`. */
  fill: [number, number, number];
  fillAlpha?: number;
  /** The light edge under each motif. */
  rimAlpha?: number;
  /** The smallest size draws only `t` below this, for motifs too fine to read small. */
  smallKinds?: number;
};

export function pressedPattern(canvas: HTMLCanvasElement | null, o: PressedOptions) {
  const gl = canvas?.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true });
  if (!canvas || !gl) return;
  const [fr, fg, fb] = o.fill;
  const f = (n: number) => n.toFixed(3);
  const MAX = 64;

  const vert = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const frag = `
    precision mediump float;
    uniform vec2 uRes; uniform float uDpr; uniform float uTime; uniform int uCount;
    uniform vec4 uA[${MAX}];   // centre in CSS px (viewport), radius, scale
    uniform vec4 uB[${MAX}];   // angle, kind, strength, phase
    mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
    float sdEll(vec2 p, vec2 r){ float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / k1; }
    float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h); }
    ${o.motifs}
    void main(){
      vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
      vec4 col = vec4(0.0);
      for (int i = 0; i < ${MAX}; i++) {
        if (i >= uCount) break;
        vec4 a = uA[i];
        vec2 p = frag - a.xy;
        if (dot(p, p) > a.z * a.z) continue;          // nowhere near this motif
        vec4 b = uB[i];
        float sc = a.w;
        p.y -= sin(uTime * 0.45 + b.w * 0.5) * 3.0;     // a slight bob
        float ang = b.x + sin(uTime * 0.35 + b.w) * 0.08;
        float edge = 1.5 + 0.5 * sc;                     // the lit edge grows a little with the motif
        float d = motif(rot(ang) * (p / sc), b.y) * sc;
        float d2 = motif(rot(ang) * ((p - vec2(0.0, edge)) / sc), b.y) * sc;
        float inside = 1.0 - smoothstep(-0.75, 0.75, d);
        float rim = (1.0 - smoothstep(-0.75, 0.75, d2)) * (1.0 - inside);
        col += (vec4(${f(fr)}, ${f(fg)}, ${f(fb)}, 1.0) * ${f(o.fillAlpha ?? 0.2)} * inside + vec4(1.0) * ${f(o.rimAlpha ?? 0.13)} * rim) * b.z;
      }
      gl_FragColor = col;
    }`;
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
  };
  const vs = compile(gl.VERTEX_SHADER, vert), fs = compile(gl.FRAGMENT_SHADER, frag);
  if (!vs || !fs) return;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const uRes = u('uRes'), uDpr = u('uDpr'), uTime = u('uTime'), uCount = u('uCount'), uA = u('uA'), uB = u('uB');

  // ---- placement, in page coordinates (CSS px) ----
  const R = 45; // a motif's radius at scale 1, with room for its lit edge
  const LAYERS = [
    { cs: 560, ox: 0, oy: 0, s0: 1.7, s1: 2.6, pr: 0.5, seed: 1 },      // large
    { cs: 320, ox: 131, oy: 77, s0: 0.85, s1: 1.3, pr: 0.8, seed: 37 },  // medium
    { cs: 250, ox: 197, oy: 143, s0: 0.7, s1: 1.05, pr: 0.85, seed: 53 }, // medium, filling the gaps
    { cs: 180, ox: 59, oy: 211, s0: 0.38, s1: 0.62, pr: 0.5, seed: 91 }, // small: paws and bones only
  ];
  const hash = (x: number, y: number, k: number) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
  type M = { x: number; y: number; r: number; s: number; ang: number; kind: number; w: number; ph: number };
  let K = 1;
  // every motif whose cell overlaps a band of the page, larger sizes first
  const placeBand = (top: number, bottom: number, width: number) => {
    const kept: M[] = [];
    LAYERS.forEach((L, l) => {
      const cs = L.cs * K, ox = L.ox * K, oy = L.oy * K, s0 = L.s0 * K, s1 = L.s1 * K;
      const j = cs * 0.5 - R * s1 - 4; // jitter that keeps a motif inside its own cell
      for (let cy = Math.floor((top - oy) / cs); cy * cs + oy < bottom; cy++) {
        for (let cx = Math.floor((-ox - cs) / cs); cx * cs + ox < width + cs; cx++) {
          const k = L.seed;
          if (hash(cx, cy, k + 7.3) >= L.pr) continue;
          const s = s0 + (s1 - s0) * hash(cx, cy, k + 11.7);
          const m: M = {
            x: (cx + 0.5) * cs + ox + (hash(cx, cy, k) - 0.5) * 2 * j,
            y: (cy + 0.5) * cs + oy + (hash(cx, cy, k + 19.19) - 0.5) * 2 * j,
            r: R * s,
            s,
            ang: (hash(cx, cy, k + 23) - 0.5) * 2.2,
            kind: hash(cx, cy, k + 3.1) * (l === 3 ? (o.smallKinds ?? 1) : 1), // some motifs get too thin when small
            w: 0.7 + 0.3 * hash(cx, cy, k + 5.5),
            ph: hash(cx, cy, k + 29) * 40,
          };
          if (kept.some((o) => Math.hypot(o.x - m.x, o.y - m.y) < o.r + m.r + 12 * K)) continue;
          kept.push(m);
        }
      }
    });
    return kept;
  };

  const A = new Float32Array(MAX * 4), B = new Float32Array(MAX * 4);
  let dpr = 1, count = 0, band: { top: number; bottom: number; list: M[] } | null = null;
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 1.5); // soft shapes stay smooth; keeps the cost down on dense screens
    canvas.width = Math.round(innerWidth * dpr);
    canvas.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    K = innerWidth < 600 ? 0.62 : 1; // smaller and closer together on phones
    band = null;
  };
  // motifs are placed for a band larger than the screen and re-placed only when the screen nears its edge
  const visible = (y: number) => {
    const pad = 700, H = innerHeight;
    if (!band || y < band.top + pad / 2 || y + H > band.bottom - pad / 2) {
      // start the band on a large-cell boundary, so placement never depends on where the band begins
      const top = Math.floor((y - pad) / (560 * K)) * 560 * K - 560 * K, bottom = y + H + pad + 560 * K;
      band = { top, bottom, list: placeBand(top, bottom, innerWidth) };
    }
    count = 0;
    for (const m of band.list) {
      if (count >= MAX) break;
      const vy = m.y - y;
      if (vy + m.r < -8 || vy - m.r > H + 8) continue;
      A.set([m.x, vy, m.r + 6, m.s], count * 4);
      B.set([m.ang, m.kind, m.w, m.ph], count * 4);
      count++;
    }
  };

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  const draw = (now: number) => {
    visible(scrollY);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uDpr, dpr);
    gl.uniform1f(uTime, still ? 0 : (now - t0) / 1000);
    gl.uniform1i(uCount, count);
    gl.uniform4fv(uA, A);
    gl.uniform4fv(uB, B);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  size();
  addEventListener('resize', () => { size(); draw(performance.now()); });
  if (still) {
    addEventListener('scroll', () => draw(performance.now()), { passive: true });
    draw(performance.now());
  } else {
    // full rate while the page scrolls; the slow sway alone only needs about 20 frames a second
    let lastScroll = 0, lastDraw = 0;
    addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true });
    const loop = (now: number) => {
      if (!document.hidden && (now - lastScroll < 200 || now - lastDraw > 50)) {
        draw(now);
        lastDraw = now;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  document.documentElement.setAttribute('data-shader', ''); // the CSS pattern steps aside
}
