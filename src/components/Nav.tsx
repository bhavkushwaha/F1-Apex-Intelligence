"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS: { href: string; label: string; badge?: string }[] = [
  { href: "/pit-wall", label: "Pit wall" },
  { href: "/replay", label: "Race replay" },
  { href: "/telemetry", label: "Telemetry" },
  { href: "/standings", label: "Standings" },
  { href: "/calendar", label: "Calendar" },
  { href: "/drivers", label: "Drivers" },
  { href: "/history", label: "History" },
  { href: "/2027", label: "2027", badge: "New" },
];

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Apex home">
      <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
        <path d="M5 24 L16 7 L27 24" fill="none" stroke="var(--color-accent)" strokeWidth="3.2" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx="16" cy="7" r="2.6" fill="#fff" />
      </svg>
      <span className="display text-[1.45rem] font-700 tracking-wide" style={{ fontWeight: 700 }}>APEX</span>
    </Link>
  );
}

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-night/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-6 px-3 sm:px-5">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`relative rounded px-3 py-2 text-sm font-semibold transition-colors ${active(l.href) ? "text-ink" : "text-ink-2 hover:text-ink"}`}
            >
              {l.label}
              {l.badge && <span className="ml-1.5 rounded-sm bg-accent px-1 py-px align-[2px] text-[9px] font-bold uppercase tracking-wider text-white">{l.badge}</span>}
              {active(l.href) && <span className="absolute inset-x-3 -bottom-[9px] h-[2px] rounded bg-accent" />}
            </Link>
          ))}
        </nav>
        <button className="ml-auto chip lg:hidden" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="mobile-nav">
          Menu
        </button>
      </div>
      {open && (
        <nav id="mobile-nav" className="grid gap-1 border-t border-line px-3 py-2 lg:hidden" aria-label="Main">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className={`rounded px-3 py-2 text-sm font-semibold ${active(l.href) ? "bg-panel-2 text-ink" : "text-ink-2"}`}>
              {l.label}
              {l.badge && <span className="ml-2 rounded-sm bg-accent px-1 py-px text-[9px] font-bold uppercase tracking-wider text-white">{l.badge}</span>}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
