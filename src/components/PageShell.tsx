import { PropsWithChildren } from "react";
import { motion } from "framer-motion";

export function PageShell({ children }: PropsWithChildren) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8"
    >
      {children}
    </motion.main>
  );
}
