/**
 * Crosslight, the playable level: a night flight over still water, through arches of light. Cut-glass
 * darts come out of the dark, each pointing the way it wants to be swept; two ribbons of light, one
 * for each hand, do the sweeping. The scene only draws and judges; the display around it (score,
 * streak, energy, results) is Stage.astro, told what happens through `Events`.
 *
 * One pointer carries both ribbons side by side. Two fingers get a ribbon each. On a keyboard W A S D
 * sweep the left ribbon and the arrows the right one. `auto` plays by itself.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { type Chart, type Mark, type Song } from './song';

export type Look = { left: string; right: string; world: number; calm: boolean; sparks: boolean; speed: number };
export type Rules = { auto: boolean; ghost: boolean; fade: boolean; strict: boolean };
export type Cut = { hand: 0 | 1; pts: number; swing: number; follow: number; centre: number; t: number };
export type Events = {
  cut: (c: Cut, sx: number, sy: number) => void;
  miss: (hand: 0 | 1, sx: number, sy: number, wrong: boolean) => void;
  knock: (what: 'knot' | 'sheet') => void;
};

const COL = 0.74, ROW = 0.64, BASE = 0.72;
const cx = (x: number) => (x - 1.5) * COL;
const cy = (y: number) => BASE + y * ROW;
const EARLY = 0.15, LATE = 0.17; // seconds either side of the beat in which a sweep counts
const LIVE = 3.2; // seconds a target is in the air
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

type Live = Mark & { done: boolean; obj?: THREE.Group; ring?: THREE.Mesh };
type Shard = { p: THREE.Vector3; v: THREE.Vector3; r: THREE.Vector3; w: THREE.Vector3; life: number; s: number; hand: number };

/** A cut-glass dart: flat facets from an outline round a raised point. */
const gem = (outline: number[][], depth: number, peak = [0, 0.03]) => {
  const pos: number[] = [], col: number[] = [];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length];
    for (const z of [depth, -depth]) {
      pos.push(a[0], a[1], 0, ...(z > 0 ? [b[0], b[1], 0, peak[0], peak[1], z] : [peak[0], peak[1], z, b[0], b[1], 0]));
      const light = 0.34 + 0.5 * Math.abs(Math.sin(i * 1.9 + 0.7));
      for (let k = 0; k < 3; k++) { const v = light + ((z > 0 ? k === 2 : k === 1) ? 0.5 : 0); col.push(v, v, v); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
};
const DART = [[0, 0.36], [0.27, -0.06], [0.2, -0.24], [0, -0.13], [-0.2, -0.24], [-0.27, -0.06]];
const ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832 + 0.39) * 0.27, Math.sin((i / 8) * 6.2832 + 0.39) * 0.27]);
const loop = (o: number[][], z = 0) => new THREE.BufferGeometry().setFromPoints([...o, o[0]].map(([x, y]) => new THREE.Vector3(x, y, z)));

const NOISE = `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`;

