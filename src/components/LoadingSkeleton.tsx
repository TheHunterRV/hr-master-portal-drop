export function LoadingSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="space-y-4 p-5">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="divide-y divide-slate-100 border-y border-slate-200">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid grid-cols-[2fr_1fr_1fr] items-center gap-6 py-4">
            <div className="skeleton-line w-4/5" />
            <div className="skeleton-line w-3/5" />
            <div className="skeleton-line w-2/3 justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}
