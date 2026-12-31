"use client";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardAudio } from "@/lib/audio";
import { card } from "@/lib/card.config";
import { Engine, POSE } from "@/lib/engine";
import { GOLD, RED, WHITE, type Glyph, type GlyphText } from "@/lib/particles";
import { left, now, pretend, sync, type Source } from "@/lib/clock";
import type { Media } from "@/lib/polaroid";
import Controls from "./Controls";
import FoldGuide from "./FoldGuide";
import ClipScene from "./ClipScene";
import PhotoWall from "./PhotoWall";

const ORDER = ["intro", "live", "countdown", "letter1", "fold1", "flight", "clip", "letter2", "fold2", "launch", "finale", "end"] as const;
type Phase = (typeof ORDER)[number];

function row(text: string, size: number, y: number, colors: number[][], delay: (i: number) => number, wobble = 0): Glyph[] {
  const c = document.createElement("canvas").getContext("2d")!;
  c.font = `700 100px ${getComputedStyle(document.documentElement).getPropertyValue("--font-ui")}`;
  const chars = [...new Intl.Segmenter("th", { granularity: "grapheme" }).segment(text)].map((s) => s.segment);
  const w = chars.map((ch) => (c.measureText(ch).width / 100) * size * 1.02), total = w.reduce((a, b) => a + b, 0);
  let x = -total / 2;
  return chars.map((ch, i) => { const g = { ch, size, x: x + w[i] / 2, y: y + (i % 2 ? -wobble : wobble), color: colors[i % colors.length], delay: delay(i) }; x += w[i]; return g; });
}

