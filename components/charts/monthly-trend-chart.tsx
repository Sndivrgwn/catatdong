import { formatCurrency } from "@/lib/money";

export type MonthlyTrendPoint = {
  monthKey: string;
  label: string;
  income: number;
  expense: number;
};

export function MonthlyTrendChart({
  data,
  currency = "IDR",
  locale = "id-ID",
}: {
  data: MonthlyTrendPoint[];
  currency?: string;
  locale?: string;
}) {
  const maxValue = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  return (
    <div className="neo-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#121212]">
          Arus Kas 6 Bulan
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

      <div className="grid h-48 grid-cols-6 items-end gap-2 border-b-2 border-[#121212] pb-2 pt-4 sm:gap-3">
        {data.map((point) => {
          const incomePct = Math.round((point.income / maxValue) * 100);
          const expensePct = Math.round((point.expense / maxValue) * 100);

          return (
            <div
              key={point.monthKey}
              className="flex h-full flex-col items-center justify-end"
            >
              <div className="flex h-full w-full items-end justify-center gap-1">
                <div
                  title={`Pemasukan ${point.label}: ${formatCurrency(point.income, currency, locale)}`}
                  className="w-4 rounded-t-sm border-2 border-[#121212] bg-[#4ADE80] transition-all hover:brightness-95 sm:w-6"
                  style={{
                    height:
                      point.income > 0 ? `${Math.max(incomePct, 6)}%` : "4px",
                  }}
                />
                <div
                  title={`Pengeluaran ${point.label}: ${formatCurrency(point.expense, currency, locale)}`}
                  className="w-4 rounded-t-sm border-2 border-[#121212] bg-[#FF6B6B] transition-all hover:brightness-95 sm:w-6"
                  style={{
                    height:
                      point.expense > 0 ? `${Math.max(expensePct, 6)}%` : "4px",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-2 grid grid-cols-6 gap-2 text-center sm:gap-3">
        {data.map((point) => (
          <span
            key={point.monthKey}
            className="text-xs font-bold uppercase text-[#525252]"
          >
            {point.label}
          </span>
        ))}
      </div>
    </div>
  );
}
