import * as THREE from "three";
import gsap from "gsap";
import { card } from "./card.config";
import { drawCity } from "./city";
import { drawBack, drawLetter, type Ink } from "./letterCanvas";
import { Paper } from "./paper";
import { Fireworks, GlyphText, Lanterns, GOLD, RED, RISE, ROSE, WHITE, type Glyph, type Kind } from "./particles";
import { drawPolaroid, WINDOW, type Media } from "./polaroid";

const FOV = 40, CAM = 10, VH = 2 * CAM * Math.tan(((FOV / 2) * Math.PI) / 180), FZ = -3, HORIZON = 0.13;
const PALETTE = [GOLD, WHITE, RED, ROSE, GOLD, WHITE];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const quadVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;

const tex = (c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t;
};
const aim = (nose: THREE.Vector3, up: THREE.Vector3) => {
  const y = nose.clone().normalize(), z = up.clone().cross(y).normalize(), x = y.clone().cross(z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
};
export const POSE = {
  flat: new THREE.Quaternion(),
  side: aim(new THREE.Vector3(1, -0.06, 0.12), new THREE.Vector3(0, 0.86, 0.5)),
  away: aim(new THREE.Vector3(0, 0.32, -1), new THREE.Vector3(0, 1, 0.32)),
};

/** ความละเอียดของแต่ละระดับ [ภาพรวม, ชั้นพลุ, ความหนาแน่นประกาย] เครื่องไหนไม่ทันจะลดลงทีละระดับ */
const LEVELS = [[2, 1.5, 1], [1, 1, 0.85], [0.85, 0.8, 0.65], [0.7, 0.6, 0.5]];
const BEAMS = `vec3 beams(vec2 uv){ if(uBeam<.003) return vec3(0.); vec3 c=vec3(0.);
          for(int i=0;i<8;i++){ float f=float(i), sd=f<4.?-1.:1., n=mod(f,4.);
            vec2 p=(uv-vec2(.5+sd*(.07+n*.125),H+.07))*vec2(uAsp,1.); if(p.y<=0.) continue;
            float a=sd*(.16+.34*sin(uSweep+n*.55)), d=atan(p.x,p.y)-a, l=length(p);
            vec3 k=mod(n,3.)<.5?vec3(1.,.72,.34):mod(n,3.)<1.5?vec3(1.,.36,.5):vec3(.62,.72,1.);
            c+=k*(exp(-d*d*2600.)*.5+exp(-d*d*260.)*.13)*exp(-l*1.5)*smoothstep(0.,.05,p.y); }
          return c*uBeam; }`;

export class Engine {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  fireworks = new Fireworks();
  lanterns = new Lanterns();
  paper!: Paper;
  paperGroup = new THREE.Group();
  /** auto = วินาทีระหว่างพลุอัตโนมัติ, 0 คือหยุด */
  s = { auto: 0, power: 0.85, city: 1, flash: 0, scroll: 0, months: 0, bob: 1, trail: 0, beam: 0, lantern: 0, crowd: 0, stars: 0 };
  onBoom?: (pan: number, power: number) => void;
  calm = false;
  /** อีกกี่วินาทีพลุที่จุดตอนนี้ต้องรอเพื่อให้แตกตรงบีต */
  onBeat?: (rise: number) => number;
  pulse?: () => number;
  /** มุมกวาดของลำแสง เดินตามเพลง */
  sweep?: () => number;

  private sky = new THREE.Scene();
  private fg = new THREE.Scene();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private quadCam = new THREE.Camera();
  private rtSky: THREE.WebGLRenderTarget;
  private rtA: THREE.WebGLRenderTarget;
  private rtB: THREE.WebGLRenderTarget;
  private blur: THREE.ShaderMaterial;
  private comp: THREE.ShaderMaterial;
  private months = new THREE.Group();
  private videos: HTMLVideoElement[] = [];
  private letters: THREE.Texture[] = [];
  private inks: Ink[] = [];
  private texts = new Set<GlyphText>();
  private raf = 0;
  private clock = 0;
  private acc = 0;
  private slow = 0;
  private level = 0;
  private warm = 0;
  private mouse = new THREE.Vector2();
  private look = new THREE.Vector2();
  private frame = new Set<() => void>();
  private ro: ResizeObserver;

  constructor(private el: HTMLElement, private media: Media[], private fonts: { ui: string; script: string; hand: string }) {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; r.autoClear = false;
    el.appendChild(r.domElement);
    const o = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rtSky = new THREE.WebGLRenderTarget(4, 4, o); this.rtA = new THREE.WebGLRenderTarget(4, 4, o); this.rtB = new THREE.WebGLRenderTarget(4, 4, o);
    this.camera.position.z = CAM;
    this.sky.add(this.lanterns.points, this.fireworks.points);
    const city = tex(drawCity()); city.wrapS = THREE.RepeatWrapping;
    this.blur = new THREE.ShaderMaterial({
      depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, uAsp: { value: 1 }, uBeam: { value: 0 }, uSweep: { value: 0 } }, vertexShader: quadVS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d; uniform float uAsp,uBeam,uSweep; const float H=${HORIZON};
        ${BEAMS}
        void main(){ vec3 c=texture2D(t,vUv).rgb*.2; for(int i=1;i<6;i++){ float f=float(i); float w=.2*exp(-f*f*.09); c+=(texture2D(t,vUv+d*f).rgb+texture2D(t,vUv-d*f).rgb)*w*.8; } gl_FragColor=vec4(c*.62+beams(vUv)*.87,1.); }` // ลำแสงฟุ้งอยู่แล้ว วาดในชั้นละเอียดต่ำพอ,
    });
    this.comp = new THREE.ShaderMaterial({
      depthTest: false,
      uniforms: { tSky: { value: this.rtSky.texture }, tGlow: { value: this.rtB.texture }, tCity: { value: city }, uAsp: { value: 1 }, uTime: { value: 0 }, uScroll: { value: 0 }, uCity: { value: 1 }, uFlash: { value: 0 }, uLook: { value: this.look } },
      vertexShader: quadVS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tSky,tGlow,tCity; uniform float uAsp,uTime,uScroll,uCity,uFlash; uniform vec2 uLook;
        const float H=${HORIZON}, CH=.215;
        float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
        vec4 city(float x,float v){ if(v<0.||v>1.) return vec4(0.); return texture2D(tCity,vec2((x-.5)*uAsp/(CH*12.)+.5+uScroll+uLook.x*.002,v)); }
        vec3 light(vec2 p){ return texture2D(tSky,p).rgb+texture2D(tGlow,p).rgb*1.15; }
        vec3 bg(float y){ float d=y-H; return vec3(.012,.012,.02)+vec3(.15,.085,.03)*exp(-d*6.5)*uCity+vec3(.05,.02,.03)*exp(-d*2.)*uCity; }
        vec3 stars(vec2 uv){ vec2 g=vec2(uv.x*uAsp,uv.y)*46.+uLook*.12+vec2(uScroll*8.,0.); vec2 i=floor(g); float r=h2(i); if(r<.86) return vec3(0.);
          vec2 c=vec2(h2(i+3.),h2(i+7.))*.7+.15; float d=length(fract(g)-c); return vec3(1.,.93,.82)*smoothstep(.055,.0,d)*(.35+.65*sin(uTime*(1.+r*3.)+r*90.)*.5+.3)*smoothstep(H,.55,uv.y); }
        vec3 krathong(vec2 uv){ vec3 c=vec3(0.); // กระทงลอยบนน้ำ เทียนวูบไหว
          for(int i=0;i<14;i++){ float f=float(i), z=.16+.74*fract(f*.618), k=.35+z; vec2 o=vec2(fract(f*.377+uTime*.0035*k)*1.16-.08,H*(1.-z)+sin(uTime*.9+f)*.0012);
            vec2 p=(uv-o)*vec2(uAsp,1.)/k; if(abs(p.x)>.075||abs(p.y)>.1) continue; float fl=.8+.2*sin(uTime*(6.+f*.3)+f*9.);
            float cup=smoothstep(.0145,.011,length(p*vec2(.62,1.5)+vec2(0.,-.001))), pet=.5+.5*sin(p.x*900.);
            c+=mix(vec3(.1,.3,.12),vec3(.9,.32,.42),pet)*cup*.55; c+=vec3(1.5,.85,.35)*fl*(exp(-dot(p-vec2(0.,.015),p-vec2(0.,.015))*26000.)*1.7+exp(-dot(p,p)*900.)*.24+exp(-p.x*p.x*9000.-abs(p.y+.02)*46.)*step(p.y,0.)*.3); }
          return c; }
        void main(){
          vec2 uv=vUv; vec3 col;
          if(uv.y>H){
            vec3 L=light(uv); vec4 c=city(uv.x,(uv.y-H)/CH);
            vec3 cc=c.rgb*vec3(1.12,1.,.82)*(.2+1.75*uCity)+texture2D(tGlow,uv).rgb*.35*c.a;
            col=mix(bg(uv.y)+stars(uv)+L,cc+L*.75,c.a);
            col+=vec3(1.,.62,.25)*.13*exp(-(uv.y-H)*34.)*uCity;
          } else {
            float d=(H-uv.y)/H; float r=(ns(vec2(uv.x*uAsp*26.,d*70.-uTime*1.3))-.5)+(ns(vec2(uv.x*uAsp*70.,d*150.+uTime*2.))-.5)*.5;
            float x=uv.x+r*(.004+.022*d)/uAsp; vec3 a=vec3(0.);
            for(int i=0;i<6;i++){ float v=d*(.12+float(i)*.184)+r*.05; vec4 c=city(x,v); a+=c.rgb*c.a; }
            a=a/6.*(.12+.95*uCity)*vec3(1.25,.92,.55)*(1.35-.75*d);
            vec3 f=light(vec2(x+r*.012,H+d*.72+r*.03))*.55+texture2D(tGlow,vec2(x,H+d*.72)).rgb*.65;
            col=vec3(.012,.009,.008)+a*(.55+.9*ns(vec2(uv.x*uAsp*40.,d*46.-uTime*.9)))+f*(.45+.9*ns(vec2(uv.x*uAsp*34.,d*60.+uTime)));
            col+=vec3(1.,.6,.22)*.22*exp(-d*22.)*uCity+krathong(uv)*(.35+.65*uCity);
          }
          col+=uFlash*vec3(.34,.27,.15)*(uv.y>H?1.:.5);
          col*=1.-.32*pow(length((uv-.5)*vec2(1.05,.95))*1.25,3.);
          col=1.-exp(-col*1.35); col+=(h2(uv*913.+fract(uTime))-.5)*.012;
          gl_FragColor=vec4(col,1.);
        }`,
    });
    this.quad.frustumCulled = false;
    this.fg.add(this.paperGroup, this.months); this.months.visible = false; this.paperGroup.visible = false;
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    window.addEventListener("pointermove", this.move);
  }

  async load() {
    const { script, hand } = this.fonts;
    this.letters = card.letters.map((l, i) => { const d = drawLetter(l, `${card.fromLabel} ${card.from}`, `${card.toLabel} ${card.to}`, script, hand); this.inks[i] = d.ink; return tex(d.c); });
    this.paper = new Paper(this.letters[0], tex(drawBack())); this.paperGroup.add(this.paper.mesh);
    await Promise.all(card.months.map(async (name, i) => {
      const m = this.media[i % this.media.length];
      const g = new THREE.Group(); g.userData.i = i;
      g.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2.5), new THREE.MeshBasicMaterial({ map: tex(await drawPolaroid(m, i, name, script)), side: THREE.DoubleSide })));
      if (m.video) g.add(this.videoPlane(m.src));
      this.months.add(g);
    }));
    this.raf = requestAnimationFrame(this.tick);
  }

  private videoPlane(src: string) {
    const v = document.createElement("video");
    v.muted = v.loop = v.playsInline = true; v.preload = "metadata"; v.src = src; this.videos.push(v);
    const t = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace;
    v.addEventListener("loadedmetadata", () => { // ครอปกลางเป็นจัตุรัส
      const a = v.videoWidth / v.videoHeight || 1;
      if (a > 1) { t.repeat.set(1 / a, 1); t.offset.set((1 - 1 / a) / 2, 0); } else { t.repeat.set(1, a); t.offset.set(0, (1 - a) / 2); }
    });
    const k = 2 / 640, s = WINDOW.s * k, m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t }));
    m.position.set(0, 1.25 - (WINDOW.y + WINDOW.s / 2) * k, 0.006); m.userData.video = v;
    return m;
  }

  get aspect() { return this.camera.aspect; }
  get vw() { return VH * this.aspect; }
  get paperW() { return Math.min((VH * 0.7) / 1.85, this.vw * 0.7); }

  private resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, dpr = window.devicePixelRatio || 1, [full, sky, dense] = LEVELS[this.level];
    // จอใหญ่จำกัดจำนวนพิกเซลไว้ด้วย
    const d = Math.min(dpr, full, Math.sqrt(2.8e6 / (w * h))), k = Math.min(d, sky, Math.sqrt(1.5e6 / (w * h)));
    this.renderer.setPixelRatio(d); this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.fireworks.density = dense; this.rtSky.setSize(w * k, h * k); this.rtA.setSize((w * k) / 4, (h * k) / 4); this.rtB.setSize((w * k) / 4, (h * k) / 4);
    this.comp.uniforms.uAsp.value = this.blur.uniforms.uAsp.value = w / h;
  }
  private move = (e: PointerEvent) => { if (e.pointerType === "mouse") this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };

  /** พื้นที่มองเห็นที่ระยะพลุ */
  private get fz() { const h = (VH * (CAM - FZ)) / CAM; return { h, w: h * this.aspect }; }
  shoot(o: { x?: number; y?: number; color?: number[]; power?: number; heart?: boolean; kind?: Kind } = {}) {
    const { w, h } = this.fz, x = (o.x ?? Math.random() * 1.7 - 0.85) * (w / 2), y = (o.y ?? 0.1 + Math.random() * 0.7) * (h / 2);
    const p = (o.power ?? this.s.power * (0.75 + Math.random() * 0.5)) * Math.min(1, 0.55 + this.aspect * 0.28);
    this.fireworks.launch(x, y, FZ, o.color ?? pick(PALETTE), p, o.heart, () => {
      if (!this.calm) gsap.fromTo(this.s, { flash: Math.max(this.s.flash, 0.1 * p) }, { flash: 0, duration: 0.5, overwrite: "auto" });
    }, () => this.onBoom?.(x / (w / 2), p), o.kind);
  }
  /** ดาวหางรูปพัดจากหลังเมือง x = -1 ถึง 1 */
  fan(x: number, lean: number, color: number[], power = 1, sweep = 0) {
    const k = Math.min(1, 0.6 + this.aspect * 0.25); this.fireworks.fan((x * this.fz.w) / 2, lean, color, power * k, this.calm ? 3 : 9, 1.1 * k, sweep);
  }
  /** พลุแตกเรียงข้ามฟ้าพร้อมกัน */
  salvo(n: number, y: number, power: number, colors: number[][], kind?: Kind) {
    const { w, h } = this.fz, k = Math.min(1, 0.55 + this.aspect * 0.28), m = this.aspect < 1 ? Math.ceil(n * 0.6) : n;
    for (let i = 0; i < m; i++) { const u = m > 1 ? (i / (m - 1)) * 2 - 1 : 0; this.fireworks.burst(u * w * 0.43, (y - u * u * 0.16) * (h / 2), FZ, colors[i % colors.length], power * k, false, 120, kind); }
  }
  curtain(dur: number) { this.fireworks.curtain(this.fz.w * 1.05, this.fz.h * 0.5, dur); }
  tap(cx: number, cy: number) {
    const x = (cx / this.el.clientWidth) * 2 - 1, y = 1 - (cy / this.el.clientHeight) * 2;
    if (y > -0.45) this.shoot({ x, y, power: 0.9, heart: Math.random() < 0.04 });
  }
  flash(v: number) { if (!this.calm) gsap.fromTo(this.s, { flash: v }, { flash: 0, duration: 1.1, ease: "power2.out", overwrite: "auto" }); }

  text(glyphs: Glyph[], step?: number) { const t = new GlyphText(glyphs, this.fonts.ui, step); this.sky.add(t.points); this.texts.add(t); return t; }
  dropText(t: GlyphText) { if (this.texts.delete(t)) t.dispose(); }
  clearTexts() { this.texts.forEach((t) => t.dispose()); this.texts.clear(); }

  /** วาดจดหมายที่เขาเขียนเองเป็นแผ่นที่ 3 (ข้อความว่าง = กระดาษเปล่า) */
  async writeLetter(message: string, name: string) {
    const { script, hand } = this.fonts, body = message.split("\n").map((x) => x.trim()).filter(Boolean);
    if (body.length > 8) body.push(body.splice(7).join(" "));
    await document.fonts.load(`400 40px ${hand}`, message + name).catch(() => {});
    this.letters[2]?.dispose();
    this.letters[2] = tex(drawLetter({ title: card.wish.title, body }, name.trim() ? `${card.fromLabel} ${name}` : "", "", script, hand).c);
  }
  setLetter(i: number) { this.paper.setFront(this.letters[i]); }
  /** ใส่จดหมายแบบยังไม่มีตัวหนังสือ รอให้ค่อยๆ เขียน */
  blankLetter(i: number) { this.setLetter(i); if (!this.calm) this.paper.blank(this.inks[i]); }
  /** จำนวนบีตที่ใช้เขียนจดหมายทั้งแผ่น */
  inkBeats(i: number) { return this.calm ? 0 : this.inks[i].beats; }
  center() { return { x: 0, y: VH * 0.025, z: 0 }; }
  foldedX() { return -0.25 * this.paperW; }
  resetPaper(visible: boolean, folded = false) {
    const g = this.paperGroup, f = folded ? 1 : 0, c = this.center(); g.visible = visible; g.quaternion.copy(POSE.flat);
    Object.assign(this.paper.fold, { left: f, right: f, half: f, wing: f });
    g.scale.setScalar(this.paperW); g.position.set(folded ? this.foldedX() : 0, c.y, 0); this.s.trail = 0;
  }
  turnTo(q: THREE.Quaternion, vars: gsap.TweenVars) {
    const from = new THREE.Quaternion(), o = { t: 0 };
    return gsap.to(o, { ...vars, t: 1, onStart: () => { from.copy(this.paperGroup.quaternion); }, onUpdate: () => { this.paperGroup.quaternion.slerpQuaternions(from, q, o.t); } });
  }
  showMonths(v: boolean) { this.months.visible = v; if (!v) this.videos.forEach((x) => x.pause()); }

  project(x: number, y: number) {
    this.paperGroup.updateWorldMatrix(true, true);
    const v = new THREE.Vector3(x, y, 0.02).applyMatrix4(this.paperGroup.matrixWorld).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.el.clientWidth, y: ((1 - v.y) / 2) * this.el.clientHeight };
  }
  onFrame(fn: () => void) { this.frame.add(fn); return () => { this.frame.delete(fn); }; }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const real = Math.min(0.5, (now - (this.clock || now)) / 1000), dt = Math.min(0.05, real); this.clock = now;
    const s = this.s, t = now / 1000, r = this.renderer, px = this.rtSky.height / 1000 * Math.min(1.25, 0.8 + this.aspect * 0.25);
    if (s.auto) { this.acc += dt; if (this.acc > s.auto) { this.acc = -Math.random() * s.auto * 0.6; const o = { heart: Math.random() < 0.02 }; this.fireworks.after(this.onBeat?.(RISE) ?? 0, () => this.shoot(o)); } }
    // เครื่องที่ช้าต่อเนื่องลดความละเอียดเอง ภาพจะได้ไม่กระตุก
    // เฉลี่ยราวหนึ่งวินาที ต่ำกว่า 50 เฟรมต่อวินาทีแล้วลดหนึ่งระดับ (เว้นช่วงเปิดเว็บและตอนสลับแท็บ)
    if (document.hidden || real > 0.25) { this.warm = 0; this.slow = 0.0125; }
    else if ((this.warm += real) > 1) {
      this.slow += (real - this.slow) * Math.min(1, real * 1.6);
      if (this.slow > 0.02 && this.warm > 2.2 && this.level < LEVELS.length - 1) { this.level++; this.warm = 0; this.slow = 0.0125; this.resize(); }
    }
    if (s.stars && Math.random() < dt * s.stars) this.fireworks.star(this.fz.w);
    this.lanterns.update(dt, s.lantern, s.crowd * [1, 0.9, 0.7, 0.5][this.level] * Math.min(1, 0.4 + this.aspect * 0.4), this.aspect, this.rtSky.height / 1000);
    this.fireworks.update(real, px); // เวลาจริง พลุจึงไม่หลุดบีตตอนเครื่องสะดุด
    this.texts.forEach((x) => { x.u.uTime.value = t; x.u.uPx.value = px * 1.05; });

    this.look.lerp(this.mouse, 1 - Math.exp(-dt * 3));
    this.camera.position.set(this.look.x * 0.22, -this.look.y * 0.12, CAM); this.camera.lookAt(0, 0, 0); this.camera.updateMatrixWorld();

    if (this.paperGroup.visible) {
      const m = this.paper.mesh; m.rotation.set(Math.sin(t * 1.1) * 0.05 * s.bob, Math.sin(t * 0.8) * 0.08 * s.bob, Math.sin(t * 1.3) * 0.02 * s.bob);
      m.position.y = (Math.sin(t * 1.6) * 0.02 * s.bob);
      this.paper.update();
      if (s.trail > 0 && Math.random() < s.trail) this.fireworks.dust(new THREE.Vector3(0.12, -0.8, 0).applyMatrix4(m.matrixWorld), 3);
    }
    if (this.months.visible) {
      const k = Math.min(1, this.vw / 5.2), gap = 2.95 * k;
      for (const g of this.months.children) {
        const i = g.userData.i as number, x = (i - s.months) * gap, near = Math.abs(x) < this.vw * 0.75 + 2;
        g.visible = near; const v = g.children[1]?.userData.video as HTMLVideoElement | undefined;
        if (v) { if (near && v.paused) v.play().catch(() => {}); else if (!near && !v.paused) v.pause(); }
        if (!near) continue;
        const e = x / Math.max(3, this.vw / 2);
        g.position.set(x, 0.95 + Math.sin(t * 1.2 + i * 1.7) * 0.07, 0.5 - e * e * 1.3); g.rotation.set(0, -e * 0.6, Math.sin(i * 2.3) * 0.06 + Math.sin(t + i) * 0.015); g.scale.setScalar(k);
      }
    }
    this.frame.forEach((f) => f());

    const u = this.comp.uniforms; u.uTime.value = t % 1000; u.uScroll.value = s.scroll; const beat = this.calm ? 0 : this.pulse?.() ?? 0; u.uCity.value = s.city * (1 + beat * 0.16); u.uFlash.value = s.flash;
    r.setRenderTarget(this.rtSky); r.setClearColor(0, 1); r.clear(); r.render(this.sky, this.camera);
    const b = this.blur.uniforms; this.quad.material = this.blur; b.uBeam.value = 0; b.uSweep.value = this.sweep?.() ?? t * 0.98;
    b.t.value = this.rtSky.texture; b.d.value.set(1.15 / this.rtA.width, 0); r.setRenderTarget(this.rtA); r.render(this.quad, this.quadCam);
    b.uBeam.value = s.beam * (0.7 + beat * 0.55); b.t.value = this.rtA.texture; b.d.value.set(0, 1.15 / this.rtA.height); r.setRenderTarget(this.rtB); r.render(this.quad, this.quadCam);
    r.setRenderTarget(null); r.clear(); this.quad.material = this.comp; r.render(this.quad, this.quadCam);
    r.clearDepth(); r.render(this.fg, this.camera);
  };

  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect(); window.removeEventListener("pointermove", this.move);
    this.videos.forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
    this.clearTexts(); gsap.killTweensOf(this.s);
    [this.sky, this.fg].forEach((sc) => sc.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.Material & { map?: THREE.Texture }; mt?.map?.dispose(); mt?.dispose?.(); }));
    this.letters.forEach((x) => x.dispose()); [this.rtSky, this.rtA, this.rtB].forEach((x) => x.dispose());
    this.renderer.dispose(); this.renderer.domElement.remove();
  }
}
