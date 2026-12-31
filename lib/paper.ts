import * as THREE from "three";
import { IH, IW, PAPER, type Ink } from "./letterCanvas";

/** กระดาษกว้าง 1 สูง 1.85 พับตามรอยจริง: มุมซ้าย มุมขวา ครึ่ง ปีก */
export const TOP = 0.925, WING = 0.25;
const S = 0.05, NX = 20, NY = 37, EPS = 0.004;
export type Fold = { left: number; right: number; half: number; wing: number };

const angle = (p: number) => Math.acos(1 - 2 * Math.min(1, Math.max(0, p)));

export class Paper {
  fold: Fold = { left: 0, right: 0, half: 0, wing: 0 };
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private src: Float32Array;
  private kind: Uint8Array; // bit1 ซ้าย, bit2 มุม, bit4 ปีก
  private last = "";

  constructor(front: THREE.Texture, back: THREE.Texture) {
    const pos: number[] = [], uv: number[] = [], kind: number[] = [];
    const tri = (...p: number[][]) => {
      const cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cy = (p[0][1] + p[1][1] + p[2][1]) / 3;
      const u = Math.abs(cx), corner = u + cy - TOP > 0;
      const flatU = corner ? TOP - cy : u;
      const k = (cx < 0 ? 1 : 0) | (corner ? 2 : 0) | (flatU > WING ? 4 : 0);
      for (const [x, y] of p) { pos.push(x, y, 0); uv.push(x + 0.5, (y + TOP) / (2 * TOP)); }
      kind.push(k);
    };
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = -0.5 + i * S, y = -TOP + j * S, X = x + S, Y = y + S;
      if (i < NX / 2) { tri([x, y], [X, y], [X, Y]); tri([x, y], [X, Y], [x, Y]); }
      else { tri([x, y], [X, y], [x, Y]); tri([X, y], [X, Y], [x, Y]); }
    }
    this.src = new Float32Array(pos); this.kind = new Uint8Array(kind);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
    const paper = [1, 3, 5].map((i) => (parseInt(PAPER.slice(i, i + 2), 16) / 255).toFixed(4)).join(",");
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: { tFront: { value: front }, tBack: { value: back }, uLight: { value: 1 }, tInk: { value: null as THREE.Texture | null }, uInk: { value: 1e3 } },
      vertexShader: `varying vec2 vUv; varying vec3 vP;
        void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vP=p.xyz; gl_Position=projectionMatrix*p; }`,
      fragmentShader: `uniform sampler2D tFront,tBack; uniform sampler2D tInk; uniform float uLight,uInk; varying vec2 vUv; varying vec3 vP;
        void main(){
          vec4 f=texture2D(tFront,vUv), b=texture2D(tBack,vUv);
          if(uInk<999.){ // หมึกที่ปากกายังลากไปไม่ถึงให้เห็นเป็นกระดาษเปล่า
            vec2 r=floor(texture2D(tInk,vec2(vUv.x,1.-vUv.y)).rg*255.+.5); float t=(r.x*256.+r.y)/512., k=uInk-t; vec3 paper=vec3(${paper});
            if(t>0.){ // หมึกเปียกออกทองแล้วค่อยๆ แห้งเป็นสีเข้ม
              vec3 wet=(paper-f.rgb)*vec3(.95,.5,.05)*exp(-max(k,0.)*1.1);
              f.rgb=mix(paper,f.rgb+wet,smoothstep(0.,.07,k));
            }
          }
          vec4 c=gl_FrontFacing?f:b;
          if(c.a<.4) discard;
          vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
          float d=abs(dot(n,normalize(vec3(.12,.35,1.))));
          gl_FragColor=vec4(c.rgb*mix(.42,1.04,smoothstep(.0,.95,d))*uLight,c.a);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
  }

  setFront(t: THREE.Texture) { this.mesh.material.uniforms.tFront.value = t; this.ink.value = 1e3; }
  /** จังหวะที่ปากกาเขียนมาถึง (1000 = เห็นครบทั้งแผ่น) */
  get ink() { return this.mesh.material.uniforms.uInk as { value: number }; }
  /** ซ่อนตัวหนังสือไว้รอเขียน แล้วเลื่อน ink จาก 0 ถึง ink.beats */
  blank(ink: Ink) {
    const u = this.mesh.material.uniforms; u.tInk.value?.dispose();
    const t = new THREE.DataTexture(ink.map, IW, IH, THREE.RGFormat); t.unpackAlignment = 1; t.needsUpdate = true;
    u.tInk.value = t; u.uInk.value = 0;
  }

  update() {
    const f = this.fold, key = `${f.left}|${f.right}|${f.half}|${f.wing}`;
    if (key === this.last) return;
    this.last = key;
    const out = this.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const a = out.array as Float32Array, s = this.src, r2 = Math.SQRT1_2;
    const al = angle(f.left), ar = angle(f.right), h = angle(f.half), w = angle(f.wing), PI = Math.PI;
    for (let i = 0; i < s.length; i += 3) {
      const k = this.kind[(i / 9) | 0], left = k & 1;
      let u = Math.abs(s[i]), y = s[i + 1], z = 0;
      if (k & 2) {
        const t = left ? al : ar, q = (u + y - TOP) * r2, d = q * (Math.cos(t) - 1);
        u += d * r2; y += d * r2; z = q * Math.sin(t) + (EPS * t) / PI;
      }
      if (k & 4 && w > 0) {
        const e = u - WING, c = Math.cos(w), n = Math.sin(w);
        u = WING + e * c + z * n; z = -e * n + z * c - (EPS * w) / PI;
      }
      let x = u;
      if (left) {
        const c = Math.cos(h), n = Math.sin(h), x0 = -u;
        x = x0 * c + z * n; z = -x0 * n + z * c + (EPS * 5 * h) / PI;
      }
      a[i] = x; a[i + 1] = y; a[i + 2] = z;
    }
    out.needsUpdate = true;
  }
}
