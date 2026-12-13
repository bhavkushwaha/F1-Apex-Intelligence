import type { Metadata } from "next";
import { Suspense } from "react";
import { TelemetryStudio } from "@/components/telemetry/TelemetryStudio";
import { PageHead } from "@/components/ui";

export const metadata: Metadata = { title: "Telemetry" };

export default function TelemetryPage() {
  return (
    <div>
      <PageHead title="Telemetry compare" sub="Put two laps side by side: speed, throttle, braking and gear through every corner, and who is quicker where. Sessions from 2023 onwards." />
      <Suspense fallback={<div className="panel h-40 skeleton" />}>
        <TelemetryStudio />
      </Suspense>
    </div>
  );
}
