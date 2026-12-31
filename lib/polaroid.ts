export type Media = { src: string; video: boolean };
/** ตำแหน่งช่องรูปบนกรอบ 640x800 */
export const WINDOW = { x: 40, y: 42, s: 560 };

/** ย่อรูปผ่าน Next ก่อนโหลด รูปจากมือถือไฟล์ใหญ่จะได้ไม่หน่วง */
export const sized = (src: string, w: 640 | 1200) =>
  src.startsWith("data:") || /\.gif(\?|$)/i.test(src) ? src : `/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`;

export const FRAMES = [
  { bg: "#f3ead4", dot: "#2b2320", ink: "#2b2320" },
  { bg: "#dfe5f2", dot: "#2a2e3d", ink: "#2a2e3d" },
  { bg: "#43261a", dot: "#f0dfc8", ink: "#fff3e0" },
  { bg: "#741f3e", dot: "#f6dbe2", ink: "#ffeef2" },
];

/** ภาพแทน ใช้เมื่อยังไม่มีรูปใน public/img/pic */
export function placeholder(i: number) {
  const skies = [["#26365f", "#d98b6a"], ["#4b2f5c", "#f0a88a"], ["#12305a", "#7fa8c9"], ["#5b2338", "#eeb27a"], ["#2f5a55", "#f2d9a0"], ["#1c2148", "#a47bb0"]];
  const [a, b] = skies[i % skies.length];
  const x = 90 + ((i * 97) % 220), y = 90 + ((i * 53) % 90), h = 260 + ((i * 41) % 50);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400" viewBox="0 0 400 400"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="400" fill="url(#g)"/><circle cx="${x}" cy="${y}" r="34" fill="#fff1cf"/><path d="M0 ${h}Q100 ${h - 70} 210 ${h}T400 ${h - 20}V400H0Z" fill="${a}" opacity=".6"/><path d="M0 ${h + 60}Q130 ${h + 5} 250 ${h + 55}T400 ${h + 40}V400H0Z" fill="#17131f" opacity=".75"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

export async function drawPolaroid(m: Media, i: number, caption: string, font: string) {
  const c = document.createElement("canvas");
  c.width = 640; c.height = 800;
  const g = c.getContext("2d")!;
  const f = FRAMES[i % FRAMES.length];
  g.fillStyle = f.bg; g.fillRect(0, 0, 640, 800);
  g.fillStyle = f.dot;
  for (let y = 0; y < 34; y++) for (let x = 0; x < 28; x++) {
    g.beginPath(); g.arc(x * 24 + (y % 2) * 12, y * 24 + 6, 3.6, 0, 7); g.fill();
  }
  const im = m.video ? null : (await loadImage(sized(m.src, 640))) ?? (await loadImage(placeholder(i)));
  if (im) {
    const S = WINDOW.s, k = Math.max(S / im.width, S / im.height), w = S / k;
    g.drawImage(im, (im.width - w) / 2, (im.height - w) / 2, w, w, WINDOW.x, WINDOW.y, S, S);
  } else { g.fillStyle = "#15110f"; g.fillRect(WINDOW.x, WINDOW.y, WINDOW.s, WINDOW.s); }
  g.font = `76px ${font}`; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineWidth = 18; g.lineJoin = "round"; g.strokeStyle = f.bg; g.strokeText(caption, 320, 704);
  g.fillStyle = f.ink; g.fillText(caption, 320, 704);
  return c;
}
