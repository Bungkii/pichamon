import text from "../card.json";

/** เพลงที่ต่อทันทีหลัง Goodnight (150 BPM คงที่ทั้งเพลง)
 *  first = วินาทีของจังหวะแรกของห้องที่ให้ Happy New Year ลง, beat = วินาทีต่อบีต, 4 บีต = 1 ห้อง
 *  volume 0-1, underClip = ความดังตอนคลิปเล่น (0 = เงียบ) */
const bgm = { src: "/audio/Someone To You.mp3", first: 41.02, beat: 0.4, volume: 0.4, underClip: 0.06 };

/** ข้อความทั้งหมดอยู่ใน card.json ส่วนไฟล์นี้เก็บเพลง คลิป และจังหวะ */
export const card = {
  ...text,
  /** เสียงนับถอยหลัง (วินาทีของไฟล์): เลข 10 ขึ้นที่ first, พูด Goodnight จบแล้วตัดเข้าเพลงที่ cut,
   *  Happy New Year ขึ้นที่ drop, beat = จังหวะของเพลงที่ใช้จุดพลุ */
  song: { src: "/audio/2026 Season Comes to An End Original.mp3", first: 0.41, cut: 6.14, drop: 6.41, beat: bgm.beat },
  bgm,
  /** เปิดให้เข้าก่อนเที่ยงคืนกี่นาที (1 = 23:59 พอดีกับที่เริ่มนับ 60 59 58) ก่อนหน้านั้นเห็นแค่หน้ารอ */
  openMinutes: 1,
  /** เปิดดูได้กี่วันหลังปีใหม่ (1 = ถึงสิ้นวันที่ 1 มกราคม) จากนั้นขึ้นข้อความ expired ใน card.json */
  openDays: 1,
  /** คลิปที่พุ่งเข้าจอหลังโพลารอยด์ธันวาคม เล่นพร้อมเสียงของคลิป */
  clip: "/video/IMG_1644.mp4",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

export type Letter = (typeof card.letters)[number];
