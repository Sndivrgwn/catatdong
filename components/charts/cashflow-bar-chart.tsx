import { formatCurrency } from "@/lib/money";

export type CashflowBarPoint = {
  key: string;
  label: string;
  income: number;
  expense: number;
};

export function CashflowBarChart({
  title,
  data,
  currency = "IDR",
  locale = "id-ID",
}: {
  title: string;
  data: CashflowBarPoint[];
  currency?: string;
  locale?: string;
}) {
  const maxValue = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  return (
    <div className="neo-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#121212]">
          {title}
        </h2>
        <div className="flex items-center gap-3 text-xs font-bold text-[#121212]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border-2 border-[#121212] bg-[#4ADE80]" />
            Pemasukan
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-xs border-2 border-[#121212] bg-[#FF6B6B]" />
            Pengeluaran
          </span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          className="grid h-52 items-end gap-2 border-b-2 border-[#121212] pb-2 pt-4"
          style={{
            gridTemplateColumns: `repeat(${data.length}, minmax(44px, 1fr))`,
            minWidth: data.length > 6 ? `${data.length * 52}px` : undefined,
          }}
        >
          {data.map((point) => {
            const incomePct = Math.round((point.income / maxValue) * 100);
            const expensePct = Math.round((point.expense / maxValue) * 100);

            return (
              <div
                key={point.key}
                className="flex h-full flex-col items-center justify-end"
              >
                <div className="flex h-full w-full items-end justify-center gap-1">
                  <div
                    title={`Pemasukan ${point.label}: ${formatCurrency(point.income, currency, locale)}`}
                    className="w-3.5 rounded-t-sm border-2 border-[#121212] bg-[#4ADE80] transition-all hover:brightness-95 sm:w-5"
                    style={{
                      height:
                        point.income > 0 ? `${Math.max(incomePct, 6)}%` : "4px",
                    }}
                  />
                  <div
                    title={`Pengeluaran ${point.label}: ${formatCurrency(point.expense, currency, locale)}`}
                    className="w-3.5 rounded-t-sm border-2 border-[#121212] bg-[#FF6B6B] transition-all hover:brightness-95 sm:w-5"
                    style={{
                      height:
                        point.expense > 0
                          ? `${Math.max(expensePct, 6)}%`
                          : "4px",
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div
          className="mt-2 grid gap-2 text-center"
          style={{
            gridTemplateColumns: `repeat(${data.length}, minmax(44px, 1fr))`,
            minWidth: data.length > 6 ? `${data.length * 52}px` : undefined,
          }}
        >
          {data.map((point) => (
            <span
              key={point.key}
              className="text-[11px] font-bold uppercase text-[#525252]"
            >
              {point.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
