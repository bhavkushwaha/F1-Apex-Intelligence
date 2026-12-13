import { FactLoader } from "@/components/FactLoader";

export default function Loading() {
  return (
    <div className="panel mt-2">
      <FactLoader label="Loading from the archive…" hint="The first visit to a page fetches fresh data; after that it's cached." className="min-h-[60vh]" />
    </div>
  );
}
