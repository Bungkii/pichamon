"use client";
type Props = { volume: number; muted: boolean; canSkip: boolean; onVolume: (v: number) => void; onMute: () => void; onSkip: () => void };

export default function Controls({ volume, muted, canSkip, onVolume, onMute, onSkip }: Props) {
  return (
    <div className="controls">
      <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume} aria-label="ระดับเสียง"
        style={{ ["--v" as string]: `${(muted ? 0 : volume) * 100}%` }} onChange={(e) => onVolume(+e.target.value)} />
      <button onClick={onMute} aria-pressed={muted}>{muted ? "เปิดเสียง" : "ปิดเสียง"}</button>
      {canSkip && <button onClick={onSkip}>ข้ามฉาก</button>}
    </div>
  );
}
