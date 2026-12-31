import { sized, type Media } from "@/lib/polaroid";

export default function MediaView({ m, w }: { m: Media; w: 640 | 1200 }) {
  return m.video
    ? <video src={m.src} muted loop playsInline autoPlay preload="metadata" aria-hidden />
    // eslint-disable-next-line @next/next/no-img-element
    : <img src={sized(m.src, w)} alt="" draggable={false} />;
}
