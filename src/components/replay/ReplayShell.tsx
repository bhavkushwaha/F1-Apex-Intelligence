"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fmtClock, fmtLap } from "@/lib/format";
import { Tyre } from "@/components/ui";
import { TrackCanvas } from "./TrackCanvas";
import { Scrubber } from "./Scrubber";
import { SPEEDS, type Band, type Car, type FeedItem, type Flag, type Marker, type Pt, type TowerRow } from "./engine";

export type ReplaySource = {
  title: string;
  subtitle: string;
  duration: number;
  outline: Pt[];
  rotation: number;
  flipY?: boolean;
  startAt?: number;
  lapTicks: { t: number; lap: number }[];
  bands: Band[];
  markers: Marker[];
  getCars: (t: number) => Car[];
  getTower: (t: number) => TowerRow[];
  getLap: (t: number) => { lap: number; total: number };
  getFlag: (t: number) => Flag;
  getFeed: (t: number) => FeedItem[];
  ready: (t: number) => boolean;
  buffered?: () => { from: number; to: number }[];
  prefetch?: (t: number) => void;
  side?: (t: number, follow: number | null) => ReactNode;
  focusCard?: (t: number, n: number) => ReactNode;
  note?: ReactNode;
};

const FLAG_STYLE: Record<Flag["kind"], { bg: string; fg: string }> = {
  PRE: { bg: "var(--color-panel-2)", fg: "var(--color-ink-2)" },
  GREEN: { bg: "rgba(43,212,125,0.16)", fg: "var(--color-green)" },
  YELLOW: { bg: "rgba(255,210,63,0.18)", fg: "var(--color-yellow)" },
  SC: { bg: "var(--color-yellow)", fg: "#1a1400" },
  VSC: { bg: "rgba(255,210,63,0.3)", fg: "var(--color-yellow)" },
  RED: { bg: "var(--color-red)", fg: "#fff" },
  CHEQUERED: { bg: "#fff", fg: "#0a0f1a" },
};

