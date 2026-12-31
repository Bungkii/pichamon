import { createSocket } from "node:dgram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const HOST = "time1.nimt.or.th", EPOCH = 2208988800000, KEEP = 30_000;
let cache: { at: number; offset: number; ok: boolean } | undefined;
let pending: Promise<void> | undefined;

/** ถามเวลาแบบ SNTP คืนค่าว่านาฬิกาเครื่องเซิร์ฟเวอร์คลาดจาก NIMT กี่มิลลิวินาที */
function sntp() {
  return new Promise<number>((resolve, reject) => {
    const s = createSocket("udp4"), p = Buffer.alloc(48);
    p[0] = 0x23; crypto.getRandomValues(p.subarray(40, 48)); // ค่าสุ่มไว้ยืนยันว่าคำตอบเป็นของคำถามนี้
    const nonce = Buffer.from(p.subarray(40, 48));
    const end = (fn: () => void) => { clearTimeout(timer); s.close(); fn(); };
    const timer = setTimeout(() => end(() => reject(new Error("timeout"))), 1200);
    let t1 = 0;
    s.on("error", (e) => end(() => reject(e)));
    s.on("message", (m) => {
      const t4 = Date.now();
      if (m.length < 48 || (m[0] & 7) !== 4 || m[0] >> 6 === 3 || m[1] < 1 || m[1] > 15 || !m.subarray(24, 32).equals(nonce)) return;
      const ts = (o: number) => m.readUInt32BE(o) * 1000 + m.readUInt32BE(o + 4) / 4294967.296 - EPOCH;
      end(() => resolve((ts(32) - t1 + ts(40) - t4) / 2));
    });
    s.connect(123, HOST, () => { t1 = Date.now(); s.send(p); });
  });
}

async function refresh() {
  for (let i = 0; i < 2; i++) try { cache = { at: Date.now(), offset: await sntp(), ok: true }; return; } catch { /* ลองอีกครั้ง */ }
  cache = { at: Date.now(), offset: cache?.offset ?? 0, ok: false };
}

export async function GET() {
  if (!cache || Date.now() - cache.at > KEEP) await (pending ??= refresh().finally(() => { pending = undefined; }));
  return Response.json({ now: Date.now() + cache!.offset, source: cache!.ok ? HOST : "server" }, { headers: { "Cache-Control": "no-store" } });
}
