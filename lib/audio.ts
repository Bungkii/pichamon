/** เสียงทั้งหมด: เสียงนับถอยหลังและเพลงจากไฟล์ ส่วนเสียงพลุและกระดาษสังเคราะห์สด */
export class CardAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private raw: Promise<ArrayBuffer | null>;
  private buf?: Promise<AudioBuffer | null>;
  private song?: { node: AudioBufferSourceNode; gain: GainNode };
  private bgm?: { el: HTMLAudioElement; gain?: GainNode; stop: number };
  private begun = false;
  private vol = 0.75;
  private muted = false;

  constructor(src: string, bgm?: string, private from = 0, private bgmLevel = 0.6) {
    if (bgm) {
      const el = new Audio(encodeURI(bgm)); el.loop = true; el.preload = "auto"; this.bgm = { el, stop: 0 };
      el.addEventListener("loadedmetadata", () => { if (!this.begun) el.currentTime = from; });
    }
    this.raw = fetch(encodeURI(src)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
  }

  /** ต้องเรียกจากการกดของผู้ใช้ */
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.master = c.createGain(); this.master.gain.value = this.level();
      const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
      if (this.bgm) {
        this.bgm.gain = c.createGain(); this.bgm.gain.gain.value = 0;
        c.createMediaElementSource(this.bgm.el).connect(this.bgm.gain).connect(this.master);
        this.bgm.el.play().catch(() => {}); this.bgm.el.pause();
      }
      this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.buf = this.raw.then((b) => (b ? c.decodeAudioData(b.slice(0)) : null)).catch(() => null);
    }
    return this.ctx.resume();
  }
  private level() { return this.muted ? 0 : this.vol * this.vol * 1.3; }
  private apply() { if (this.ctx) this.master!.gain.setTargetAtTime(this.level(), this.ctx.currentTime, 0.04); }
  setVolume(v: number) { this.vol = v; this.apply(); }
  setMuted(m: boolean) { this.muted = m; this.apply(); }

  get running() { return this.ctx?.state === "running"; }
  /** เล่นเพลงและคืนนาฬิกาที่เดินตามเพลงจริง ภาพจึงไม่หลุดจังหวะ */
  async playSong(at?: () => number): Promise<() => number> {
    const wall = () => { const t = performance.now(); return () => (performance.now() - t) / 1000; };
    if (!this.ctx) return wall();
    const b = await this.buf; const c = this.ctx;
    if (!b || c.state !== "running") return wall();
    const from = at ? at() : -0.06; if (from >= b.duration) return wall(); // at = ตำแหน่งเพลงตามเวลาจริง ติดลบคือยังไม่ถึง
    this.stopSong(0.05);
    const node = c.createBufferSource(), gain = c.createGain(); node.buffer = b; gain.gain.value = 1.5;
    node.connect(gain).connect(this.master!);
    const t0 = c.currentTime - from; node.start(Math.max(c.currentTime, t0), Math.max(0, from));
    const me = (this.song = { node, gain });
    node.onended = () => { if (this.song === me) this.song = undefined; };
    return () => c.currentTime - t0;
  }
  get songPlaying() { return !!this.song; }
  stopSong(fade = 0.8) {
    const s = this.song; if (!s || !this.ctx) return; this.song = undefined;
    s.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); s.node.stop(this.ctx.currentTime + fade);
  }

  boom(pan = 0, power = 1) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime, p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); p.connect(this.master!);
    const n = c.createBufferSource(); n.buffer = this.noise!; const f = c.createBiquadFilter(); f.type = "lowpass";
    f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(90, t + 0.7);
    const g = c.createGain(); g.gain.setValueAtTime(0.16 * power, t); g.gain.exponentialRampToValueAtTime(0.0006, t + 1);
    n.connect(f).connect(g).connect(p); n.start(t, Math.random()); n.stop(t + 1.05);
    const k = c.createBufferSource(); k.buffer = this.noise!; const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 5200;
    const kg = c.createGain(); kg.gain.value = 0;
    for (let i = 0; i < 12; i++) { const q = t + 0.35 + Math.random() * 0.9; kg.gain.setValueAtTime(0.018 * power, q); kg.gain.setValueAtTime(0, q + 0.012); }
    k.connect(hp).connect(kg).connect(p); k.start(t); k.stop(t + 1.4);
  }
  paper() {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime, n = c.createBufferSource(); n.buffer = this.noise!;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.8; f.frequency.setValueAtTime(2200, t); f.frequency.linearRampToValueAtTime(4800, t + 0.2);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.26);
    n.connect(f).connect(g).connect(this.master!); n.start(t, Math.random()); n.stop(t + 0.3);
  }

  /** เล่นเพลง: ใส่ fadeIn = เริ่มใหม่จากวินาทีที่ตั้งไว้แล้วค่อยๆ ดังขึ้นในเวลานั้น ไม่ใส่ = เล่นต่อจากเดิม */
  playBgm(fadeIn?: number) {
    const b = this.bgm, c = this.ctx; if (!b?.gain || !c) return;
    clearTimeout(b.stop);
    if (fadeIn || !this.begun) b.el.currentTime = this.from;
    this.begun = true;
    const g = b.gain.gain, t = c.currentTime; this.hold(g);
    if (fadeIn) { g.setValueAtTime(0.012, t); g.exponentialRampToValueAtTime(this.bgmLevel, t + fadeIn); } else g.setTargetAtTime(this.bgmLevel, t, 0.4);
    b.el.play().catch(() => {});
  }
  /** หรี่เพลงให้ได้ยินเสียงคลิป โดยเพลงไม่หยุด */
  duckBgm(v: number) { const g = this.bgm?.gain?.gain; if (g && this.ctx) { this.hold(g); g.setTargetAtTime(v, this.ctx.currentTime, 0.12); } }
  /** อีกกี่วินาทีจะถึงบีตถัดไป โดยรออย่างน้อย min */
  toBeat(first: number, beat: number, min: number) {
    const el = this.bgm?.el; if (!el || el.paused) return min;
    const t = el.currentTime + min; return min + ((((first - t) % beat) + beat) % beat);
  }
  /** เสียงลมพุ่งเข้าหา */
  whoosh(len = 0.6) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = c.currentTime, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise!;
    f.type = "bandpass"; f.Q.value = 1.1; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(3200, t + len);
    g.gain.setValueAtTime(0.002, t); g.gain.exponentialRampToValueAtTime(0.2, t + len * 0.95); g.gain.exponentialRampToValueAtTime(0.0005, t + len + 0.12);
    n.connect(f).connect(g).connect(this.master!); n.start(t, Math.random()); n.stop(t + len + 0.15);
  }
  /** หยุดการเฟดที่ค้างอยู่ตรงความดังปัจจุบัน */
  private hold(g: AudioParam) { const v = g.value, t = this.ctx!.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(v, t); }
  pauseBgm() {
    const b = this.bgm, c = this.ctx; if (!b?.gain || !c) return;
    clearTimeout(b.stop); this.hold(b.gain.gain); b.gain.gain.setTargetAtTime(0, c.currentTime, 0.12); b.stop = window.setTimeout(() => b.el.pause(), 600);
  }
  dispose() { clearTimeout(this.bgm?.stop); this.bgm?.el.pause(); this.ctx?.close(); this.ctx = undefined; }
}
