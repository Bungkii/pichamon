"use client";
import gsap from "gsap";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { CardAudio } from "@/lib/audio";
import { card as cfg } from "@/lib/card.config";
import type { Engine } from "@/lib/engine";
import { RED, GOLD } from "@/lib/particles";

type Props = { src: string; active: boolean; volume: number; muted: boolean; video: RefObject<HTMLVideoElement | null>; engine: RefObject<Engine | null>; audio: RefObject<CardAudio | null>; toHit: RefObject<() => number>; onDone: () => void };

/** กรอบคลิปซูมกระแทกเข้าจอต่อจาก 3-2-1 แล้วเล่นพร้อมเสียงของคลิปเอง (อยู่ใน DOM ตลอดเพื่อโหลดล่วงหน้า) */
export default function ClipScene({ src, active, volume, muted, video, engine, audio, toHit, onDone }: Props) {
  const box = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null);
  const [silent, setSilent] = useState(false); // เบราว์เซอร์ไม่ยอมให้เล่นมีเสียง

  useEffect(() => { const v = video.current; if (v) { v.volume = volume; v.muted = muted || silent; } }, [volume, muted, silent, video]);

  useEffect(() => {
    const v = video.current; if (!active || !v || !box.current || !card.current) return;
    let over = false, tick = () => {};
    const stage = document.querySelector(".stage");
    const ctx = gsap.context(() => {
      const leave = () => {
        if (over) return; over = true;
        gsap.timeline({ onComplete: onDone })
          .to(card.current, { x: 60, skewX: 5, duration: 0.22, ease: "power2.out" })
          .to(card.current, { x: "-140vw", skewX: -26, rotate: -14, filter: "blur(12px)", duration: 0.42, ease: "power4.in" });
      };
      v.onended = leave; v.onerror = leave; v.currentTime = 0;
      const hit = () => {
        engine.current?.flash(0.7);
        engine.current?.fireworks.burst(-3.6, 0.6, -3, GOLD, 1.1); engine.current?.fireworks.burst(3.6, 0.6, -3, RED, 1.1);
        if (!engine.current?.calm) gsap.fromTo([stage, box.current], { x: -26, y: 9 }, { x: 0, y: 0, duration: 0.75, ease: "elastic.out(1.3,0.16)" });
        audio.current?.duckBgm(cfg.bgm.underClip);
        v.play().catch(() => { v.muted = true; setSilent(true); v.play().catch(leave); });
      };
      const fly = 0.48, tl = gsap.timeline({ paused: true })
        .set(box.current, { opacity: 1 }, 0)
        .fromTo(card.current, { x: 0, scale: 0.02, rotate: -50, skewX: 0 }, { scale: 1.28, rotate: 5, duration: fly, ease: "power4.in", immediateRender: false }, 0)
        .call(hit, [], fly)
        .to(card.current, { rotate: -2, scale: 1, duration: 1.1, ease: "elastic.out(1.1,0.38)" }, fly);
      // วาดกรอบขนาดจริงแบบมองไม่เห็นไว้ก่อน แล้วเดินตามเวลาของเพลงจนถึงจุดกระแทก
      gsap.set(box.current, { visibility: "visible", opacity: 0.001 });
      tick = () => { const l = toHit.current(); if (l <= 0) { gsap.ticker.remove(tick); tl.play(fly - 0.001); } else if (l < fly) tl.time(fly - l); };
      gsap.ticker.add(tick);
    });
    return () => { over = true; v.onended = v.onerror = null; v.pause(); gsap.ticker.remove(tick); ctx.revert(); setSilent(false); };
  }, [active, engine, audio, video, toHit, onDone]);

  return (
    <div ref={box} className="clip" aria-hidden={!active}>
      <div ref={card} className="frame"><video ref={video} src={src} preload="auto" playsInline /></div>
      {active && silent && <button className="pill" style={{ translate: "-50% 0" }} onClick={() => setSilent(false)}>แตะเพื่อเปิดเสียงคลิป</button>}
    </div>
  );
}
