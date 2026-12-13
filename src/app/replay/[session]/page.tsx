import type { Metadata } from "next";
import Link from "next/link";
import { ReplayPlayer } from "@/components/replay/ReplayPlayer";

export const metadata: Metadata = { title: "Race replay" };

export default async function ReplayPage({ params, searchParams }: { params: Promise<{ session: string }>; searchParams: Promise<{ lap?: string }> }) {
  const { session } = await params;
  const { lap } = await searchParams;
  const key = Number(session);
  return (
    <div>
      <div className="mb-3 flex items-center gap-2 text-sm text-ink-2">
        <Link href="/replay" className="hover:text-ink">Race replay</Link>
        <span className="text-mute">/</span>
        <span>Session {key}</span>
      </div>
      <ReplayPlayer sessionKey={key} startLap={Number(lap) || undefined} />
    </div>
  );
}
