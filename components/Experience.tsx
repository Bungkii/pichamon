"use client";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { CardAudio } from "@/lib/audio";
import { card } from "@/lib/card.config";
import { Engine, POSE } from "@/lib/engine";
import { GOLD, LEAD, RISE, RED, WHITE, type Glyph, type GlyphText } from "@/lib/particles";
import { expired, left, OPEN_AT, untilOpen, pretend, sync, type Source } from "@/lib/clock";
import type { Media } from "@/lib/polaroid";
import Controls from "./Controls";
import FoldGuide from "./FoldGuide";
import ClipScene from "./ClipScene";
import Ticket from "./Ticket";
import { BeatProvider, Digits, Letters, Pill } from "./beat";
import PhotoWall from "./PhotoWall";
import WriteCard from "./WriteCard";

const ORDER = ["intro", "live", "countdown", "letter1", "fold1", "flight", "clip", "letter2", "write", "fold2", "launch", "finale", "end"] as const;
type Phase = (typeof ORDER)[number];
const AFTER: readonly Phase[] = ORDER.slice(ORDER.indexOf("letter1")); // ฉากที่มีเพลง
const DEV = process.env.NODE_ENV === "development"; // ?scene= กับ ?live= ใช้ได้เฉพาะในเครื่อง ไม่งั้นข้ามเวลาเปิดได้
/** เปิดด้วย ?skip = ไม่ต้องรอเวลา กดเริ่มแล้วนับ 10 ถึง 1 ได้เลย */
const skipping = () => new URLSearchParams(location.search).get("skip") === "";
const hms = (n: number) => [n / 3600, (n / 60) % 60, n % 60].map((x) => String(Math.floor(x)).padStart(2, "0")).join(":");
const WIDE: readonly Phase[] = ["flight", "clip", "launch", "finale"];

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
  const [foldFor, setFoldFor] = useState<Phase | null>(null); // ฉากที่กระดาษพร้อมให้พับหรือเขียนแล้ว
  const canFold = foldFor === phase;
  const [clipOn, setClipOn] = useState(false);
  const [source, setSource] = useState<Source | null>(null), [remain, setRemain] = useState<number | null>(null), [sound, setSound] = useState(false);
  const [lock, setLock] = useState<number | null>(null), locked = lock === null || lock > 0; // วินาทีก่อนเปิดให้เข้า, null = ยังเช็กเวลาไม่เสร็จ
  const [over, setOver] = useState(false); // เลยวันที่ 1 มกราคมแล้ว
  const toHit = useRef<() => number>(() => 0); // อีกกี่วินาทีคลิปจะกระแทกจอ
  const hurry = useRef<(() => void) | null>(null); // แตะระหว่างที่กำลังเขียน = เขียนให้จบทันที
  const wrote = useRef(false); // จดหมายที่จะส่งขึ้นฟ้าเป็นแผ่นที่เขาเขียนเองหรือไม่
  const next = useCallback(() => setPhase((p) => p === "live" ? "letter1" : ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(p) + 1)]), []);

  useEffect(() => {
    let dead = false; let e: Engine | undefined;
    const a = (snd.current = new CardAudio(card.song.src, card.bgm, card.song.cut, card.song.drop));
    (async () => {
      const css = getComputedStyle(document.documentElement), f = (n: string) => css.getPropertyValue(n).trim();
      const fonts = { ui: f("--font-ui"), script: f("--font-script"), hand: f("--font-hand") };
      const thai = card.letters.map((l) => l.title + l.body.join("")).join("");
      await Promise.all([document.fonts.load(`700 40px ${fonts.ui}`, "0123456789" + card.year + card.greeting.join("")), document.fonts.load(`40px ${fonts.script}`, "January" + card.letters.map((l) => l.title).join("")), document.fonts.load(`400 40px ${fonts.hand}`, thai), document.fonts.load(`700 40px ${fonts.hand}`, card.fromLabel + card.toLabel + card.from + card.to)]).catch(() => {});
      if (dead || !stage.current) return;
      try { e = new Engine(stage.current, media, fonts); } catch { setFailed(true); return; }
      e.calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      e.onBoom = (p, w) => a.boom(p, w, LEAD); e.onBeat = (rise) => a.wait(rise) - rise; e.pulse = () => a.pulse; e.sweep = () => (((a.heard ?? performance.now() / 1000) - card.bgm.first) / (card.bgm.beat * 16)) * Math.PI * 2;
      await e.load(); if (dead) return;
      eng.current = e;
      const q = new URLSearchParams(location.search).get("scene") as Phase | null; // ?scene=flight เปิดตรงฉาก
      if (DEV && q && ORDER.includes(q)) setPhase(q);
      setReady(true);
    })();
    return () => { dead = true; e?.dispose(); a.dispose(); eng.current = null; };
  }, [media]);

  // เทียบเวลากับ NIMT แล้วเทียบซ้ำทุก 2 นาที และเมื่อกลับมาที่แท็บนี้
  useEffect(() => {
    const u = new URLSearchParams(location.search), q = Number((DEV && u.get("live")) || u.get("skip")); if (q) pretend(q); // ?skip=70 = ซ้อมว่าเหลือ 70 วินาที
    let ok = true; const go = () => { if (!document.hidden) sync().then((x) => { if (ok) setSource(x); }); };
    go(); const t = setInterval(go, 120_000); document.addEventListener("visibilitychange", go);
    return () => { ok = false; clearInterval(t); document.removeEventListener("visibilitychange", go); };
  }, []);
  useEffect(() => {
    if (!ready || !source || !["intro", "live", "end"].includes(phase)) return;
    const skip = skipping(), f = () => {
      const l = left(); setOver(!skip && expired()); setLock(skip ? 0 : Math.max(0, Math.ceil(untilOpen()))); setRemain(l > 0 && !skip ? Math.ceil(l) : null); setSound(!!snd.current?.running);
      if (!skip && phase !== "live" && l > 0.5 && l <= 60) setPhase("live");
    };
    f(); const t = setInterval(f, 100); return () => clearInterval(t);
  }, [ready, source, phase]);

  useEffect(() => { snd.current?.setVolume(volume); }, [volume]);
  useEffect(() => { snd.current?.setMuted(muted); }, [muted]);

  useEffect(() => {
    const e = eng.current, a = snd.current; if (!ready || !e || !a) return;
    let off = false; let ticker: (() => void) | undefined;
    // เดินไทม์ไลน์ตามเพลงที่ได้ยินจริง เครื่องกระตุกแค่ไหนภาพก็กลับมาตรงจังหวะ ถ้าไม่มีเสียงใช้เวลาปกติ
    let h = a.heard, p = performance.now();
    const wait = (min: number, every = 1) => { h = a.heard; p = performance.now(); return a.wait(min, every); }; // จำจุดอ้างอิงไว้ให้ follow
    const follow = (tl: gsap.core.Timeline) => {
      let t = 0; tl.pause();
      ticker = () => {
        const h2 = a.heard, p2 = performance.now(); t += Math.max(0, h !== null && h2 !== null ? h2 - h : (p2 - p) / 1000);
        h = h2; p = p2; tl.time(Math.min(t, tl.duration()));
      };
      gsap.ticker.add(ticker); return tl;
    };
    // สั่งเสียงกระแทกล่วงหน้า ให้ลงบนบีตเป๊ะไม่ขึ้นกับเฟรมภาพ
    const thump = (tl: gsap.core.Timeline, at: number, pan: number, power: number) => { const d = Math.min(LEAD, at); return tl.call(() => a.boom(pan, power, d), [], at - d); };
    const bar = card.bgm.beat * 4;
    // ค่อยๆ เขียนจดหมายตามเพลง บรรทัดใหม่เริ่มตรงบีต
    const write = (tl: gsap.core.Timeline, i: number, at: number) => {
      const n = e.inkBeats(i), ink = e.paper.ink; if (!n) return tl;
      return tl.call(() => { hurry.current = () => {
        hurry.current = null; if (ticker) gsap.ticker.remove(ticker);
        gsap.to(ink, { value: n, duration: 0.5, ease: "power1.in", onComplete: () => { if (!off) { ink.value = 1e3; setFoldFor(phase); } } });
      }; }, [], at).fromTo(ink, { value: 0 }, { value: n, duration: n * card.bgm.beat, ease: "none", immediateRender: false }, at)
        .call(() => { hurry.current = null; ink.value = 1e3; });
    };
    const s = e.s, small = e.aspect < 1;
    setFoldFor(null); setClipOn(false);
    e.fireworks.clearQueue(); e.clearTexts(); e.showMonths(phase === "flight");
    gsap.killTweensOf(s); Object.assign(s, { flash: 0, bob: 1, trail: 0 });
    if (phase !== "countdown") { if (phase !== "clip") gsap.to(s, { city: 1, duration: 0.8 }); }
    // เพลงต่อจาก Goodnight ในช่วงนับถอยหลัง แล้วเล่นยาวจนจบ
    if (AFTER.includes(phase)) { if (phase === "letter1") a.stopSong(0.1); a.playBgm(); } else a.pauseBgm();
    // ลำแสง โคมลอย และดาวตกของแต่ละฉาก
    const BEAM: Partial<Record<Phase, number>> = { intro: 0.3, flight: 0.55, clip: 0.9, finale: 1, end: 0.6 };
    gsap.to(s, { beam: BEAM[phase] ?? 0, duration: 1 });
// จำนวนโคมลอย: ลอยประปรายหน้าเปิดกับฉากจดหมาย แล้วปล่อยพร้อมกันเต็มฟ้าตอนส่งจดหมาย
    const crowd = ({ intro: 0.2, letter1: 0.1, fold1: 0.1, letter2: 0.1, launch: 1, finale: 1, end: 1 } as Partial<Record<Phase, number>>)[phase] ?? 0;
    if (crowd > s.crowd) s.crowd = crowd; else if (crowd) gsap.to(s, { crowd, duration: 3 });
    gsap.to(s, { lantern: !crowd ? 0 : phase === "finale" ? 0.55 : 1, duration: 0.8, onComplete: () => { if (!crowd) s.crowd = 0; } });
    s.stars = ["letter1", "fold1", "letter2", "write", "fold2"].includes(phase) ? 0.16 : 0;

    const ctx = gsap.context(() => {
      const g = e.paperGroup, W = e.paperW, mid = e.center();
      if (phase === "intro") {
        e.resetPaper(false); s.auto = 0.75; s.power = 0.95;
      }
      if (phase === "countdown" || phase === "live") {
        // live: แกนเวลาเดินตามนาฬิกาจริง วินาทีที่บีตเข้า (drop) คือเที่ยงคืนพอดี
        const live = phase === "live", base = live ? 61 : 0;
        e.resetPaper(false); s.auto = 0; s.power = 0.5; s.city = live ? 0.35 : 0.08;
        const { first, beat } = card.song, drop = card.song.drop + base, tl = gsap.timeline({ paused: true });
        const size = Math.min(3.7, e.vw * 0.62), dt = (card.song.drop - first) / 10;
        const show = (t: GlyphText, at: number, outAt: number, dur = 0.6, out = 0.75) => {
          tl.fromTo(t.u.uForm, { value: 0 }, { value: dur, duration: dur, ease: "none", immediateRender: false }, at);
          tl.fromTo(t.u.uOut, { value: 0 }, { value: 1, duration: out, ease: "power1.in", immediateRender: false }, outAt);
        };
        if (live) {
          // 60 ถึง 11 ตัวใหญ่เต็มจอ พอ 23:59:50 การ์ดอำลาปีเก่าขึ้นมาแทน เลขย้ายไปด้านบน แล้วการ์ดพับบินขึ้นฟ้าก่อนเที่ยงคืน
          const bid = left() > 8; s.auto = 4;
          if (bid) {
            const f = e.paper.fold, at = drop - Math.min(10, left()), bye = drop - 2.3, n = e.inkBeats(1), ink = e.paper.ink;
            e.blankLetter(1); e.resetPaper(true); g.visible = false;
            tl.set(g, { visible: true }, at)
              .fromTo(g.scale, { x: 0.03, y: 0.03, z: 0.03 }, { x: W, y: W, z: W, duration: 0.8, ease: "back.out(1.15)" }, at)
              .fromTo(g.position, { x: 0, y: 2.4, z: -3 }, { ...mid, duration: 0.8, ease: "power2.out" }, at)
              .fromTo(g.rotation, { x: 2, y: -5, z: 0.8 }, { x: 0, y: 0, z: 0, duration: 0.8, ease: "power2.out" }, at);
            if (n) tl.fromTo(ink, { value: 0 }, { value: n, duration: 1.5, ease: "none", immediateRender: false }, at + 0.5).set(ink, { value: 1e3 }, at + 2.05);
            tl.to(f, { left: 1, right: 1, duration: 0.25, ease: "power2.inOut" }, bye).to(f, { half: 1, duration: 0.25, ease: "power2.inOut" }, bye + 0.2).to(f, { wing: 1, duration: 0.2 }, bye + 0.4)
              .set(s, { trail: 0.8 }, bye + 0.5).to(g.position, { y: 4.4, z: -2, duration: 0.8, ease: "power2.in" }, bye + 0.5).to(g.scale, { x: 0.15, y: 0.15, z: 0.15, duration: 0.8, ease: "power2.in" }, bye + 0.5)
              .set(g, { visible: false }, bye + 1.3).set(s, { trail: 0 }, bye + 1.3);
          }
          let cur: GlyphText | undefined;
          const fade = () => { const t = cur; cur = undefined; if (t) gsap.to(t.u.uOut, { value: 1, duration: 0.6, ease: "power1.in", onComplete: () => e.dropText(t) }); };
          for (let n = 60; n >= 2; n--) tl.call(() => {
            fade();
            if (n <= 10) { s.auto = 0; e.flash(0.05 + (10 - n) * 0.012); gsap.to(s, { city: 0.1 + (10 - n) * 0.04, duration: 0.25 }); if (bid) return; }
            cur = e.text(row(String(n), size, 0.45, [WHITE], () => 0), 3.2);
            gsap.to(cur.u.uForm, { value: 0.55, duration: 0.55, ease: "none" });
          }, [], drop - n);
          tl.call(fade, [], drop - 1.1);
        } else for (let i = 0; i < 10; i++) {
          const n = 10 - i, at = first + i * dt, last = n <= 3;
          show(e.text(row(String(n), size * (last ? 1.12 : 1), 0.55, [last ? GOLD : WHITE], () => 0), 3.2), at, at + dt * 0.86, 0.55, 0.6);
          tl.call(() => { gsap.to(s, { city: 0.08 + i * 0.055, duration: 0.25 }); e.flash(0.05 + i * 0.012); }, [], at);
          if (i % 2) tl.call(() => e.shoot({ x: i % 4 === 1 ? -0.68 : 0.68, y: 0.45, power: 0.6 }), [], Math.max(0, at - 0.85));
        }
        // เที่ยงคืน: ขึ้นปีเก่าก่อน แล้วเลขท้ายค่อยๆ เลื่อนจาก 6 เป็น 7 ลงล็อกตรงจังหวะแรกของห้อง จากนั้นคำอวยพรตามมา
        // นับสด: 2026 รออยู่ก่อน เลขเลื่อนตอน 00:00:00 และสวัสดีปีใหม่ขึ้นใน 00:00:01
        const land = drop + (live ? 2 : 8) * beat, gr = drop + (live ? 3 : 16) * beat, seen = drop - (live ? 0.95 : 0.12), ys = Math.min(3.1, e.vw / 3), yy = 0.55;
        const now4 = row(card.year, ys, yy, [WHITE, WHITE, WHITE, GOLD], () => 0), was = row(String(+card.year - 1), ys, yy, [WHITE], () => 0);
        const last = now4.length - 1, same = now4.filter((l, i) => l.ch === was[i].ch), roll = now4.map((_, i) => i).filter((i) => now4[i].ch !== was[i].ch);
        const outYear = gr - beat * (live ? 0.7 : 1.4), gone = live ? 0.4 : 0.7;
        show(e.text(same, 2.8), seen, outYear, 0.6, gone);
        for (const i of roll) {
          const old = e.text([{ ...was[i], x: now4[i].x }], 2.8), nu = e.text([now4[i]], 2.8), h = ys * 1.12, mv = { duration: (live ? 2 : i === last ? 5 : 3) * beat, ease: "power2.inOut" }, from = land - mv.duration;
          for (const t of [old, nu]) t.u.uWin.value.set(yy + ys * 0.02, ys * 0.62);
          tl.fromTo(old.u.uForm, { value: 0 }, { value: 0.6, duration: 0.6, ease: "none", immediateRender: false }, seen)
            .fromTo(old.points.position, { y: 0 }, { y: h, ...mv, immediateRender: false }, from).set(old.u.uForm, { value: 0 }, land)
            .set(nu.u.uForm, { value: 1 }, from).fromTo(nu.points.position, { y: -h }, { y: 0, ...mv }, from)
            .fromTo(nu.u.uOut, { value: 0 }, { value: 1, duration: gone, ease: "power1.in", immediateRender: false }, outYear).set(nu.u.uWin.value, { y: 99 }, land);
        }
        tl.call(() => { gsap.to(s, { city: 1, duration: 0.35 }); gsap.to(s, { beam: 1, duration: 0.15 }); e.flash(0.7); e.fan(-0.85, 0.3, GOLD); e.fan(0.85, -0.3, GOLD); }, [], drop);
        const hs = Math.min(1.62, e.vw / 3.3);
        card.greeting.forEach((w, k) => show(e.text(row(w, hs, 2.55 - (k + 0.35) * hs * 0.98, [[GOLD, WHITE, RED, GOLD, WHITE], [RED, GOLD, WHITE], [RED, GOLD, WHITE, RED]][k % 3], (i) => i * 0.05, hs * 0.07), 4), gr + k * beat, gr + beat * 15 + k * 0.1, 0.95, 1));
        tl.call(() => {
          e.flash(0.95);
          e.salvo(7, 0.62, 0.95, [GOLD, WHITE, RED], "peony"); e.fan(-0.75, 0.35, RED); e.fan(0.75, -0.35, RED); e.fan(0, 0, GOLD, 1.1);
        }, [], land);
        for (let b = 4; b < 24; b += 2) tl.call(() => { const k = (b / 2) % 2 ? 1 : -1; e.fan(k * 0.8, -k * 0.4, b % 8 ? GOLD : RED, 0.95, 0.03); if (b % 8 === 0) e.fan(-k * 0.8, k * 0.4, GOLD, 0.95, 0.03); }, [], gr + b * beat);
        tl.call(() => e.curtain(2.6), [], gr + 16 * beat); // ม่านทองแล้วระดมชุดใหญ่
        for (let b = 17; b <= 24; b++) for (const x of [-1, 1]) tl.call(() => e.shoot({ x: x * (0.15 + ((b * 0.37) % 0.7)), y: 0.3 + ((b * 0.23) % 0.5), power: 0.95, kind: b % 4 === 0 ? "willow" : undefined }), [], gr + (b - (x > 0 ? 0.5 : 0)) * beat - RISE); thump(tl, gr, 0, 1.3);
        // พลุแตกตรงบีต จึงจุดก่อน 0.85 วิ
        for (let b = 3; b <= 16; b++) {
          const at = gr + b * beat - RISE, big = b % 4 === 0;
          tl.call(() => {
            if (big) { e.shoot({ x: 0, y: 0.5, power: 1.15, kind: b === 8 ? "palm" : b === 16 ? "willow" : undefined, color: b === 8 || b === 16 ? RED : GOLD }); e.shoot({ x: -0.7, y: 0.35, power: 0.9 }); e.shoot({ x: 0.7, y: 0.35, power: 0.9 }); }
            else e.shoot({ x: (b % 2 ? -1 : 1) * (0.35 + Math.random() * 0.45), y: 0.2 + Math.random() * 0.5, power: 0.8 });
          }, [], at);
        }
        const end = gr + beat * 24; tl.call(() => { if (!off) next(); }, [], end); tl.set({}, {}, end + 0.1);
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
        s.auto = 1.5; s.power = 0.7; e.blankLetter(0); e.resetPaper(true);
        const land = wait(1.4, 4);
        follow(write(gsap.timeline({ onComplete: () => setFoldFor(phase) })
          .fromTo(g.scale, { x: 0.03, y: 0.03, z: 0.03 }, { x: W, y: W, z: W, duration: land, ease: "back.out(1.15)" }, 0)
          .fromTo(g.position, { x: small ? 0.3 : 1.1, y: 2.1, z: -3 }, { ...mid, duration: land, ease: "power2.out" }, 0)
          .fromTo(g.rotation, { x: 3, y: -11, z: 1.2 }, { x: 0, y: 0, z: 0, duration: land, ease: "power2.out" }, 0)
          .to({}, { duration: 0.01 }, land + bar), 0, land));
      }
      if (phase === "fold1" || phase === "fold2") {
        e.setLetter(phase === "fold1" ? 0 : wrote.current ? 2 : 1); e.resetPaper(true); s.auto = phase === "fold1" ? 2.6 : 0;
        s.bob = 0.0;
      }
      if (phase === "flight") {
        e.setLetter(0); e.resetPaper(true, true); s.auto = 1.9; s.power = 0.7; s.months = -(e.vw / 5.9 + 1); s.bob = 0;
        const k = Math.min(1, e.vw / 5.2), sc = Math.min(W, 1.05) * k, y = -1.15;
        const from = s.scroll;
        // เดือนละหนึ่งห้องเพลง: รูปเข้ากลางจอตรงจังหวะแรกของห้อง ชะลอให้ดู แล้วพุ่งไปเดือนถัดไป
        const jan = wait(3.2, 4), dec = jan + 11 * bar, out = dec + bar * 1.75, glide = (t: number) => t - 0.86 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
        const tl = gsap.timeline({ onComplete: next })
          .add(e.turnTo(POSE.side, { duration: 1.2, ease: "power2.inOut" }), 0)
          .to(e.paper.fold, { half: 0.985, wing: 0.55, duration: 1, ease: "sine.inOut" }, 0.25)
          .to(g.scale, { x: sc, y: sc, z: sc, duration: 1.2, ease: "power2.inOut" }, 0.1)
          .to(g.position, { keyframes: [{ x: -0.6 * k, y: 0.5, z: 0.4 }, { x: -0.4 * k, y, z: 1 }], duration: 1.6, ease: "sine.inOut" }, 0)
          .set(s, { trail: 0.7 }, 0.9).to(s, { bob: 2.2, duration: 1 }, 0.9)
          .to(s, { months: 0, duration: jan - 0.9, ease: "power2.out" }, 0.9)
          .to(s, { scroll: from + 0.09, duration: out, ease: "sine.inOut" }, 0)
          .to(g.position, { x: 0.45 * k, duration: bar * 2, ease: "sine.inOut", repeat: 5, yoyo: true }, jan)
          .to(s, { months: 11.06, duration: out - 0.8 - dec, ease: "sine.in" }, dec)
          .to(s, { months: 13 + e.vw / 5.9, duration: 0.8, ease: "power3.in" }, out - 0.8);
        for (let i = 0; i < 12; i++) {
          const at = jan + i * bar, side = i % 2 ? 1 : -1;
          if (i) tl.fromTo(s, { months: i - 1 }, { months: i, duration: bar, ease: glide, immediateRender: false }, at - bar);
          tl.call(() => { e.flash(0.13); e.fireworks.burst(side * 3.4 * Math.min(1, e.aspect / 1.6), 1.9, -3, side > 0 ? RED : GOLD, 0.8); e.fan(side * 0.85, -side * 0.45, side > 0 ? GOLD : RED, 0.85, 0.03); if (i === 11) e.salvo(5, 0.66, 0.8, [GOLD, WHITE], "willow"); }, [], at);
          thump(tl, at, side * 0.5, 0.7);
        }
        follow(tl);
      }
      if (phase === "clip") { // เครื่องบินหลบออกข้าง รอกลับมาในจดหมายฉบับที่สอง
        s.auto = 0; s.bob = 0;
        if (!g.visible) { e.resetPaper(true, true); g.position.set(-e.vw, -1.15, 0); }
        else gsap.to(g.position, { x: -e.vw / 2 - 2, y: -1.15, duration: 0.5, ease: "power3.in" });
        // 3-2-1 พุ่งจากไกลมากระแทกตรงบีต ทะลุจอ แล้วคลิปซูมตามเข้ามาที่บีตถัดไป
        const beat = card.bgm.beat * 2, fly = 0.62, go = 0.5, clipAt = wait(1.05 + 3 * beat, 4), lead = clipAt - 3 * beat;
        const size = Math.min(4.3, e.vw * 0.95), wide = Math.min(1, e.aspect / 1.6), tl = gsap.timeline();
        tl.to(s, { city: 0.1, duration: Math.min(0.7, lead - 0.1), ease: "power2.out" }, 0);
        [3, 2, 1].forEach((n, i) => {
          const at = lead + i * beat, color = [GOLD, WHITE, RED][i], t = e.text(row(String(n), size, 0.4, [color], () => 0), 2.4), p = t.points;
          t.u.uForm.value = 1; p.visible = false;
          tl.call(() => { p.visible = true; a.whoosh(fly); }, [], at - fly)
            .fromTo(p.position, { z: -88 }, { z: 1.6, duration: fly, ease: "power3.in" }, at - fly)
            .fromTo(p.rotation, { z: i % 2 ? -1.1 : 1.1 }, { z: 0, duration: fly, ease: "power3.in" }, at - fly)
            .call(() => {
              e.flash(0.6 + i * 0.2); e.fan(-0.8, 0.4, color, 0.9 + i * 0.1); e.fan(0.8, -0.4, color, 0.9 + i * 0.1);
              gsap.fromTo(s, { city: 1.5 }, { city: 0.3 + i * 0.15, duration: beat * 0.8, ease: "power2.out" });
              for (let k = 0; k < 3 + i; k++) { const w = ((k + 0.5) / (3 + i)) * 2 - 1; e.fireworks.burst(w * 6.4 * wide, 0.9 + Math.cos(w * 1.5) * 1.7, -3, k % 2 ? WHITE : color, 0.95 + i * 0.15, i === 2 && k === 2, 110); }
              if (!e.calm) gsap.fromTo(stage.current, { x: i % 2 ? 22 : -22, y: 10, scale: 1.05 + i * 0.015 }, { x: 0, y: 0, scale: 1, duration: beat * 0.9, ease: "elastic.out(1.1,0.25)" });
            }, [], at)
            .to(p.position, { z: 9.4, duration: beat * 0.62, ease: "power3.in" }, at + beat * 0.3)
            .to(t.u.uOut, { value: 1, duration: beat * 0.3, ease: "none" }, at + beat * 0.66);
          thump(tl, at, 0, 1.3 + i * 0.15);
        });
        toHit.current = () => clipAt - tl.time(); setClipOn(true); // เตรียมกรอบคลิปไว้ก่อน จะได้ไม่กระตุกตอนกระแทก
        thump(tl, clipAt, 0, 1.4).call(() => a.whoosh(go), [], clipAt - go).to(s, { city: 1, duration: 0.5 }, clipAt);
        follow(tl);
      }
      if (phase === "letter2") {
        s.auto = 2.8; s.bob = 0;
        if (!g.visible || Math.abs(g.position.y + 1.15) > 0.6) { e.resetPaper(true, true); }
        const f = e.paper.fold;
        const b0 = wait(1.1, 4), B = card.bgm.beat; // คลี่ทีละทบ ทบละบีต
        follow(write(gsap.timeline({ onComplete: () => setFoldFor(phase) })
          .to(g.position, { x: e.foldedX(), y: mid.y, z: 0, duration: 1.1, ease: "power2.inOut" }, 0)
          .to(g.scale, { x: W, y: W, z: W, duration: 1.1, ease: "power2.inOut" }, 0)
          .add(e.turnTo(POSE.flat, { duration: 1.1, ease: "power2.inOut" }), 0)
          .to(f, { wing: 1, half: 1, duration: 0.6 }, 0.2)
          .call(() => e.blankLetter(1), [], b0 - 0.02).call(() => a.paper(), [], b0)
          .to(f, { wing: 0, duration: B, ease: "power2.inOut" }, b0)
          .to(f, { half: 0, duration: B, ease: "power2.inOut" }, b0 + B).to(g.position, { x: 0, duration: B, ease: "power2.inOut" }, b0 + B)
          .to(f, { left: 0, duration: B, ease: "power2.inOut" }, b0 + 2 * B).to(f, { right: 0, duration: B, ease: "power2.inOut" }, b0 + 3 * B)
          .to(s, { bob: 1, duration: 0.5 }, b0 + 4 * B).to({}, { duration: 0.01 }, b0 + 6 * B), 1, b0 + 4 * B));
      }
      if (phase === "write") { // พลิกกระดาษเป็นแผ่นเปล่า
        wrote.current = false; s.auto = 3.5; s.power = 0.55; s.bob = 0; e.setLetter(1); e.resetPaper(true);
        e.writeLetter("", "").then(() => {
          if (off) return;
          gsap.timeline({ onComplete: () => { if (!off) setFoldFor(phase); } }).call(() => a.paper())
            .to(g.rotation, { y: Math.PI / 2, duration: 0.35, ease: "power2.in" })
            .call(() => { if (!off) e.setLetter(2); }).set(g.rotation, { y: -Math.PI / 2 })
            .to(g.rotation, { y: 0, duration: 0.5, ease: "power2.out" });
        });
      }
      if (phase === "launch") {
        e.setLetter(wrote.current ? 2 : 1); e.resetPaper(true, true); s.auto = 0; s.bob = 0;
        const k = Math.min(1, e.vw / 5.2) * 1.5;
        const hit = wait(3.8, 4), up = hit - 1.9; // แตกเป็นพลุตรงต้นห้อง
        const tl = gsap.timeline({ onComplete: next })
          .add(e.turnTo(POSE.away, { duration: 1.3, ease: "power2.inOut" }), 0)
          .to(e.paper.fold, { half: 0.985, wing: 0.5, duration: 1, ease: "sine.inOut" }, 0.3)
          .to(g.scale, { x: k, y: k, z: k, duration: 1.2, ease: "power2.inOut" }, 0.1)
          .to(g.position, { x: 0, y: -0.5, z: 0, duration: 1.3, ease: "power2.inOut" }, 0)
          .to(g.position, { y: -0.95, z: 0.9, duration: 0.5, ease: "power2.out" }, up - 0.52)
          .set(s, { trail: 1 }, up)
          .to(g.position, { y: 3.4, z: -7, duration: 1.9, ease: "power2.in" }, up)
          .to(g.scale, { x: 0.12, y: 0.12, z: 0.12, duration: 1.9, ease: "power2.in" }, up)
          .call(() => { g.visible = false; s.trail = 0; e.fireworks.burst(0, 2.7, -3, WHITE, 0.9, true); e.flash(0.45); }, [], hit) // จดหมายกลายเป็นหัวใจกลางหมู่โคม
          .to({}, { duration: 0.01 }, hit + bar * 3 - 0.15);
        for (let i = 0; i < 3; i++) tl.call(() => e.fireworks.star(e.vw * 1.3), [], hit + bar * (0.75 + i * 0.5));
        follow(thump(tl, hit, 0, 0.6));
      }
      if (phase === "finale") {
        // 2027 ซูมจากไกลเข้ามากระแทก ค้าง แล้วพุ่งทะลุจอ
        e.resetPaper(false); s.auto = 0; s.power = 0.95;
        const size = Math.min(3.3, e.vw / 3), t = e.text(row(card.year, size, 0.35, [GOLD, WHITE, RED, GOLD], () => 0, size * 0.07), 2.9), p = t.points;
        t.u.uForm.value = 1;
        const hit = wait(1.55, 4), out = hit + bar * 7, wide = Math.min(1, e.aspect / 1.6);
        const tl = gsap.timeline({ onComplete: next })
          .fromTo(p.position, { z: -85 }, { z: 2.2, duration: 1.5, ease: "power3.in" }, hit - 1.5)
          .fromTo(p.rotation, { z: -0.7 }, { z: 0, duration: 1.5, ease: "power3.in" }, hit - 1.5)
          .call(() => { e.flash(0.8); e.salvo(9, 0.62, 1.05, [GOLD, WHITE, RED], "peony"); e.fan(-0.8, 0.35, RED, 1.1); e.fan(0.8, -0.35, RED, 1.1); e.fan(-0.3, 0.1, GOLD, 1.1); e.fan(0.3, -0.1, GOLD, 1.1); s.auto = 1.6; }, [], hit)
          .to(p.position, { z: 0, duration: 1.2, ease: "elastic.out(1,0.35)" }, hit)
          .to(p.position, { z: 0.8, duration: out - hit - 2.15, ease: "none" }, hit + 1.2)
          .to(p.position, { z: 9.6, duration: 0.95, ease: "power3.in" }, out - 0.95)
          .to(t.u.uOut, { value: 1, duration: 0.4, ease: "none" }, out - 0.4)
          .call(() => e.flash(0.5), [], out);
        thump(tl, hit, 0, 1.4);
        for (let i = 1; i < 7; i++) { // ทุกต้นห้องแตกเรียงข้ามฟ้า สลับกับพัดดาวหางไล่ซ้ายขวา
          const at = hit + i * bar, kind = (["ring", "willow", "palm", "crackle", "willow", "ring"] as const)[i - 1];
          thump(tl.call(() => e.salvo(3 + (i % 3), 0.5 + (i % 2) * 0.16, 0.95, i % 2 ? [WHITE, GOLD] : [RED, GOLD], kind), [], at), at, i % 2 ? -0.4 : 0.4, 0.9);
          for (const k of [-1, 1]) tl.call(() => e.fan(k * 0.8, -k * 0.4, i % 2 ? GOLD : RED, 1, 0.03), [], at + (k > 0 ? bar / 2 : 0));
        }
        tl.call(() => e.curtain(3), [], hit + bar * 4);
        for (let b = 0; b < 8; b++) tl.call(() => { e.shoot({ x: (b % 2 ? 1 : -1) * (0.2 + b * 0.09), y: 0.35 + (b % 3) * 0.17, power: 1 }); e.shoot({ power: 0.85 }); }, [], out - (7 - b) * card.bgm.beat - RISE);
        thump(tl.call(() => { e.salvo(9, 0.66, 1.15, [GOLD], "willow"); e.flash(0.9); }, [], out), out, 0, 1.5).set({}, {}, out + 0.05);
        follow(tl);
      }
      if (phase === "end") {
        e.resetPaper(false); s.auto = 0.8; s.power = 1.05;
        const w = wait(RISE + 0.05) - RISE;
        [0, -0.55, 0.55].forEach((x, i) => gsap.delayedCall(w + i * card.bgm.beat, () => e.shoot({ x, y: 0.4 + (i ? 0 : 0.15), kind: i ? "peony" : "willow", color: i ? RED : GOLD, power: 1.05 })));
      }
    });
    return () => { off = true; hurry.current = null; gsap.killTweensOf(e.paper.ink); if (ticker) gsap.ticker.remove(ticker); ctx.kill(); if (stage.current) gsap.set(stage.current, { clearProps: "transform" }); };
  }, [phase, ready, next, media]);

  const unlock = async () => {
    // เล่นแล้วหยุดทันทีตอนกด เพื่อให้ iPhone อนุญาตเสียงคลิปในฉากหลัง
    const v = clip.current; if (v && phase !== "clip" && !snd.current?.running) { v.play().catch(() => {}); v.pause(); }
    const first = !snd.current?.running;
    await snd.current?.unlock().catch(() => {});
    if (first && AFTER.includes(phase)) snd.current?.playBgm(); // เพิ่งแตะเปิดเสียงหลังเที่ยงคืน
  };
  const start = async () => {
    if (!skipping() && (untilOpen() > 0 || expired())) return;
    await unlock(); setPhase((p) => (p === "live" ? p : "countdown"));
  };
  const tap = (ev: React.PointerEvent) => {
    if ((ev.target as HTMLElement).closest(".controls")) unlock();
    if ((ev.target as HTMLElement).closest("button,input,textarea,.write,.polaroid") || phase === "countdown") return;
    hurry.current?.(); unlock(); if (phase === "intro" && lock) eng.current?.tap(ev.clientX, ev.clientY); // จุดพลุเล่นได้เฉพาะตอนรอเปิด
  };
  const e = eng.current, a = snd.current;

  return (
    <MotionConfig reducedMotion="user">
      <BeatProvider audio={snd}><main onPointerDown={tap}>
        <div ref={stage} className="stage" aria-hidden />
        {!ready && <p className="loading" role="status">{failed ? "เบราว์เซอร์นี้เปิด WebGL ไม่ได้ ลองเปิดด้วย Chrome หรือ Safari รุ่นล่าสุด" : "กำลังเตรียมพลุ…"}</p>}

        <AnimatePresence>
          {ready && phase === "intro" && (
            <motion.section key="intro" className="intro" exit={{ opacity: 1, transition: { duration: 0.5 } }}>
              <Letters text={card.introTitle} />
              <AnimatePresence mode="wait" propagate>
                {over ? (
                  <motion.div key="over" className="over" role="status" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 160, damping: 19 }}>
                    <h2>{card.expired.title}</h2>
                    <p>{card.expired.note}</p>
                  </motion.div>
                ) : remain ? (
                  <motion.div key="wait" className="wait" initial={{ opacity: 0, y: 40, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 1.5, filter: "blur(10px)", transition: { duration: 0.4 } }} transition={{ type: "spring", stiffness: 160, damping: 17 }}>
                    <p>นับถอยหลังถึงปี {card.year}</p>
                    <Digits text={hms(remain)} />
                    <p>เข้าได้ตั้งแต่ {OPEN_AT} น. คืนวันที่ 31 ธันวาคม</p>
                    <p>ระหว่างรอ แตะท้องฟ้าเพื่อจุดพลุได้</p>
                  </motion.div>
                ) : lock !== null && (
                  <motion.div key="open" className="open" exit={{ opacity: 1, transition: { duration: 0.5 } }}>
                    <Ticket label={card.startLabel} onClick={start} />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          )}
          {ready && phase === "live" && remain && (
            <motion.div key="live" className="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              {remain <= 10 && <Digits text={String(remain)} />}
              <p>วินาทีสุดท้ายของปี {+card.year - 1}</p>
            </motion.div>
          )}
          {ready && phase === "live" && !sound && (
            <Pill key="sound" onClick={unlock}>แตะเพื่อเปิดเสียง</Pill>
          )}
          {ready && phase === "letter1" && <PhotoWall key="wall" media={media} audio={snd} />}
          {ready && canFold && (phase === "letter1" || phase === "letter2") && (
            <Pill key={phase} onClick={next}>{phase === "letter1" ? "พับจดหมาย" : "เขียนจดหมายส่งขึ้นฟ้า"}</Pill>
          )}
          {ready && e && phase === "write" && canFold && (
            <WriteCard key="write" engine={e} onDone={async (m, n) => { await e.writeLetter(m, n); wrote.current = true; next(); }} />
          )}
          {ready && phase === "end" && (
            <Pill key="again" delay={1.6} onClick={() => setPhase("intro")}>ดูอีกครั้ง</Pill>
          )}
        </AnimatePresence>

        <ClipScene src={card.clip} active={ready && phase === "clip" && clipOn} volume={volume} muted={muted} video={clip} engine={eng} audio={snd} toHit={toHit} onDone={next} />
        <AnimatePresence>
          {ready && e && a && (phase === "fold1" || phase === "fold2") && <FoldGuide key={phase} engine={e} audio={a} onDone={next} />}
          {ready && WIDE.includes(phase) && [0, 1].map((i) => ( // แถบจอหนังเลื่อนปิดเข้ามาในฉากที่ดูอย่างเดียว
            <motion.div key={`bar${i}`} className="bar" style={i ? { bottom: 0 } : { top: 0 }} initial={{ y: i ? "101%" : "-101%" }} animate={{ y: 0 }} exit={{ y: i ? "101%" : "-101%" }} transition={{ type: "spring", stiffness: 90, damping: 18 }} />
          ))}
          {ready && phase !== "intro" && <Controls key="controls" volume={volume} muted={muted} canSkip={phase !== "live" && phase !== "write" && phase !== "finale" && phase !== "end"} onVolume={(v) => { setVolume(v); setMuted(v === 0); }} onMute={() => { if (muted && volume === 0) setVolume(0.6); setMuted(!muted); }} onSkip={() => { if (phase === "countdown") a?.stopSong(); next(); }} />}
        </AnimatePresence>
      </main></BeatProvider>
    </MotionConfig>
  );
}
