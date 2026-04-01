export function Footer() {
  return (
    <footer className="border-t border-white/5 bg-black/20">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-8 text-sm text-slate-400 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="font-display text-base uppercase tracking-[0.24em] text-white">Apex Grid Archive</p>
          <p className="mt-1 max-w-xl">
            A cinematic Formula 1 archive focused on the latest completed race, historical analysis, and resilient fallback data.
          </p>
        </div>
        <div className="text-xs uppercase tracking-[0.28em] text-slate-500">
          OpenF1 + Jolpica fallback + curated archive data
        </div>
      </div>
    </footer>
  );
}
