import { motion } from "framer-motion";

export function CircuitLoader({ label = "Loading race archive" }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative h-44 w-44">
        <svg viewBox="0 0 180 180" className="h-full w-full">
          <circle cx="90" cy="90" r="68" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="14" />
          <motion.circle
            cx="90"
            cy="90"
            r="68"
            fill="none"
            stroke="url(#circuitGradient)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray="427"
            initial={{ strokeDashoffset: 427 }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 2.2, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" }}
            transform="rotate(-90 90 90)"
          />
          <defs>
            <linearGradient id="circuitGradient" x1="0%" x2="100%" y1="0%" y2="100%">
              <stop offset="0%" stopColor="#FF2E63" />
              <stop offset="100%" stopColor="#6C5CE7" />
            </linearGradient>
          </defs>
        </svg>
        <motion.div
          className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-[68px] rounded-full bg-neon shadow-[0_0_20px_rgba(255,46,99,0.8)]"
          animate={{ rotate: 360 }}
          transition={{ duration: 2.2, repeat: Number.POSITIVE_INFINITY, ease: "linear" }}
          style={{ transformOrigin: "0 68px" }}
        />
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.p
            className="font-display text-4xl text-white"
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ duration: 1.4, repeat: Number.POSITIVE_INFINITY }}
          >
            100%
          </motion.p>
          <p className="mt-2 text-xs uppercase tracking-[0.35em] text-slate-400">Circuit Sync</p>
        </div>
      </div>
      <div className="space-y-2">
        <p className="font-display text-xl uppercase tracking-[0.24em] text-white">Apex Grid Archive</p>
        <p className="max-w-md text-sm text-slate-400">{label}</p>
      </div>
    </div>
  );
}
