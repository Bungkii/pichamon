"use client";
import { motion, useReducedMotion } from "framer-motion";

// [ซ้าย %, ความสูง vh, โชว์บนจอแคบ]
const HANG: [number, number, boolean][] = [[4, 30, true], [10.5, 22, false], [89.5, 22, false], [96, 30, true]];

function Tung() {
  return (
    <svg viewBox="0 0 60 330" aria-hidden><path d="M4 8h52" stroke="#d9b06a" strokeWidth="4" strokeLinecap="round" />
      {Array.from({ length: 9 }, (_, i) => <g key={i}><path d={`M12 ${12 + i * 32}h36v29H12Z`} fill={["#b3262e", "#e39a35", "#a83a63"][i % 3]} stroke="#ffe0a0" strokeWidth="1.5" /><path d={`M30 ${16 + i * 32}l9 10.5-9 10.5-9-10.5Z`} fill="#ffe6ae" opacity=".85" /></g>)}
      <path d="M12 300h36l-18 28Z" fill="#e39a35" stroke="#ffe0a0" strokeWidth="1.5" />
    </svg>
  );
}

/** ตุงล้านนาที่แขวนประดับหน้าเปิด แกว่งตามลม */
export default function Lanna() {
  const calm = useReducedMotion();
  return (
    <motion.div className="lanna" aria-hidden initial="up" animate="down" exit="up" variants={{ down: { transition: { staggerChildren: 0.08, delayChildren: 0.3 } } }}>
      {HANG.map(([x, h, narrow], i) => (
        <motion.div key={i} className={narrow ? "hangs" : "hangs wide"} style={{ left: `${x}%` }} variants={{ up: { y: "-110%", transition: { duration: 0.45, ease: "easeIn" } }, down: { y: 0, transition: { type: "spring", stiffness: 55, damping: 9 } } }}>
          <motion.div className="tung" style={{ ["--h" as string]: `${h}vh` }} animate={calm ? undefined : { rotate: [-2.6, 2.6, -2.6] }} transition={{ duration: 4.2 + i * 0.7, repeat: Infinity, ease: "easeInOut", delay: -i * 0.8 }}>
            <Tung />
          </motion.div>
        </motion.div>
      ))}
    </motion.div>
  );
}
