/** วาดเมืองล้านนายามค่ำ: ดอยซ้อนกัน เจดีย์ทอง วิหาร เรือนกาแล และตุง (ต่อซ้ายขวาได้) สร้างจากโค้ดทั้งหมด */
export function drawCity() {
  const W = 6144, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!, TAU = Math.PI * 2;
  let s = 20270101; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const warm = (a: number) => `rgba(${240 + r() * 15},${160 + r() * 55},${70 + r() * 50},${a})`;
  const glow = (color: string, blur: number, fn: () => void) => { g.save(); g.shadowColor = color; g.shadowBlur = blur; fn(); g.restore(); };

  // ดอยสามชั้น ใช้คลื่นที่ครบรอบพอดีจึงต่อขอบได้
  const ridge = (base: number, amp: number, waves: number[], top: string, bottom: string, lights: number) => {
    const y = (x: number) => H - base - amp * waves.reduce((a, n, i) => a + Math.sin((x / W) * TAU * n + n * 1.7 + i) / (i + 1.4), 0);
    const f = g.createLinearGradient(0, H - base - amp * 1.4, 0, H); f.addColorStop(0, top); f.addColorStop(1, bottom);
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 6) g.lineTo(x, y(x)); g.lineTo(W, H); g.fillStyle = f; g.fill();
    g.beginPath(); for (let x = 0; x <= W; x += 6) g.lineTo(x, y(x)); g.strokeStyle = "rgba(255,190,120,.16)"; g.lineWidth = 2; g.stroke();
    for (let i = 0; i < lights; i++) { const x = r() * W, yy = y(x) + 12 + r() * (H - y(x) - 20); g.fillStyle = warm(0.35 + r() * 0.6); g.beginPath(); g.arc(x, yy, 0.9 + r() * 1.3, 0, TAU); g.fill(); }
    return y;
  };
  const far = ridge(196, 60, [3, 7, 13, 29], "rgb(26,20,36)", "rgb(46,28,30)", 260);
  // พระธาตุบนดอยกับทางขึ้นที่มีไฟเรียง
  for (const x of [W * 0.36, W * 0.63, W * 0.12, W * 0.88]) {
    glow("#ffd27f", 26, () => { g.fillStyle = "#ffe7ae"; const y = far(x) + 4; g.beginPath(); g.moveTo(x - 9, y); g.quadraticCurveTo(x - 6, y - 14, x, y - 40); g.quadraticCurveTo(x + 6, y - 14, x + 9, y); g.fill(); });
    for (let i = 0; i < 26; i++) { g.fillStyle = warm(0.9); g.beginPath(); g.arc(x + Math.sin(i * 0.55) * (4 + i * 1.5), far(x) + 10 + i * 6, 1.5, 0, TAU); g.fill(); }
  }
  ridge(112, 42, [4, 9, 17, 37], "rgb(22,15,20)", "rgb(58,34,20)", 420);

  const tree = (x: number, h: number) => {
    g.fillStyle = "rgb(20,15,10)"; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * h * 0.6, H - h * (0.45 + r() * 0.5), h * 0.27, h * 0.2, 0, 0, TAU); g.fill(); } g.fillRect(x - 3, H - h * 0.5, 6, h * 0.5);
  };
  const palm = (x: number, h: number) => {
    g.strokeStyle = "rgb(18,13,9)"; g.lineWidth = 5; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x + 8, H - h / 2, x + 4, H - h); g.stroke(); g.lineWidth = 4;
    for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8), q = h * 0.26; g.beginPath(); g.moveTo(x + 4, H - h); g.quadraticCurveTo(x + 4 + Math.cos(a) * q * 0.7, H - h + Math.sin(a) * q * 0.8 - 8, x + 4 + Math.cos(a) * q, H - h + Math.sin(a) * q * 0.4 + 14); g.stroke(); }
  };
  const goldFill = (x: number, w: number, k = 1) => {
    const f = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    for (const [p, v] of [[0, 0.34], [0.3, 0.85], [0.46, 1.12], [0.7, 0.72], [1, 0.26]] as const) f.addColorStop(p, `rgb(${Math.min(255, 236 * v * k)},${Math.min(255, 164 * v * k)},${Math.min(255, 62 * v * k)})`); return f;
  };
  /** เจดีย์ทรงล้านนา: ฐานย่อมุมซ้อนชั้น องค์ระฆัง ปล้องไฉน และฉัตร */
  const chedi = (x: number, h: number) => {
    const w = h * 0.62; let y = H;
    const slab = (hw: number, hh: number) => { g.fillStyle = goldFill(x, hw); g.fillRect(x - hw / 2, y - hh, hw, hh); g.fillStyle = "rgba(255,232,170,.85)"; g.fillRect(x - hw / 2 - 2, y - hh, hw + 4, 2.5); g.fillStyle = "rgba(40,18,4,.45)"; g.fillRect(x - hw / 2, y - 3, hw, 3); y -= hh; };
    for (const [a, b] of [[1, 0.07], [0.9, 0.05], [0.78, 0.13], [0.84, 0.025], [0.68, 0.04], [0.58, 0.05], [0.5, 0.04], [0.43, 0.035]]) slab(w * a, h * b);
    for (const k of [-1, 0, 1]) glow("#ffb84d", 14, () => { g.fillStyle = "#ffe2a0"; g.beginPath(); g.ellipse(x + k * w * 0.23, H - h * 0.17, w * 0.045, h * 0.04, 0, Math.PI, TAU); g.rect(x + k * w * 0.23 - w * 0.045, H - h * 0.17, w * 0.09, h * 0.035); g.fill(); });
    const b = w * 0.4, by = y, bh = h * 0.16; // องค์ระฆัง
    g.fillStyle = goldFill(x, b); g.beginPath(); g.moveTo(x - b / 2, by); g.bezierCurveTo(x - b * 0.36, by - bh * 0.3, x - b * 0.42, by - bh * 0.9, x - b * 0.15, by - bh); g.lineTo(x + b * 0.15, by - bh); g.bezierCurveTo(x + b * 0.42, by - bh * 0.9, x + b * 0.36, by - bh * 0.3, x + b / 2, by); g.fill();
    y = by - bh; slab(w * 0.17, h * 0.022);
    for (let i = 0; i < 9; i++) slab(w * (0.13 - i * 0.0115), h * 0.019);
    glow("#ffdc8c", 20, () => { g.fillStyle = "#fff0c4"; g.beginPath(); g.moveTo(x - w * 0.018, y); g.lineTo(x, y - h * 0.17); g.lineTo(x + w * 0.018, y); g.fill(); for (let i = 0; i < 3; i++) g.fillRect(x - w * (0.035 - i * 0.009), y - h * (0.035 + i * 0.035), w * (0.07 - i * 0.018), 2.5); });
  };
  const chat = (x: number, h: number) => { // ฉัตรทองมุมลานพระธาตุ
    g.fillStyle = "#c98a35"; g.fillRect(x - 1.5, H - h, 3, h); glow("#ffcf7a", 10, () => { g.fillStyle = "#ffdf9a"; for (let i = 0; i < 5; i++) { const q = 17 - i * 3, y = H - h + 42 - i * 11; g.beginPath(); g.moveTo(x - q, y); g.quadraticCurveTo(x, y - 14, x + q, y); g.fill(); } });
  };
  /** วิหารหน้าจั่ว หลังคาซ้อนสามตับ ชายคาอ่อนโค้ง มีช่อฟ้า */
  const viharn = (x: number, w: number, h: number) => {
    const wall = h * 0.36, y0 = H - h;
    g.fillStyle = "rgb(70,30,16)"; g.fillRect(x - w * 0.36, H - wall, w * 0.72, wall);
    glow("#ffb347", 24, () => { g.fillStyle = "#ffd58a"; g.beginPath(); g.moveTo(x - w * 0.075, H); g.lineTo(x - w * 0.075, H - wall * 0.62); g.quadraticCurveTo(x, H - wall * 1.05, x + w * 0.075, H - wall * 0.62); g.lineTo(x + w * 0.075, H); g.fill(); });
    for (const k of [-0.34, -0.2, 0.2, 0.34]) { g.fillStyle = goldFill(x + k * w, w * 0.035); g.fillRect(x + k * w - w * 0.017, H - wall, w * 0.034, wall); }
    for (const k of [-0.27, 0.27]) { g.fillStyle = "rgba(255,190,100,.75)"; g.fillRect(x + k * w - w * 0.025, H - wall * 0.7, w * 0.05, wall * 0.45); }
    const roof = (hw: number, top: number, eave: number, color: string) => {
      const side = (k: number) => { g.quadraticCurveTo(x + k * hw * 0.42, top + (eave - top) * 0.78, x + k * hw, eave); g.lineTo(x + k * hw * 1.05, eave - 12); };
      g.beginPath(); g.moveTo(x, top); side(1); g.lineTo(x + hw * 0.92, eave + 9); g.lineTo(x - hw * 0.92, eave + 9); g.lineTo(x - hw * 1.05, eave - 12); g.lineTo(x - hw, eave); g.quadraticCurveTo(x - hw * 0.42, top + (eave - top) * 0.78, x, top); g.fillStyle = color; g.fill();
      g.strokeStyle = "#ffcb6b"; g.lineWidth = 3.5; for (const k of [1, -1]) { g.beginPath(); g.moveTo(x, top); side(k); g.stroke(); }
    };
    roof(w * 0.54, y0 + h * 0.2, H - wall + h * 0.03, "rgb(86,34,18)"); roof(w * 0.4, y0 + h * 0.1, H - wall - h * 0.09, "rgb(104,42,20)"); roof(w * 0.28, y0, H - wall - h * 0.2, "rgb(122,50,22)");
    g.fillStyle = "rgba(240,170,70,.8)"; g.beginPath(); g.moveTo(x, y0 + h * 0.13); g.quadraticCurveTo(x + w * 0.09, y0 + h * 0.36, x + w * 0.2, y0 + h * 0.4); g.lineTo(x - w * 0.2, y0 + h * 0.4); g.quadraticCurveTo(x - w * 0.09, y0 + h * 0.36, x, y0 + h * 0.13); g.fill();
    glow("#ffd27f", 12, () => { g.strokeStyle = "#ffe6ac"; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y0 + 4); g.quadraticCurveTo(x - 7, y0 - 14, x + 3, y0 - 32); g.stroke(); });
  };
  /** เรือนกาแลใต้ถุนสูง มีไม้ไขว้บนจั่ว */
  const house = (x: number, w: number, h: number) => {
    const f = H - h * 0.24, e = H - h * 0.58, t = H - h; g.fillStyle = "rgb(30,18,10)"; for (let i = 0; i < 4; i++) g.fillRect(x - w * 0.4 + i * w * 0.255, f, 5, H - f);
    g.fillStyle = "rgb(62,34,16)"; g.fillRect(x - w * 0.42, e, w * 0.84, f - e);
    for (let i = 0; i < 3; i++) if (r() < 0.85) glow("#ffb347", 8, () => { g.fillStyle = warm(0.95); g.fillRect(x - w * 0.31 + i * w * 0.24, e + (f - e) * 0.25, w * 0.13, (f - e) * 0.45); });
    g.fillStyle = "rgb(44,24,14)"; g.beginPath(); g.moveTo(x, t); g.quadraticCurveTo(x + w * 0.24, e - h * 0.08, x + w * 0.58, e + 7); g.lineTo(x - w * 0.58, e + 7); g.quadraticCurveTo(x - w * 0.24, e - h * 0.08, x, t); g.fill();
    g.strokeStyle = "rgba(255,190,105,.6)"; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = "#e6ab58"; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 7, t + 10); g.lineTo(x - 9, t - 20); g.moveTo(x - 7, t + 10); g.lineTo(x + 9, t - 20); g.stroke();
  };
  const tung = (x: number, h: number, color: string) => { // ตุงบนเสาไม้ไผ่
    g.strokeStyle = "rgb(150,104,52)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, H); g.lineTo(x, H - h + 12); g.quadraticCurveTo(x, H - h - 6, x + 18, H - h); g.stroke();
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? "#f3cf86" : color; g.fillRect(x + 11 + Math.sin(i * 0.8) * 3, H - h + 4 + i * h * 0.075, 15, h * 0.07); }
  };

  for (let x = 20; x < W; x += 50 + r() * 90) (r() < 0.25 ? palm : tree)(x, 70 + r() * 70);
  for (let x = 40; x < W - 60; x += 105 + r() * 70) if (Math.abs(x - W / 2) > 250) house(x, 80 + r() * 36, 92 + r() * 34);
  // วัดกระจายตลอดแนว ให้เจอทุกครั้งที่ฉากเลื่อน
  for (const [p, kind, h] of [[0.045, 1, 210], [0.1, 0, 250], [0.19, 1, 190], [0.26, 0, 270], [0.315, 1, 225], [0.4, 0, 215], [0.428, 1, 215], [0.572, 1, 215], [0.6, 0, 215], [0.685, 1, 225], [0.74, 0, 270], [0.81, 1, 190], [0.9, 0, 250], [0.955, 1, 210]] as const) {
    const x = W * p; if (kind) { viharn(x, h * 1.02, h); tung(x - h * 0.66, h * 0.8, "#c8372f"); tung(x + h * 0.6, h * 0.8, "#d9742b"); } else chedi(x, h);
  }
  const m = W / 2; for (const k of [-1, 1]) { chat(m + k * 178, 150); chedi(m + k * 128, 150); tung(m + k * 222, 190, k > 0 ? "#c8372f" : "#d9742b"); } chedi(m, 440);

  const haze = g.createLinearGradient(0, H - 80, 0, H); haze.addColorStop(0, "rgba(255,150,40,0)"); haze.addColorStop(1, "rgba(255,160,55,.5)");
  g.globalCompositeOperation = "source-atop"; g.fillStyle = haze; g.fillRect(0, H - 80, W, 80); g.globalCompositeOperation = "source-over";
  for (let x = 0; x < W; x += 13 + r() * 6) glow("#ffb347", 7, () => { g.fillStyle = "#ffe0a0"; g.beginPath(); g.arc(x, H - 6 - r() * 3, 2.7, 0, TAU); g.fill(); }); // ผางประทีปเรียงริมน้ำ
  return c;
}
