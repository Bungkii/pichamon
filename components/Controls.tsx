"use client";
import { AnimatePresence, motion } from "framer-motion";
type Props = { volume: number; muted: boolean; canSkip: boolean; onVolume: (v: number) => void; onMute: () => void; onSkip: () => void };

const press = { whileHover: { scale: 1.06 }, whileTap: { scale: 0.9 }, transition: { type: "spring", stiffness: 420, damping: 24 } } as const;
export default function Controls({ volume, muted, canSkip, onVolume, onMute, onSkip }: Props) {
  return (
    <motion.div className="controls" initial={{ opacity: 0, y: -50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -50 }} transition={{ type: "spring", stiffness: 260, damping: 24 }}>
      <motion.input layout="position" type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} aria-label="ระดับเสียง"
        style={{ ["--v" as string]: `${(muted ? 0 : volume) * 100}%` }} onChange={(e) => onVolume(+e.target.value)} />
      <motion.button layout="position" {...press} onClick={onMute} aria-pressed={muted}>{muted ? "เปิดเสียง" : "ปิดเสียง"}</motion.button>
      <AnimatePresence initial={false} mode="popLayout">
        {canSkip && <motion.button key="skip" layout="position" {...press} onClick={onSkip} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.5 }}>ข้ามฉาก</motion.button>}
      </AnimatePresence>
    </motion.div>
  );
}
