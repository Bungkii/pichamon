import { card, type Letter } from "./card.config";

export const PW = 1000, PH = 1850, PAPER = "#efe4c9";
/** แผนที่เวลาเขียน: หมึกแต่ละจุดโผล่จังหวะไหน (0 = ไม่ใช่ตัวหนังสือ) และจำนวนจังหวะรวม */
export type Ink = { map: Uint8Array; beats: number };
export const IW = PW / 2, IH = PH / 2;
type G = CanvasRenderingContext2D;

function outline(g: G, inset: number) {
  // ขอบลูกไม้: สี่เหลี่ยมที่มีวงกลมเรียงรอบขอบ
  const r = 42, m = r + inset, nx = 12, ny = 22;
  g.beginPath(); g.rect(m, m, PW - 2 * m, PH - 2 * m);
  for (let i = 0; i <= nx; i++) for (const y of [m, PH - m]) {
    const x = m + ((PW - 2 * m) * i) / nx; g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2);
  }
  for (let i = 0; i <= ny; i++) for (const x of [m, PW - m]) {
    const y = m + ((PH - 2 * m) * i) / ny; g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2);
  }
}

function bow(g: G, x: number, y: number, s: number) {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineCap = "round"; g.strokeStyle = "#5d1a1e"; g.fillStyle = "#7d2429"; g.lineWidth = 5;
  for (const k of [-1, 1]) {
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(k * 30, -48, k * 92, -46, k * 84, -4); g.bezierCurveTo(k * 80, 28, k * 34, 20, 0, 0); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 4); g.bezierCurveTo(k * 26, 30, k * 62, 22, k * 118, 46); g.lineWidth = 11; g.stroke(); g.lineWidth = 5;
  }
  g.beginPath(); g.ellipse(0, 0, 15, 18, 0, 0, 7); g.fill(); g.stroke(); g.restore();
}

function emboss(g: G, draw: () => void) {
  g.save(); g.translate(2, 3); g.strokeStyle = g.fillStyle = "rgba(120,92,48,.38)"; draw(); g.restore();
  g.save(); g.strokeStyle = g.fillStyle = "rgba(255,251,236,.95)"; draw(); g.restore();
}

function lace(g: G) {
  g.lineWidth = 5; g.lineCap = "round";
  const flower = (x: number, y: number, r: number) => emboss(g, () => {
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.24, a, 0, 7); g.stroke(); }
    g.beginPath(); g.arc(x, y, r * 0.16, 0, 7); g.fill();
  });
  const swirl = (x: number, y: number, k: number) => emboss(g, () => {
    g.beginPath(); g.arc(x, y, 24, 0, Math.PI * 1.4, k < 0); g.stroke();
    g.beginPath(); g.arc(x + k * 8, y + 3, 10, 0, 7); g.stroke();
  });
  for (let i = 0; i < 17; i++) {
    const y = 125 + i * 100;
    for (const [x, k] of [[88, 1], [PW - 88, -1]]) { flower(x, y, 32); if (i < 16) swirl(x, y + 50, k); }
  }
  for (let i = 1; i < 8; i++) { const x = 88 + i * 103; for (const y of [96, PH - 96]) if (Math.abs(x - PW / 2) > 130) flower(x, y, 32); }
  const nx = 12, ny = 22;
  g.fillStyle = "rgba(125,98,58,.5)";
  const hole = (x: number, y: number) => { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); };
  for (let i = 0; i <= nx; i++) { const x = 42 + (916 * i) / nx; hole(x, 28); hole(x, PH - 28); }
  for (let i = 0; i <= ny; i++) { const y = 42 + ((PH - 84) * i) / ny; hole(28, y); hole(PW - 28, y); }
}

function wrap(g: G, text: string, max: number) {
  // ชื่อคนใน card.json (รวม ด.ช./ด.ญ. และนามสกุลที่ตามมา) ต้องไม่ถูกตัดข้ามบรรทัด
  const names = [card.to, card.from].map((n) => n.trim()).filter((n) => n.length > 1).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = names.length ? text.split(new RegExp(`(ด\\.[ญช]\\.(?:${names.join("|")})(?: +\\S{1,20}(?=\\s|$))?|${names.join("|")})`)) : [text];
  const seg = parts.flatMap((p, i) => (i % 2 ? p.split(/(?<= )/) : [...new Intl.Segmenter("th", { granularity: "word" }).segment(p)].map((s) => s.segment)));
  const out: string[] = []; let line = "";
  for (const w of seg) {
    // ไม้ยมกและเครื่องหมายวรรคตอนต้องไม่ขึ้นบรรทัดใหม่
    if (line && !/^[ๆ.,!?)]/.test(w) && g.measureText(line + w).width > max) { out.push(line.trim()); line = w.trimStart(); } else line += w;
  }
  if (line.trim()) out.push(line.trim());
  return out;
}

