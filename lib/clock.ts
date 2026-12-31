import { card } from "./card.config";

/** เที่ยงคืนเข้าปีใหม่ตามเวลาไทย */
export const MIDNIGHT = Date.parse(`${card.year}-01-01T00:00:00+07:00`);
export type Source = "nimt" | "server" | "device";

let offset = 0, fixed = false;
export const now = () => performance.timeOrigin + performance.now() + offset;
/** วินาทีที่เหลือก่อนเที่ยงคืน */
export const left = () => (MIDNIGHT - now()) / 1000;
/** วินาทีที่เหลือก่อนเปิดให้เข้า ติดลบคือเปิดแล้ว */
export const untilOpen = () => left() - card.openMinutes * 60;
export const OPEN_AT = new Date(MIDNIGHT - card.openMinutes * 60_000).toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" });
/** เปิดดูได้ถึงสิ้นวันที่ 1 มกราคม */
export const expired = () => left() <= -card.openDays * 86_400;
/** จำลองว่าเหลืออีก s วินาที ใช้กับ /?live=20 */
export const pretend = (s: number) => { offset += MIDNIGHT - s * 1000 - now(); fixed = true; };

/** ถามเวลา 5 ครั้ง ใช้ครั้งที่ตอบเร็วสุดเพราะคลาดเคลื่อนน้อยสุด */
export async function sync(): Promise<Source> {
  let best = Infinity, off = 0, src: Source = "device";
  for (let i = 0; i < 5; i++) {
    try {
      const a = performance.now(), r = await fetch("/api/time", { cache: "no-store", signal: AbortSignal.timeout(4000) });
      const d = (await r.json()) as { now: number; source: string }, b = performance.now();
      // รอบแรกเซิร์ฟเวอร์อาจกำลังรอ NIMT อยู่ เวลาที่ได้จึงนับจากตอนตอบกลับ
      if (r.ok && b - a < best) { best = b - a; off = d.now + best / 2 - (performance.timeOrigin + b); src = d.source === "server" ? "server" : "nimt"; }
    } catch { break; }
  }
  if (best < Infinity && !fixed) offset = off;
  return src;
}