export default function Experience({ media }: { media: Media[] }) {
  const stage = useRef<HTMLDivElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  const eng = useRef<Engine | null>(null), snd = useRef<CardAudio | null>(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<Phase>("intro");
  const [volume, setVolume] = useState(0.75), [muted, setMuted] = useState(false);
  const [canFold, setCanFold] = useState(false), [clipOn, setClipOn] = useState(false);
  const [source, setSource] = useState<Source | null>(null), [remain, setRemain] = useState<number | null>(null), [sound, setSound] = useState(false);
  const next = useCallback(() => setPhase((p) => p === "live" ? "letter1" : ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(p) + 1)]), []);

  useEffect(() => {
    let dead = false; let e: Engine | undefined;
    const a = (snd.current = new CardAudio(card.song.src, card.bgm.src, card.bgm.start, card.bgm.volume));
    (async () => {
      const css = getComputedStyle(document.documentElement), f = (n: string) => css.getPropertyValue(n).trim();
      const fonts = { ui: f("--font-ui"), script: f("--font-script"), hand: f("--font-hand") };
      const thai = card.letters.map((l) => l.title + l.body.join("")).join("");
      await Promise.all([document.fonts.load(`700 40px ${fonts.ui}`, "0123456789" + card.year + card.greeting.join("")), document.fonts.load(`40px ${fonts.script}`, "January" + card.letters.map((l) => l.title).join("")), document.fonts.load(`400 40px ${fonts.hand}`, thai), document.fonts.load(`700 40px ${fonts.hand}`, card.fromLabel + card.toLabel + card.from + card.to)]).catch(() => {});
      if (dead || !stage.current) return;
      try { e = new Engine(stage.current, media, fonts); } catch { setFailed(true); return; }
      e.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      e.onBoom = (p, w) => a.boom(p, w);
      await e.load(); if (dead) return;
      eng.current = e;
      const q = new URLSearchParams(location.search).get("scene") as Phase | null; // ?scene=flight เปิดตรงฉาก
      if (q && ORDER.includes(q)) setPhase(q);
      setReady(true);
    })();
    return () => { dead = true; e?.dispose(); a.dispose(); eng.current = null; };
  }, [media]);

  // เทียบเวลากับ NIMT แล้วเทียบซ้ำทุก 2 นาที และเมื่อกลับมาที่แท็บนี้
  useEffect(() => {
    const q = Number(new URLSearchParams(location.search).get("live")); if (q > 0) pretend(q);
    let ok = true; const go = () => { if (!document.hidden) sync().then((x) => { if (ok) setSource(x); }); };
    go(); const t = setInterval(go, 120_000); document.addEventListener("visibilitychange", go);
    return () => { ok = false; clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, []);
  useEffect(() => {
    if (!ready || !source || !["intro", "live", "end"].includes(phase)) return;
    const f = () => {
      const l = left(); setRemain(l > 0 && l <= 3600 ? Math.ceil(l) : null); setSound(!!snd.current?.running);
      if (phase !== "live" && l > 0.5 && l <= 60) setPhase("live");
    };
    f(); const t = setInterval(f, 100); return () => clearInterval(t);
  }, [ready, source, phase]);

  useEffect(() => { snd.current?.setVolume(volume); }, [volume]);
  useEffect(() => { snd.current?.setMuted(muted); }, [muted]);

  useEffect(() => {
    const e = eng.current, a = snd.current; if (!ready || !e || !a) return;
    let off = false; let ticker: (() => void) | undefined;
    const s = e.s, small = e.aspect < 1;
    setCanFold(false); setClipOn(false);
    e.fireworks.clearQueue(); e.clearTexts(); e.showMonths(phase === "flight");
    gsap.killTweensOf(s); Object.assign(s, { flash: 0, bob: 1, trail: 0 });
    if (phase !== "countdown") { if (phase !== "clip") gsap.to(s, { city: 1, duration: 0.8 }); if (phase === "clip") a.stopSong(0.3); }
    // เพลงเริ่มตอนจดหมายบิน หรี่ตอนคลิป แล้วเล่นต่อจนจบไม่หยุด
    if (phase === "flight") { a.stopSong(0.4); const lead = e.vw / 5.9 + 1; a.playBgm(0.9 + (15 * lead) / (lead + 11.35)); } // ดังเต็มพอดีตอน January ถึงกลางจอ
    else if (["clip", "letter2", "fold2", "launch", "finale", "end"].includes(phase)) a.playBgm(); else a.pauseBgm();
    if (phase !== "intro") gsap.to(s, { ball: 0, duration: 0.7, ease: "power2.in" });

    const ctx = gsap.context(() => {
      const g = e.paperGroup, W = e.paperW, mid = e.center();
      if (phase === "intro") {
        e.resetPaper(false); s.auto = 0.75; s.power = 0.95;
        gsap.to(s, { ball: 1, duration: 1.4, ease: "bounce.out" });
      }
      if (phase === "countdown" || phase === "live") {
        // live: แกนเวลาเดินตามนาฬิกาจริง วินาทีที่บีตเข้า (drop) คือเที่ยงคืนพอดี
        const live = phase === "live", base = live ? 61 : 0;
        e.resetPaper(false); s.auto = live ? 4 : 0; s.power = 0.5; s.city = live ? 0.35 : 0.08;
        const { first, beat } = card.song, drop = card.song.drop + base, tl = gsap.timeline({ paused: true });
        const size = Math.min(3.7, e.vw * 0.62), dt = (card.song.drop - first) / 10;
        const show = (t: GlyphText, at: number, outAt: number, dur = 0.6, out = 0.75) => {
          tl.fromTo(t.u.uForm, { value: 0 }, { value: dur, duration: dur, ease: "none", immediateRender: false }, at);
          tl.fromTo(t.u.uOut, { value: 0 }, { value: 1, duration: out, ease: "power1.in", immediateRender: false }, outAt);
        };
        if (live) {
          let cur: GlyphText | undefined;
          const fade = () => { const t = cur; cur = undefined; if (t) gsap.to(t.u.uOut, { value: 1, duration: 0.6, ease: "power1.in", onComplete: () => e.dropText(t) }); };
          for (let n = 60; n >= 1; n--) tl.call(() => {
            const big = n <= 10; fade();
            cur = e.text(row(String(n), size * (big ? 1.1 : 0.72), 0.45, [n <= 3 ? GOLD : WHITE], () => 0), 3.2);
            gsap.to(cur.u.uForm, { value: 0.55, duration: 0.55, ease: "none" });
            if (big) { s.auto = 0; e.flash(0.06 + (10 - n) * 0.014); gsap.to(s, { city: 0.1 + (10 - n) * 0.05, duration: 0.25 }); }
          }, [], drop - n);
          tl.call(fade, [], drop);
        } else for (let i = 0; i < 10; i++) {
          const n = 10 - i, at = first + i * dt, last = n <= 3;
          show(e.text(row(String(n), size * (last ? 1.12 : 1), 0.55, [last ? GOLD : WHITE], () => 0), 3.2), at, at + dt * 0.86, 0.55, 0.6);
          tl.call(() => { gsap.to(s, { city: 0.08 + i * 0.055, duration: 0.25 }); e.flash(0.05 + i * 0.012); }, [], at);
          if (i % 2) tl.call(() => e.shoot({ x: i % 4 === 1 ? -0.68 : 0.68, y: 0.45, power: 0.6 }), [], Math.max(0, at - 0.85));
        }
        const hs = Math.min(1.62, e.vw / 3.3);
        card.greeting.forEach((w, k) => show(e.text(row(w, hs, 2.55 - (k + 0.35) * hs * 0.98, [[GOLD, WHITE, RED, GOLD, WHITE], [RED, GOLD, WHITE], [RED, GOLD, WHITE, RED]][k % 3], (i) => i * 0.05, hs * 0.07), 4), drop + k * beat, drop + beat * 11 + k * 0.1, 0.95, 1));
        tl.call(() => { gsap.to(s, { city: 1, duration: 0.35 }); e.flash(0.95); a.boom(0, 1.3); }, [], drop);
        // พลุแตกตรงบีต จึงจุดก่อน 0.85 วิ
        for (let b = 3; b <= 16; b++) {
          const at = drop + b * beat - 0.85, big = b % 4 === 0;
          tl.call(() => {
            if (big) { e.shoot({ x: 0, y: 0.5, power: 1.15, heart: b === 8 || b === 16, color: b === 8 || b === 16 ? RED : GOLD }); e.shoot({ x: -0.7, y: 0.35, power: 0.9 }); e.shoot({ x: 0.7, y: 0.35, power: 0.9 }); }
            else e.shoot({ x: (b % 2 ? -1 : 1) * (0.35 + Math.random() * 0.45), y: 0.2 + Math.random() * 0.5, power: 0.8 });
          }, [], at);
        }
        const end = drop + beat * 16; tl.call(() => { if (!off) next(); }, [], end); tl.set({}, {}, end + 0.1);
        const run = (clock: () => number) => {
          let last = live ? -9 : 0;
          ticker = () => {
            const t = clock() + base; if (t <= 0) return;
            const jump = t - last > 1.2; last = t; // เข้ามากลางคันหรือสลับแท็บ: ข้ามเหตุการณ์ที่ผ่านไปแล้ว
            tl.time(Math.min(t, tl.duration()), jump); if (jump && t >= end && !off) next();
          };
          gsap.ticker.add(ticker);
        };
        if (live) {
          const clock = () => card.song.drop - left(); let asked = false;
          run(() => { if (!asked && a.running) { asked = true; a.playSong(clock); } return clock(); });
        } else a.playSong().then((clock) => {
          if (off) { a.stopSong(0.1); return; } // กดข้ามก่อนเพลงโหลดเสร็จ
          run(clock);
        });
      }
      if (phase === "letter1") {
        s.auto = 1.5; s.power = 0.7; e.setLetter(0); e.resetPaper(true);
        gsap.timeline({ onComplete: () => setCanFold(true) })
          .fromTo(g.scale, { x: 0.03, y: 0.03, z: 0.03 }, { x: W, y: W, z: W, duration: 1.7, ease: "power3.out" }, 0)
          .fromTo(g.position, { x: small ? 0.3 : 1.1, y: 2.1, z: -3 }, { ...mid, duration: 1.7, ease: "power2.out" }, 0)
          .fromTo(g.rotation, { x: 3, y: -11, z: 1.2 }, { x: 0, y: 0, z: 0, duration: 1.9, ease: "power3.out" }, 0)
          .to({}, { duration: 1.6 });
      }
      if (phase === "fold1" || phase === "fold2") {
        e.setLetter(phase === "fold1" ? 0 : 1); e.resetPaper(true); s.auto = phase === "fold1" ? 2.6 : 0;
        s.bob = 0.0;
      }
      if (phase === "flight") {
        e.setLetter(0); e.resetPaper(true, true); s.auto = 1.9; s.power = 0.7; s.months = -(e.vw / 5.9 + 1); s.bob = 0;
        const k = Math.min(1, e.vw / 5.2), sc = Math.min(W, 1.05) * k, y = -1.15;
        const from = s.scroll;
        gsap.timeline({ onComplete: next })
          .add(e.turnTo(POSE.side, { duration: 1.2, ease: "power2.inOut" }), 0)
          .to(e.paper.fold, { half: 0.985, wing: 0.55, duration: 1, ease: "sine.inOut" }, 0.25)
          .to(g.scale, { x: sc, y: sc, z: sc, duration: 1.2, ease: "power2.inOut" }, 0.1)
          .to(g.position, { keyframes: [{ x: -0.6 * k, y: 0.5, z: 0.4 }, { x: -0.4 * k, y, z: 1 }], duration: 1.6, ease: "sine.inOut" }, 0)
          .set(s, { trail: 0.7 }, 0.9).to(s, { bob: 2.2, duration: 1 }, 0.9)
          .to(s, { months: 11.35, duration: 15, ease: "none" }, 0.9)
          .to(s, { scroll: from + 0.07, duration: 17, ease: "sine.inOut" }, 0)
          .to(g.position, { x: 0.45 * k, duration: 3.4, ease: "sine.inOut", repeat: 3, yoyo: true }, 1.7)
          .to(s, { months: 13 + e.vw / 5.9, duration: 1.3, ease: "power2.in" }, 15.9);
      }
      if (phase === "clip") { // เครื่องบินหลบออกข้าง รอกลับมาในจดหมายฉบับที่สอง
        s.auto = 0; s.bob = 0;
        if (!g.visible) { e.resetPaper(true, true); g.position.set(-e.vw, -1.15, 0); }
        else gsap.to(g.position, { x: -e.vw / 2 - 2, y: -1.15, duration: 0.5, ease: "power3.in" });
        // 3-2-1 พุ่งจากไกลมากระแทกตรงบีต ทะลุจอ แล้วคลิปซูมตามเข้ามาที่บีตถัดไป
        const { first, beat } = card.bgm, fly = 0.62, go = 0.5, lead = a.toBeat(first, beat, 1.1);
        const size = Math.min(4.3, e.vw * 0.95), wide = Math.min(1, e.aspect / 1.6), tl = gsap.timeline();
        tl.to(s, { city: 0.1, duration: Math.min(0.7, lead - 0.1), ease: "power2.out" }, 0);
        [3, 2, 1].forEach((n, i) => {
          const at = lead + i * beat, color = [GOLD, WHITE, RED][i], t = e.text(row(String(n), size, 0.4, [color], () => 0), 2.4), p = t.points;
          t.u.uForm.value = 1; p.visible = false;
          tl.call(() => { p.visible = true; a.whoosh(fly); }, [], at - fly)
            .fromTo(p.position, { z: -88 }, { z: 1.6, duration: fly, ease: "power3.in" }, at - fly)
            .fromTo(p.rotation, { z: i % 2 ? -1.1 : 1.1 }, { z: 0, duration: fly, ease: "power3.in" }, at - fly)
            .call(() => {
              e.flash(0.6 + i * 0.2); a.boom(0, 1.3 + i * 0.15);
              gsap.fromTo(s, { city: 1.5 }, { city: 0.3 + i * 0.15, duration: beat * 0.8, ease: "power2.out" });
              for (let k = 0; k < 3 + i; k++) { const w = ((k + 0.5) / (3 + i)) * 2 - 1; e.fireworks.burst(w * 6.4 * wide, 0.9 + Math.cos(w * 1.5) * 1.7, -3, k % 2 ? WHITE : color, 0.95 + i * 0.15, i === 2 && k === 2, 110); }
              if (!e.calm) gsap.fromTo(stage.current, { x: i % 2 ? 22 : -22, y: 10, scale: 1.05 + i * 0.015 }, { x: 0, y: 0, scale: 1, duration: beat * 0.9, ease: "elastic.out(1.1,0.25)" });
            }, [], at)
            .to(p.position, { z: 9.4, duration: beat * 0.62, ease: "power3.in" }, at + beat * 0.3)
            .to(t.u.uOut, { value: 1, duration: beat * 0.3, ease: "none" }, at + beat * 0.66);
        });
        const clipAt = lead + 3 * beat;
        tl.call(() => { setClipOn(true); a.whoosh(go); }, [], clipAt - go).to(s, { city: 1, duration: 0.5 }, clipAt);
      }
      if (phase === "letter2") {
        s.auto = 2.8; s.bob = 0;
        if (!g.visible || Math.abs(g.position.y + 1.15) > 0.6) { e.resetPaper(true, true); }
        const f = e.paper.fold;
        gsap.timeline({ onComplete: () => setCanFold(true) })
          .to(g.position, { x: e.foldedX(), y: mid.y, z: 0, duration: 1.1, ease: "power2.inOut" }, 0)
          .to(g.scale, { x: W, y: W, z: W, duration: 1.1, ease: "power2.inOut" }, 0)
          .add(e.turnTo(POSE.flat, { duration: 1.1, ease: "power2.inOut" }), 0)
          .to(f, { wing: 1, half: 1, duration: 0.6 }, 0.2)
          .call(() => { e.setLetter(1); a.paper(); }, [], 1)
          .to(f, { wing: 0, duration: 0.55, ease: "sine.inOut" }, 1.1)
          .to(f, { half: 0, duration: 0.65, ease: "sine.inOut" }, 1.55).to(g.position, { x: 0, duration: 0.65, ease: "sine.inOut" }, 1.55)
          .to(f, { left: 0, duration: 0.5, ease: "sine.inOut" }, 2.1).to(f, { right: 0, duration: 0.5, ease: "sine.inOut" }, 2.25)
          .to(s, { bob: 1, duration: 0.5 }, 2.7).to({}, { duration: 0.8 });
      }
      if (phase === "launch") {
        e.setLetter(1); e.resetPaper(true, true); s.auto = 0; s.bob = 0;
        const k = Math.min(1, e.vw / 5.2) * 1.5;
        gsap.timeline({ onComplete: next })
          .add(e.turnTo(POSE.away, { duration: 1.3, ease: "power2.inOut" }), 0)
          .to(e.paper.fold, { half: 0.985, wing: 0.5, duration: 1, ease: "sine.inOut" }, 0.3)
          .to(g.scale, { x: k, y: k, z: k, duration: 1.2, ease: "power2.inOut" }, 0.1)
          .to(g.position, { x: 0, y: -0.5, z: 0, duration: 1.3, ease: "power2.inOut" }, 0)
          .to(g.position, { y: -0.95, z: 0.9, duration: 0.55, ease: "power2.out" }, 1.45)
          .set(s, { trail: 1 }, 1.95)
          .to(g.position, { y: 3.4, z: -7, duration: 1.9, ease: "power2.in" }, 2)
          .to(g.scale, { x: 0.12, y: 0.12, z: 0.12, duration: 1.9, ease: "power2.in" }, 2)
          .call(() => { g.visible = false; s.trail = 0; e.fireworks.burst(0, 2.7, -3, WHITE, 0.5, false, 90); e.flash(0.35); a.boom(0, 0.6); }, [], 3.9)
          .to({}, { duration: 0.9 });
      }
      if (phase === "finale") {
        // 2027 ซูมจากไกลเข้ามากระแทก ค้าง แล้วพุ่งทะลุจอ
        e.resetPaper(false); s.auto = 0; s.power = 0.95;
        const size = Math.min(3.3, e.vw / 3), t = e.text(row(card.year, size, 0.35, [GOLD, WHITE, RED, GOLD], () => 0, size * 0.07), 2.9), p = t.points;
        t.u.uForm.value = 1;
        gsap.timeline({ onComplete: next })
          .fromTo(p.position, { z: -85 }, { z: 2.2, duration: 1.5, ease: "power3.in" }, 0.3)
          .fromTo(p.rotation, { z: -0.7 }, { z: 0, duration: 1.5, ease: "power3.in" }, 0.3)
          .call(() => { e.flash(0.8); a.boom(0, 1.4); for (const x of [-4.2, 0, 4.2]) e.fireworks.burst(x * Math.min(1, e.aspect / 1.6), 1.6, -3, x ? GOLD : RED, 1.15); s.auto = 0.42; }, [], 1.8)
          .to(p.position, { z: 0, duration: 1.2, ease: "elastic.out(1,0.35)" }, 1.8)
          .to(p.position, { z: 0.8, duration: 5, ease: "none" }, 3)
          .to(p.position, { z: 9.6, duration: 1.05, ease: "power3.in" }, 8)
          .to(t.u.uOut, { value: 1, duration: 0.5, ease: "none" }, 8.6)
          .call(() => e.flash(0.5), [], 8.9);
      }
      if (phase === "end") {
        e.resetPaper(false); s.auto = 0.5; s.power = 1.05;
        for (const [x, d] of [[0, 0.1], [-0.55, 0.5], [0.55, 0.8]]) gsap.delayedCall(d, () => e.shoot({ x, y: 0.4, heart: true, color: RED, power: 1.05 }));
      }
    });
    return () => { off = true; if (ticker) gsap.ticker.remove(ticker); ctx.kill(); if (stage.current) gsap.set(stage.current, { clearProps: "transform" }); };
  }, [phase, ready, next, media]);

  const unlock = async () => {
    // เล่นแล้วหยุดทันทีตอนกด เพื่อให้ iPhone อนุญาตเสียงคลิปในฉากหลัง
    const v = clip.current; if (v && phase !== "clip" && !snd.current?.running) { v.play().catch(() => {}); v.pause(); }
    await snd.current?.unlock().catch(() => {});
  };
  const start = async () => { await unlock(); setPhase((p) => (p === "live" ? p : "countdown")); };
  const tap = (ev: React.PointerEvent) => {
    if ((ev.target as HTMLElement).closest("button,input,.polaroid") || phase === "countdown") return;
    unlock(); eng.current?.tap(ev.clientX, ev.clientY);
  };
  const e = eng.current, a = snd.current;

  return (
    <MotionConfig reducedMotion="user">
      <main onPointerDown={tap}>
        <div ref={stage} className="stage" aria-hidden />
        {!ready && <p className="loading" role="status">{failed ? "เบราว์เซอร์นี้เปิด WebGL ไม่ได้ ลองเปิดด้วย Chrome หรือ Safari รุ่นล่าสุด" : "กำลังเตรียมพลุ…"}</p>}

        <AnimatePresence>
          {ready && phase === "intro" && (
            <motion.section key="intro" className="intro" exit={{ opacity: 0, y: -24, transition: { duration: 0.45 } }}>
              <motion.h1 initial={{ opacity: 0, filter: "blur(14px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} transition={{ duration: 1.5, delay: 0.3 }}>{card.introTitle}</motion.h1>
              <motion.button className="ticket" onClick={start} initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1, type: "spring", stiffness: 120, damping: 14 }} whileHover={{ scale: 1.04, rotate: -1 }} whileTap={{ scale: 0.96 }}>
                <svg viewBox="0 0 120 60" aria-hidden><g fill="#b3262e" stroke="#6d1218" strokeWidth="2"><path d="M60 26C44-2 12 0 14 18s26 18 46 8ZM60 26c16-28 48-26 46-8S80 36 60 26Z" /><path d="M56 28 34 58l12-3 4 5 13-30ZM64 28l22 30-12-3-4 5-13-30Z" /><circle cx="60" cy="26" r="8" /></g></svg>
                <span>{card.startLabel}</span>
              </motion.button>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }}>{remain ? `อีก ${Math.floor(remain / 60)}:${String(remain % 60).padStart(2, "0")} นาที จะถึงปี ${card.year} เปิดหน้านี้รอนับพร้อมกันได้เลย` : "แตะท้องฟ้าเพื่อจุดพลุ"}</motion.p>
            </motion.section>
          )}
          {ready && phase === "live" && remain && (
            <motion.div key="live" className="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <time>{new Date(now()).toLocaleTimeString("en-GB", { timeZone: "Asia/Bangkok" })}</time>
              <p>{source === "nimt" ? "เวลามาตรฐานประเทศไทย จาก time1.nimt.or.th" : source === "server" ? "เวลาจากเซิร์ฟเวอร์ (ติดต่อ NIMT ไม่ได้)" : "เวลาจากเครื่องนี้ (ติดต่อ NIMT ไม่ได้)"}</p>
            </motion.div>
          )}
          {ready && phase === "live" && !sound && (
            <motion.button key="sound" className="pill" onClick={unlock} initial={{ opacity: 0, y: 20, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, x: "-50%" }}>แตะเพื่อเปิดเสียง</motion.button>
          )}
          {ready && phase === "letter1" && <PhotoWall key="wall" media={media} />}
          {ready && canFold && (phase === "letter1" || phase === "letter2") && (
            <motion.button key={phase} className="pill" onClick={next} initial={{ opacity: 0, y: 20, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%" }} exit={{ opacity: 0, x: "-50%" }}>{phase === "letter1" ? "พับจดหมาย" : "พับแล้วส่งขึ้นฟ้า"}</motion.button>
          )}
          {ready && phase === "end" && (
            <motion.button key="again" className="pill" onClick={() => setPhase("intro")} initial={{ opacity: 0, y: 20, x: "-50%" }} animate={{ opacity: 1, y: 0, x: "-50%", transition: { delay: 1.6 } }} exit={{ opacity: 0, x: "-50%" }}>ดูอีกครั้ง</motion.button>
          )}
        </AnimatePresence>

        <ClipScene src={card.clip} active={ready && phase === "clip" && clipOn} volume={volume} muted={muted} video={clip} engine={eng} audio={snd} onDone={next} />
        {ready && e && a && (phase === "fold1" || phase === "fold2") && <FoldGuide key={phase} engine={e} audio={a} onDone={next} />}
        {ready && phase !== "intro" && <Controls volume={volume} muted={muted} canSkip={phase !== "live" && phase !== "finale" && phase !== "end"} onVolume={(v) => { setVolume(v); setMuted(v === 0); }} onMute={() => { if (muted && volume === 0) setVolume(0.6); setMuted(!muted); }} onSkip={() => { if (phase === "countdown") a?.stopSong(); next(); }} />}
      </main>
    </MotionConfig>
  );
}
