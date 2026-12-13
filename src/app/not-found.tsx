import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-[50vh] place-items-center text-center">
      <div>
        <div className="display text-7xl font-bold" style={{ fontWeight: 800 }}>DNF</div>
        <p className="mt-2 text-ink-2">That page retired before the finish.</p>
        <Link href="/pit-wall" className="btn mt-5">Back to the pit wall</Link>
      </div>
    </div>
  );
}