function sheet(tint: string) {
  const c = document.createElement("canvas"); c.width = PW; c.height = PH;
  const g = c.getContext("2d")!;
  outline(g, 0); g.fillStyle = tint; g.fill();
  return { c, g };
}

export function drawBack() {
  const { c, g } = sheet("#dccdb0");
  g.globalCompositeOperation = "source-atop";
  g.globalAlpha = 0.3; lace(g); g.globalAlpha = 1;
  return c;
}

export function drawLetter(l: Letter, from: string, to: string, script: string, hand: string) {
  const map = new Uint8Array(IW * IH * 2), solid = new Uint8Array(IW * IH), k = IW / PW; let beats = 0;
  const m = document.createElement("canvas"); m.width = IW; m.height = IH;
  const q = m.getContext("2d", { willReadFrequently: true })!; q.scale(k, k); q.lineWidth = 7; q.lineJoin = "round";
  // เขียนข้อความหนึ่งบรรทัด แล้วจดว่าหมึกแต่ละจุดโผล่จังหวะไหน ทุกบรรทัดเริ่มตรงบีต
  const pen = (text: string, x: number, y: number, n: number, max?: number) => {
    g.fillText(text, x, y, max); if (!text) return;
    const w = Math.min(g.measureText(text).width, max ?? 1e4), left = g.textAlign === "center" ? x - w / 2 : g.textAlign === "right" ? x - w : x;
    q.clearRect(0, 0, PW, PH); q.font = g.font; q.textAlign = g.textAlign; q.fillStyle = "#fff"; q.strokeStyle = "#f00"; q.strokeText(text, x, y, max); q.fillText(text, x, y, max);
    const top = Math.max(0, Math.floor((y - 220) * k)), h = Math.min(IH, Math.ceil((y + 140) * k)) - top, d = q.getImageData(0, top, IW, h).data;
    for (let i = 0; i < IW * h; i++) {
      const o = (top * IW + i) * 2; const core = d[i * 4 + 1] > 30; // ตัวหมึกจริง (ไม่ใช่ขอบเผื่อ) มีสิทธิ์เหนือขอบเผื่อของบรรทัดก่อน
      if (!d[i * 4 + 3] || solid[o / 2] || (!core && (map[o] || map[o + 1]))) continue;
      if (core) solid[o / 2] = 1;
      const u = Math.min(1, Math.max(0, ((i % IW) / k - left) / w)), t = Math.max(1, Math.round((beats + u * n) * 512)); // หน่วย 1/512 บีต
      map[o] = t >> 8; map[o + 1] = t & 255;
    }
    beats += n;
  };
  const { c, g } = sheet("#e6d8b8");
  g.globalCompositeOperation = "source-atop";
  lace(g);
  g.fillStyle = PAPER; g.shadowColor = "rgba(90,65,30,.45)"; g.shadowBlur = 16;
  g.fillRect(142, 172, PW - 284, PH - 344); g.shadowBlur = 0; g.shadowColor = "transparent";
  bow(g, PW / 2, 100, 0.95); bow(g, PW / 2, PH - 108, 0.95);

  g.fillStyle = "#2c1a14"; g.textBaseline = "alphabetic"; g.textAlign = "center";
  let ts = 92; do g.font = `${ts}px ${script}, ${hand}`; while (g.measureText(l.title).width > 620 && (ts -= 2) > 30);
  pen(l.title, PW / 2, 296, 4);

  g.textAlign = "left";
  let size = 80, lines: string[][] = [], lh = 0;
  for (; size > 24; size -= 1) {
    g.font = `400 ${size}px ${hand}`; lh = size * 1.62;
    lines = l.body.map((p) => wrap(g, p, 640));
    if (lines.flat().length * lh + (lines.length - 1) * lh * 0.4 < 1060) break;
  }
  let y = 352 + size * 1.25;
  const per = lines.flat().length > 14 ? 1 : 2; // จังหวะต่อบรรทัด
  for (const p of lines) {
    for (const t of p) { pen(t, 180, y, g.measureText(t).width < 230 ? 1 : per); y += lh; }
    y += lh * 0.4;
  }

  g.font = `700 50px ${hand}`; g.textAlign = "left"; pen(from.trim(), 190, 1610, 1, 305);
  g.textAlign = "right"; pen(to.trim(), 810, 1610, 1, 305);
  return { c, ink: { map, beats } as Ink };
}
