"use client";
import { AnimatePresence, motion, useAnimationFrame, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "framer-motion";
import { createContext, useContext, type ReactNode, type RefObject } from "react";
import type { CardAudio } from "@/lib/audio";

const Beat = createContext<MotionValue<number> | null>(null);

/** ส่งแรงของบีต (1 → 0) จากเพลงที่ได้ยินจริงให้ทุกชิ้นบนหน้าเว็บ */
export function BeatProvider({ audio, children }: { audio: RefObject<CardAudio | null>; children: ReactNode }) {
  const v = useMotionValue(0), calm = useReducedMotion();
  useAnimationFrame(() => v.set(calm ? 0 : audio.current?.pulse ?? 0));
  return <Beat.Provider value={v}>{children}</Beat.Provider>;
}
/** ค่าที่ขยับจาก rest ไป hit ตามบีต */
export function useBeat(rest: number, hit: number) {
  const still = useMotionValue(0);
  return useTransform(useContext(Beat) ?? still, [0, 1], [rest, hit]);
}

/** ปุ่มกลางล่างที่เด้งตามบีต */
export function Pill({ children, onClick, delay = 0 }: { children: ReactNode; onClick: () => void; delay?: number }) {
  const scale = useBeat(1, 1.07), glow = useBeat(0, 1);
  return (
    <motion.div className="dock" initial={{ opacity: 0, y: 70, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { delay, type: "spring", stiffness: 320, damping: 17 } }} exit={{ opacity: 0, y: 40, scale: 0.7, transition: { duration: 0.2 } }}>
      <motion.div style={{ scale }}>
        <motion.button className="pill" onClick={onClick} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.9 }}><motion.i style={{ opacity: glow }} aria-hidden /><span>{children}</span></motion.button>
      </motion.div>
    </motion.div>
  );
}

const chars = (s: string) => typeof Intl.Segmenter === "function" ? [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(s)].map((x) => x.segment) : Array.from(s);
/** ตัวอักษรลอยขึ้นมาทีละตัว สระและวรรณยุกต์ไทยไม่แยกจากพยัญชนะ */
export function Letters({ text }: { text: string }) {
  let n = 0;
  return (
    <motion.h1 aria-label={text} initial="off" animate="on" exit="out" variants={{ on: { transition: { staggerChildren: 0.045, delayChildren: 0.25 } }, out: { transition: { staggerChildren: 0.012 } } }}>
      {text.split(" ").map((w, i) => (
        <span key={i} aria-hidden>{i > 0 && " "}<span className="word">{chars(w).map((c) => (
          <motion.span key={n++} variants={{ off: { opacity: 0, y: "0.7em", rotate: -14, filter: "blur(10px)" }, on: { opacity: 1, y: 0, rotate: 0, filter: "blur(0px)", transition: { type: "spring", stiffness: 130, damping: 13 } }, out: { opacity: 0, y: "-0.6em", filter: "blur(8px)", transition: { duration: 0.3 } } }}>{c}</motion.span>
        ))}</span></span>
      ))}
    </motion.h1>
  );
}

/** ตัวเลขนาฬิกาพลิกเฉพาะหลักที่เปลี่ยน */
export function Digits({ text }: { text: string }) {
  return (
    <time aria-label={text}>{[...text].map((c, i) => (
      <span key={i} className="digit" aria-hidden><AnimatePresence initial={false} mode="popLayout">
        <motion.span key={c} initial={{ y: "-70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "70%", opacity: 0 }} transition={{ type: "spring", stiffness: 520, damping: 34 }}>{c}</motion.span>
      </AnimatePresence></span>
    ))}</time>
  );
}
