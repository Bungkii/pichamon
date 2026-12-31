type Bgm = { src: string; first: number; beat: number; volume: number; underClip: number };

/** เสียงทั้งหมด: เสียงนับถอยหลังและเพลงจากไฟล์ ส่วนเสียงพลุและกระดาษสังเคราะห์สด */
export class CardAudio {
  private ctx?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private raw: Promise<ArrayBuffer | null>;
  private buf?: Promise<AudioBuffer | null>;
  private song?: { node: AudioBufferSourceNode; gain: GainNode };
  private music?: { node: AudioBufferSourceNode; zero: number; open: number }; // zero = เวลาของ ctx ที่ตรงกับวินาทีที่ 0 ของเพลง
  private tune: Promise<AudioBuffer | null>;
  private bus?: GainNode;
  private turn = 0;
  private lag = 0;
  private lagAt = 0;
  private vol = 0.75;
  private muted = false;

  constructor(src: string, private bgm: Bgm, private cut: number, private drop: number) {
    const get = (u: string) => fetch(encodeURI(u)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    this.raw = get(src);
    // แปลงเพลงไว้ก่อนตั้งแต่โหลดหน้า จะได้สั่งเล่นตรงเวลาระดับตัวอย่างเสียง
    this.tune = get(bgm.src).then((b) => (b ? new OfflineAudioContext(2, 1, 44100).decodeAudioData(b) : null)).catch(() => null);
  }
  /** ตำแหน่งเพลงตอน cut เพื่อให้จังหวะแรกของห้องลงที่ drop พอดี */
  private get from() { return this.bgm.first - (this.drop - this.cut); }

  /** ต้องเรียกจากการกดของผู้ใช้ */
  unlock() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.master = c.createGain(); this.master.gain.value = this.level();
      const comp = c.createDynamicsCompressor(); this.master.connect(comp).connect(c.destination);
      this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(this.master);
      const session = (navigator as { audioSession?: { type: string } }).audioSession; if (session) session.type = "playback"; // iPhone เปิดโหมดเงียบก็ยังได้ยิน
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
  /** เล่นเสียงนับถอยหลังแล้วตัดเข้าเพลงที่วินาที cut คืนนาฬิกาที่เดินตามเสียงจริง
   *  at = ตำแหน่งตามเวลาจริง (โหมดเที่ยงคืน) ติดลบคือยังไม่ถึง */
  async playSong(at?: () => number): Promise<() => number> {
    const wall = () => { const t = performance.now(); return () => (performance.now() - t) / 1000; };
    if (!this.ctx) return wall();
    const b = await this.buf; const c = this.ctx;
    if (!b || c.state !== "running") return wall();
    this.stopSong(0.05);
    const from = at ? at() + this.latency : -0.06, t0 = c.currentTime - from, clock = () => c.currentTime - t0 - this.latency;
    if (from < this.cut) {
      const node = c.createBufferSource(), gain = c.createGain(); node.buffer = b; node.connect(gain).connect(this.master!);
      gain.gain.value = 1.5; gain.gain.setValueAtTime(1.5, t0 + this.cut - 0.06); gain.gain.linearRampToValueAtTime(0, t0 + this.cut + 0.05);
      node.start(Math.max(c.currentTime, t0), Math.max(0, from)); node.stop(t0 + this.cut + 0.1);
      const me = (this.song = { node, gain }); node.onended = () => { if (this.song === me) this.song = undefined; };
    }
    this.play(this.from - this.cut - t0, t0 + this.cut);
    return clock;
  }
  /** ตั้งเพลงให้ดังที่เวลา open ของ ctx ถ้าโหลดเสร็จช้ากว่านั้นก็เข้ากลางเพลงตรงจังหวะเดิม (shift = วินาทีเพลงลบเวลา ctx) */
  private async play(shift: number, open: number) {
    this.cutMusic(0); const me = ++this.turn, b = await this.tune, c = this.ctx;
    if (!b || !c || me !== this.turn) return;
    const node = c.createBufferSource(), at = Math.max(open, c.currentTime + 0.03), bar = this.bgm.beat * 4;
    node.buffer = b; node.connect(this.bus!); node.loop = true; node.loopStart = this.bgm.first; // วนกลับที่ต้นห้อง จังหวะจึงไม่สะดุด
    node.loopEnd = this.bgm.first + Math.floor((b.duration - 0.05 - this.bgm.first) / bar) * bar;
    node.start(at, at + shift); this.music = { node, zero: -shift, open: at };
    const g = this.bus!.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(0, c.currentTime); g.setValueAtTime(0, at); g.linearRampToValueAtTime(this.bgm.volume, at + 0.05);
  }
  private cutMusic(fade: number) {
    this.turn++; const m = this.music, c = this.ctx; this.music = undefined; if (!m || !c) return;
    if (fade) { const g = this.bus!.gain; this.hold(g); g.setTargetAtTime(0, c.currentTime, fade / 4); }
    m.node.stop(c.currentTime + fade);
  }
  /** เวลาที่เสียงใช้เดินทางถึงลำโพง (หูฟังบลูทูธอาจถึง 0.2 วิ) ภาพจะรอเท่านี้ให้ตรงกับที่หูได้ยิน */
  get latency() {
    const c = this.ctx; if (!c) return 0;
    const x = Math.min(0.4, c.outputLatency || c.baseLatency || 0), t = performance.now(); // ค่าจากเบราว์เซอร์แกว่ง จึงเฉลี่ยให้นิ่ง
    this.lag = this.lag ? this.lag + (x - this.lag) * (1 - Math.exp((this.lagAt - t) / 1500)) : x; this.lagAt = t;
    return this.lag;
  }
  /** แปลง "อีก sec วินาทีภาพจะมา" เป็นเวลาสั่งเสียง ถ้าใกล้บีตอยู่แล้วให้ลงบนบีตเป๊ะ */
  private due(sec: number) {
    const c = this.ctx!, m = this.music; let at = c.currentTime + sec - this.latency;
    if (m && at >= m.open) { const T = this.bgm.beat, q = (at - m.zero - this.bgm.first) / T, d = (Math.round(q) - q) * T; if (Math.abs(d) < 0.09) at += d; }
    return Math.max(c.currentTime, at);
  }
  /** วินาทีของเพลงที่กำลังได้ยินอยู่ตอนนี้ (นับต่อเนื่องไม่รีเซ็ตตอนวน ถ้าเพลงกำลังจะเริ่มก็นับล่วงหน้าให้) */
  get heard(): number | null {
    const m = this.music, c = this.ctx; if (!m || !c || c.state !== "running") return null;
    return c.currentTime - this.latency - m.zero;
  }
  /** อีกกี่วินาทีจะถึงจังหวะถัดไป โดยรออย่างน้อย min (every = 1 ทุกบีต, 4 = ต้นห้อง) */
  wait(min: number, every = 1) {
    const h = this.heard; if (h === null) return min;
    const T = this.bgm.beat * every, t = h + min - this.bgm.first; return min + (((-t % T) + T) % T);
  }
  /** แรงของบีต 1 → 0 ใช้ให้แสงและปุ่มเต้นตามเพลง */
  get pulse() {
    const h = this.heard, m = this.music; if (h === null || !m || h < m.open - m.zero) return 0;
    const n = (h - this.bgm.first) / this.bgm.beat, b = Math.floor(n + 1e-6), k = ((b % 4) + 4) % 4;
    return Math.exp(-(n - b) * 3.2) * (k === 0 ? 1 : k === 2 ? 0.75 : 0.35);
  }
  get songPlaying() { return !!this.song; }
  stopSong(fade = 0.8) {
    const s = this.song; if (!s || !this.ctx) return; this.song = undefined;
    s.gain.gain.setTargetAtTime(0, this.ctx.currentTime, fade / 3); s.node.stop(this.ctx.currentTime + fade);
  }

  /** เสียงพลุ สั่งล่วงหน้าได้: sec = อีกกี่วินาทีภาพจะแตก */
  boom(pan = 0, power = 1, sec = 0) {
    const c = this.ctx; if (!c || c.state !== "running") return;
    const t = this.due(sec), p = c.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); p.connect(this.master!);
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

  /** เล่นเพลงต่อจากเดิม หรือเริ่มที่ต้นท่อนถ้ายังไม่เคยเริ่ม (กดข้ามการนับ) */
  playBgm() {
    const c = this.ctx; if (!c || !this.bus) return;
    if (this.music && c.currentTime >= this.music.open) { const g = this.bus.gain; this.hold(g); g.setTargetAtTime(this.bgm.volume, c.currentTime, 0.4); return; }
    const at = c.currentTime + 0.05; this.play(this.from - at, at);
  }
  /** หรี่เพลงให้ได้ยินเสียงคลิป โดยเพลงไม่หยุด */
  duckBgm(v: number) { const g = this.bus?.gain; if (g && this.ctx) { this.hold(g); g.setTargetAtTime(v, this.ctx.currentTime, 0.12); } }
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
  /** หยุดและรีเซ็ต ครั้งหน้าเริ่มใหม่ */
  pauseBgm() { this.cutMusic(0.5); }
  dispose() { this.turn++; this.ctx?.close(); this.ctx = undefined; }
}
