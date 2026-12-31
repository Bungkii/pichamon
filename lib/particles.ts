import * as THREE from "three";

const MAX = 90000;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const GOLD = [1, 0.76, 0.36], WHITE = [1, 0.95, 0.86], RED = [1, 0.27, 0.24], ROSE = [0.95, 0.25, 0.48];

/** วินาทีที่จรวดใช้ก่อนแตก */
export const RISE = 0.85;
/** สั่งเสียงก่อนภาพกี่วินาที (เผื่อหูฟังบลูทูธ) */
export const LEAD = 0.3;

export type Kind = "peony" | "willow" | "ring" | "palm" | "crackle";
const KINDS: Kind[] = ["peony", "peony", "willow", "ring", "palm", "crackle"];

/** พลุ: คำนวณวิถีทั้งหมดบน GPU, CPU เขียนข้อมูลแค่ตอนจุด */
export class Fireworks {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  time = 0;
  /** ลดจำนวนประกายบนเครื่องช้า (0-1) */
  density = 1;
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
          float head=uTime-aMeta.x, t=head-aMeta.z*(1.+head*.7), life=aMeta.y; // หางยืดออกตอนร่วง
          if(t<0.||head>life){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; vC=vec4(0.); return; }
          float k=aPhys.x, f=head/life;
          vec3 p=position+aVel*(1.-exp(-k*t))/k; p.y-=aPhys.y*t*t*.5;
          float fade=pow(1.-f,1.1)*aPhys.z;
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

