import text from "../card.json";

/** ข้อความทั้งหมดอยู่ใน card.json ส่วนไฟล์นี้เก็บเพลง คลิป และจังหวะ */
export const card = {
  ...text,
  /** เพลงช่วงนับถอยหลัง เวลาเป็นวินาทีของเพลง: เลข 10 ขึ้นที่ first, บีตเข้าที่ drop */
  song: { src: "/audio/2026 Season Comes to An End Original.mp3", first: 0.41, drop: 6.41, beat: 0.4545 },
  /** เพลงที่เริ่มตอนจดหมายบิน: start = วินาทีของเพลง, volume 0-1
   *  underClip = ความดังตอนคลิปเล่น (0 = เงียบ), beat/first = จังหวะที่ใช้วาง 3-2-1 */
  bgm: { src: "/audio/The One That Got Away.mp3", start: 36, volume: 0.43, underClip: 0.065, beat: 0.8955, first: 46.39 },
  /** คลิปที่พุ่งเข้าจอหลังโพลารอยด์ธันวาคม เล่นพร้อมเสียงของคลิป */
  clip: "/video/IMG_1644.mp4",
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

export type Letter = (typeof card.letters)[number];
