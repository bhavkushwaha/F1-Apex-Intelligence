import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassCard } from "./GlassCard";

export function TelemetryChart({
  title,
  data,
  lines,
}: {
  title: string;
  data: Array<Record<string, unknown>>;
  lines: Array<{ key: string; color: string; name: string }>;
}) {
  return (
    <GlassCard className="h-[360px]">
      <h3 className="mb-6 font-display text-lg uppercase tracking-[0.18em]">{title}</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="rgba(255,255,255,0.08)" />
          <XAxis dataKey="normalized_timestamp" stroke="#94A3B8" />
          <YAxis stroke="#94A3B8" />
          <Tooltip contentStyle={{ background: "#11131b", border: "1px solid rgba(255,255,255,0.08)" }} />
          <Legend />
          {lines.map((line) => (
            <Line key={line.key} type="monotone" dataKey={line.key} stroke={line.color} dot={false} name={line.name} strokeWidth={2} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </GlassCard>
  );
}
