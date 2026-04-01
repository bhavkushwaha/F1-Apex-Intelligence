import { motion } from "framer-motion";

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  description?: string;
}

export function SectionHeading({ eyebrow, title, description }: SectionHeadingProps) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
      <p className="font-display text-xs uppercase tracking-[0.45em] text-neon/70">{eyebrow}</p>
      <div className="space-y-1">
        <h2 className="font-display text-2xl uppercase tracking-[0.18em] text-white">{title}</h2>
        {description ? <p className="max-w-2xl text-sm text-slate-300">{description}</p> : null}
      </div>
    </motion.div>
  );
}
