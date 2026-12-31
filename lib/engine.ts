import * as THREE from "three";
import gsap from "gsap";
import { card } from "./card.config";
import { drawCity } from "./city";
import { drawBack, drawLetter } from "./letterCanvas";
import { Paper } from "./paper";
import { Fireworks, GlyphText, GOLD, RED, RISE, ROSE, WHITE, type Glyph } from "./particles";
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

export class Engine {
  renderer: THREE.WebGLRenderer;
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  fireworks = new Fireworks();
  paper!: Paper;
  paperGroup = new THREE.Group();
  /** auto = วินาทีระหว่างพลุอัตโนมัติ, 0 คือหยุด */
  s = { auto: 0, power: 0.85, city: 1, flash: 0, scroll: 0, months: 0, bob: 1, trail: 0, ball: 0 };
  onBoom?: (pan: number, power: number) => void;
  calm = false;
  /** อีกกี่วินาทีพลุที่จุดตอนนี้ต้องรอเพื่อให้แตกตรงบีต */
  onBeat?: (rise: number) => number;
  pulse?: () => number;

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
  private ball!: THREE.Group;
  private letters: THREE.Texture[] = [];
  private texts = new Set<GlyphText>();
  private raf = 0;
  private clock = 0;
  private acc = 0;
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
    this.sky.add(this.fireworks.points);
    const city = tex(drawCity()); city.wrapS = THREE.RepeatWrapping;
    this.blur = new THREE.ShaderMaterial({
      depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: quadVS,
      fragmentShader: `varying vec2 vUv; uniform sampler2D t; uniform vec2 d;
        void main(){ vec3 c=texture2D(t,vUv).rgb*.2; for(int i=1;i<6;i++){ float f=float(i); float w=.2*exp(-f*f*.09); c+=(texture2D(t,vUv+d*f).rgb+texture2D(t,vUv-d*f).rgb)*w*.8; } gl_FragColor=vec4(c*.62,1.); }`,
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
            for(int i=0;i<9;i++){ float v=d*(.12+float(i)*.115)+r*.05; vec4 c=city(x,v); a+=c.rgb*c.a; }
            a=a/9.*(.12+.95*uCity)*vec3(1.25,.92,.55)*(1.35-.75*d);
            vec3 f=light(vec2(x+r*.012,H+d*.72+r*.03))*.55+texture2D(tGlow,vec2(x,H+d*.72)).rgb*.7;
            col=vec3(.012,.009,.008)+a*(.55+.9*ns(vec2(uv.x*uAsp*40.,d*46.-uTime*.9)))+f*(.45+.9*ns(vec2(uv.x*uAsp*34.,d*60.+uTime)));
            col+=vec3(1.,.6,.22)*.22*exp(-d*22.)*uCity;
          }
          col+=uFlash*vec3(.34,.27,.15)*(uv.y>H?1.:.5);
          col*=1.-.32*pow(length((uv-.5)*vec2(1.05,.95))*1.25,3.);
          col=1.-exp(-col*1.35); col+=(h2(uv*913.+fract(uTime))-.5)*.012;
          gl_FragColor=vec4(col,1.);
        }`,
    });
    this.quad.frustumCulled = false;
    this.fg.add(this.paperGroup, this.months); this.months.visible = false; this.paperGroup.visible = false;
    this.makeBall();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
    window.addEventListener("pointermove", this.move);
  }

  async load() {
    const { script, hand } = this.fonts;
    this.letters = card.letters.map((l) => tex(drawLetter(l, `${card.fromLabel} ${card.from}`, `${card.toLabel} ${card.to}`, script, hand)));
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

  private makeBall() {
    this.ball = new THREE.Group();
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: this.comp.uniforms.uTime },
      vertexShader: `varying vec3 n; varying vec3 w; void main(){ n=normal; w=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 n,w; uniform float uTime; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); }
        void main(){ float la=asin(clamp(n.y,-1.,1.))/3.14159*15.; float row=floor(la); float cnt=max(4.,floor(30.*cos((row+.5)/15.*3.14159)));
          float lo=(atan(n.z,n.x)/6.28318+.5)*cnt; vec2 id=vec2(floor(lo),row), f=fract(vec2(lo,la));
          float g=smoothstep(0.,.1,f.x)*smoothstep(1.,.9,f.x)*smoothstep(0.,.1,f.y)*smoothstep(1.,.9,f.y);
          float r=h(id); float s=.5+.5*sin(uTime*(1.2+r*2.)+r*40.+w.x*5.); float b=.1+.42*r*s+pow(s,14.)*r*1.1; b*=.45+.75*max(0.,dot(w,normalize(vec3(-.4,.6,.7))));
          vec3 c=mix(vec3(.75,.78,.9),vec3(1.,.8,.55),h(id+9.)); gl_FragColor=vec4(c*b*g*1.5+.015,1.); }`,
    });
    this.ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 32), m));
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 4), new THREE.MeshBasicMaterial({ color: 0xb9ab90 })); line.position.y = 2.48; this.ball.add(line);
    this.fg.add(this.ball);
  }

  get aspect() { return this.camera.aspect; }
  get vw() { return VH * this.aspect; }
  get paperW() { return Math.min((VH * 0.7) / 1.85, this.vw * 0.7); }

  private resize() {
    const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1, d = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(d); this.renderer.setSize(w, h); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    const k = Math.min(d, 1.5); this.rtSky.setSize(w * k, h * k); this.rtA.setSize((w * k) / 4, (h * k) / 4); this.rtB.setSize((w * k) / 4, (h * k) / 4);
    this.comp.uniforms.uAsp.value = w / h;
  }
  private move = (e: PointerEvent) => { if (e.pointerType === "mouse") this.mouse.set((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1); };

  /** พื้นที่มองเห็นที่ระยะพลุ */
  private get fz() { const h = (VH * (CAM - FZ)) / CAM; return { h, w: h * this.aspect }; }
  shoot(o: { x?: number; y?: number; color?: number[]; power?: number; heart?: boolean } = {}) {
    const { w, h } = this.fz, x = (o.x ?? Math.random() * 1.7 - 0.85) * (w / 2), y = (o.y ?? 0.1 + Math.random() * 0.7) * (h / 2);
    const p = (o.power ?? this.s.power * (0.75 + Math.random() * 0.5)) * Math.min(1, 0.55 + this.aspect * 0.28);
    this.fireworks.launch(x, y, FZ, o.color ?? pick(PALETTE), p, o.heart, () => {
      if (!this.calm) gsap.fromTo(this.s, { flash: Math.max(this.s.flash, 0.1 * p) }, { flash: 0, duration: 0.5, overwrite: "auto" });
    }, () => this.onBoom?.(x / (w / 2), p));
  }
  tap(cx: number, cy: number) {
    const x = (cx / this.el.clientWidth) * 2 - 1, y = 1 - (cy / this.el.clientHeight) * 2;
    if (y > -0.45) this.shoot({ x, y, power: 0.9, heart: Math.random() < 0.25 });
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
    this.letters[2] = tex(drawLetter({ title: card.wish.title, body }, name.trim() ? `${card.fromLabel} ${name}` : "", "", script, hand));
  }
  setLetter(i: number) { this.paper.setFront(this.letters[i]); }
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
    if (s.auto) { this.acc += dt; if (this.acc > s.auto) { this.acc = -Math.random() * s.auto * 0.6; const o = { heart: Math.random() < 0.1 }; this.fireworks.after(this.onBeat?.(RISE) ?? 0, () => this.shoot(o)); } }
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
    this.ball.visible = s.ball > 0.001;
    if (this.ball.visible) { this.ball.position.y = VH / 2 - 0.72 + (1 - s.ball) * 2; this.ball.rotation.y = t * 0.35; }
    this.frame.forEach((f) => f());

    const u = this.comp.uniforms; u.uTime.value = t % 1000; u.uScroll.value = s.scroll; u.uCity.value = s.city * (1 + (this.calm ? 0 : this.pulse?.() ?? 0) * 0.16); u.uFlash.value = s.flash;
    r.setRenderTarget(this.rtSky); r.setClearColor(0, 1); r.clear(); r.render(this.sky, this.camera);
    const b = this.blur.uniforms; this.quad.material = this.blur;
    b.t.value = this.rtSky.texture; b.d.value.set(1.15 / this.rtA.width, 0); r.setRenderTarget(this.rtA); r.render(this.quad, this.quadCam);
    b.t.value = this.rtA.texture; b.d.value.set(0, 1.15 / this.rtA.height); r.setRenderTarget(this.rtB); r.render(this.quad, this.quadCam);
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