export function ReplayShell({ source, compact = false, autoplay = false }: { source: ReplaySource; compact?: boolean; autoplay?: boolean }) {
  const timeRef = useRef<number>(source.startAt ?? 0);
  const [t, setT] = useState(source.startAt ?? 0);
  const [playing, setPlaying] = useState(autoplay);
  const [speed, setSpeed] = useState(compact ? 8 : 4);
  const [follow, setFollow] = useState<number | null>(null);
  const [zoom, setZoom] = useState(false);
  const [labels, setLabels] = useState<"all" | "focus" | "none">(compact ? "focus" : "all");
  const [gapMode, setGapMode] = useState<"gap" | "int">("int");
  const [buffering, setBuffering] = useState(false);
  const src = useRef(source);
  src.current = source;
  const state = useRef({ playing, speed });
  state.current = { playing, speed };

  // master clock
  useEffect(() => {
    let raf = 0, last = performance.now(), lastUi = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(250, now - last);
      last = now;
      const s = src.current;
      const cur = timeRef.current;
      if (state.current.playing) {
        if (s.ready(cur)) {
          const next = Math.min(s.duration, cur + dt * state.current.speed);
          timeRef.current = next;
          if (next >= s.duration) setPlaying(false);
          setBuffering(false);
        } else setBuffering(true);
      }
      if (now - lastUi > 120) {
        lastUi = now;
        setT(timeRef.current);
        s.prefetch?.(timeRef.current);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const seek = useCallback((v: number) => {
    timeRef.current = Math.max(0, Math.min(src.current.duration, v));
    setT(timeRef.current);
    src.current.prefetch?.(timeRef.current);
  }, []);

  const lapJump = useCallback((dir: 1 | -1) => {
    const ticks = src.current.lapTicks;
    const cur = timeRef.current;
    const target = dir > 0 ? ticks.find((k) => k.t > cur + 500) : [...ticks].reverse().find((k) => k.t < cur - 1500);
    if (target) seek(target.t);
  }, [seek]);

  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el && (el.tagName === "INPUT" || el.tagName === "SELECT" || el.tagName === "TEXTAREA")) return;
      if (e.code === "Space") { e.preventDefault(); setPlaying((p) => !p); }
      else if (e.key === "ArrowRight") { e.preventDefault(); e.shiftKey ? lapJump(1) : seek(timeRef.current + 10_000); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); e.shiftKey ? lapJump(-1) : seek(timeRef.current - 10_000); }
      else if (e.key === "+" || e.key === "=" || e.key === "]") setSpeed((s) => SPEEDS[Math.min(SPEEDS.length - 1, SPEEDS.indexOf(s) + 1)]);
      else if (e.key === "-" || e.key === "[") setSpeed((s) => SPEEDS[Math.max(0, SPEEDS.indexOf(s) - 1)]);
      else if (e.key.toLowerCase() === "z") setZoom((z) => !z);
      else if (e.key.toLowerCase() === "l") setLabels((l) => (l === "all" ? "focus" : l === "focus" ? "none" : "all"));
      else if (e.key === "Escape") setFollow(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, seek, lapJump]);

  const tower = useMemo(() => source.getTower(t), [source, t]);
  const lap = source.getLap(t);
  const flag = source.getFlag(t);
  const feed = useMemo(() => (compact ? [] : source.getFeed(t)), [source, t, compact]);
  const leader = tower[0]?.n;
  const highlight = useMemo(() => (leader != null ? [leader] : []), [leader]);
  const fs = FLAG_STYLE[flag.kind];
  const ROW = compact ? 26 : 30;

  return (
    <div className="grid gap-3">
      {/* header strip */}
      <div className="panel flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <div className="min-w-0 flex-1 basis-full sm:basis-auto">
          <div className="truncate text-xs text-mute">{source.subtitle}</div>
          <h2 className="display truncate text-2xl font-bold sm:text-3xl" style={{ fontWeight: 700 }}>{source.title}</h2>
        </div>
        <div className="flex items-end gap-1.5">
          <span className="text-xs text-mute">Lap</span>
          <span className="display num text-4xl font-bold leading-none" style={{ fontWeight: 700 }}>{Math.max(lap.lap, 0) || "–"}</span>
          <span className="display num pb-0.5 text-xl text-mute">/{lap.total || "–"}</span>
        </div>
        <div className="rounded px-3 py-1.5 text-sm font-bold" style={{ background: fs.bg, color: fs.fg }} aria-live="polite">{flag.label}</div>
        <div className="text-right">
          <div className="text-xs text-mute">Race clock</div>
          <div className="display num text-2xl font-semibold">{fmtClock(t)}</div>
        </div>
      </div>

      <div className={`grid gap-3 ${compact ? "lg:grid-cols-[1fr_300px]" : "xl:grid-cols-[1fr_360px]"}`}>
        {/* map */}
        <div className={`panel relative overflow-hidden ${compact ? "h-[300px] sm:h-[460px]" : "h-[320px] sm:h-[560px] xl:h-[640px]"}`}>
          <div className="pointer-events-none absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(rgba(169,180,200,0.12) 1px, transparent 1px)", backgroundSize: "22px 22px" }} />
          <TrackCanvas
            outline={source.outline}
            rotation={source.rotation}
            flipY={source.flipY}
            timeRef={timeRef}
            getCars={source.getCars}
            follow={follow}
            zoomOnFollow={zoom}
            labels={labels}
            highlight={highlight}
            onPick={(n) => setFollow(n)}
          />
          {buffering && (
            <div className="absolute left-3 top-3 flex items-center gap-2 rounded bg-night/90 px-3 py-1.5 text-xs font-semibold text-ink-2 ring-1 ring-line-2">
              <span className="h-2 w-2 animate-pulse rounded-full bg-purple" /> Loading car positions…
            </div>
          )}
          {!compact && (
            <div className="absolute right-3 top-3 flex gap-1.5">
              <button className="chip bg-night/80" data-active={labels !== "none"} onClick={() => setLabels((l) => (l === "all" ? "focus" : l === "focus" ? "none" : "all"))} title="Toggle labels (L)">
                Labels: {labels === "all" ? "all" : labels === "focus" ? "leader" : "off"}
              </button>
              <button className="chip bg-night/80" data-active={zoom} disabled={follow == null} onClick={() => setZoom((z) => !z)} title="Follow camera (Z)">
                {follow == null ? "Pick a car to follow" : zoom ? "Camera: following" : "Camera: full track"}
              </button>
            </div>
          )}
          {follow != null && source.focusCard && !compact && (
            <div className="absolute bottom-3 left-3 w-[260px]">{source.focusCard(t, follow)}</div>
          )}
        </div>

        {/* timing tower */}
        <div className="panel flex min-h-0 flex-col">
          <div className="panel-head">
            <h2>Timing</h2>
            <div className="flex gap-1">
              <button className="chip h-6 px-2 text-[11px]" data-active={gapMode === "int"} onClick={() => setGapMode("int")}>Interval</button>
              <button className="chip h-6 px-2 text-[11px]" data-active={gapMode === "gap"} onClick={() => setGapMode("gap")}>Leader</button>
            </div>
          </div>
          <div className="relative overflow-y-auto scroll-thin" style={{ height: compact ? 380 + 80 - 42 : undefined, minHeight: Math.min(tower.length, 22) * ROW + 8 }}>
            {tower.map((r, i) => (
              <button
                key={r.n}
                onClick={() => setFollow((f) => (f === r.n ? null : r.n))}
                className={`absolute inset-x-0 flex items-center gap-2 px-3 text-left text-sm transition-[top] duration-500 ease-out hover:bg-white/[0.03] ${follow === r.n ? "bg-purple/15" : ""}`}
                style={{ top: i * ROW + 4, height: ROW }}
                aria-pressed={follow === r.n}
              >
                <span className="display num w-6 text-right text-lg font-bold text-ink-2" style={{ fontWeight: 700 }}>{r.pos}</span>
                <span className="w-4 text-center text-[10px] font-bold">
                  {r.delta ? <span style={{ color: r.delta > 0 ? "var(--color-green)" : "var(--color-red)" }}>{r.delta > 0 ? "▲" : "▼"}</span> : null}
                </span>
                <span className="stripe" style={{ background: r.color, height: 16 }} />
                <span className={`w-11 font-bold ${r.status === "DNF" ? "text-mute line-through" : "text-ink"}`}>{r.code}</span>
                {r.fastest && <span className="h-2 w-2 rounded-full bg-purple" title="Fastest lap so far" />}
                <span className="num ml-auto text-right text-[13px] text-ink-2">
                  {r.status === "PIT" ? <span className="font-bold text-blue">PIT</span> : r.status === "DNF" ? <span className="text-mute">OUT</span> : r.pos === 1 ? <span className="text-mute">{gapMode === "gap" ? "Leader" : `L${r.lap}`}</span> : gapMode === "gap" ? r.gap : r.interval}
                </span>
                {!compact && (
                  <span className="flex w-[54px] items-center justify-end gap-1">
                    {r.tyre && <Tyre compound={r.tyre} title={`${r.tyre} · ${r.tyreAge ?? 0} laps old`} />}
                    <span className="num w-5 text-right text-[11px] text-mute" title="Laps on this set">{r.tyre ? r.tyreAge : ""}</span>
                  </span>
                )}
                {!compact && <span className="num w-[62px] text-right text-[12px] text-mute">{r.last ? fmtLap(r.last) : ""}</span>}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* transport */}
      <div className="panel px-4 pb-2 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn w-24" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pause" : "Play"}>
            {playing ? (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><rect x="2" y="1" width="3.5" height="12" fill="currentColor" /><rect x="8.5" y="1" width="3.5" height="12" fill="currentColor" /></svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden><path d="M3 1l10 6-10 6z" fill="currentColor" /></svg>
            )}
            {playing ? "Pause" : "Play"}
          </button>
          {!compact && (
            <>
              <button className="chip h-9" onClick={() => lapJump(-1)} title="Previous lap (Shift+←)">Lap −</button>
              <button className="chip h-9" onClick={() => seek(timeRef.current - 10_000)} title="Back 10s (←)">−10s</button>
              <button className="chip h-9" onClick={() => seek(timeRef.current + 10_000)} title="Forward 10s (→)">+10s</button>
              <button className="chip h-9" onClick={() => lapJump(1)} title="Next lap (Shift+→)">Lap +</button>
            </>
          )}
          <div className="ml-auto flex items-center gap-1" role="group" aria-label="Playback speed">
            {SPEEDS.filter((s) => !compact || s >= 4).map((s) => (
              <button key={s} className="chip h-8 px-2" data-active={speed === s} onClick={() => setSpeed(s)}>{s}×</button>
            ))}
          </div>
        </div>
        <div className="mt-3">
          <Scrubber t={t} duration={source.duration} lapTicks={source.lapTicks} bands={source.bands} markers={compact ? [] : source.markers} buffered={source.buffered?.() || []} onSeek={seek} />
        </div>
        {!compact && (
          <p className="mt-1 text-[11px] text-mute">
            Space play/pause · ←/→ 10 s · Shift+←/→ lap · [ ] speed · Z follow camera · L labels · click a car or a row to follow it
          </p>
        )}
      </div>

      {!compact && (
        <div className="grid gap-3 lg:grid-cols-[1.2fr_1fr]">
          <div className="panel">
            <div className="panel-head"><h2>Race control and incidents</h2><span className="text-xs font-normal text-mute">newest first</span></div>
            <ol className="max-h-[320px] divide-y divide-line/60 overflow-y-auto scroll-thin">
              {feed.length === 0 && <li className="px-4 py-6 text-sm text-mute">Messages appear here as the race unfolds.</li>}
              {feed.map((f, i) => (
                <li key={`${f.t}-${i}`} className="flex gap-3 px-4 py-2 text-sm">
                  <span className="num w-14 shrink-0 text-xs text-mute">{fmtClock(f.t)}</span>
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: f.color || "var(--color-ink-2)" }} />
                  <span className="min-w-0 text-ink-2">
                    {f.text}
                    {f.url && <audio className="mt-1 h-7 w-full max-w-xs" controls preload="none" src={f.url} />}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div className="grid content-start gap-3">{source.side?.(t, follow)}</div>
        </div>
      )}
      {source.note && <div className="text-xs text-mute">{source.note}</div>}
    </div>
  );
}
