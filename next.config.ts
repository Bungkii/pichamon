import type { NextConfig } from "next";

// ไม่ระบุ search เพื่อให้ใช้ ?v=เวลาที่แก้ไฟล์ ได้ รูปที่เปลี่ยนแล้วจะไม่ติดแคชเก่า
const config: NextConfig = { images: { localPatterns: [{ pathname: "/img/pic/**" }] } };
export default config;
