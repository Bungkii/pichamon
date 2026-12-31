import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";

export const runtime = "nodejs";

const hits = new Map<string, number[]>();
const fail = (status: number, error: string) => Response.json({ ok: false, error }, { status });

/** รับจดหมายที่เขียนในเว็บ: มี DISCORD_WEBHOOK_URL ส่งเข้า Discord ถ้าไม่มีเก็บลง data/wishes.jsonl ในเครื่อง */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "origin");
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local", t = Date.now();
  const recent = (hits.get(ip) ?? []).filter((x) => t - x < 60_000);
  if (recent.length >= 5) return fail(429, "too many");
  if (hits.size > 5000) hits.clear();
  hits.set(ip, [...recent, t]);

  const raw = await req.text(); if (raw.length > 8000) return fail(413, "too long");
  let d: { name?: unknown; message?: unknown };
  try { d = JSON.parse(raw) ?? {}; } catch { return fail(400, "json"); }
  const name = typeof d.name === "string" ? d.name.trim().slice(0, 40) : "", message = typeof d.message === "string" ? d.message.trim().slice(0, 500) : "";
  if (!message) return fail(400, "empty");

  const hook = process.env.DISCORD_WEBHOOK_URL;
  try {
    if (hook) {
      const r = await fetch(hook, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title: `จดหมายจาก ${name || "ไม่ได้ลงชื่อ"}`, description: message, color: 0xffd27f, timestamp: new Date(t).toISOString() }] }),
      });
      if (!r.ok) throw new Error(`discord ${r.status}`);
    } else {
      if (process.env.VERCEL) throw new Error("ยังไม่ได้ตั้ง DISCORD_WEBHOOK_URL");
      const dir = path.join(/* turbopackIgnore: true */ process.cwd(), "data");
      await mkdir(dir, { recursive: true });
      await appendFile(path.join(dir, "wishes.jsonl"), JSON.stringify({ time: new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Bangkok" }), name, message }) + "\n", "utf8");
    }
  } catch (e) { console.error("wish:", e instanceof Error ? e.message : "error"); return fail(502, "save"); }
  return Response.json({ ok: true });
}
