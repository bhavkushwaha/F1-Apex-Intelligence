"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Trace, TelemetryDriver } from "@/lib/telemetry";
import { fmtLap } from "@/lib/format";
import { TraceCharts } from "./TraceCharts";
import { DominanceMap } from "./DominanceMap";
import { FactLoader } from "@/components/FactLoader";

type Meeting = { meeting_key: number; meeting_name: string; date_start: string; sessions: { session_key: number; session_name: string; date_start: string }[] };

const thisYear = new Date().getUTCFullYear();
const YEARS = Array.from({ length: thisYear - 2022 }, (_, i) => thisYear - i);
const SESSION_ORDER = ["Race", "Qualifying", "Sprint", "Sprint Qualifying", "Sprint Shootout", "Practice 3", "Practice 2", "Practice 1"];

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || `Request failed (${r.status})`);
  return j as T;
}

export function TelemetryStudio() {
  const params = useSearchParams();
  const router = useRouter();
  const [year, setYear] = useState<number>(Number(params.get("year")) || thisYear);
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [meetingKey, setMeetingKey] = useState<number | null>(null);
  const [sessionKey, setSessionKey] = useState<number | null>(Number(params.get("session")) || null);
  const [drivers, setDrivers] = useState<TelemetryDriver[] | null>(null);
  const [a, setA] = useState<number | null>(Number(params.get("a")) || null);
  const [b, setB] = useState<number | null>(Number(params.get("b")) || null);
  const [lapA, setLapA] = useState<number | null>(null);
  const [lapB, setLapB] = useState<number | null>(null);
  const [traces, setTraces] = useState<[Trace, Trace] | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // seasons -> meetings
  useEffect(() => {
    let alive = true;
    setMeetings(null);
    getJson<{ meetings: Meeting[] }>(`/api/sessions?year=${year}`)
      .then((d) => {
        if (!alive) return;
        setMeetings(d.meetings);
        const fromSession = sessionKey && d.meetings.find((m) => m.sessions.some((s) => s.session_key === sessionKey));
        if (fromSession) setMeetingKey(fromSession.meeting_key);
        else if (d.meetings[0]) {
          setMeetingKey(d.meetings[0].meeting_key);
          const s = [...d.meetings[0].sessions].sort((x, y) => SESSION_ORDER.indexOf(x.session_name) - SESSION_ORDER.indexOf(y.session_name))[0];
          setSessionKey(s?.session_key ?? null);
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [year]); // eslint-disable-line react-hooks/exhaustive-deps

  // session -> drivers
  useEffect(() => {
    if (!sessionKey) return;
    let alive = true;
    setDrivers(null); setTraces(null); setError(null);
    setLoading("Loading drivers and laps…");
    getJson<{ session: { year: number }; drivers: TelemetryDriver[] }>(`/api/telemetry/drivers?session_key=${sessionKey}`)
      .then((d) => {
        if (!alive) return;
        if (d.session?.year && d.session.year !== year) setYear(d.session.year);
        setDrivers(d.drivers);
        const withLaps = d.drivers.filter((x) => x.best);
        setA((cur) => (cur && withLaps.some((x) => x.n === cur) ? cur : withLaps[0]?.n ?? null));
        setB((cur) => (cur && withLaps.some((x) => x.n === cur) ? cur : withLaps[1]?.n ?? null));
        setLapA(null); setLapB(null);
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(null));
    return () => { alive = false; };
  }, [sessionKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // drivers -> traces
  useEffect(() => {
    if (!sessionKey || !a || !b || !drivers) return;
    let alive = true;
    setLoading("Loading car data for both laps…");
    setError(null);
    const q = (n: number, lap: number | null) => `/api/telemetry/lap?session_key=${sessionKey}&driver=${n}${lap ? `&lap=${lap}` : ""}`;
    Promise.all([getJson<Trace>(q(a, lapA)), getJson<Trace>(q(b, lapB))])
      .then(([ta, tb]) => {
        if (!alive) return;
        setTraces([ta, tb]);
        router.replace(`/telemetry?session=${sessionKey}&a=${a}&b=${b}`, { scroll: false });
      })
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoading(null));
    return () => { alive = false; };
  }, [sessionKey, a, b, lapA, lapB, drivers]); // eslint-disable-line react-hooks/exhaustive-deps

  const meeting = meetings?.find((m) => m.meeting_key === meetingKey);
  const da = drivers?.find((d) => d.n === a), db = drivers?.find((d) => d.n === b);
  const colorB = da && db && da.color === db.color ? "#ffffff" : db?.color || "#fff";

  return (
    <div className="grid gap-4">
      <div className="panel flex flex-wrap items-end gap-3 p-4">
        <Field label="Season">
          <select className="select" value={year} onChange={(e) => { setSessionKey(null); setYear(Number(e.target.value)); }}>
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
        <Field label="Grand Prix">
          <select className="select min-w-[220px]" value={meetingKey ?? ""} onChange={(e) => {
            const m = meetings?.find((x) => x.meeting_key === Number(e.target.value));
            setMeetingKey(m?.meeting_key ?? null);
            const s = m && [...m.sessions].sort((x, y) => SESSION_ORDER.indexOf(x.session_name) - SESSION_ORDER.indexOf(y.session_name))[0];
            setSessionKey(s?.session_key ?? null);
          }}>
            {!meetings && <option>Loading…</option>}
            {meetings?.map((m) => <option key={m.meeting_key} value={m.meeting_key}>{m.meeting_name}</option>)}
          </select>
        </Field>
        <Field label="Session">
          <select className="select" value={sessionKey ?? ""} onChange={(e) => setSessionKey(Number(e.target.value))}>
            {meeting?.sessions.slice().sort((x, y) => SESSION_ORDER.indexOf(x.session_name) - SESSION_ORDER.indexOf(y.session_name)).map((s) => (
              <option key={s.session_key} value={s.session_key}>{s.session_name}</option>
            ))}
          </select>
        </Field>
        <div className="mx-1 hidden h-10 w-px bg-line sm:block" />
        <DriverPick label="Driver A" drivers={drivers} value={a} onChange={(n) => { setA(n); setLapA(null); }} lap={lapA} onLap={setLapA} color={da?.color} />
        <DriverPick label="Driver B" drivers={drivers} value={b} onChange={(n) => { setB(n); setLapB(null); }} lap={lapB} onLap={setLapB} color={colorB} />
      </div>

      {error && <div className="panel border-red/40 p-4 text-sm"><span className="font-semibold">Couldn&apos;t load that comparison.</span> <span className="text-ink-2">{error}</span></div>}
      {loading && <div className="panel"><FactLoader label={loading} hint="Car data comes straight from OpenF1 the first time, then it's cached." /></div>}

      {traces && da && db && !loading && (
        <Comparison ta={traces[0]} tb={traces[1]} da={da} db={db} colorB={colorB} />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1 text-xs text-mute">{label}{children}</label>;
}

function DriverPick({ label, drivers, value, onChange, lap, onLap, color }: { label: string; drivers: TelemetryDriver[] | null; value: number | null; onChange: (n: number) => void; lap: number | null; onLap: (n: number | null) => void; color?: string }) {
  const d = drivers?.find((x) => x.n === value);
  return (
    <div className="flex items-end gap-2">
      <Field label={label}>
        <div className="flex items-center gap-2">
          <span className="h-8 w-1 rounded" style={{ background: color || "var(--color-line-2)" }} />
          <select className="select min-w-[170px]" value={value ?? ""} onChange={(e) => onChange(Number(e.target.value))}>
            {drivers?.map((x) => <option key={x.n} value={x.n} disabled={!x.best}>{x.code} · {x.name}{x.best ? ` · ${fmtLap(x.best.time)}` : " · no lap"}</option>)}
          </select>
        </div>
      </Field>
      <Field label="Lap">
        <select className="select w-[150px]" value={lap ?? ""} onChange={(e) => onLap(e.target.value ? Number(e.target.value) : null)}>
          <option value="">Fastest{d?.best ? ` (L${d.best.lap})` : ""}</option>
          {d?.laps.filter((l) => l.time).map((l) => <option key={l.lap} value={l.lap}>Lap {l.lap} · {fmtLap(l.time)}{l.pitOut ? " · out lap" : ""}</option>)}
        </select>
      </Field>
    </div>
  );
}

function Comparison({ ta, tb, da, db, colorB }: { ta: Trace; tb: Trace; da: TelemetryDriver; db: TelemetryDriver; colorB: string }) {
  const [hoverD, setHoverD] = useState<number | null>(null);
  const diff = tb.time - ta.time;
  const topA = Math.max(...ta.speed), topB = Math.max(...tb.speed);
  const stats = useMemo(() => {
    const share = (tr: Trace, pred: (i: number) => boolean) => {
      let n = 0;
      for (let i = 0; i < tr.d.length; i++) if (pred(i)) n++;
      return tr.d.length ? Math.round((n / tr.d.length) * 100) : 0;
    };
    return {
      fullA: share(ta, (i) => ta.throttle[i] >= 98), fullB: share(tb, (i) => tb.throttle[i] >= 98),
      brakeA: share(ta, (i) => ta.brake[i] > 0), brakeB: share(tb, (i) => tb.brake[i] > 0),
    };
  }, [ta, tb]);
  const faster = diff >= 0 ? da : db;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-[1fr_1fr_1.1fr]">
        {[{ d: da, t: ta, c: da.color, top: topA, full: stats.fullA, br: stats.brakeA }, { d: db, t: tb, c: colorB, top: topB, full: stats.fullB, br: stats.brakeB }].map(({ d, t, c, top, full, br }, idx) => {
          const other = idx === 0 ? tb : ta;
          return (
            <div key={idx} className="panel p-4" style={{ borderTop: `3px solid ${c}` }}>
              <div className="flex items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-bold">{d.name}</div>
                  <div className="truncate text-xs text-mute">{d.team} · lap {t.lap}</div>
                </div>
                <div className="display num text-4xl font-bold" style={{ fontWeight: 700 }}>{fmtLap(t.time)}</div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {t.sectors.map((s, i) => {
                  const o = other.sectors[i];
                  const quick = s != null && o != null && s < o;
                  return (
                    <div key={i} className="rounded bg-panel-2 py-1.5">
                      <div className="text-[10px] text-mute">Sector {i + 1}</div>
                      <div className={`num text-sm font-bold ${quick ? "text-purple" : "text-ink-2"}`}>{s?.toFixed(3) ?? "—"}</div>
                    </div>
                  );
                })}
              </div>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div><dt className="text-mute">Top speed</dt><dd className="num text-base font-semibold">{top} km/h</dd></div>
                <div><dt className="text-mute">Full throttle</dt><dd className="num text-base font-semibold">{full}%</dd></div>
                <div><dt className="text-mute">On the brakes</dt><dd className="num text-base font-semibold">{br}%</dd></div>
              </dl>
            </div>
          );
        })}
        <div className="panel p-4">
          <div className="text-xs text-mute">Gap</div>
          <div className="display num text-5xl font-bold" style={{ fontWeight: 700 }}>{Math.abs(diff).toFixed(3)}s</div>
          <div className="text-sm text-ink-2"><span className="font-semibold" style={{ color: faster === da ? da.color : colorB }}>{faster.code}</span> is quicker over the lap.</div>
          <DominanceMap ta={ta} tb={tb} colorA={da.color} colorB={colorB} hoverD={hoverD} />
        </div>
      </div>
      <TraceCharts ta={ta} tb={tb} colorA={da.color} colorB={colorB} codeA={da.code} codeB={db.code} hoverD={hoverD} onHover={setHoverD} />
    </>
  );
}