export class Level {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.05, 260);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private world = new THREE.Group(); // turns in the 90 and 360 modes
  private marks: Live[];
  private knots: { t: number; x: number; y: number; done: boolean; obj?: THREE.Object3D }[];
  private sheets: { t: number; len: number; x: number; hit: boolean; obj: THREE.Mesh }[];
  private tint: [THREE.Color, THREE.Color];
  private uni: Record<string, THREE.IUniform>;
  private arches: THREE.Mesh[] = [];
  private stems?: THREE.InstancedMesh;
  private geo = { dart: gem(DART, 0.15), round: gem(ROUND, 0.17, [0, 0]), dartLine: loop(DART), roundLine: loop(ROUND), shard: gem([[0, 0.1], [0.07, -0.05], [-0.06, -0.06]], 0.04), ring: new THREE.RingGeometry(0.37, 0.392, 48), knot: new THREE.IcosahedronGeometry(0.2, 0) };
  private gemMat: THREE.MeshBasicMaterial[];
  private lineMat: THREE.LineBasicMaterial[];
  private shards: Shard[] = [];
  private shardMesh: THREE.InstancedMesh;
  private dust: THREE.Points;
  private ribbons: { mesh: THREE.Mesh; head: THREE.Sprite; trail: THREE.Vector3[]; tip: THREE.Vector3; path: { t: number; x: number; y: number }[] }[] = [];
  private aim = [new THREE.Vector2(-0.3, 1.3), new THREE.Vector2(0.3, 1.3)];
  private touches = new Map<number, number>();
  private moved = false; // a finger left while another stayed: the hands are about to change places
  private flick: ({ t: number; m: Live } | null)[] = [null, null];
  private pending: { cut: Cut; x: number; y: number; a: number; sx: number; sy: number }[] = [];
  private ripples = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, -9));
  private rip = 0;
  private lean = new THREE.Vector2();
  private kick = 0;
  private shake = 0;
  private last = 0;
  private slow = 0;
  private scale = 1;
  private W = 1;
  private H = 1;
  private off: (() => void)[] = [];
  private M = new THREE.Matrix4();
  private Q = new THREE.Quaternion();
  private E = new THREE.Euler();
  private S = new THREE.Vector3();
  combo = 0;
  dim = 0; // 1 when the level is lost: the light goes out
  over = false;
  held = false; // paused: nothing is judged until the music moves again
  pointer: 'mouse' | 'touch' | 'keys' | 'auto' = 'auto';

  constructor(private canvas: HTMLCanvasElement, private song: Song, private plan: Chart, private look: Look, public rules: Rules, private on: Events) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x02040a);
    this.tint = [new THREE.Color(look.left), new THREE.Color(look.right)];
    this.marks = plan.marks.map((m) => ({ ...m, done: false }));
    this.knots = plan.knots.map((k) => ({ ...k, done: false }));
    this.uni = { uT: { value: 0 }, uBeat: { value: 0 }, uPow: { value: 0 }, uDim: { value: 0 }, uL: { value: this.tint[0] }, uR: { value: this.tint[1] }, uRip: { value: this.ripples }, uTravel: { value: 0 } };
    this.scene.add(this.world);
    this.gemMat = this.tint.map((c) => new THREE.MeshBasicMaterial({ color: c, vertexColors: true, transparent: true, side: THREE.DoubleSide }));
    this.lineMat = this.tint.map((c) => new THREE.LineBasicMaterial({ color: c.clone().lerp(new THREE.Color('#fff'), 0.72), transparent: true }));
    this.sky();
    this.water();
    this.arch();
    this.sheets = plan.sheets.map((s) => {
      const long = s.len * this.pace;
      const obj = new THREE.Mesh(new THREE.BoxGeometry(COL * 1.1, 2.7, long), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.uni,
        vertexShader: 'varying vec3 vP; varying vec2 vUv; varying float vZ; void main(){ vUv = uv; vP = position; vZ = (modelMatrix*vec4(position,1.0)).z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'varying vec3 vP; varying vec2 vUv; varying float vZ; uniform float uT; void main(){ vec2 e = min(vUv, 1.0-vUv); float edge = smoothstep(0.03, 0.0, min(e.x*2.0, e.y)); float s = 0.5+0.5*sin(vP.z*7.0+vP.y*2.0-uT*3.0); gl_FragColor = vec4(mix(vec3(0.35,0.7,0.8), vec3(1.0), edge), (0.04+0.04*s+edge*0.26)*smoothstep(1.5,-2.0,vZ)); }',
      }));
      obj.position.set(cx(s.x), 1.35, -99);
      obj.visible = false;
      this.world.add(obj);
      return { ...s, hit: false, obj };
    });
    this.shardMesh = new THREE.InstancedMesh(this.geo.shard, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 220);
    this.shardMesh.frustumCulled = false;
    for (let i = 0; i < 220; i++) this.shardMesh.setColorAt(i, this.tint[0]);
    this.scene.add(this.shardMesh);
    this.dust = this.motes();
    for (const h of [0, 1]) this.ribbon(h);

    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.75, 0.62, 0.3);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.size();
    this.listen();
  }

  private get pace() { return this.look.speed; } // units a second

  /* ---------- the place ---------- */

  private sky() {
    // curtains of light over the horizon: the left hand's colour on one side, the right hand's on the other
    const m = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, uniforms: this.uni,
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `varying vec3 vP; uniform float uT,uBeat,uPow,uDim; uniform vec3 uL,uR; ${NOISE}
        void main(){
          float a = atan(vP.x, -vP.z), h = max(vP.y, 0.0);
          float side = smoothstep(-0.75, 0.75, a);
          vec3 col = mix(vec3(0.008,0.014,0.035), vec3(0.012,0.045,0.07), exp(-h*7.0));
          float light = 0.0;
          for (int i = 0; i < 3; i++) {
            float k = float(i);
            float w = noise(vec2(a*2.3 + k*7.0 + uT*0.05, uT*0.07 + k));
            float foot = 0.05 + 0.17*w + 0.05*k;
            float rays = 0.45 + 0.75*noise(vec2(a*34.0 + k*11.0 + w*9.0, uT*0.35));
            float band = smoothstep(foot-0.018, foot+0.012, h) * exp(-(h-foot)*(9.0 - 4.0*uPow));
            light += band * rays * smoothstep(0.32, 0.75, noise(vec2(a*1.6 - uT*0.04 + k*3.0, k*5.0)));
          }
          col += mix(uL, uR, side) * light * (0.22 + 0.24*uPow + 0.14*uBeat);
          col += mix(uL, uR, side) * exp(-h*26.0) * (0.10 + 0.16*uPow);
          float s = hash(floor(vec2(a*190.0, vP.y*190.0)));
          col += vec3(0.8,0.92,1.0) * step(0.9972, s) * smoothstep(0.05,0.3,h) * (0.35+0.3*sin(uT*2.0+s*900.0));
          gl_FragColor = vec4(col * (1.0-0.8*uDim), 1.0);
        }`,
    }));
    this.scene.add(m);
  }

  private water() {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.ShaderMaterial({
      uniforms: this.uni,
      vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vP; uniform float uT,uBeat,uPow,uDim,uTravel; uniform vec3 uL,uR; uniform vec3 uRip[6]; ${NOISE}
        void main(){
          float d = -vP.z; vec2 q = vec2(vP.x, vP.z - uTravel);
          float wav = noise(q*vec2(1.6,0.7)+uT*0.3)*0.6 + noise(q*vec2(5.0,1.6)-uT*0.4)*0.4;
          float side = smoothstep(-2.6, 2.6, vP.x + (wav-0.5)*1.6);
          vec3 tint = mix(uL, uR, side);
          float far = smoothstep(4.0, 90.0, d);
          vec3 col = vec3(0.004,0.010,0.020);
          col += tint * far * smoothstep(0.42,0.8,wav) * (0.16+0.3*uPow+0.12*uBeat); // the sky, broken on the surface
          float lane = exp(-abs(abs(vP.x)-1.62)*26.0);
          col += tint * lane * (0.55+0.5*uBeat) * exp(-d*0.03);                       // the two banks of the course
          col += tint * exp(-abs(vP.x)*1.1) * smoothstep(0.5,0.85,wav) * 0.09;
          for (int i = 0; i < 6; i++) { // a ring where each target breaks
            float age = uT - uRip[i].z; if (age < 0.0 || age > 1.6) continue;
            float r = length(vP.xz - uRip[i].xy);
            col += mix(tint, vec3(1.0), 0.3) * exp(-abs(r-age*3.4)*13.0) * (1.0-age/1.6) * 0.8;
          }
          col = mix(col, tint*0.05, smoothstep(70.0,120.0,d));
          gl_FragColor = vec4(col*(1.0-0.85*uDim), 1.0);
        }`,
    }));
    m.rotation.x = -Math.PI / 2;
    this.scene.add(m);
  }

  private arch() {
    const mat = (flip: number) => new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.uni, uFlip: { value: flip } },
      vertexShader: '#include <common>\n varying vec3 vW; void main(){ vec4 p = vec4(position,1.0);\n #ifdef USE_INSTANCING\n p = instanceMatrix*p;\n #endif\n vec4 w = modelMatrix*p; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform float uT,uBeat,uPow,uDim,uFlip,uTravel; uniform vec3 uL,uR;
        void main(){ float d = -vW.z;
          float wave = exp(-abs(mod(d*0.055 + uT*0.55, 1.0)-0.5)*9.0);
          vec3 c = mix(uL,uR,smoothstep(-1.4,1.4,vW.x));
          float a = (0.3 + 0.35*uBeat + 0.75*uPow*wave) * smoothstep(110.0,20.0,d) * smoothstep(-3.0,3.0,d);
          a *= mix(1.0, 0.3*smoothstep(-5.0,0.0,vW.y), uFlip);
          gl_FragColor = vec4(mix(c, vec3(1.0), 0.25*uBeat), a*(1.0-uDim)); }`,
    });
    const up = mat(0), down = mat(1);
    const w = this.look.world;
    if (w === 1) {
      // reeds: stems of light on both banks that play like a level meter
      this.stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.022, 0.03, 1, 5), up, 200);
      this.stems.frustumCulled = false;
      const mirror = new THREE.InstancedMesh(this.stems.geometry, down, 200);
      mirror.instanceMatrix = this.stems.instanceMatrix;
      mirror.scale.y = -1;
      mirror.frustumCulled = false;
      this.world.add(this.stems, mirror);
      return;
    }
    const pointed = new THREE.CatmullRomCurve3([[-3.1, 0], [-3.2, 1.5], [-2.2, 3.4], [0, 5.4], [2.2, 3.4], [3.2, 1.5], [3.1, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'catmullrom', 0.3);
    const g = w === 2 ? new THREE.TubeGeometry(pointed, 60, 0.026, 5) : new THREE.TorusGeometry(3.5, 0.024, 5, 64, Math.PI);
    for (let i = 0; i < 22; i++) {
      const a = new THREE.Mesh(g, up), b = new THREE.Mesh(g, down);
      b.scale.y = -1;
      a.add(b); // its reflection
      a.frustumCulled = b.frustumCulled = false;
      this.arches.push(a);
      this.world.add(a);
    }
  }

  private motes() {
    const n = 260, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 16; p[i * 3 + 1] = Math.random() * 7; p[i * 3 + 2] = -Math.random() * 50; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xbfe8ff, size: 0.035, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    pts.frustumCulled = false;
    this.world.add(pts);
    return pts;
  }

  private ribbon(h: number) {
    const N = 22, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    const k = new Float32Array(N * 2), idx: number[] = [];
    for (let i = 0; i < N; i++) { k[i * 2] = k[i * 2 + 1] = 1 - i / (N - 1); if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); }
    g.setAttribute('k', new THREE.BufferAttribute(k, 1));
    g.setIndex(idx);
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: this.tint[h] }, uDim: this.uni.uDim },
      vertexShader: 'attribute float k; varying float v; void main(){ v = k; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'varying float v; uniform vec3 c; uniform float uDim; void main(){ gl_FragColor = vec4(mix(c, vec3(1.0), v*v*v*0.8), v*v*(1.0-uDim)); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d')!;
    const rg = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, '#fff'); rg.addColorStop(0.18, '#fff'); rg.addColorStop(0.34, 'rgb(255 255 255 / 0.32)'); rg.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = rg; c.fillRect(0, 0, 64, 64);
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), color: this.tint[h].clone().lerp(new THREE.Color('#fff'), 0.35), blending: THREE.AdditiveBlending, depthTest: false, transparent: true }));
    head.scale.setScalar(0.3);
    head.renderOrder = 6;
    this.scene.add(mesh, head);
    const tip = new THREE.Vector3(h ? 0.4 : -0.4, 1.3, 0);
    this.ribbons.push({ mesh, head, tip, trail: Array.from({ length: N }, () => tip.clone()), path: [] });
  }

  /* ---------- input ---------- */

  private toPlane(px: number, py: number) {
    const b = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(((px - b.left) / b.width) * 2 - 1, -((py - b.top) / b.height) * 2 + 1, 0.5).unproject(this.camera).sub(this.camera.position);
    const k = -this.camera.position.z / v.z;
    return new THREE.Vector2(clamp(this.camera.position.x + v.x * k, -2.5, 2.5), clamp(this.camera.position.y + v.y * k, 0.05, 3));
  }

  /** The hands were put somewhere else, not swept there: start their paths and tails afresh. */
  private lift() {
    this.ribbons.forEach((r, h) => {
      r.path.length = 0;
      r.trail.forEach((p) => p.set(this.aim[h].x, this.aim[h].y, 0));
    });
  }

  private listen() {
    const add = <K extends keyof WindowEventMap>(k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { addEventListener(k, f, o); this.off.push(() => removeEventListener(k, f, o)); };
    add('resize', () => this.size());
    const move = (e: PointerEvent) => {
      if (this.rules.auto) return;
      const p = this.toPlane(e.clientX, e.clientY);
      if (e.pointerType === 'mouse' || this.touches.size < 2) {
        this.pointer = e.pointerType === 'mouse' ? 'mouse' : 'touch';
        this.aim[0].set(p.x - COL / 2, p.y);
        this.aim[1].set(p.x + COL / 2, p.y);
      } else {
        const h = this.touches.get(e.pointerId);
        if (h !== undefined) this.aim[h].copy(p);
      }
      if (this.moved) { this.moved = false; this.lift(); }
    };
    add('pointermove', move);
    add('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest?.('button')) {
        const taken = [...this.touches.values()][0];
        this.touches.set(e.pointerId, taken === undefined ? (e.clientX > innerWidth / 2 ? 1 : 0) : 1 - taken);
        this.moved = true;
        move(e);
      }
    });
    for (const k of ['pointerup', 'pointercancel'] as const) add(k, (e) => { if (this.touches.delete(e.pointerId) && this.touches.size) this.moved = true; });
    const KEYS: Record<string, [0 | 1, number]> = { KeyW: [0, 90], KeyA: [0, 180], KeyS: [0, -90], KeyD: [0, 0], ArrowUp: [1, 90], ArrowLeft: [1, 180], ArrowDown: [1, -90], ArrowRight: [1, 0] };
    add('keydown', (e) => {
      const k = KEYS[e.code];
      if (!k || e.repeat || this.over || this.held || this.rules.auto || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      this.pointer = 'keys';
      const t = this.last;
      const m = this.marks.filter((n) => !n.done && n.hand === k[0] && Math.abs(n.t - t) < 0.2).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
      if (!m) return;
      const a = (k[1] * Math.PI) / 180;
      const near = m.a === null || Math.cos(a - m.a) > 0.6;
      this.flick[k[0]] = { t, m };
      if (!near) { this.fail(m, true); return; }
      const acc = clamp(1.25 - Math.abs(m.t - t) / 0.13, 0.35, 1);
      this.hit(m, 70 * acc, 15 * acc, a, 30 * acc);
    });
  }

  size() {
    this.W = this.canvas.clientWidth || innerWidth;
    this.H = this.canvas.clientHeight || innerHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.scale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.W, this.H, false);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(this.W, this.H);
    this.bloom.setSize((this.W * dpr) / 2, (this.H * dpr) / 2);
    this.camera.aspect = this.W / this.H;
    this.camera.updateProjectionMatrix();
  }

  private screen(x: number, y: number) {
    const v = new THREE.Vector3(x, y, 0).project(this.camera);
    return [((v.x + 1) / 2) * this.W, ((1 - v.y) / 2) * this.H] as const;
  }

  /* ---------- judging ---------- */

  private hit(m: Live, swing: number, centre: number, a: number, follow = -1) {
    m.done = true;
    if (m.obj) { this.world.remove(m.obj); m.obj = undefined; }
    if (m.ring) { this.scene.remove(m.ring); m.ring = undefined; }
    const x = cx(m.x), y = cy(m.y);
    this.combo++;
    this.kick = 1;
    this.ripples[this.rip++ % 6].set(x, 0, this.uni.uT.value);
    const dx = Math.cos(a), dy = Math.sin(a);
    const n = this.look.sparks ? 12 : 4;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1, sp = 1.2 + Math.random() * 2.4;
      this.shards.push({
        p: new THREE.Vector3(x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2, 0),
        v: new THREE.Vector3(-dy * side * sp + dx * sp * 0.9, dx * side * sp + dy * sp * 0.9 + 0.7, 0.4 + Math.random() * 1.6),
        r: new THREE.Vector3(Math.random() * 6, Math.random() * 6, 0), w: new THREE.Vector3((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, 0),
        life: 1, s: i < 2 ? 2.6 : 0.6 + Math.random(), hand: m.hand,
      });
    }
    if (this.shards.length > 220) this.shards.splice(0, this.shards.length - 220);
    const [sx, sy] = this.screen(x, y);
    const cut: Cut = { hand: m.hand, pts: 0, swing: Math.round(swing), follow: 0, centre: Math.round(centre), t: m.t };
    if (follow >= 0) { cut.follow = Math.round(follow); cut.pts = cut.swing + cut.follow + cut.centre; this.on.cut(cut, sx, sy); }
    else this.pending.push({ cut, x: this.ribbons[m.hand].tip.x, y: this.ribbons[m.hand].tip.y, a, sx, sy });
  }

  private fail(m: Live, wrong: boolean) {
    m.done = true;
    if (m.ring) { this.scene.remove(m.ring); m.ring = undefined; }
    if (wrong && m.obj) { this.world.remove(m.obj); m.obj = undefined; }
    this.combo = 0;
    this.on.miss(m.hand, ...this.screen(cx(m.x), cy(m.y)), wrong);
  }

  private judge(t: number) {
    this.ribbons.forEach((r, h) => {
      const path = r.path;
      if (path.length < 2) return;
      const a = path[path.length - 2], b = path[path.length - 1];
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
      if (len > 0.02 && this.pointer !== 'keys') for (const m of this.marks) {
        if (m.done || m.hand !== h || t < m.t - EARLY) { if (m.t > t + 1) break; continue; }
        const mx = cx(m.x), my = cy(m.y);
        const k = clamp(((mx - a.x) * dx + (my - a.y) * dy) / (len * len), 0, 1);
        const miss = Math.hypot(a.x + dx * k - mx, a.y + dy * k - my);
        if (miss > 0.46 || (k === 1 && this.pointer !== 'touch')) continue; // still coming: judge it as the hand passes
        const ang = Math.atan2(dy, dx);
        const fit = m.a === null ? 1 : Math.cos(ang - m.a);
        if (fit > (this.rules.strict ? 0.8 : 0.42)) {
          // how far the hand had already come, in the target's direction
          let run = 0;
          for (let i = path.length - 1; i > 0 && t - path[i].t < 0.26; i--) {
            const sx = path[i].x - path[i - 1].x, sy = path[i].y - path[i - 1].y;
            if (sx * Math.cos(ang) + sy * Math.sin(ang) < -0.01) break;
            run += Math.hypot(sx, sy);
          }
          this.hit(m, 70 * clamp((run + 0.2) / 0.95, 0.3, 1), 15 * clamp(1.25 - miss / 0.36, 0, 1), m.a ?? ang);
        } else if (this.rules.strict && fit < -0.6 && Math.abs(t - m.t) < 0.05) this.fail(m, true);
      }
      for (const k of this.knots) {
        if (this.rules.auto || k.done || Math.abs(k.t - t) > 0.06) continue;
        if (Math.hypot(b.x - cx(k.x), b.y - cy(k.y)) < 0.26) { k.done = true; if (k.obj) k.obj.visible = false; this.combo = 0; this.jolt(); this.on.knock('knot'); }
      }
    });
    for (const m of this.marks) { if (m.t > t) break; if (!m.done && t > m.t + LATE) this.fail(m, false); }
    const head = (this.aim[0].x + this.aim[1].x) / 2;
    for (const s of this.sheets) if (!s.hit && t > s.t && t < s.t + s.len && !this.rules.auto && Math.abs(head - cx(s.x)) < COL * 0.6) { s.hit = true; this.jolt(); this.on.knock('sheet'); }
    this.pending = this.pending.filter((p) => {
      const r = this.ribbons[p.cut.hand];
      const far = (r.tip.x - p.x) * Math.cos(p.a) + (r.tip.y - p.y) * Math.sin(p.a);
      p.cut.follow = Math.max(p.cut.follow, Math.round(30 * clamp(far / 0.5, 0, 1)));
      if (t - p.cut.t < 0.14 && p.cut.follow < 30) return true;
      p.cut.pts = p.cut.swing + p.cut.follow + p.cut.centre;
      this.on.cut(p.cut, p.sx, p.sy);
      return false;
    });
  }

  private jolt() { if (!this.look.calm) this.shake = 1; }

  /** Where a hand that plays by itself would be: drawn back before a target, through it on the beat, and on. */
  private ghostHand(h: 0 | 1, t: number, out: THREE.Vector2) {
    let a: Live | null = null, b: Live | null = null;
    for (const m of this.marks) { if (m.hand !== h) continue; if (m.t <= t) a = m; else { b = m; break; } }
    const dir = (m: Live) => m.a ?? -Math.PI / 2;
    const at = (m: Live, k: number) => new THREE.Vector2(cx(m.x) + Math.cos(dir(m)) * k, cy(m.y) + Math.sin(dir(m)) * k);
    const rest = new THREE.Vector2(h ? 0.7 : -0.7, 1.15 + Math.sin(t * 1.4 + h * 2) * 0.12);
    const REACH = 0.74, SWING = 0.085;
    const from = a ? at(a, REACH) : rest, to = b ? at(b, -REACH) : rest;
    const t0 = a ? a.t + SWING : t - 1, t1 = b ? b.t - SWING : t + 1;
    if (a && t < t0) return out.copy(at(a, mix(0, REACH, (t - a.t) / SWING)));
    if (b && t > t1) return out.copy(at(b, mix(-REACH, 0, (t - t1) / SWING)));
    const k = clamp((t - t0) / Math.max(0.01, t1 - t0), 0, 1), s = k * k * (3 - 2 * k);
    out.lerpVectors(from, to, a && b ? s : a ? clamp((t - t0) / 0.6, 0, 1) : clamp(1 - (t1 - t) / 0.6, 0, 1));
    return out;
  }

  /* ---------- a frame ---------- */

  private dress(m: Live) {
    const g = new THREE.Group();
    const round = m.a === null;
    g.add(new THREE.Mesh(round ? this.geo.round : this.geo.dart, this.gemMat[m.hand].clone()));
    g.add(new THREE.Line(round ? this.geo.roundLine : this.geo.dartLine, this.lineMat[m.hand].clone()));
    if (m.hand && !round) { // the right hand's darts carry a second tail, so the hands differ by more than colour
      const tail = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[-0.2, -0.36], [0, -0.25], [0.2, -0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0))), this.lineMat[1].clone());
      g.add(tail);
    }
    g.scale.setScalar(1.18);
    this.world.add(g);
    m.obj = g;
  }

  private place(o: THREE.Object3D, x: number, y: number, dt: number) {
    // it comes from the vanishing point and settles into its place, then runs straight
    const far = clamp((dt - 0.9) / 1.6, 0, 1), k = 1 - far * far * 0.72;
    o.position.set(x * k, mix(2.1, y, k), -dt * this.pace);
    if (this.plan.turn) { // the course bends: what is still far off comes from the side
      const a = Math.sin((this.last + dt) * 0.42) * this.plan.turn - Math.sin(this.last * 0.42) * this.plan.turn;
      const px = o.position.x, pz = o.position.z;
      o.position.x = px * Math.cos(a) - pz * Math.sin(a) * (dt > 0 ? 1 : 0);
      o.position.z = pz * Math.cos(a) + px * Math.sin(a);
      o.rotation.y = -a;
    }
  }

  frame(t: number, wall: number, draw = true) {
    const dt = clamp(wall - this.slow, 0.001, 0.05);
    this.slow = wall;
    const s = this.song, was = this.last;
    this.last = t;
    const bar4 = Math.floor(t / (s.beat * 16)), part = s.parts[clamp(bar4, 0, s.parts.length - 1)];
    const phase = t > 0 ? (t / s.beat) % 1 : 1;
    const live = t > 0 && t < s.bars * 4 * s.beat + 0.3 && !this.over;
    const power = !live ? 0.12 : { intro: 0.18, verse: 0.42, drop: 1, break: 0.25 }[part];
    this.uni.uT.value = wall;
    this.uni.uBeat.value = live && part !== 'break' ? Math.exp(-phase * 4.5) * (this.look.calm ? 0.25 : part === 'drop' ? 1 : 0.6) : 0.05;
    this.uni.uPow.value += (power * (this.look.calm ? 0.55 : 1) - this.uni.uPow.value) * Math.min(1, dt * 5);
    this.uni.uDim.value += (this.dim - this.uni.uDim.value) * Math.min(1, dt * 3);
    this.uni.uTravel.value = t * this.pace;

    // hands
    const auto = this.rules.auto;
    this.ribbons.forEach((r, h) => {
      if (auto || (this.pointer === 'keys' && !this.flick[h])) this.ghostHand(h as 0 | 1, auto ? t : -9, this.aim[h]);
      const f = this.flick[h];
      if (f && this.pointer === 'keys') {
        const age = t - f.t, a = f.m.a ?? -Math.PI / 2;
        const k = mix(-0.6, 0.62, clamp(age / 0.11, 0, 1));
        this.aim[h].set(cx(f.m.x) + Math.cos(a) * k, cy(f.m.y) + Math.sin(a) * k);
        if (age > 0.4) this.flick[h] = null;
      }
      r.tip.set(this.aim[h].x, this.aim[h].y, 0);
      if (this.held) r.path.length = 0; // where the hand goes during a pause is not a sweep
      else if (!this.over && t !== was) { r.path.push({ t, x: r.tip.x, y: r.tip.y }); if (r.path.length > 40) r.path.shift(); }
    });
    if (live) this.judge(t);

    // targets
    for (const m of this.marks) {
      const d = m.t - t;
      if (d > LIVE) break;
      if (this.over) { // nothing is left hanging behind the results
        if (m.obj) { this.world.remove(m.obj); m.obj = undefined; }
        if (m.ring) { this.scene.remove(m.ring); m.ring = undefined; }
        continue;
      }
      if (!m.obj) { if (!m.done && d > -0.3) this.dress(m); else continue; }
      const o = m.obj!;
      if (d < -0.5) { this.world.remove(o); m.obj = undefined; continue; }
      this.place(o, cx(m.x), cy(m.y), d);
      const twist = clamp((d - 1.1) / 1.2, 0, 1);
      o.rotation.z = (m.a === null ? 0 : m.a - Math.PI / 2) + twist * twist * 2.4 * (m.hand ? 1 : -1);
      let op = clamp((LIVE - d) / 0.5, 0, 1) * (d < 0 ? clamp(1 + (d + 0.12) / 0.3, 0, 1) : 1);
      const hide = this.rules.ghost || this.rules.fade ? clamp((d - 0.55) / 0.35, 0, 1) : 1;
      o.children.forEach((c, i) => {
        const mat = (c as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = op * (this.rules.ghost && i === 0 ? hide * 0.6 : this.rules.fade && i > 0 ? hide : 1) * (this.rules.ghost && i > 0 ? Math.max(hide, 0.16) : 1);
      });
      // a ring closes on the place and the moment to sweep
      if (d < 0.62 && d > -0.06 && !m.done && !m.ring) {
        m.ring = new THREE.Mesh(this.geo.ring, new THREE.MeshBasicMaterial({ color: this.lineMat[m.hand].color, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
        m.ring.position.set(cx(m.x), cy(m.y), 0);
        this.scene.add(m.ring);
      }
      if (m.ring) {
        m.ring.scale.setScalar(1 + Math.max(0, d) * 1.5);
        (m.ring.material as THREE.MeshBasicMaterial).opacity = clamp(1 - d / 0.62, 0, 1) * 0.6;
        if (d < -0.06) { this.scene.remove(m.ring); m.ring = undefined; }
      }
    }
    for (const k of this.knots) {
      const d = k.t - t;
      if (d > LIVE) break;
      if (!k.obj && d > 0) {
        k.obj = new THREE.Group();
        k.obj.add(new THREE.Mesh(this.geo.knot, new THREE.MeshBasicMaterial({ color: 0x0a0d14 })), new THREE.LineSegments(new THREE.EdgesGeometry(this.geo.knot), new THREE.LineBasicMaterial({ color: 0xe8edf5 })));
        this.world.add(k.obj);
      }
      if (!k.obj) continue;
      if (this.over) { k.obj.visible = false; continue; }
      if (d < -0.4) { this.world.remove(k.obj); k.obj = undefined; k.done = true; continue; }
      this.place(k.obj, cx(k.x), cy(k.y), d);
      k.obj.rotation.set(wall * 2, wall * 3, 0);
    }
    for (const s2 of this.sheets) {
      const d = s2.t - t;
      s2.obj.visible = !this.over && d < LIVE && d + s2.len > -0.2;
      s2.obj.position.z = -(d + s2.len / 2) * this.pace;
    }

    // the place moves on the beat
    const gap = 5, go = (t * this.pace * 0.55) % gap;
    this.arches.forEach((a, i) => {
      a.position.z = 4 + go - i * gap;
      const n = Math.floor((t * this.pace * 0.55) / gap) - i;
      a.rotation.z = this.look.calm ? 0 : Math.sin(n * 0.7 + wall * 0.15) * (this.look.world === 2 ? 0.05 : 0.16);
      a.scale.setScalar(1 + (this.look.world === 2 ? 0.1 : 0) * (n & 1) + (this.look.calm ? 0 : this.uni.uBeat.value * 0.035));
    });
    if (this.stems) {
      for (let i = 0; i < 200; i++) {
        const row = Math.floor(i / 2), side = i % 2 ? 1 : -1, n = row - Math.floor((t * this.pace * 0.55) / 1.2);
        const z = 4 + ((t * this.pace * 0.55) % 1.2) - row * 1.2;
        const wave = Math.abs(Math.sin(n * 0.53) * Math.cos(n * 0.21 + side));
        const h = 0.5 + wave * 2.4 + this.uni.uBeat.value * (0.4 + wave * 1.6) * (0.3 + this.uni.uPow.value);
        this.M.compose(new THREE.Vector3(side * (2.3 + (Math.sin(n * 12.9) * 0.5 + 0.5) * 1.5), h / 2, z), this.Q.identity(), this.S.set(1, h, 1));
        this.stems.setMatrixAt(i, this.M);
      }
      this.stems.instanceMatrix.needsUpdate = true;
    }
    const dp = this.dust.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) { let z = dp.getZ(i) + dt * (live ? this.pace * 0.4 : 0.6); if (z > 3) z -= 52; dp.setZ(i, z); }
    dp.needsUpdate = true;

    // shards
    this.shards = this.shards.filter((p) => (p.life -= dt * 1.15) > 0);
    this.shards.forEach((p, i) => {
      p.v.y -= 7 * dt;
      p.p.addScaledVector(p.v, dt);
      p.r.addScaledVector(p.w, dt);
      if (p.p.y < 0.02) { p.p.y = 0.02; p.v.y *= -0.2; p.v.x *= 0.7; }
      this.M.compose(p.p, this.Q.setFromEuler(this.E.set(p.r.x, p.r.y, 0)), this.S.setScalar(p.s * Math.min(1, p.life * 2)));
      this.shardMesh.setMatrixAt(i, this.M);
      this.shardMesh.setColorAt(i, this.tint[p.hand]);
    });
    this.shardMesh.count = this.shards.length;
    this.shardMesh.instanceMatrix.needsUpdate = true;
    if (this.shardMesh.instanceColor) this.shardMesh.instanceColor.needsUpdate = true;

    // ribbons: a strip that thins toward its tail
    for (const r of this.ribbons) {
      r.trail.pop();
      r.trail.unshift(r.tip.clone());
      r.trail.forEach((p, i) => { if (i) p.z += dt * 2.2; });
      const pos = r.mesh.geometry.attributes.position as THREE.BufferAttribute;
      r.trail.forEach((p, i) => {
        const a = r.trail[Math.max(0, i - 1)], b = r.trail[Math.min(r.trail.length - 1, i + 1)];
        const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, w = 0.075 * (1 - i / r.trail.length);
        pos.setXYZ(i * 2, p.x - (dy / l) * w, p.y + (dx / l) * w, p.z);
        pos.setXYZ(i * 2 + 1, p.x + (dy / l) * w, p.y - (dx / l) * w, p.z);
      });
      pos.needsUpdate = true;
      r.head.position.copy(r.tip);
      r.head.scale.setScalar(0.3 + this.kick * 0.1);
      r.head.visible = r.mesh.visible = !this.over;
    }

    // the camera: leans with the hands, breathes on the beat, lifts away when the level is over
    this.kick *= Math.exp(-dt * 9);
    this.shake *= Math.exp(-dt * 7);
    const calm = this.look.calm ? 0 : 1;
    this.lean.x += (((this.aim[0].x + this.aim[1].x) / 2) * 0.1 * calm - this.lean.x) * Math.min(1, dt * 4);
    this.lean.y += (((this.aim[0].y + this.aim[1].y) / 2 - 1.3) * 0.06 * calm - this.lean.y) * Math.min(1, dt * 4);
    const tall = this.camera.aspect < 1 ? mix(1.55, 1, clamp((this.camera.aspect - 0.45) / 0.55, 0, 1)) : 1;
    const goal = this.over ? 3.1 : 1.62;
    this.camera.position.set(this.lean.x + Math.sin(wall * 61) * this.shake * 0.05, mix(this.camera.position.y || goal, goal + this.lean.y, this.camera.position.y ? Math.min(1, dt * (this.over ? 1.2 : 6)) : 1), 3.5 * tall);
    this.camera.lookAt(this.lean.x * 0.4, this.over ? 2.9 : 1.42, -6);
    this.camera.rotation.z = -this.lean.x * 0.05;
    this.camera.updateMatrixWorld();
    if (!draw) return;
    this.composer.render(dt);
  }

  /** Whether any target has been cut or missed yet, counting a cut whose score is still on its way. */
  get begun() { return this.marks.some((m) => m.done); }

  /** Fewer pixels, for a device that cannot keep up. */
  lighten() { if (this.scale > 0.5) { this.scale *= 0.75; this.size(); } }

  destroy() {
    this.off.forEach((f) => f());
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | undefined; mat?.dispose?.(); });
    this.composer.dispose();
    this.renderer.dispose();
    // the next level draws on this same canvas and expects its upload settings untouched
    const gl = this.renderer.getContext();
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
}
