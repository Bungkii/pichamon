# New Year Card 2027

การ์ดปีใหม่แบบโต้ตอบ สร้างด้วย Next.js, three.js, GSAP และ Framer Motion

    npm install
    npm run dev

- รูปและวิดีโอ: `public/img/pic` เลขหน้าชื่อไฟล์คือเดือน `1.jpg` = January ถึง `12.jpg` = December (jpg, png, webp, avif, gif, mp4, webm, mov)
- คลิปที่พุ่งเข้าจอ: `public/video/IMG_1644.mp4`
- เพลงหลัง Goodnight: `bgm` ใน `lib/card.config.ts` ถ้าเปลี่ยนเพลงต้องวัด `first` (จังหวะแรกของห้อง) กับ `beat` ใหม่ ทุกฉากอิงสองค่านี้
- ข้อความในจดหมายและชื่อ: `card.json` (แต่ละบรรทัดใน `body` คือหนึ่งย่อหน้า)
- จังหวะและความดังเพลง: `lib/card.config.ts`
- ล็อกจนถึง 23:50: ก่อนหน้านั้นเห็นแค่หน้ารอ เปลี่ยนได้ที่ `openMinutes` ใน `lib/card.config.ts` ดูทั้งเว็บก่อนเวลาในเครื่องได้ที่ `/?live=300` (`?live=` กับ `?scene=` ใช้ได้เฉพาะ `npm run dev`)
- นับถอยหลังสด: เปิดหน้าเว็บช่วง 23:59 ของคืนสิ้นปี จะนับตามเวลา time1.nimt.or.th ผ่าน `/api/time` ลองก่อนได้ที่ `/?live=20`
- เปิดตรงฉาก: `/?scene=flight` (intro, countdown, letter1, fold1, flight, clip, letter2, write, fold2, launch, finale, end)
- เพิ่มรูปหลัง build แล้วต้อง build ใหม่
- จดหมายที่คนอื่นเขียน: เก็บที่ `data/wishes.jsonl` ในเครื่อง ถ้าใส่ `DISCORD_WEBHOOK_URL` (ดู `.env.example`) จะเด้งเข้า Discord แทน บนโฮสต์ต้องใส่ค่านี้
