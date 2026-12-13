import Link from "next/link";
import type { ReactNode } from "react";

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <div>
        <h1 className="display text-4xl font-bold sm:text-5xl" style={{ fontWeight: 700 }}>{title}</h1>
        {sub && <p className="mt-1.5 max-w-2xl text-sm text-ink-2">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, right, children, className = "", bodyClass = "" }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`panel min-w-0 ${className}`}>
      {title && (
        <div className="panel-head">
          <h2>{title}</h2>
          {right}
        </div>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function DriverCell({ color, name, sub, href }: { color: string; name: string; sub?: string; href?: string }) {
  const body = (
    <span className="inline-flex items-center gap-2">
      <span className="stripe" style={{ background: color, height: "1.15em" }} />
      <span className="font-semibold text-ink">{name}</span>
      {sub && <span className="text-xs text-mute">{sub}</span>}
    </span>
  );
  return href ? <Link href={href} className="hover:underline decoration-line-2 underline-offset-4">{body}</Link> : body;
}

const TYRE: Record<string, { c: string; l: string }> = {
  SOFT: { c: "var(--color-soft)", l: "S" },
  MEDIUM: { c: "var(--color-medium)", l: "M" },
  HARD: { c: "var(--color-hard)", l: "H" },
  INTERMEDIATE: { c: "var(--color-inter)", l: "I" },
  WET: { c: "var(--color-wet)", l: "W" },
};
export const tyreColor = (c?: string) => TYRE[(c || "").toUpperCase()]?.c || "var(--color-mute)";

export function Tyre({ compound, title }: { compound?: string; title?: string }) {
  const t = TYRE[(compound || "").toUpperCase()];
  return (
    <span className="tyre" style={{ color: t?.c }} title={title || compound || "Unknown tyre"} aria-label={`${compound || "Unknown"} tyre`}>
      <span className="text-ink">{t?.l || "?"}</span>
    </span>
  );
}

export function SourceError({ message }: { message: string }) {
  return (
    <div className="panel border-red/40 p-5 text-sm">
      <p className="font-semibold text-ink">The data source didn&apos;t answer.</p>
      <p className="mt-1 text-ink-2">{message}</p>
      <p className="mt-2 text-mute">Reload in a minute: the free APIs rate-limit bursts, and answers are cached once they arrive.</p>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-xs text-mute">{label}</div>
      <div className="display mt-1 truncate text-3xl font-semibold" style={{ fontWeight: 600 }}>{value}</div>
      {sub && <div className="mt-0.5 truncate text-xs text-ink-2">{sub}</div>}
    </div>
  );
}

export function SeasonPicker({ seasons, value, base, param = "season" }: { seasons: number[]; value: number; base: string; param?: string }) {
  // Plain links keep this a server component and make every season shareable.
  const recent = seasons.slice(0, 8);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {recent.map((s) => (
        <Link key={s} href={`${base}?${param}=${s}`} className="chip" data-active={s === value}>{s}</Link>
      ))}
      <form action={base} className="flex items-center">
        <label className="sr-only" htmlFor="season-input">Season</label>
        <select id="season-input" name={param} defaultValue={value} className="select h-[1.6rem] text-xs" style={{ height: "1.6rem" }}>
          {seasons.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <button className="chip ml-1" type="submit">Go</button>
      </form>
    </div>
  );
}
