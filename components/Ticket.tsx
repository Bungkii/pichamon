"use client";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";

/** ตั๋วเริ่มที่เอียง 3 มิติตามเมาส์ โบว์ขยับ และแสงวิ่งผ่าน */
export default function Ticket({ label, onClick }: { label: string; onClick: () => void }) {
  const calm = useReducedMotion(), mx = useMotionValue(0), my = useMotionValue(0), o = { stiffness: 220, damping: 16 };
  const rotateY = useSpring(useTransform(mx, [-1, 1], [-20, 20]), o), rotateX = useSpring(useTransform(my, [-1, 1], [16, -16]), o);
  const shine = useTransform(rotateY, [-20, 20], ["130%", "-30%"]);
  const move = (e: React.PointerEvent) => {
    if (calm) return; const b = e.currentTarget.getBoundingClientRect();
    mx.set(((e.clientX - b.left) / b.width) * 2 - 1); my.set(((e.clientY - b.top) / b.height) * 2 - 1);
  };
  return (
    <motion.div className="hang" initial={{ opacity: 0, y: 90, rotate: -10, scale: 0.7 }} animate={{ opacity: 1, y: 0, rotate: 0, scale: 1 }} transition={{ delay: 0.9, type: "spring", stiffness: 130, damping: 11 }}
      exit={{ scale: 2.4, opacity: 0, filter: "blur(10px)", transition: { duration: 0.42, ease: [0.6, 0, 0.9, 0.4] } }}>
      <motion.button className="ticket" onClick={onClick} onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0); }} style={{ rotateX, rotateY, transformPerspective: 700 }}
        animate={calm ? undefined : { y: [0, -7, 0] }} transition={{ y: { duration: 3.6, repeat: Infinity, ease: "easeInOut" } }} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.92 }}>
        <motion.svg viewBox="0 0 120 60" aria-hidden initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: calm ? 0 : [0, -5, 4, 0] }} transition={{ scale: { delay: 1.35, type: "spring", stiffness: 300, damping: 10 }, rotate: { delay: 1.8, duration: 1.1, repeat: Infinity, repeatDelay: 2.4 } }}><g fill="#b3262e" stroke="#6d1218" strokeWidth="2"><path d="M60 26C44-2 12 0 14 18s26 18 46 8ZM60 26c16-28 48-26 46-8S80 36 60 26Z" /><path d="M56 28 34 58l12-3 4 5 13-30ZM64 28l22 30-12-3-4 5-13-30Z" /><circle cx="60" cy="26" r="8" /></g></motion.svg>
        <span>{label}<motion.i style={{ left: shine }} aria-hidden /></span>
      </motion.button>
    </motion.div>
  );
}
