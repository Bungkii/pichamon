import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import Experience from "@/components/Experience";
import { placeholder, type Media } from "@/lib/polaroid";

const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i, VIDEO = /\.(mp4|webm|mov|m4v)$/i;
const DIR = path.join(process.cwd(), "public", "img", "pic");

/** 1.jpg = January ... 12.jpg = December ไฟล์ที่ไม่มีเลขหรือเลขซ้ำจะไปเติมเดือนที่ว่าง */
async function readMedia(): Promise<Media[]> {
  const names = (await readdir(DIR).catch(() => [] as string[])).filter((f) => IMAGE.test(f) || VIDEO.test(f))
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const files = await Promise.all(names.map(async (f) => ({
    n: Number(/^\d+/.exec(f)?.[0] ?? 0),
    m: { src: `/img/pic/${encodeURIComponent(f)}?v=${Math.round((await stat(path.join(DIR, f))).mtimeMs)}`, video: VIDEO.test(f) },
  })));
  const slots: (Media | undefined)[] = Array(12).fill(undefined), rest: Media[] = [];
  for (const { n, m } of files) if (n >= 1 && n <= 12 && !slots[n - 1]) slots[n - 1] = m; else rest.push(m);
  return slots.map((m, i) => m ?? rest.shift() ?? { src: placeholder(i), video: false });
}

export default async function Page() {
  return <Experience media={await readMedia()} />;
}
