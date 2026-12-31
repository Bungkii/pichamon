"use client";
import { AnimatePresence, motion } from "framer-motion";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import type { CardAudio } from "@/lib/audio";
import type { Engine } from "@/lib/engine";
import { useBeat } from "./beat";
import { TOP, WING, type Fold } from "@/lib/paper";

type P = [number, number];
const STEPS: { key: keyof Fold; hint: string; from: P; to: P; crease: [P, P] }[] = [
  { key: "left", hint: "ลากมุมซ้ายบนลงมาหาเส้นกลาง", from: [-0.5, TOP], to: [0, TOP - 0.5], crease: [[0, TOP], [-0.5, TOP - 0.5]] },
  { key: "right", hint: "ลากมุมขวาบนลงมาหาเส้นกลาง", from: [0.5, TOP], to: [0, TOP - 0.5], crease: [[0, TOP], [0.5, TOP - 0.5]] },
  { key: "half", hint: "พับครึ่งตามเส้นกลาง ลากจากซ้ายไปขวา", from: [-0.5, -0.15], to: [0.5, -0.15], crease: [[0, TOP], [0, -TOP]] },
  { key: "wing", hint: "พับปีกลง ลากขอบขวากลับมาหาสัน", from: [0.5, -0.15], to: [0, -0.15], crease: [[WING, TOP - WING], [WING, -TOP]] },
];

export default function FoldGuide({ engine, audio, onDone }: { engine: Engine; audio: CardAudio; onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const knob = useRef<HTMLButtonElement>(null), goal = useRef<HTMLSpanElement>(null), path = useRef<SVGPathElement>(null), crease = useRef<SVGLineElement>(null);
  const drag = useRef<{ x: number; y: number; p: number } | null>(null);
  const alive = useRef(true);
  const st = STEPS[step], ping = useBeat(1, 2.1), pop = useBeat(1, 1.12);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => engine.onFrame(() => {
    const p = engine.paper.fold[st.key], a = engine.project(...st.from), b = engine.project(...st.to), c = engine.project(...st.crease[0]), d = engine.project(...st.crease[1]);
    const lift = st.key === "half" || st.key === "wing" ? Math.hypot(b.x - a.x, b.y - a.y) * 0.1 : 0;
    const x = a.x + (b.x - a.x) * p, y = a.y + (b.y - a.y) * p - lift * 4 * p * (1 - p) * 0.5;
    if (knob.current) knob.current.style.transform = `translate(${x}px,${y}px)`;
    if (goal.current) goal.current.style.transform = `translate(${b.x}px,${b.y}px)`;
    path.current?.setAttribute("d", `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - lift} ${b.x} ${b.y}`);
    if (crease.current) { const l = crease.current; l.setAttribute("x1", `${c.x}`); l.setAttribute("y1", `${c.y}`); l.setAttribute("x2", `${d.x}`); l.setAttribute("y2", `${d.y}`); }
  }), [engine, st]);

  const finish = () => {
    if (busy) return;
    setBusy(true); audio.paper();
    const f = engine.paper.fold, left = 1 - f[st.key];
    gsap.to(f, {
      [st.key]: 1, duration: 0.25 + left * 0.55, ease: "sine.inOut", onComplete: () => {
        if (!alive.current) return;
        const next = () => { if (!alive.current) return; if (step === 3) onDone(); else { setStep(step + 1); setBusy(false); } };
        if (step === 2) gsap.to(engine.paperGroup.position, { x: engine.foldedX(), duration: 0.45, ease: "power2.inOut", onComplete: next }); else next();
      },
    });
  };
  const down = (e: React.PointerEvent) => {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId); gsap.killTweensOf(engine.paper.fold);
    drag.current = { x: e.clientX, y: e.clientY, p: engine.paper.fold[st.key] };
  };
  const move = (e: React.PointerEvent) => {
    const g = drag.current; if (!g || busy) return;
    const a = engine.project(...st.from), b = engine.project(...st.to), dx = b.x - a.x, dy = b.y - a.y;
    engine.paper.fold[st.key] = Math.min(1, Math.max(0, g.p + ((e.clientX - g.x) * dx + (e.clientY - g.y) * dy) / (dx * dx + dy * dy)));
  };
  const up = () => {
    if (!drag.current || busy) return; drag.current = null;
    if (engine.paper.fold[st.key] > 0.5) finish(); else gsap.to(engine.paper.fold, { [st.key]: 0, duration: 0.35, ease: "sine.out" });
  };

  return (
    <motion.div className="fold" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      <svg aria-hidden style={{ opacity: busy ? 0 : 1 }}><line ref={crease} className="crease" /><path ref={path} className="route" /></svg>
      <span ref={goal} className="goal" style={{ opacity: busy ? 0 : 1 }} />
      <button ref={knob} className="knob" aria-label={`${st.hint} หรือกด Enter`} style={{ opacity: busy ? 0 : 1 }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={(e) => { if (e.detail === 0) finish(); }}><motion.i style={{ scale: pop }}><motion.em style={{ scale: ping }} /></motion.i></button>
      <div className="hint" role="status">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={step} initial={{ opacity: 0, y: 18, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: -14, filter: "blur(6px)" }} transition={{ duration: 0.2 }}>{st.hint}</motion.p>
        </AnimatePresence>
        <div>{STEPS.map((_, i) => <b key={i} data-on={i <= step}><motion.i initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ type: "spring", stiffness: 260, damping: 26 }} /></b>)}</div>
      </div>
    </motion.div>
  );
}
