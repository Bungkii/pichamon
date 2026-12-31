"use client";
import { motion } from "framer-motion";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { CardAudio } from "@/lib/audio";
import { useBeat } from "./beat";
import { card } from "@/lib/card.config";
import { FRAMES, type Media } from "@/lib/polaroid";
import MediaView from "./MediaView";

// [ซ้าย %, บน %, เอียง]
const WIDE = [[9, 18, -6], [27, 17, 8], [73, 21, -5], [90, 22, 7], [11, 50, 9], [28, 50, -4], [74, 50, 8], [91, 49, -6], [9, 83, -8], [26, 84, 5], [72, 84, -6], [90, 84, 6]];
const TALL = [[11, 14, -7], [27, 11, 4], [42, 14, -3], [58, 11, 3], [73, 14, -4], [89, 12, 7], [11, 88, 6], [27, 91, -4], [42, 88, 4], [58, 91, -3], [73, 88, 5], [89, 90, -6]];
// มือถือจอเตี้ย: เรียงสองข้างกระดาษ ไม่บังหัวจดหมาย
const SIDE = Array.from({ length: 12 }, (_, i) => { const l = i < 6, k = i % 6; return [l ? 9.5 : 90.5, 17 + k * 13.4, (k % 2 ? 5 : -5) * (l ? 1 : -1)]; });

export default function PhotoWall({ media, audio }: { media: Media[]; audio: RefObject<CardAudio | null> }) {
  const wall = useRef<HTMLDivElement>(null), up = useBeat(1, 1.05), tiltA = useBeat(0, 2.4), tiltB = useBeat(0, -2.4);
  // รูปแปะทีละใบ ใบละครึ่งบีต สปริงใช้ราว 0.12 วิกว่าจะถึงที่
  const [first] = useState(() => (audio.current?.wait(1.1) ?? 1.1) - 0.12);
  const [spots, setSpots] = useState(WIDE);
  useEffect(() => {
    const f = () => { const a = innerWidth / innerHeight; setSpots(a >= 1.15 ? WIDE : a > 0.52 ? SIDE : TALL); }; f();
    addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, []);
  const n = Math.min(12, media.length);
  return (
    <div className="wall" ref={wall}>
      {Array.from({ length: n }, (_, i) => {
        const [x, y, r] = spots[i], f = FRAMES[i % 4], out = x < 50 ? -1 : 1;
        return (
          <motion.div key={i} className="slot" style={{ left: `${x}%`, top: `${y}%` }}
            initial={{ opacity: 0, scale: 2.1, rotate: r * 3 }}
            animate={{ opacity: 1, scale: 1, rotate: r, transition: { delay: first + i * (card.bgm.beat / 2), type: "spring", stiffness: 340, damping: 20 } }}
            exit={{ x: `${out * 60}vw`, y: `${(y - 50) * 0.8}vh`, rotate: r + out * 50, opacity: 0, transition: { duration: 0.75, delay: i * 0.025, ease: [0.5, 0, 0.8, 0.4] } }}>
            <motion.div style={{ scale: up, rotate: i % 2 ? tiltA : tiltB }}>
            <motion.div className="polaroid" drag dragConstraints={wall} dragElastic={0.25} dragTransition={{ power: 0.25, timeConstant: 180, bounceStiffness: 260, bounceDamping: 18 }} whileHover={{ scale: 1.1, zIndex: 5 }} whileDrag={{ scale: 1.14, rotate: -r }}
              style={{ backgroundColor: f.bg, ["--dot" as string]: f.dot }}>
              <div className="pic"><MediaView m={media[i]} w={640} /></div>
              <span style={{ color: f.ink, backgroundColor: f.bg }}>{card.months[i]}</span>
            </motion.div>
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
}
