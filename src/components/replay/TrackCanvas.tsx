"use client";
import { useEffect, useMemo, useRef } from "react";
import { bounds, makeProjector, type Car, type Pt } from "./engine";

type Props = {
  outline: Pt[];
  rotation: number;
  flipY?: boolean;
  timeRef: React.RefObject<number>;
  getCars: (t: number) => Car[];
  follow: number | null;
  zoomOnFollow: boolean;
  labels: "all" | "focus" | "none";
  highlight?: number[]; // e.g. leader
  onPick?: (n: number | null) => void;
  className?: string;
};

/**
 * Canvas map of the circuit. It runs its own animation loop and reads the
 * playhead from a ref, so the rest of the UI can re-render at a calmer rate.
 */
export function TrackCanvas({ outline, rotation, flipY = true, timeRef, getCars, follow, zoomOnFollow, labels, highlight = [], onPick, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const project = useMemo(() => makeProjector(rotation, flipY), [rotation, flipY]);
  const projected = useMemo(() => outline.map(project), [outline, project]);
  const box = useMemo(() => bounds(projected), [projected]);
  const latest = useRef({ getCars, follow, zoomOnFollow, labels, highlight });
  latest.current = { getCars, follow, zoomOnFollow, labels, highlight };
  const camera = useRef({ cx: 0, cy: 0, z: 1 });
  const lastCars = useRef<{ n: number; sx: number; sy: number }[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current!, wrap = wrapRef.current!;
    const ctx = canvas.getContext("2d")!;
    let raf = 0, w = 0, h = 0, dpr = 1;
    const fam = getComputedStyle(document.documentElement).getPropertyValue("--font-barlow-condensed").trim() || "sans-serif";
    camera.current = { cx: box.minX + box.w / 2, cy: box.minY + box.h / 2, z: 1 };

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = wrap.clientWidth; h = wrap.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (!w || !h) return;
      const { getCars, follow, zoomOnFollow, labels, highlight } = latest.current;
      const t = timeRef.current ?? 0;
      const cars = getCars(t).map((c) => ({ ...c, p: project([c.x, c.y]) }));

      // camera: fit the whole circuit, or ease towards the followed car
      const base = Math.min((w - 48) / box.w, (h - 48) / box.h);
      const target = follow != null && zoomOnFollow ? cars.find((c) => c.n === follow) : undefined;
      const goal = target
        ? { cx: target.p[0], cy: target.p[1], z: 3.2 }
        : { cx: box.minX + box.w / 2, cy: box.minY + box.h / 2, z: 1 };
      const cam = camera.current;
      const k = 0.12;
      cam.cx += (goal.cx - cam.cx) * k; cam.cy += (goal.cy - cam.cy) * k; cam.z += (goal.z - cam.z) * k;
      const scale = base * cam.z;
      const tx = (sx: number) => (sx - cam.cx) * scale + w / 2;
      const ty = (sy: number) => (sy - cam.cy) * scale + h / 2;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // track: dark asphalt band, a lighter edge, then a fine centre line
      if (projected.length > 1) {
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        const path = new Path2D();
        projected.forEach(([x, y], i) => (i ? path.lineTo(tx(x), ty(y)) : path.moveTo(tx(x), ty(y))));
        path.closePath();
        const width = Math.max(7, Math.min(22, 10 * cam.z));
        ctx.strokeStyle = "#1a2438"; ctx.lineWidth = width + 4; ctx.stroke(path);
        ctx.strokeStyle = "#24314b"; ctx.lineWidth = width; ctx.stroke(path);
        ctx.strokeStyle = "rgba(169,180,200,0.22)"; ctx.lineWidth = 1; ctx.stroke(path);

        // start / finish line
        const [ax, ay] = projected[0], [bx, by] = projected[Math.min(3, projected.length - 1)];
        const ang = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
        const half = width / 2 + 3;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(tx(ax) + Math.cos(ang) * half, ty(ay) + Math.sin(ang) * half);
        ctx.lineTo(tx(ax) - Math.cos(ang) * half, ty(ay) - Math.sin(ang) * half);
        ctx.stroke();
      }

      // cars: back to front so the leader sits on top
      const r = Math.max(5, Math.min(9, 5.5 * Math.sqrt(cam.z)));
      const screen: { n: number; sx: number; sy: number }[] = [];
      for (let i = cars.length - 1; i >= 0; i--) {
        const c = cars[i];
        const sx = tx(c.p[0]), sy = ty(c.p[1]);
        screen.push({ n: c.n, sx, sy });
        const focus = c.n === follow;
        ctx.globalAlpha = c.dim ? 0.35 : 1;
        if (focus) {
          ctx.beginPath(); ctx.arc(sx, sy, r + 7, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(177,92,255,0.22)"; ctx.fill();
          ctx.strokeStyle = "#b15cff"; ctx.lineWidth = 1.5; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fillStyle = c.color; ctx.fill();
        ctx.strokeStyle = "#070b14"; ctx.lineWidth = 2; ctx.stroke();

        const showLabel = labels === "all" || (labels === "focus" && (focus || highlight.includes(c.n)));
        if (showLabel) {
          ctx.font = `600 12px ${fam}`;
          const tw = ctx.measureText(c.code).width;
          const lx = sx + r + 4, ly = sy - 8;
          ctx.fillStyle = "rgba(7,11,20,0.82)";
          ctx.fillRect(lx - 3, ly, tw + 6, 16);
          ctx.fillStyle = c.color; ctx.fillRect(lx - 3, ly, 2, 16);
          ctx.fillStyle = "#e8edf5"; ctx.fillText(c.code, lx + 1, ly + 12);
        }
        ctx.globalAlpha = 1;
      }
      lastCars.current = screen;
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [projected, box, project, timeRef]);

  const pick = (e: React.MouseEvent) => {
    if (!onPick) return;
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    let best: { n: number; d: number } | null = null;
    for (const c of lastCars.current) {
      const d = Math.hypot(c.sx - x, c.sy - y);
      if (d < 18 && (!best || d < best.d)) best = { n: c.n, d };
    }
    onPick(best ? best.n : null);
  };

  return (
    <div ref={wrapRef} className={`relative h-full w-full ${className || ""}`}>
      <canvas ref={canvasRef} onClick={pick} className="absolute inset-0 cursor-crosshair" role="img" aria-label="Circuit map with live car positions" />
    </div>
  );
}
