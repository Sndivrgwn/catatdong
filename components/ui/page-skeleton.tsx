export function PageSkeleton({
  cards = 3,
}: {
  cards?: number;
}) {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true">
      <div className="space-y-2">
        <div className="h-8 w-44 rounded-md border-2 border-[#121212]/20 bg-[#121212]/10" />
        <div className="h-4 w-64 rounded-md bg-[#121212]/10" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }).map((_, i) => (
          <div
            key={i}
            className="h-32 rounded-lg border-2 border-[#121212]/25 bg-white p-5"
          >
            <div className="h-3 w-24 rounded bg-[#121212]/10" />
            <div className="mt-4 h-7 w-36 rounded bg-[#121212]/15" />
            <div className="mt-3 h-3 w-20 rounded bg-[#121212]/10" />
          </div>
        ))}
      </div>

      <div className="h-56 rounded-lg border-2 border-[#121212]/25 bg-white p-5">
        <div className="h-4 w-32 rounded bg-[#121212]/10" />
        <div className="mt-4 space-y-3">
          <div className="h-10 rounded-md bg-[#121212]/10" />
          <div className="h-10 rounded-md bg-[#121212]/10" />
          <div className="h-10 rounded-md bg-[#121212]/10" />
        </div>
      </div>
    </div>
  );
}