  /** peony = กลม, willow = หลิวทองห้อยยาว, ring = วงแหวนมีแกน, palm = ใบปาล์ม, crackle = แตกซ้ำ */
  burst(x: number, y: number, z: number, color: number[], power = 1, heart = false, sparks = 150, kind: Kind = KINDS[Math.floor(Math.random() * KINDS.length)]) {
    const T = 7, now = this.time, two = Math.random() < 0.35 ? GOLD : null, is = (k: Kind) => !heart && kind === k, willow = is("willow");
    const tilt = rnd(-0.9, 0.9), lean = rnd(0.25, 0.5), arms = Array.from({ length: 13 }, (_, i) => (i / 13) * Math.PI * 2 + rnd(-0.12, 0.12));
    let v = [0, 0, 0], life = 0, col = color;
    this.write(Math.round(sparks * this.density) * T, (i, put) => {
      const k = i % T;
      if (!k) {
        const a = rnd(0, Math.PI * 2), c = rnd(-1, 1), s = Math.sqrt(1 - c * c), inner = two && Math.random() < 0.35;
        const sp = 4.6 * power * (inner ? rnd(0.4, 0.55) : rnd(0.86, 1.04));
        v = [Math.cos(a) * s * sp, c * sp, Math.sin(a) * s * sp]; life = rnd(2.2, 3.7); col = inner ? two! : color;
        if (heart) {
          const h = 16 * Math.sin(a) ** 3, w = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a), q = (4.4 * power * (inner ? 0.55 : 1) * rnd(0.96, 1.03)) / 16;
          v = [h * q, w * q, rnd(-0.2, 0.2)];
        } else if (willow) { life = rnd(3.2, 4.8); col = Math.random() < 0.8 ? GOLD : WHITE; }
        else if (is("ring")) {
          if (Math.random() < 0.62) { const q = 5.6 * power * rnd(0.97, 1.03), ex = Math.cos(a) * q, ey = Math.sin(a) * q * lean; v = [ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt), 0]; col = WHITE; }
          else { v = v.map((n) => n * 0.5); col = color; }
        } else if (is("palm")) { const q = 5.4 * power * rnd(0.25, 1), r = arms[Math.floor(Math.random() * 13)] + rnd(-0.03, 0.03); v = [Math.cos(r) * q, Math.sin(r) * q + 0.7, rnd(-0.3, 0.3)]; life = rnd(2.3, 3.5); }
      }
      put([x, y, z], v, col, [now, life, k * (willow ? 0.075 : 0.035), 7.5 - k * 0.55], [1.75, heart ? 0.75 : willow ? 1.15 : is("palm") ? 1.5 : 1.3, 1 - k / (T + 0.6)]);
    });
    // สะเก็ดไฟร่วงโปรยลงมาช้าๆ หลังพลุบาน
    this.write(Math.round(sparks * 0.5 * this.density), (_, put) => { const a = rnd(0, Math.PI * 2), q = rnd(0.5, 2.5) * power; put([x + Math.cos(a) * q, y + Math.sin(a) * q * 0.8, z], [rnd(-0.35, 0.35), rnd(-0.5, 0.1), 0], Math.random() < 0.6 ? GOLD : col, [now + rnd(0.7, 1.5), rnd(2, 3.8), 0, rnd(3, 5.5)], [0.5, rnd(0.7, 1.3), 0.85]); });
    if (is("crackle")) for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = rnd(1.1, 1.9) * power, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      this.after(rnd(0.62, 0.95), () => this.write(Math.round(40 * this.density), (_, put) => { const q = rnd(0, Math.PI * 2), u = rnd(0.6, 2.2) * power; put([px, py, z], [Math.cos(q) * u, Math.sin(q) * u, 0], i % 2 ? GOLD : WHITE, [this.time, rnd(0.5, 1.1), 0, rnd(4, 7)], [2, 0.5, 1]); }));
    }
    this.write(1, (_, put) => put([x, y, z], [0, 0, 0], color, [now, 0.45, 0, 130 * power], [1, 0, 0.22]));
  }

  /** ดาวหางพุ่งจากหลังตึกเป็นรูปพัด lean = เอียงซ้ายขวา, sweep = ไล่ทีละเส้น */
  fan(x: number, lean: number, color: number[], power = 1, n = 9, spread = 1.1, sweep = 0) {
    const T = 22;
    this.write(n * T, (i, put) => {
      const j = Math.floor(i / T), k = i % T, a = lean + (n > 1 ? j / (n - 1) - 0.5 : 0) * spread, v = 10.2 * power;
      put([x, -3.3, -3], [Math.sin(a) * v, Math.cos(a) * v, 0], k < 3 ? WHITE : j % 2 ? GOLD : color, [this.time + j * sweep, 1.35, k * 0.017, 9 - k * 0.3], [1.4, 2.2, 1 - k / (T + 1)]);
    });
  }
  /** ม่านน้ำตกทองทั้งฟ้า */
  curtain(width: number, y: number, dur = 3) {
    this.write(Math.round(4200 * this.density), (_, put) => put([rnd(-width / 2, width / 2), y + rnd(-0.15, 0.15), -3], [rnd(-0.15, 0.15), rnd(-1.6, -0.5), 0], Math.random() < 0.75 ? GOLD : WHITE, [this.time + rnd(0, dur), rnd(1.3, 2.4), 0, rnd(3.5, 7)], [0.5, 0.9, 0.9]));
  }
  /** ดาวตก */
  star(w: number) {
    const x = rnd(-0.4, 0.9) * w / 2, y = rnd(2.4, 4), v = -rnd(9, 13);
    this.write(46, (i, put) => put([x, y, -3], [v, v * 0.42, 0], WHITE, [this.time, 1, i * 0.006, 5 - i * 0.09], [0.7, 0, 0.8 * (1 - i / 47)]));
  }

  /** จรวดพุ่งขึ้นแล้วแตก */
  launch(x: number, y: number, z: number, color: number[], power = 1, heart = false, onBurst?: () => void, onSoon?: () => void, kind?: Kind) {
    const D = RISE, y0 = -4.2, k = 1.4, vy = ((y - y0) * k) / (1 - Math.exp(-k * D)), now = this.time;
    this.write(16, (i, put) => put([x + rnd(-0.02, 0.02), y0, z], [0, vy, 0], [1, 0.8, 0.5], [now, D + 0.12, i * 0.014, 6 - i * 0.25], [k, 0, 1 - i / 17]));
    this.queue.push({ t: now + D, fn: () => { this.burst(x, y, z, color, power, heart, undefined, kind); onBurst?.(); } });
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
  u = { uForm: { value: 0 }, uOut: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 }, uWin: { value: new THREE.Vector2(0, 99) } }; // uWin = [กลาง, ครึ่งความสูง] ของช่องที่มองเห็น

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
      vertexShader: `attribute vec3 aCen,aColor; attribute float aSeed; uniform float uForm,uOut,uTime,uPx; uniform vec2 uWin; varying vec4 vC;
        void main(){
          float t=clamp((uForm-aCen.z)/.55,0.,1.), e=1.-pow(1.-t,4.);
          vec3 p=mix(vec3(aCen.xy,0.),position,mix(.12,1.,e));
          float a=aSeed*6.283; vec2 dir=vec2(cos(a),sin(a*7.));
          p.xy+=dir*.012*sin(uTime*2.+aSeed*40.);
          p.xy+=dir*uOut*(.25+aSeed*.5); p.y-=uOut*uOut*.5;
          float tw=.72+.38*sin(uTime*(5.+aSeed*6.)+aSeed*80.);
          vec3 col=mix(mix(vec3(1.5,1.4,1.2),aColor,smoothstep(.3,1.,t)),vec3(.75,.16,.08),clamp(uOut*1.4,0.,.8));
          vC=vec4(col,step(.001,t)*tw*pow(max(0.,1.-uOut),1.6)*smoothstep(uWin.y,uWin.y*.8,abs((modelMatrix*vec4(position,1.)).y-uWin.x)));
          vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
          gl_PointSize=max(1.6,uPx*(4.4+aSeed*2.6)*10./-mv.z);
        }`,
      fragmentShader: `varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*3.2)-.04; if(a<=0.) discard; gl_FragColor=vec4(vC.rgb*vC.a*a*1.35,1.); }`,
    });
    this.points = new THREE.Points(geo, m); this.points.frustumCulled = false;
  }
  dispose() { this.points.removeFromParent(); this.points.geometry.dispose(); this.points.material.dispose(); }
}

