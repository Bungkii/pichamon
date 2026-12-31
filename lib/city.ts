/** วาดเส้นขอบฟ้าเมืองกลางคืนลง canvas (ต่อซ้ายขวาได้) ฉากทั้งหมดสร้างจากโค้ด ไม่ใช้รูป */
export function drawCity() {
  const W = 6144, H = 512, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  let s = 20270101; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const gold = (a: number) => `rgba(${235 + r() * 20},${165 + r() * 55},${75 + r() * 60},${a})`;

  const tower = (x: number, w: number, h: number, dim: number) => {
    const y = H - h, gr = g.createLinearGradient(0, y, 0, H);
    gr.addColorStop(0, `rgb(${20 * dim},${15 * dim},${10 * dim})`); gr.addColorStop(1, `rgb(${74 * dim},${46 * dim},${18 * dim})`);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    const cw = 5 + ((r() * 3) | 0), ch = 7 + ((r() * 3) | 0), lit = 0.3 + r() * 0.45;
    for (let yy = y + 6; yy < H - 4; yy += ch) {
      const row = r() < 0.1 ? 0.95 : lit;
      for (let xx = x + 3; xx < x + w - 4; xx += cw) if (r() < row) { g.fillStyle = gold((0.25 + r() * 0.75) * dim); g.fillRect(xx, yy, cw - 2.4, ch - 3.6); }
    }
    if (r() < 0.45) { g.fillStyle = gold(0.9 * dim); g.fillRect(x, y, w, 3); }
  };
  const spire = (x: number, y: number, w: number, h: number) => {
    g.shadowColor = "#ffcf7a"; g.shadowBlur = 22; g.fillStyle = "#fff0c4";
    g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x, y - h); g.lineTo(x + w / 2, y); g.fill(); g.shadowBlur = 0;
  };

  for (let x = 0; x < W - 60; ) { const w = 34 + r() * 60; tower(x, Math.min(w, W - x), 90 + r() * 130, 0.5); x += w + r() * 6; }
  for (let x = 0; x < W - 70; ) {
    const w = 40 + r() * 72, near = Math.abs(x - W / 2) < 130, h = near ? 90 + r() * 50 : 70 + r() * r() * 210;
    tower(x, Math.min(w, W - x), h, 0.95);
    if (!near && h > 175 && r() < 0.5) spire(x + w / 2, H - h, w * 0.4, 44);
    if (r() < 0.3) x += w * 0.6; x += w + 2 + r() * 14;
  }
  for (const x of [W * 0.29, W * 0.415, W * 0.6, W * 0.74]) for (const k of [0, 78]) {
    tower(x + k, 64, 226, 1); g.shadowColor = "#ffd27f"; g.shadowBlur = 12; g.fillStyle = "#fff1c9";
    for (let i = 0; i < 4; i++) g.fillRect(x + k + 4 + i * 17, H - 234, 7, 9); g.shadowBlur = 0;
  }
  const m = W / 2; tower(m - 62, 124, 180, 1); tower(m - 46, 92, 265, 1.05); tower(m - 32, 64, 320, 1.15);
  spire(m, H - 320, 50, 66); spire(m, H - 370, 11, 120);
  const glow = g.createLinearGradient(0, H - 70, 0, H);
  glow.addColorStop(0, "rgba(255,150,40,0)"); glow.addColorStop(1, "rgba(255,160,55,.55)");
  g.globalCompositeOperation = "source-atop"; g.fillStyle = glow; g.fillRect(0, H - 70, W, 70);
  g.globalCompositeOperation = "source-over";
  for (let x = 0; x < W; x += 10 + r() * 22) { g.fillStyle = gold(0.95); g.fillRect(x, H - 7, 4 + r() * 5, 6); }
  return c;
}
