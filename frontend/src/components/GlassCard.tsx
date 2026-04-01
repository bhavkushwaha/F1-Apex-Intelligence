import { PropsWithChildren } from "react";
import clsx from "clsx";

export function GlassCard({
  children,
  className,
}: PropsWithChildren<{ className?: string }>) {
  return <div className={clsx("glass rounded-3xl p-5", className)}>{children}</div>;
}
