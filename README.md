# New Year Card 2027

การ์ดปีใหม่แบบโต้ตอบ สร้างด้วย Next.js, three.js, GSAP และ Framer Motion

    npm install
    npm run dev

- รูปและวิดีโอ: `public/img/pic` เลขหน้าชื่อไฟล์คือเดือน `1.jpg` = January ถึง `12.jpg` = December (jpg, png, webp, avif, gif, mp4, webm, mov)
- คลิปที่พุ่งเข้าจอ: `public/video/IMG_1644.mp4`
- เพลงหลัง Goodnight: `bgm` ใน `lib/card.config.ts` ถ้าเปลี่ยนเพลงต้องวัด `first` (จังหวะแรกของห้อง) กับ `beat` ใหม่ ทุกฉากอิงสองค่านี้
- ข้อความในจดหมายและชื่อ: `card.json` (แต่ละบรรทัดใน `body` คือหนึ่งย่อหน้า)
- จังหวะและความดังเพลง: `lib/card.config.ts`
- หน้ารอนับถอยหลังถึงปีใหม่ พอ 23:59 (`openMinutes` ใน `lib/card.config.ts`) เข้าเองและนับ 60 59 58 ทันที 23:59:50 การ์ดอำลาปีเก่า (จดหมายฉบับที่ 2 ใน `card.json`) ขึ้น 00:00:00 เลข 6 ของ 2026 เลื่อนเป็น 7 แล้ว 00:00:01 ขึ้นคำอวยพร ต่อด้วยพลุและจดหมายปีใหม่
- `/?skip` ข้ามเวลารอ กดเริ่มแล้วนับ 10 ถึง 1 ได้ทันที (ใช้บนเว็บจริงได้) ถ้าเปิดหลังปีใหม่ ลิงก์ปกติก็เป็นแบบนี้เอง ส่วน `/?skip=70` ซ้อมเหมือนเหลือ 70 วินาทีก่อนเที่ยงคืน
- หลังวันที่ 1 มกราคม (`openDays`) ขึ้นหน้าหมดอายุ แก้ข้อความที่ `expired` ใน `card.json` ส่วน `/?skip` ยังเข้าได้
- เวลามาจาก time1.nimt.or.th ผ่าน `/api/time` ลองในเครื่อง (`npm run dev` เท่านั้น): `/?live=75` ดูช่วงก่อนนับ, `/?live=20` ดูตอนเที่ยงคืน, `/?scene=countdown` ดูทั้งเว็บตั้งแต่ต้น
- เปิดตรงฉาก: `/?scene=flight` (intro, countdown, letter1, fold1, flight, clip, letter2, write, fold2, launch, finale, end)
- เพิ่มรูปหลัง build แล้วต้อง build ใหม่
- จดหมายที่คนอื่นเขียน: เก็บที่ `data/wishes.jsonl` ในเครื่อง ถ้าใส่ `DISCORD_WEBHOOK_URL` (ดู `.env.example`) จะเด้งเข้า Discord แทน บนโฮสต์ต้องใส่ค่านี้
