import * as THREE from "three";

const MAX = 42000;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const GOLD = [1, 0.76, 0.36], WHITE = [1, 0.95, 0.86], RED = [1, 0.27, 0.24], ROSE = [0.95, 0.25, 0.48];

/** วินาทีที่จรวดใช้ก่อนแตก */
export const RISE = 0.85;
/** สั่งเสียงก่อนภาพกี่วินาที (เผื่อหูฟังบลูทูธ) */
export const LEAD = 0.3;

/** พลุ: คำนวณวิถีทั้งหมดบน GPU, CPU เขียนข้อมูลแค่ตอนจุด */
export class Fireworks {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  time = 0;
  private cur = 0;
  private at: Record<string, THREE.BufferAttribute> = {};
  private queue: { t: number; fn: () => void }[] = [];

  constructor() {
    const g = new THREE.BufferGeometry();
    for (const [n, s] of [["position", 3], ["aVel", 3], ["aColor", 3], ["aMeta", 4], ["aPhys", 3]] as const) {
      this.at[n] = new THREE.BufferAttribute(new Float32Array(MAX * s), s).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, this.at[n]);
    }
    for (let i = 0; i < MAX; i++) this.at.aMeta.setX(i, -999);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: `attribute vec3 aVel,aColor,aPhys; attribute vec4 aMeta; uniform float uTime,uPx; varying vec4 vC;
        void main(){
          float head=uTime-aMeta.x, t=head-aMeta.z, life=aMeta.y;
          if(t<0.||head>life){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; vC=vec4(0.); return; }
          float k=aPhys.x, f=head/life;
          vec3 p=position+aVel*(1.-exp(-k*t))/k; p.y-=aPhys.y*t*t*.5;
          float fade=pow(1.-f,1.35)*aPhys.z;
          float tw=mix(1.,.45+.55*sin(uTime*26.+aMeta.x*90.+aVel.x*70.),smoothstep(.45,.9,f));
          vC=vec4(mix(vec3(1.7,1.6,1.4),aColor,smoothstep(.0,.16,f)),fade*tw);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv; gl_PointSize=max(1.2,aMeta.w*uPx*13./-mv.z);
        }`,
      fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*3.6)-.027; if(a<=0.) discard; gl_FragColor=vec4(vC.rgb*vC.a*a*1.5,1.); }`,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
  }

  private write(n: number, fn: (i: number, put: (o: number[], v: number[], c: number[], meta: number[], phys: number[]) => void) => void) {
    if (this.cur + n > MAX) this.cur = 0;
    const s = this.cur, A = this.at;
    for (let i = 0; i < n; i++) fn(i, (o, v, c, m, p) => {
      A.position.setXYZ(s + i, o[0], o[1], o[2]); A.aVel.setXYZ(s + i, v[0], v[1], v[2]);
      A.aColor.setXYZ(s + i, c[0], c[1], c[2]); A.aMeta.setXYZW(s + i, m[0], m[1], m[2], m[3]); A.aPhys.setXYZ(s + i, p[0], p[1], p[2]);
    });
    for (const a of Object.values(A)) { a.addUpdateRange(s * a.itemSize, n * a.itemSize); a.needsUpdate = true; }
    this.cur += n;
  }

  burst(x: number, y: number, z: number, color: number[], power = 1, heart = false, sparks = 150) {
    const T = 7, now = this.time, two = Math.random() < 0.35 ? GOLD : null, willow = !heart && Math.random() < 0.3;
    let v = [0, 0, 0], life = 0, col = color;
    this.write(sparks * T, (i, put) => {
      const k = i % T;
      if (!k) {
        const a = rnd(0, Math.PI * 2), c = rnd(-1, 1), s = Math.sqrt(1 - c * c), inner = two && Math.random() < 0.35;
        const sp = 4.6 * power * (inner ? rnd(0.4, 0.55) : rnd(0.86, 1.04));
        v = [Math.cos(a) * s * sp, c * sp, Math.sin(a) * s * sp]; 
        if (heart) {
          const h = 16 * Math.sin(a) ** 3, w = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a), q = (4.4 * power * (inner ? 0.55 : 1) * rnd(0.96, 1.03)) / 16;
          v = [h * q, w * q, rnd(-0.2, 0.2)];
        }
        life = rnd(1.7, 2.7) * (willow ? 1.35 : 1); col = inner ? two! : color;
      }
      put([x, y, z], v, col, [now, life, k * 0.035, 7.5 - k * 0.55], [1.75, willow ? 0.95 : 0.55, 1 - k / (T + 0.6)]);
    });
    this.write(1, (_, put) => put([x, y, z], [0, 0, 0], color, [now, 0.45, 0, 130 * power], [1, 0, 0.22]));
  }

  /** จรวดพุ่งขึ้นแล้วแตก */
  launch(x: number, y: number, z: number, color: number[], power = 1, heart = false, onBurst?: () => void, onSoon?: () => void) {
    const D = RISE, y0 = -4.2, k = 1.4, vy = ((y - y0) * k) / (1 - Math.exp(-k * D)), now = this.time;
    this.write(16, (i, put) => put([x + rnd(-0.02, 0.02), y0, z], [0, vy, 0], [1, 0.8, 0.5], [now, D + 0.12, i * 0.014, 6 - i * 0.25], [k, 0, 1 - i / 17]));
    this.queue.push({ t: now + D, fn: () => { this.burst(x, y, z, color, power, heart); onBurst?.(); } });
    if (onSoon) this.after(D - LEAD, onSoon);
  }

  dust(p: THREE.Vector3, n = 3) {
    this.write(n, (_, put) => put([p.x + rnd(-0.12, 0.12), p.y + rnd(-0.08, 0.08), p.z], [rnd(-0.3, 0.3), rnd(-0.3, 0.2), 0], Math.random() < 0.5 ? GOLD : WHITE, [this.time, rnd(0.6, 1.4), 0, rnd(3, 6)], [1, 0.35, 1]));
  }

  after(sec: number, fn: () => void) { this.queue.push({ t: this.time + sec, fn }); }
  clearQueue() { this.queue = []; }

  update(dt: number, px: number) {
    this.time += dt;
    const due = this.queue.filter((q) => q.t <= this.time);
    this.queue = this.queue.filter((q) => q.t > this.time);
    due.forEach((q) => q.fn());
    this.points.material.uniforms.uTime.value = this.time;
    this.points.material.uniforms.uPx.value = px;
  }
}

export type Glyph = { ch: string; color: number[]; x: number; y: number; size: number; delay?: number };

/** ตัวอักษรจากจุดแสง: uForm และ uOut เป็นวินาที ให้ GSAP คุม */
export class GlyphText {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  u = { uForm: { value: 0 }, uOut: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };

  constructor(glyphs: Glyph[], font: string, step = 3.6) {
    const c = document.createElement("canvas"); c.width = 300; c.height = 340;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    const pos: number[] = [], cen: number[] = [], col: number[] = [], sd: number[] = [];
    for (const l of glyphs) {
      g.clearRect(0, 0, 300, 340); g.font = `700 240px ${font}`; g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff";
      g.fillText(l.ch, 150, 250);
      const d = g.getImageData(0, 0, 300, 340).data;
      for (let y = 0; y < 340; y += step) for (let x = 0; x < 300; x += step) {
        const px = Math.round(x + rnd(-1.5, 1.5)), py = Math.round(y + rnd(-1.5, 1.5));
        if (px < 0 || py < 0 || px > 299 || py > 339 || d[(py * 300 + px) * 4 + 3] < 128) continue;
        pos.push(l.x + ((px - 150) / 240) * l.size, l.y + ((165 - py) / 240) * l.size, 0);
        cen.push(l.x, l.y + 0.12 * l.size, l.delay ?? 0); col.push(...l.color); sd.push(Math.random());
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aCen", new THREE.Float32BufferAttribute(cen, 3));
    geo.setAttribute("aColor", new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute("aSeed", new THREE.Float32BufferAttribute(sd, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `attribute vec3 aCen,aColor; attribute float aSeed; uniform float uForm,uOut,uTime,uPx; varying vec4 vC;
        void main(){
          float t=clamp((uForm-aCen.z)/.55,0.,1.), e=1.-pow(1.-t,4.);
          vec3 p=mix(vec3(aCen.xy,0.),position,mix(.12,1.,e));
          float a=aSeed*6.283; vec2 dir=vec2(cos(a),sin(a*7.));
          p.xy+=dir*.012*sin(uTime*2.+aSeed*40.);
          p.xy+=dir*uOut*(.25+aSeed*.5); p.y-=uOut*uOut*.5;
          float tw=.72+.38*sin(uTime*(5.+aSeed*6.)+aSeed*80.);
          vec3 col=mix(mix(vec3(1.5,1.4,1.2),aColor,smoothstep(.3,1.,t)),vec3(.75,.16,.08),clamp(uOut*1.4,0.,.8));
          vC=vec4(col,step(.001,t)*tw*pow(max(0.,1.-uOut),1.6));
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=max(1.6,uPx*(4.4+aSeed*2.6)*10./-mv.z);
        }`,
      fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*3.2)-.04; if(a<=0.) discard; gl_FragColor=vec4(vC.rgb*vC.a*a*1.35,1.); }`,
    });
    this.points = new THREE.Points(geo, m); this.points.frustumCulled = false;
  }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.points.material.dispose(); }
}
