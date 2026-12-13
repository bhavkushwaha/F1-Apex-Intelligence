export default function Loading() {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-14 w-72" />
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="skeleton h-64" /><div className="skeleton h-64" /><div className="skeleton h-64" />
      </div>
    </div>
  );
}
