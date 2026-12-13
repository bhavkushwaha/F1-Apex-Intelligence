"use client";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel mx-auto mt-10 max-w-xl p-6">
      <h1 className="text-lg font-bold">Something broke on this page.</h1>
      <p className="mt-1 text-sm text-ink-2">{error.message}</p>
      <button className="btn mt-4" onClick={reset}>Try again</button>
    </div>
  );
}
