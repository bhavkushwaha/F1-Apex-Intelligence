import { motion } from "framer-motion";
import { GlassCard } from "./GlassCard";

export function TrackMap({ points }: { points: Array<Record<string, unknown>> }) {
  const coordinates = points.slice(0, 20).map((point, index) => ({
    x: 30 + (Number(point.x ?? index * 10) % 300),
    y: 30 + (Number(point.y ?? index * 8) % 180),
    driver: point.driver_number,
  }));

  return (
    <GlassCard>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-lg uppercase tracking-[0.18em]">Track Positioning</h3>
        <span className="text-xs uppercase tracking-[0.28em] text-neon">Session Replay</span>
      </div>
      <svg viewBox="0 0 360 240" className="h-[280px] w-full rounded-2xl bg-[radial-gradient(circle_at_top,rgba(108,92,231,0.18),transparent_40%)]">
        <path
          d="M50,180 C30,90 90,40 160,50 C250,65 280,20 320,80 C350,125 315,195 240,190 C160,185 100,230 50,180"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="18"
          strokeLinecap="round"
        />
        <path
          d="M50,180 C30,90 90,40 160,50 C250,65 280,20 320,80 C350,125 315,195 240,190 C160,185 100,230 50,180"
          fill="none"
          stroke="rgba(255,46,99,0.35)"
          strokeWidth="4"
          strokeDasharray="10 8"
          strokeLinecap="round"
        />
        {coordinates.map((point, index) => (
          <motion.circle
            key={`${point.driver}-${index}`}
            cx={point.x}
            cy={point.y}
            r="5"
            fill={index % 2 === 0 ? "#FF2E63" : "#6C5CE7"}
            animate={{ r: [5, 7, 5] }}
            transition={{ duration: 1.6, repeat: Number.POSITIVE_INFINITY, delay: index * 0.08 }}
          />
        ))}
      </svg>
    </GlassCard>
  );
}