/** โคมลอยหลายร้อยดวงลอยขึ้นจากหลังเมือง คำนวณบน GPU ทั้งหมด */
export class Lanterns {
  points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  u = { uAge: { value: 0 }, uAlpha: { value: 0 }, uAsp: { value: 1 }, uPx: { value: 1 } };
  constructor(private n = 950) {
    const a = new Float32Array(n * 4), b = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { a.set([rnd(-1.15, 1.15), rnd(0, 1) ** 1.2 * 9, 12 + (1 - Math.random() ** 1.5) * 36, Math.random()], i * 4); b.set([rnd(0.8, 1.25), Math.random()], i * 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aA", new THREE.BufferAttribute(a, 4)); g.setAttribute("aB", new THREE.BufferAttribute(b, 2)); // aA = x, เวลาเริ่ม, ระยะ, สุ่ม
    const m = new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: `attribute vec4 aA; attribute vec2 aB; uniform float uAge,uAlpha,uAsp,uPx; varying vec3 v;
        void main(){
          float D=aA.z, q=(uAge-aA.y)*(.1+1.6/D)*aB.x; if(q<0.||uAlpha<.002){ gl_Position=vec4(9.,9.,9.,1.); gl_PointSize=0.; v=vec3(0.); return; }
          float y=-.72+mod(q,1.95), sway=sin(uAge*(.5+aA.w*.5)+aA.w*40.)*.5/D;
          vec4 mv=vec4((aA.x+sway+q*.05)*uAsp*D*.36397,y*D*.36397,-D,1.);
          gl_Position=projectionMatrix*mv; gl_PointSize=clamp(uPx*880./D*aB.x,6.,150.);
          float fl=.82+.18*sin(uAge*(7.+aA.w*6.)+aA.w*90.);
          v=vec3(uAlpha*fl*smoothstep(1.25,.7,y)*mix(1.,.5,smoothstep(13.,46.,D)),aB.y,sin(uAge*.6+aA.w*30.)*.2);
        }`,
      fragmentShader: `varying vec3 v; void main(){ vec2 p=(gl_PointCoord-.5)*2.; p=vec2(p.x*cos(v.z)-p.y*sin(v.z),p.x*sin(v.z)+p.y*cos(v.z)); p.y=-p.y;
          // โคมกระดาษสาทรงกระบอก บนบุบไม่เท่ากัน ก้นเปิดเห็นวงไผ่กับเปลวไฟ
          float W=.31+.025*smoothstep(-.4,.35,p.y)-.05*smoothstep(.36,.52,p.y), top=.47+.035*sin(p.x*9.+v.y*30.)-p.x*p.x*.35;
          float rim=-.4-.07*sqrt(max(0.,1.-p.x*p.x/(W*W))), body=smoothstep(W,W-.025,abs(p.x))*smoothstep(rim-.012,rim+.012,p.y)*smoothstep(top,top-.03,p.y);
          float h=clamp((p.y+.42)/.9,0.,1.); vec3 c=mix(vec3(1.5,.98,.42),vec3(1.05,.5,.24),smoothstep(0.,.5,h)); c=mix(c,vec3(.72,.33,.24),smoothstep(.45,1.,h));
          c*=.8+.2*cos(p.x/W*1.35); c*=1.-.1*smoothstep(.02,.0,abs(p.x-.1+v.y*.16)); c*=.72+.45*exp(-dot(p-vec2(0.,-.3),p-vec2(0.,-.3))*9.);
          float ring=length(vec2(p.x/W,(p.y+.4)/.07)); c=mix(c,vec3(.95,.55,.2),smoothstep(1.,.92,ring)*.55); c*=1.-.6*smoothstep(.1,.0,abs(ring-1.))*step(p.y,-.38);
          float fire=exp(-pow(p.x/.055,2.)-pow((p.y+.385)/.085,2.)), glow=exp(-dot(p,p)*4.5)*.13*(1.-smoothstep(.75,1.,length(p)));
          gl_FragColor=vec4((c*body*.95+vec3(1.7,1.4,.9)*fire+vec3(1.,.48,.16)*glow)*v.x,1.); }`,
    });
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; this.points.visible = false;
  }
  update(dt: number, alpha: number, share: number, asp: number, px: number) {
    const on = alpha > 0.002; if (!on) this.u.uAge.value = 0;
    this.points.geometry.setDrawRange(0, Math.round(this.n * share)); this.points.visible = on; this.u.uAge.value += dt; this.u.uAlpha.value = alpha; this.u.uAsp.value = asp; this.u.uPx.value = px;
  }
}
