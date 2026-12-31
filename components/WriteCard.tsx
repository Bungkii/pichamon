"use client";
import { AnimatePresence, motion, useAnimate } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { card } from "@/lib/card.config";
import { useBeat } from "./beat";
import type { Engine } from "@/lib/engine";

/** กรอบเขียนที่วางทับกระดาษ 3 มิติพอดี */
export default function WriteCard({ engine, onDone, onSkip }: { engine: Engine; onDone: (message: string, name: string) => void; onSkip: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState(""), [name, setName] = useState(""), [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const w = card.wish, [bar, shake] = useAnimate<HTMLDivElement>(), glow = useBeat(1, message.trim() ? 1.06 : 1);
  const item = { off: { opacity: 0, y: 26, scale: 0.94 }, on: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 19 } } } as const;

  useEffect(() => engine.onFrame(() => {
    const a = engine.project(-0.32, 0.59), b = engine.project(0.32, -0.72), s = box.current?.style; if (!s) return;
    s.left = `${a.x}px`; s.top = `${a.y}px`; s.width = `${b.x - a.x}px`; s.height = `${b.y - a.y}px`;
  }), [engine]);

  const send = async () => {
    if (!message.trim() || state === "busy") return;
    setState("busy");
    try {
      const r = await fetch("/api/wish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message, name }), signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw 0;
      onDone(message, name);
    } catch { setState("error"); if (bar.current) shake(bar.current, { x: [0, -14, 12, -8, 5, 0] }, { duration: 0.45 }); }
  };

  return (
    <motion.form className="write" initial="off" animate="on" exit={{ opacity: 0, transition: { duration: 0.15 } }} variants={{ on: { transition: { staggerChildren: 0.1 } } }} onSubmit={(e) => { e.preventDefault(); send(); }}>
      <motion.div ref={box} className="sheet" variants={{ on: { transition: { staggerChildren: 0.12 } } }}>
        <motion.textarea variants={item} value={message} onChange={(e) => setMessage(e.target.value)} maxLength={500} placeholder={w.placeholder} aria-label={w.title} />
        <motion.label variants={item}>{card.fromLabel}<input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={w.namePlaceholder} autoComplete="off" /></motion.label>
      </motion.div>
      <motion.div className="send" ref={bar} variants={item}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p role="status" key={state === "error" ? "e" : "n"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.16 }}>{state === "error" ? "ส่งไม่สำเร็จ ลองกดส่งอีกครั้ง" : w.note}</motion.p>
        </AnimatePresence>
        <motion.div style={{ scale: glow }}><motion.button layout className="primary" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.9 }} disabled={!message.trim() || state === "busy"}>{state === "busy" ? "กำลังส่ง…" : w.button}</motion.button></motion.div>
        {state === "error"
          ? <motion.button key="up" type="button" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} whileTap={{ scale: 0.9 }} onClick={() => onDone(message, name)}>ส่งขึ้นฟ้าโดยไม่บันทึก</motion.button>
          : <motion.button key="skip" type="button" whileTap={{ scale: 0.9 }} onClick={onSkip}>ไม่เขียน</motion.button>}
      </motion.div>
    </motion.form>
  );
}
