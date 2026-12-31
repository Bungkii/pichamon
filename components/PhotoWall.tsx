"use client";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { card } from "@/lib/card.config";
import { FRAMES, type Media } from "@/lib/polaroid";
import MediaView from "./MediaView";

// [ซ้าย %, บน %, เอียง]
const WIDE = [[9, 18, -6], [27, 17, 8], [73, 21, -5], [90, 22, 7], [11, 50, 9], [28, 50, -4], [74, 50, 8], [91, 49, -6], [9, 83, -8], [26, 84, 5], [72, 84, -6], [90, 84, 6]];
const TALL = [[11, 14, -7], [27, 11, 4], [42, 14, -3], [58, 11, 3], [73, 14, -4], [89, 12, 7], [11, 88, 6], [27, 91, -4], [42, 88, 4], [58, 91, -3], [73, 88, 5], [89, 90, -6]];

export default function PhotoWall({ media }: { media: Media[] }) {
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const f = () => setTall(innerWidth / innerHeight < 1.15); f();
    addEventListener("resize", f); return () => removeEventListener("resize", f);
  }, []);
  const n = Math.min(12, media.length);
  return (
    <div className="wall">
      {Array.from({ length: n }, (_, i) => {
        const [x, y, r] = (tall ? TALL : WIDE)[i], f = FRAMES[i % 4], out = x < 50 ? -1 : 1;
        return (
          <motion.div key={i} className="slot" style={{ left: `${x}%`, top: `${y}%` }}
            initial={{ opacity: 0, scale: 2.1, rotate: r * 3 }}
            animate={{ opacity: 1, scale: 1, rotate: r, transition: { delay: 1.1 + i * 0.22, type: "spring", stiffness: 190, damping: 19 } }}
            exit={{ x: `${out * 60}vw`, y: `${(y - 50) * 0.8}vh`, rotate: r + out * 50, opacity: 0, transition: { duration: 0.75, delay: i * 0.025, ease: [0.5, 0, 0.8, 0.4] } }}>
            <motion.div className="polaroid" drag dragMomentum={false} dragElastic={0.1} whileHover={{ scale: 1.08, zIndex: 5 }} whileDrag={{ scale: 1.14, rotate: -r }}
              style={{ backgroundColor: f.bg, ["--dot" as string]: f.dot }}>
              <div className="pic"><MediaView m={media[i]} w={640} /></div>
              <span style={{ color: f.ink, backgroundColor: f.bg }}>{card.months[i]}</span>
            </motion.div>
          </motion.div>
        );
      })}
    </div>
  );
}
